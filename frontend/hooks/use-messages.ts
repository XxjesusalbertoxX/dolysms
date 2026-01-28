'use client'

import { useCallback, useEffect } from 'react'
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

  // Fetch messages for a conversation
  const fetchMessages = useCallback(
    async (convId: number) => {
      if (!token) return

      setLoadingMessages(true)
      try {
        const response = await conversationsApi.getMessages(convId, token)
        if (response.success) {
          setMessages(convId, response.data)
          // Decrypt messages after fetching
          await decryptConversationMessages(convId)
        }
      } catch (error) {
        console.error('Failed to fetch messages:', error)
      } finally {
        setLoadingMessages(false)
      }
    },
    [token, setMessages, setLoadingMessages, decryptConversationMessages]
  )

  // Load more messages (pagination)
  const loadMoreMessages = useCallback(
    async (convId: number) => {
      if (!token) return

      const existingMessages = messages[convId] || []
      if (existingMessages.length === 0) return

      const oldestMessage = existingMessages[0]

      try {
        const response = await conversationsApi.getMessages(convId, token, 50, oldestMessage.id)
        if (response.success && response.data.length > 0) {
          setMessages(convId, [...response.data, ...existingMessages])
          await decryptConversationMessages(convId)
        }
      } catch (error) {
        console.error('Failed to load more messages:', error)
      }
    },
    [token, messages, setMessages, decryptConversationMessages]
  )

  // Mark conversation as read
  const handleMarkAsRead = useCallback(
    async (convId: number) => {
      if (!token) return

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

  // Auto-fetch messages when conversation changes
  useEffect(() => {
    if (conversationId && token) {
      fetchMessages(conversationId)
    }
  }, [conversationId, token, fetchMessages])

  return {
    messages: conversationMessages,
    isLoading: isLoadingMessages,
    fetchMessages,
    loadMoreMessages,
    markAsRead: handleMarkAsRead,
  }
}
