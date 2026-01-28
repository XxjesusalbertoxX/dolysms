import type { ApplicationService } from '@adonisjs/core/types'
import { Server, Socket } from 'socket.io'
import User from '#models/user'
import MessageService from '#services/message_service'
import ConversationService from '#services/conversation_service'
import UserService from '#services/user_service'

// Event types
interface ClientToServerEvents {
  'message:send': (data: {
    conversationId: number
    encryptedContent: string
    encryptedKey: string
    iv: string
  }) => void
  'message:delivered': (data: { messageId: number; conversationId: number }) => void
  'message:read': (data: { conversationId: number }) => void
  'typing:start': (data: { conversationId: number }) => void
  'typing:stop': (data: { conversationId: number }) => void
  'conversation:join': (data: { conversationId: number }) => void
  'conversation:leave': (data: { conversationId: number }) => void
}

interface ServerToClientEvents {
  'message:new': (data: {
    id: number
    conversationId: number
    senderId: number
    encryptedContent: string
    encryptedKey: string
    iv: string
    status: 'sent' | 'delivered' | 'read'
    createdAt: string
  }) => void
  'message:status': (data: {
    messageId: number
    conversationId: number
    status: 'sent' | 'delivered' | 'read'
  }) => void
  'user:typing': (data: {
    conversationId: number
    userId: number
    isTyping: boolean
  }) => void
  'user:online': (data: { userId: number; isOnline: boolean }) => void
  error: (data: { message: string; code?: string }) => void
}

interface SocketData {
  userId: number
  userEmail: string
}

type TypedServer = Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>
type TypedSocket = Socket<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>

declare module '@adonisjs/core/types' {
  interface ContainerBindings {
    'socket.io': TypedServer
  }
}

export default class SocketProvider {
  private io: TypedServer | null = null
  private onlineUsers: Map<number, Set<string>> = new Map()

  constructor(protected app: ApplicationService) {}

  register() {}
  async boot() {}
  async start() {}

  async ready() {
    if (this.app.getEnvironment() !== 'web') {
      return
    }

    const server = await this.app.container.make('server')
    const httpServer = server.getNodeServer()

    if (!httpServer) {
      console.error('HTTP server not available for Socket.IO')
      return
    }

    this.io = new Server(httpServer, {
      cors: {
        origin: process.env.FRONTEND_URL || 'http://localhost:3000',
        methods: ['GET', 'POST'],
        credentials: true,
      },
      transports: ['websocket', 'polling'],
    }) as TypedServer

    this.app.container.singleton('socket.io', () => this.io!)

    // Authentication middleware
    this.io.use(async (socket: TypedSocket, next: (err?: Error) => void) => {
      try {
        const token = socket.handshake.auth.token || socket.handshake.headers.authorization

        if (!token) {
          return next(new Error('Authentication required'))
        }

        const tokenValue = token.replace('Bearer ', '')
        const accessToken = await User.accessTokens.verify(tokenValue)

        if (!accessToken) {
          return next(new Error('Invalid token'))
        }

        // Get user from database
        const user = await User.find(accessToken.tokenableId)
        if (!user) {
          return next(new Error('User not found'))
        }

        socket.data.userId = user.id
        socket.data.userEmail = user.email

        next()
      } catch (error) {
        console.error('Socket auth error:', error)
        next(new Error('Authentication failed'))
      }
    })

    this.io.on('connection', (socket: TypedSocket) => this.handleConnection(socket))

    console.log('Socket.IO server initialized')
  }

  async shutdown() {
    if (this.io) {
      this.io.close()
    }
  }

  private async handleConnection(socket: TypedSocket) {
    const userId = socket.data.userId!
    const userEmail = socket.data.userEmail!

    console.log(`User connected: ${userEmail} (${socket.id})`)

    this.addOnlineUser(userId, socket.id)

    const userService = new UserService()
    await userService.setOnlineStatus(userId, true)
    this.broadcastOnlineStatus(userId, true)

    await this.joinUserConversations(socket, userId)

    this.registerMessageHandlers(socket, userId)
    this.registerTypingHandlers(socket, userId)
    this.registerConversationHandlers(socket, userId)

    socket.on('disconnect', async () => {
      console.log(`User disconnected: ${userEmail} (${socket.id})`)
      this.removeOnlineUser(userId, socket.id)

      if (!this.isUserOnline(userId)) {
        await userService.setOnlineStatus(userId, false)
        this.broadcastOnlineStatus(userId, false)
      }
    })
  }

  private registerMessageHandlers(socket: TypedSocket, userId: number) {
    const messageService = new MessageService()
    const conversationService = new ConversationService()

    socket.on('message:send', async (data: { conversationId: number; encryptedContent: string; encryptedKey: string; iv: string }) => {
      try {
        const isParticipant = await conversationService.verifyParticipant(data.conversationId, userId)
        if (!isParticipant) {
          socket.emit('error', { message: 'Not authorized', code: 'UNAUTHORIZED' })
          return
        }

        const message = await messageService.createMessage({
          conversationId: data.conversationId,
          senderId: userId,
          encryptedContent: data.encryptedContent,
          encryptedKey: data.encryptedKey,
          iv: data.iv,
        })

        const roomName = `conversation:${data.conversationId}`
        this.io?.to(roomName).emit('message:new', {
          id: message.id,
          conversationId: message.conversationId,
          senderId: message.senderId,
          encryptedContent: message.encryptedContent,
          encryptedKey: message.encryptedKey,
          iv: message.iv,
          status: message.status,
          createdAt: message.createdAt.toISO()!,
        })
      } catch (error) {
        console.error('Error sending message:', error)
        socket.emit('error', { message: 'Failed to send message', code: 'SEND_ERROR' })
      }
    })

    socket.on('message:delivered', async (data: { messageId: number; conversationId: number }) => {
      try {
        await messageService.updateMessageStatus(data.messageId, 'delivered', userId)
        const roomName = `conversation:${data.conversationId}`
        this.io?.to(roomName).emit('message:status', {
          messageId: data.messageId,
          conversationId: data.conversationId,
          status: 'delivered',
        })
      } catch (error) {
        console.error('Error marking delivered:', error)
      }
    })

    socket.on('message:read', async (data: { conversationId: number }) => {
      try {
        const updatedIds = await messageService.markConversationAsRead(data.conversationId, userId)
        const roomName = `conversation:${data.conversationId}`
        for (const messageId of updatedIds) {
          this.io?.to(roomName).emit('message:status', {
            messageId,
            conversationId: data.conversationId,
            status: 'read',
          })
        }
      } catch (error) {
        console.error('Error marking read:', error)
      }
    })
  }

  private registerTypingHandlers(socket: TypedSocket, userId: number) {
    socket.on('typing:start', (data: { conversationId: number }) => {
      const roomName = `conversation:${data.conversationId}`
      socket.to(roomName).emit('user:typing', {
        conversationId: data.conversationId,
        userId,
        isTyping: true,
      })
    })

    socket.on('typing:stop', (data: { conversationId: number }) => {
      const roomName = `conversation:${data.conversationId}`
      socket.to(roomName).emit('user:typing', {
        conversationId: data.conversationId,
        userId,
        isTyping: false,
      })
    })
  }

  private registerConversationHandlers(socket: TypedSocket, userId: number) {
    const conversationService = new ConversationService()

    socket.on('conversation:join', async (data: { conversationId: number }) => {
      try {
        const isParticipant = await conversationService.verifyParticipant(data.conversationId, userId)
        if (isParticipant) {
          socket.join(`conversation:${data.conversationId}`)
        }
      } catch (error) {
        console.error('Error joining conversation:', error)
      }
    })

    socket.on('conversation:leave', (data: { conversationId: number }) => {
      socket.leave(`conversation:${data.conversationId}`)
    })
  }

  private async joinUserConversations(socket: TypedSocket, userId: number) {
    try {
      const conversationService = new ConversationService()
      const conversations = await conversationService.getUserConversations(userId)
      for (const conv of conversations) {
        socket.join(`conversation:${conv.id}`)
      }
    } catch (error) {
      console.error('Error joining user conversations:', error)
    }
  }

  private addOnlineUser(userId: number, socketId: string) {
    if (!this.onlineUsers.has(userId)) {
      this.onlineUsers.set(userId, new Set())
    }
    this.onlineUsers.get(userId)!.add(socketId)
  }

  private removeOnlineUser(userId: number, socketId: string) {
    const sockets = this.onlineUsers.get(userId)
    if (sockets) {
      sockets.delete(socketId)
      if (sockets.size === 0) {
        this.onlineUsers.delete(userId)
      }
    }
  }

  private isUserOnline(userId: number): boolean {
    return this.onlineUsers.has(userId) && this.onlineUsers.get(userId)!.size > 0
  }

  private async broadcastOnlineStatus(userId: number, isOnline: boolean) {
    try {
      const conversationService = new ConversationService()
      const conversations = await conversationService.getUserConversations(userId)
      for (const conv of conversations) {
        this.io?.to(`conversation:${conv.id}`).emit('user:online', { userId, isOnline })
      }
    } catch (error) {
      console.error('Error broadcasting online status:', error)
    }
  }
}
