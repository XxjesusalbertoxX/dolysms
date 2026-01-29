import { io, Socket } from 'socket.io-client'

// Socket.IO event types (matching backend)
export interface ClientToServerEvents {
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

export interface ServerToClientEvents {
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

export type TypedSocket = Socket<ServerToClientEvents, ClientToServerEvents>

// Prefer a dedicated socket URL if provided (must be https when served via Cloudflare Tunnel)
const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:3333'

let socket: TypedSocket | null = null

export function getSocket(): TypedSocket | null {
  return socket
}

export function connectSocket(token: string): TypedSocket {
  if (socket?.connected) {
    return socket
  }

  try {
    const masked = token?.slice ? `${token.slice(0, 6)}...` : String(typeof token)
    console.debug('Connecting socket to', SOCKET_URL, 'with token', masked)
  } catch {}

  socket = io(SOCKET_URL, {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: 5,
    reconnectionDelay: 1000,
  }) as TypedSocket

  socket.on('connect', () => {
    console.log('Socket connected:', socket?.id)
  })

  socket.on('disconnect', (reason) => {
    console.log('Socket disconnected:', reason)
  })

  socket.on('connect_error', (error) => {
    console.error('Socket connection error:', error.message)
  })

  return socket
}

export function disconnectSocket(): void {
  if (socket) {
    socket.disconnect()
    socket = null
  }
}
