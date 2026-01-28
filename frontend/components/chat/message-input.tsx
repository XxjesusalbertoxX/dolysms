'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { Send, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useChatStore } from '@/stores/chat-store'
import { useSocket } from '@/hooks/use-socket'
import { useEncryption } from '@/hooks/use-encryption'

export function MessageInput() {
  const { activeConversation, user, addMessage } = useChatStore()
  const { sendMessage, startTyping, stopTyping } = useSocket()
  const { encrypt } = useEncryption()
  
  const [message, setMessage] = useState('')
  const [isSending, setIsSending] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const isTypingRef = useRef(false)

  // Auto-resize textarea
  useEffect(() => {
    const textarea = textareaRef.current
    if (textarea) {
      textarea.style.height = 'auto'
      textarea.style.height = `${Math.min(textarea.scrollHeight, 120)}px`
    }
  }, [message])

  // Handle typing indicator
  const handleTyping = useCallback(() => {
    if (!activeConversation) return

    if (!isTypingRef.current) {
      isTypingRef.current = true
      startTyping(activeConversation.id)
    }

    // Clear existing timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current)
    }

    // Set new timeout to stop typing after 2 seconds of inactivity
    typingTimeoutRef.current = setTimeout(() => {
      if (activeConversation && isTypingRef.current) {
        isTypingRef.current = false
        stopTyping(activeConversation.id)
      }
    }, 2000)
  }, [activeConversation, startTyping, stopTyping])

  // Clean up typing timeout on unmount
  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current)
      }
    }
  }, [])

  const handleSend = async () => {
    if (!message.trim() || !activeConversation || !user || isSending) return

    const messageText = message.trim()
    setMessage('')
    setIsSending(true)

    // Stop typing indicator
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current)
    }
    if (isTypingRef.current && activeConversation) {
      isTypingRef.current = false
      stopTyping(activeConversation.id)
    }

    try {
      // Encrypt the message
      const encrypted = await encrypt(messageText)
      
      if (!encrypted) {
        console.error('Failed to encrypt message')
        setMessage(messageText) // Restore message
        return
      }

      // Create optimistic message with temporary negative ID
      const tempId = -Date.now()
      const optimisticMessage = {
        id: tempId,
        conversationId: activeConversation.id,
        senderId: user.id,
        encryptedContent: encrypted.encryptedContent,
        encryptedKey: encrypted.encryptedKey,
        iv: encrypted.iv,
        status: 'sent' as const,
        createdAt: new Date().toISOString(),
        deliveredAt: null,
        readAt: null,
        content: messageText, // Store plaintext for immediate display
      }

      // Add optimistic message to store
      addMessage(activeConversation.id, optimisticMessage)

      // Send via socket
      sendMessage({
        conversationId: activeConversation.id,
        encryptedContent: encrypted.encryptedContent,
        encryptedKey: encrypted.encryptedKey,
        iv: encrypted.iv,
      })
    } catch (error) {
      console.error('Failed to send message:', error)
      setMessage(messageText) // Restore message on error
    } finally {
      setIsSending(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setMessage(e.target.value)
    handleTyping()
  }

  const isDisabled = !activeConversation || !activeConversation.otherParticipant.publicKey

  return (
    <div className="p-4 border-t bg-card">
      {isDisabled && activeConversation && (
        <div className="text-sm text-amber-600 dark:text-amber-400 mb-2 text-center">
          Cannot send messages: Recipient has no encryption key
        </div>
      )}
      <div className="flex items-end gap-2">
        <textarea
          ref={textareaRef}
          value={message}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          placeholder={
            activeConversation
              ? 'Type a message...'
              : 'Select a conversation to start messaging'
          }
          disabled={isDisabled || isSending}
          className="flex-1 resize-none rounded-2xl border bg-background px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50 min-h-[48px] max-h-[120px]"
          rows={1}
        />
        <Button
          size="icon"
          className="rounded-full h-12 w-12"
          onClick={handleSend}
          disabled={!message.trim() || isDisabled || isSending}
        >
          {isSending ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <Send className="w-5 h-5" />
          )}
        </Button>
      </div>
    </div>
  )
}
