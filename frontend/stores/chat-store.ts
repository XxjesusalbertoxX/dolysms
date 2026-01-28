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
      const existing = state.messages[conversationId] || []

      // Build a map of existing messages by id for quick lookup
      const existingById = new Map<number, Message>()
      for (const em of existing) existingById.set(Number(em.id), em)

      // Also keep track of temp messages (negative ids) to reconcile
      // Map temporary messages by encryptedContent for reliable reconciliation
      const tempByEncrypted: Map<string, Message> = new Map()
      for (const em of existing) {
        if (Number(em.id) < 0 && em.encryptedContent) {
          tempByEncrypted.set(String(em.encryptedContent), em)
        }
      }

      const result: Message[] = []

      for (const m of messages) {
        // If we already have this message (by id), preserve decrypted content
        const incomingId = Number(m.id)
        if (existingById.has(incomingId)) {
          const existingMsg = existingById.get(incomingId) as Message
          result.push({ ...m, content: existingMsg.content })
          continue
        }

        // Try to find a temp message to reconcile (match by encryptedContent)
        const temp = m.encryptedContent ? tempByEncrypted.get(String(m.encryptedContent)) : undefined
        if (temp) {
          // Preserve plaintext from temp and replace with real id
          result.push({ ...m, content: temp.content })
          continue
        }

        // Otherwise, sanitize: don't expose ciphertext in content
        result.push({ ...m, content: undefined })
      }

      // Include any existing messages that were not present in the incoming list (usually new realtime msgs)
      const incomingIds = new Set(result.map((r) => r.id))
      for (const em of existing) {
        if (!incomingIds.has(em.id)) {
          result.push(em)
        }
      }

      // Sort by createdAt ascending
      result.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())

      // Debug trace: list of ids and whether they have content
      try {
        console.debug('[chat-store] setMessages', {
          conversationId,
          ids: result.map((r) => ({ id: r.id, hasContent: r.content !== undefined })),
        })
      } catch {}

      return {
        messages: { ...state.messages, [conversationId]: result },
      }
    }),

  addMessage: (conversationId, message) =>
    set((state) => {
      const existingMessages = state.messages[conversationId] || []
      // If a temp message exists with same encryptedContent, replace it instead of appending
      if (message.encryptedContent) {
        const tempIndex = existingMessages.findIndex(
          (m) => m.id < 0 && m.encryptedContent === message.encryptedContent
        )
        if (tempIndex !== -1) {
          const updated = [...existingMessages]
          // Preserve any plaintext from temp message
          const temp = updated[tempIndex]
          updated[tempIndex] = {
            ...message,
            content: temp.content !== undefined ? temp.content : message.content,
          }
          try {
            console.debug('[chat-store] addMessage replaced temp', { conversationId, tempId: temp.id, realId: message.id, hasContent: updated[tempIndex].content !== undefined })
          } catch {}
          return { messages: { ...state.messages, [conversationId]: updated } }
        }
      }

      // Check if message already exists (avoid duplicates)
      if (existingMessages.some((m) => m.id === message.id)) {
        return state
      }

      // Sanitize: never store ciphertext as content
      const sanitized = {
        ...message,
        content: message.content === message.encryptedContent ? undefined : message.content,
      }
      try {
        console.debug('[chat-store] addMessage appended', { conversationId, id: sanitized.id, isTemp: sanitized.id < 0, hasContent: sanitized.content !== undefined })
      } catch {}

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
      const updatedMessages = existingMessages.map((m) => {
        if (m.id !== messageId) return m

        // If updates contains content undefined, preserve existing content
        const updatesClone = { ...updates } as Partial<Message>
        if (updatesClone.content === undefined && m.content !== undefined) {
          // do not overwrite existing content
          delete (updatesClone as any).content
        }

        // If attempting to set content but we already have decrypted content, skip overwriting it
        if (updatesClone.content !== undefined && m.content !== undefined) {
          const { content, ...rest } = updatesClone as Partial<Message>
          const merged = { ...m, ...rest }
          try { console.debug('[chat-store] updateMessage skip content overwrite', { conversationId, messageId }) } catch {}
          return merged
        }

        const merged = { ...m, ...updatesClone }
        try { console.debug('[chat-store] updateMessage applied', { conversationId, messageId, hasContent: merged.content !== undefined }) } catch {}
        return merged
      })

      return {
        messages: {
          ...state.messages,
          [conversationId]: updatedMessages,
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
        try { console.debug('[chat-store] replaceTempMessage: temp not found, appending real', { conversationId, realId: realMessage.id }) } catch {}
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
      try { console.debug('[chat-store] replaceTempMessage replaced', { conversationId, tempId, realId: merged.id, hasContent: merged.content !== undefined }) } catch {}
      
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
