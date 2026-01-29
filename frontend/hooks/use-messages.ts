'use client'

import { useCallback, useEffect, useRef } from 'react'
import { useChatStore } from '@/stores/chat-store'
import { conversationsApi } from '@/lib/api'
import { useEncryption } from './use-encryption'
import { useSocket } from './use-socket'

export function useMessages(conversationId?: number) {
  const {
    token,
    messages,
    setMessages,
    setLoadingMessages,
    isLoadingMessages,
  } = useChatStore()

  const { decryptConversationMessages } = useEncryption()
  const { markAsRead } = useSocket()
  
  // Track which conversations we've already fetched to prevent duplicate fetches
  const fetchedConversationsRef = useRef<Set<number>>(new Set())
  // Track last marked read to prevent spam
  const lastMarkedReadRef = useRef<{ convId: number; timestamp: number } | null>(null)

  // Fetch messages for a conversation (without decrypt in deps to break cycle)
  const fetchMessages = useCallback(
    async (convId: number) => {
      if (!token) return

      setLoadingMessages(true)
      try {
        const response = await conversationsApi.getMessages(convId, token)
        if (response.success) {
          setMessages(convId, response.data)
          // Mark as fetched
          fetchedConversationsRef.current.add(convId)
        }
      } catch (error) {
        console.error('Failed to fetch messages:', error)
      } finally {
        setLoadingMessages(false)
      }
    },
    [token, setMessages, setLoadingMessages]
  )

  // Load more messages (pagination) - uses getState to avoid deps cycle
  const loadMoreMessages = useCallback(
    async (convId: number) => {
      if (!token) return

      const existingMessages = useChatStore.getState().messages[convId] || []
      if (existingMessages.length === 0) return

      const oldestMessage = existingMessages[0]

      try {
        const response = await conversationsApi.getMessages(convId, token, 50, oldestMessage.id)
        if (response.success && response.data.length > 0) {
          const currentMessages = useChatStore.getState().messages[convId] || []
          setMessages(convId, [...response.data, ...currentMessages])
        }
      } catch (error) {
        console.error('Failed to load more messages:', error)
      }
    },
    [token, setMessages]
  )

  // Mark conversation as read with throttle protection
  const handleMarkAsRead = useCallback(
    async (convId: number) => {
      if (!token) return

      // Throttle: don't call if we marked the same conversation in the last 2 seconds
      const now = Date.now()
      if (
        lastMarkedReadRef.current?.convId === convId &&
        now - lastMarkedReadRef.current.timestamp < 2000
      ) {
        return
      }
      lastMarkedReadRef.current = { convId, timestamp: now }

      try {
        markAsRead(convId)
        await conversationsApi.markAsRead(convId, token)
      } catch (error) {
        console.error('Failed to mark as read:', error)
      }
    },
    [token, markAsRead]
  )

  // Get messages for current conversation
  const conversationMessages = conversationId ? messages[conversationId] || [] : []

  // Auto-fetch messages when conversation changes (only if not already fetched)
  useEffect(() => {
    if (conversationId && token && !fetchedConversationsRef.current.has(conversationId)) {
      fetchMessages(conversationId)
    }
  }, [conversationId, token, fetchMessages])

  // Separate effect for decryption - runs after messages are loaded
  // Only depends on conversationId and loading state to prevent cycles
  useEffect(() => {
    if (conversationId && !isLoadingMessages) {
      const convMessages = useChatStore.getState().messages[conversationId] || []
      // Only decrypt if we have messages and some are not yet decrypted
      const hasUndecrypted = convMessages.some(m => m.content === undefined && m.senderId !== useChatStore.getState().user?.id)
      if (hasUndecrypted) {
        decryptConversationMessages(conversationId)
      }
    }
  }, [conversationId, isLoadingMessages, decryptConversationMessages])

  // Reset fetched conversations when token changes (e.g., logout/login)
  useEffect(() => {
    if (!token) {
      fetchedConversationsRef.current.clear()
    }
  }, [token])

  return {
    messages: conversationMessages,
    isLoading: isLoadingMessages,
    fetchMessages,
    loadMoreMessages,
    markAsRead: handleMarkAsRead,
  }
}
