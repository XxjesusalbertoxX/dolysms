import type { Server, Socket } from 'socket.io'

// Authenticated socket with user info
export interface AuthenticatedSocket extends Socket {
  userId: number
  userEmail: string
}

// Client to Server events
export interface ClientToServerEvents {
  // Message events
  'message:send': (data: {
    conversationId: number
    encryptedContent: string
    encryptedKey: string
    iv: string
  }) => void

  // Status events
  'message:delivered': (data: { messageId: number; conversationId: number }) => void
  'message:read': (data: { conversationId: number }) => void

  // Typing events
  'typing:start': (data: { conversationId: number }) => void
  'typing:stop': (data: { conversationId: number }) => void

  // Join conversation room
  'conversation:join': (data: { conversationId: number }) => void
  'conversation:leave': (data: { conversationId: number }) => void
}

// Server to Client events
export interface ServerToClientEvents {
  // Message events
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

  // Typing events
  'user:typing': (data: {
    conversationId: number
    userId: number
    isTyping: boolean
  }) => void

  // Online status events
  'user:online': (data: { userId: number; isOnline: boolean }) => void

  // Error events
  error: (data: { message: string; code?: string }) => void
}

// Inter-server events (for scaling)
export interface InterServerEvents {
  ping: () => void
}

// Socket data
export interface SocketData {
  userId: number
  userEmail: string
}

// Typed Socket.IO Server
export type TypedServer = Server<
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketData
>

// Typed Socket
export type TypedSocket = Socket<
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketData
>
