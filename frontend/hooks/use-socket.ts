'use client'

import { useEffect, useCallback, useRef, useState, useMemo } from 'react'
import { useChatStore } from '@/stores/chat-store'
import { connectSocket, disconnectSocket, type TypedSocket } from '@/lib/socket'
import { decryptMessage } from '@/lib/crypto'
import type { Message } from '@/types'

type ConnectionState = 'disconnected' | 'connecting' | 'connected'

export function useSocket() {
  const { token, privateKey, user, addMessage, updateMessageStatus, setUserOnline, setUserTyping, replaceTempMessage, startDecrypting, finishDecrypting, updateMessage } =
    useChatStore()
  const socketRef = useRef<TypedSocket | null>(null)
  const [connectionState, setConnectionState] = useState<ConnectionState>('disconnected')
  
  // Use ref for messages to avoid re-running effect on every message change
  // This prevents the infinite loop of listener re-registration
  const getMessages = useCallback(() => useChatStore.getState().messages, [])

  // Derive isConnected from connectionState
  const isConnected = useMemo(() => connectionState === 'connected', [connectionState])

  // Connect socket when token is available
  useEffect(() => {
    // Early return if no token - disconnect handled separately
    if (!token) {
      if (socketRef.current) {
        disconnectSocket()
        socketRef.current = null
      }
      return
    }

    // Create and connect socket
    const socket = connectSocket(token)
    socketRef.current = socket

    // Event handlers update state asynchronously (from socket events)
    const handleConnect = () => setConnectionState('connected')
    const handleDisconnect = () => setConnectionState('disconnected')
    const handleConnecting = () => setConnectionState('connecting')

    socket.on('connect', handleConnect)
    socket.on('disconnect', handleDisconnect)
    socket.io.on('reconnect_attempt', handleConnecting)

    // Check initial state asynchronously
    if (socket.connected) {
      // Already connected, fire the handler
      handleConnect()
    } else {
      // Not connected yet, we're connecting
      handleConnecting()
    }

    return () => {
      socket.off('connect', handleConnect)
      socket.off('disconnect', handleDisconnect)
      socket.io.off('reconnect_attempt', handleConnecting)
    }
  }, [token])

  // Handle disconnection when token becomes null
  useEffect(() => {
    if (!token && connectionState !== 'disconnected') {
      // Token removed, update state to disconnected
      const timeoutId = setTimeout(() => setConnectionState('disconnected'), 0)
      return () => clearTimeout(timeoutId)
    }
  }, [token, connectionState])

  // Setup event listeners
  useEffect(() => {
    const socket = socketRef.current
    if (!socket || !privateKey || !user) return

    // Handle new messages
    const handleNewMessage = async (data: {
      id: number
      conversationId: number
      senderId: number
      encryptedContent: string
      encryptedKey: string
      iv: string
      status: 'sent' | 'delivered' | 'read'
      createdAt: string
    }) => {
      // Get fresh messages from store (using getState to avoid stale closure)
      const currentMessages = getMessages()
      
      // Check if this is a response to our optimistic message
      if (data.senderId === user.id) {
        // Prefer matching temp message by encryptedContent (more reliable than timestamp)
        const conversationMessages = currentMessages[data.conversationId] || []
        const tempMessage = conversationMessages.find(
          (m) => m.id < 0 && m.senderId === user.id && m.encryptedContent === data.encryptedContent
        )

        if (tempMessage) {
          // Replace temp message with real one, preserving plaintext content
          const realMessage: Message = {
            id: data.id,
            conversationId: data.conversationId,
            senderId: data.senderId,
            encryptedContent: data.encryptedContent,
            encryptedKey: data.encryptedKey,
            iv: data.iv,
            status: data.status,
            createdAt: data.createdAt,
            deliveredAt: null,
            readAt: null,
            content: tempMessage.content, // Preserve plaintext
          }

          replaceTempMessage(data.conversationId, tempMessage.id, realMessage)
          return
        }

        // Fallback: match by nearby timestamp if encryptedContent didn't match
        const fallbackTemp = conversationMessages.find(
          (m) => m.id < 0 && m.senderId === user.id && Math.abs(new Date(m.createdAt).getTime() - new Date(data.createdAt).getTime()) < 5000
        )
        if (fallbackTemp) {
          const realMessage: Message = {
            id: data.id,
            conversationId: data.conversationId,
            senderId: data.senderId,
            encryptedContent: data.encryptedContent,
            encryptedKey: data.encryptedKey,
            iv: data.iv,
            status: data.status,
            createdAt: data.createdAt,
            deliveredAt: null,
            readAt: null,
            content: fallbackTemp.content,
          }
          replaceTempMessage(data.conversationId, fallbackTemp.id, realMessage)
          return
        }
      }

      // Decrypt message before adding to store to avoid rendering ciphertext
      let content: string | undefined

      try {
        if (data.senderId !== user.id) {
          // mark as decrypting so batch decrypt will skip
          startDecrypting(data.id)
          console.debug('[socket] decrypting incoming message', { id: data.id, conversationId: data.conversationId })
          content = await decryptMessage(
            data.encryptedContent,
            data.encryptedKey,
            data.iv,
            privateKey
          )

          // Mark as delivered
          socket.emit('message:delivered', {
            messageId: data.id,
            conversationId: data.conversationId,
          })
          console.debug('[socket] decrypted incoming message', { id: data.id })
        } else {
          // For messages we sent without optimistic update
          content = undefined
        }
      } catch (error) {
        console.error('Failed to decrypt message:', error)
        content = '[Unable to decrypt]'
      } finally {
        finishDecrypting(data.id)
      }

      const message: Message = {
        id: data.id,
        conversationId: data.conversationId,
        senderId: data.senderId,
        encryptedContent: data.encryptedContent,
        encryptedKey: data.encryptedKey,
        iv: data.iv,
        status: data.status,
        createdAt: data.createdAt,
        deliveredAt: null,
        readAt: null,
        content,
      }

      // Get fresh messages again to check for existing (in case it changed during decrypt)
      const freshMessages = getMessages()
      const existing = freshMessages[data.conversationId] || []
      const found = existing.find((m) => m.id === data.id)
      if (found) {
        updateMessage(data.conversationId, data.id, {
          encryptedContent: data.encryptedContent,
          encryptedKey: data.encryptedKey,
          iv: data.iv,
          status: data.status,
          createdAt: data.createdAt,
          content,
        })
      } else {
        addMessage(data.conversationId, message)
      }
    }

    // Handle message status updates
    const handleMessageStatus = (data: {
      messageId: number
      conversationId: number
      status: 'sent' | 'delivered' | 'read'
    }) => {
      updateMessageStatus(data.conversationId, data.messageId, data.status)
    }

    // Handle user online status
    const handleUserOnline = (data: { userId: number; isOnline: boolean }) => {
      setUserOnline(data.userId, data.isOnline)
    }

    // Handle typing indicators
    const handleUserTyping = (data: { conversationId: number; userId: number; isTyping: boolean }) => {
      setUserTyping(data.conversationId, data.userId, data.isTyping)
    }

    socket.on('message:new', handleNewMessage)
    socket.on('message:status', handleMessageStatus)
    socket.on('user:online', handleUserOnline)
    socket.on('user:typing', handleUserTyping)

    return () => {
      socket.off('message:new', handleNewMessage)
      socket.off('message:status', handleMessageStatus)
      socket.off('user:online', handleUserOnline)
      socket.off('user:typing', handleUserTyping)
    }
    // Note: getMessages is stable (uses getState), so removing 'messages' from deps
    // prevents infinite re-registration of listeners
  }, [privateKey, user, addMessage, updateMessageStatus, setUserOnline, setUserTyping, replaceTempMessage, startDecrypting, finishDecrypting, updateMessage, getMessages])

  // Send message
  const sendMessage = useCallback(
    (data: { conversationId: number; encryptedContent: string; encryptedKey: string; iv: string }) => {
      const socket = socketRef.current
      if (socket?.connected) {
        socket.emit('message:send', data)
      }
    },
    []
  )

  // Mark conversation as read
  const markAsRead = useCallback((conversationId: number) => {
    const socket = socketRef.current
    if (socket?.connected) {
      socket.emit('message:read', { conversationId })
    }
  }, [])

  // Typing indicators
  const startTyping = useCallback((conversationId: number) => {
    const socket = socketRef.current
    if (socket?.connected) {
      socket.emit('typing:start', { conversationId })
    }
  }, [])

  const stopTyping = useCallback((conversationId: number) => {
    const socket = socketRef.current
    if (socket?.connected) {
      socket.emit('typing:stop', { conversationId })
    }
  }, [])

  // Join conversation room
  const joinConversation = useCallback((conversationId: number) => {
    const socket = socketRef.current
    if (socket?.connected) {
      socket.emit('conversation:join', { conversationId })
    }
  }, [])

  // Get socket instance (for advanced usage)
  const getSocketInstance = useCallback(() => socketRef.current, [])

  return {
    isConnected,
    connectionState,
    sendMessage,
    markAsRead,
    startTyping,
    stopTyping,
    joinConversation,
    getSocketInstance,
  }
}
