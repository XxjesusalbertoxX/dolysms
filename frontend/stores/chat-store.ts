import { create } from 'zustand'
import type { User, Conversation, Message } from '@/types'

interface ChatState {
  // User state
  user: User | null
  token: string | null
  privateKey: string | null

  // Conversations state
  conversations: Conversation[]
  activeConversation: Conversation | null

  // Messages state (keyed by conversationId)
  messages: Record<number, Message[]>

  // Online status
  onlineUsers: Set<number>

  // Typing indicators (keyed by conversationId)
  typingUsers: Record<number, number[]>

  // Decryption guard (message ids currently being decrypted)
  decryptingIds: Set<number>

  // Loading states
  isLoading: boolean
  isLoadingMessages: boolean

  // Actions
  setUser: (user: User | null, token: string | null) => void
  setPrivateKey: (privateKey: string | null) => void
  setConversations: (conversations: Conversation[]) => void
  addConversation: (conversation: Conversation) => void
  setActiveConversation: (conversation: Conversation | null) => void
  updateConversation: (conversationId: number, updates: Partial<Conversation>) => void

  setMessages: (conversationId: number, messages: Message[]) => void
  addMessage: (conversationId: number, message: Message) => void
  updateMessage: (conversationId: number, messageId: number, updates: Partial<Message>) => void
  updateMessageStatus: (conversationId: number, messageId: number, status: Message['status']) => void
  replaceTempMessage: (conversationId: number, tempId: number, realMessage: Message) => void

  startDecrypting: (messageId: number) => void
  finishDecrypting: (messageId: number) => void

  setUserOnline: (userId: number, isOnline: boolean) => void
  setUserTyping: (conversationId: number, userId: number, isTyping: boolean) => void

  setLoading: (isLoading: boolean) => void
  setLoadingMessages: (isLoadingMessages: boolean) => void

  // Reset
  reset: () => void
}

const initialState = {
  user: null,
  token: null,
  privateKey: null,
  conversations: [],
  activeConversation: null,
  messages: {},
  onlineUsers: new Set<number>(),
  typingUsers: {},
  decryptingIds: new Set<number>(),
  isLoading: false,
  isLoadingMessages: false,
}

export const useChatStore = create<ChatState>((set) => ({
  ...initialState,

  setUser: (user, token) => set({ user, token }),

  setPrivateKey: (privateKey) => set({ privateKey }),

  setConversations: (conversations) => set({ conversations }),

  addConversation: (conversation) =>
    set((state) => ({
      conversations: [conversation, ...state.conversations.filter((c) => c.id !== conversation.id)],
    })),

  setActiveConversation: (conversation) => set({ activeConversation: conversation }),

  updateConversation: (conversationId, updates) =>
    set((state) => ({
      conversations: state.conversations.map((c) =>
        c.id === conversationId ? { ...c, ...updates } : c
      ),
      activeConversation:
        state.activeConversation?.id === conversationId
          ? { ...state.activeConversation, ...updates }
          : state.activeConversation,
    })),

  setMessages: (conversationId, messages) =>
    set((state) => {
      // Sanitize messages: ensure content is undefined if it equals encryptedContent
      // or if it's not a valid decrypted string
      const sanitized = messages.map((m) => {
        if (m.content !== undefined && m.content === m.encryptedContent) {
          return { ...m, content: undefined }
        }
        return { ...m, content: undefined } // Always reset content on fresh fetch
      })
      return {
        messages: { ...state.messages, [conversationId]: sanitized },
      }
    }),

  addMessage: (conversationId, message) =>
    set((state) => {
      const existingMessages = state.messages[conversationId] || []
      // Check if message already exists (avoid duplicates)
      if (existingMessages.some((m) => m.id === message.id)) {
        return state
      }
      
      // Sanitize: never store ciphertext as content
      const sanitized = {
        ...message,
        content: message.content === message.encryptedContent ? undefined : message.content,
      }
      
      return {
        messages: {
          ...state.messages,
          [conversationId]: [...existingMessages, sanitized],
        },
      }
    }),

  updateMessage: (conversationId, messageId, updates) =>
    set((state) => {
      const existingMessages = state.messages[conversationId] || []
      return {
        messages: {
          ...state.messages,
          [conversationId]: existingMessages.map((m) => {
            if (m.id !== messageId) return m

            // If attempting to set content but we already have decrypted content, skip overwriting it
            if (updates.content !== undefined && m.content !== undefined) {
              const { content, ...rest } = updates as Partial<Message>
              return { ...m, ...rest }
            }

            return { ...m, ...updates }
          }),
        },
      }
    }),

  updateMessageStatus: (conversationId, messageId, status) =>
    set((state) => {
      const existingMessages = state.messages[conversationId] || []
      return {
        messages: {
          ...state.messages,
          [conversationId]: existingMessages.map((m) =>
            m.id === messageId ? { ...m, status } : m
          ),
        },
      }
    }),

  setUserOnline: (userId, isOnline) =>
    set((state) => {
      const newOnlineUsers = new Set(state.onlineUsers)
      if (isOnline) {
        newOnlineUsers.add(userId)
      } else {
        newOnlineUsers.delete(userId)
      }

      // Also update conversation's otherParticipant
      const updatedConversations = state.conversations.map((c) =>
        c.otherParticipant.id === userId
          ? { ...c, otherParticipant: { ...c.otherParticipant, isOnline } }
          : c
      )

      const updatedActive =
        state.activeConversation?.otherParticipant.id === userId
          ? {
              ...state.activeConversation,
              otherParticipant: { ...state.activeConversation.otherParticipant, isOnline },
            }
          : state.activeConversation

      return {
        onlineUsers: newOnlineUsers,
        conversations: updatedConversations,
        activeConversation: updatedActive,
      }
    }),

  setUserTyping: (conversationId, userId, isTyping) =>
    set((state) => {
      const currentTyping = state.typingUsers[conversationId] || []
      let newTyping: number[]

      if (isTyping) {
        newTyping = currentTyping.includes(userId) ? currentTyping : [...currentTyping, userId]
      } else {
        newTyping = currentTyping.filter((id) => id !== userId)
      }

      return {
        typingUsers: { ...state.typingUsers, [conversationId]: newTyping },
      }
    }),

  replaceTempMessage: (conversationId, tempId, realMessage) =>
    set((state) => {
      const existingMessages = state.messages[conversationId] || []
      const tempIndex = existingMessages.findIndex((m) => m.id === tempId)
      
      if (tempIndex === -1) {
        // Temp message not found, just add the real one
        return {
          messages: {
            ...state.messages,
            [conversationId]: [...existingMessages, realMessage],
          },
        }
      }
      
      const tempMessage = existingMessages[tempIndex]
      // Preserve the decrypted content from temp message if it exists
      const merged = {
        ...realMessage,
        content: tempMessage.content !== undefined ? tempMessage.content : realMessage.content,
      }
      
      const updated = [...existingMessages]
      updated[tempIndex] = merged
      
      return {
        messages: {
          ...state.messages,
          [conversationId]: updated,
        },
      }
    }),

  startDecrypting: (messageId) =>
    set((state) => {
      const newSet = new Set(state.decryptingIds)
      newSet.add(messageId)
      return { decryptingIds: newSet }
    }),

  finishDecrypting: (messageId) =>
    set((state) => {
      const newSet = new Set(state.decryptingIds)
      newSet.delete(messageId)
      return { decryptingIds: newSet }
    }),

  setLoading: (isLoading) => set({ isLoading }),

  setLoadingMessages: (isLoadingMessages) => set({ isLoadingMessages }),

  reset: () => set(initialState),
}))
