export interface User {
  id: number
  email: string
  fullName: string | null
  isOnline: boolean
  publicKey: string | null
  createdAt?: string
}

export interface Conversation {
  id: number
  otherParticipant: {
    id: number
    email: string
    fullName: string | null
    isOnline: boolean
    publicKey: string | null
  }
  lastMessageAt: string | null
  createdAt: string
  unreadCount?: number
}

export interface Message {
  id: number
  conversationId: number
  senderId: number
  encryptedContent: string
  encryptedKey: string
  iv: string
  status: 'sent' | 'delivered' | 'read'
  createdAt: string
  deliveredAt: string | null
  readAt: string | null
  // Decrypted content (set by client after decryption)
  content?: string
}

export interface ApiResponse<T> {
  success: boolean
  data?: T
  error?: string
}

export interface AuthResponse {
  user: User
  token: string
}

export interface RegisterData {
  email: string
  password: string
  fullName?: string
  publicKey: string
}

export interface LoginData {
  email: string
  password: string
}
