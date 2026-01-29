import type { User, Conversation, Message, AuthResponse } from '@/types'

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:3333'

interface ApiOptions extends RequestInit {
  token?: string
}

// Utility for backend API calls (with token)
export async function backendFetch<T>(
  endpoint: string,
  options: ApiOptions = {}
): Promise<T> {
  const { token, ...fetchOptions } = options

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(fetchOptions.headers as Record<string, string>),
  }

  if (token) {
    headers['Authorization'] = `Bearer ${token}`
  }

  const response = await fetch(`${BACKEND_URL}${endpoint}`, {
    ...fetchOptions,
    headers,
  })

  const data = await response.json()

  if (!response.ok) {
    throw new Error(data.error || 'API request failed')
  }

  return data
}

// Utility for frontend API routes (with httpOnly cookies)
export async function apiFetch<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  }

  const response = await fetch(`/api${endpoint}`, {
    ...options,
    headers,
  })

  const data = await response.json()

  if (!response.ok) {
    throw new Error(data.error || 'API request failed')
  }

  return data
}

// Auth API (uses frontend routes with httpOnly cookies)
export const authApi = {
  register: (data: { email: string; password: string; fullName?: string; publicKey: string; encryptedPrivateKey: string }) =>
    apiFetch<{ success: boolean; data: AuthResponse & { privateKey: string } }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  login: (data: { email: string; password: string }) =>
    apiFetch<{ success: boolean; data: AuthResponse & { privateKey: string } }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  logout: () =>
    apiFetch<{ success: boolean; message: string }>('/auth/logout', {
      method: 'DELETE',
    }),

  me: () =>
    apiFetch<{ success: boolean; data: { user: User; token: string; privateKey: string } }>('/auth/me'),
}

// Users API (uses backend directly with token for real-time operations)
export const usersApi = {
  search: (query: string, token: string) =>
    backendFetch<{ success: boolean; data: User[] }>(`/users/search?query=${encodeURIComponent(query)}`, {
      token,
    }),

  getPublicKey: (userId: number, token: string) =>
    backendFetch<{ success: boolean; data: { publicKey: string } }>(`/users/${userId}/public-key`, {
      token,
    }),
}

// Conversations API (uses backend directly with token)
export const conversationsApi = {
  list: (token: string) =>
    backendFetch<{ success: boolean; data: Conversation[] }>('/conversations', {
      token,
    }),

  create: (email: string, token: string) =>
    backendFetch<{ success: boolean; data: Conversation }>('/conversations', {
      method: 'POST',
      body: JSON.stringify({ email }),
      token,
    }),

  get: (id: number, token: string) =>
    backendFetch<{ success: boolean; data: Conversation }>(`/conversations/${id}`, {
      token,
    }),

  getMessages: (conversationId: number, token: string, limit?: number, beforeId?: number) => {
    const params = new URLSearchParams()
    if (limit) params.set('limit', limit.toString())
    if (beforeId) params.set('beforeId', beforeId.toString())
    const query = params.toString() ? `?${params.toString()}` : ''
    return backendFetch<{ success: boolean; data: Message[] }>(`/conversations/${conversationId}/messages${query}`, {
      token,
    })
  },

  markAsRead: (conversationId: number, token: string) =>
    backendFetch<{ success: boolean; data: { updatedMessageIds: number[] } }>(
      `/conversations/${conversationId}/messages/read`,
      {
        method: 'PATCH',
        token,
      }
    ),
}

// Messages API (uses backend directly with token)
export const messagesApi = {
  send: (
    data: { conversationId: number; encryptedContent: string; encryptedKey: string; iv: string },
    token: string
  ) =>
    backendFetch<{ success: boolean; data: Message }>('/messages', {
      method: 'POST',
      body: JSON.stringify(data),
      token,
    }),
}
