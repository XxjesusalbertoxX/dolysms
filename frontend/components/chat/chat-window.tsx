'use client'

import { useEffect, useRef } from 'react'
import { Lock, MoreVertical } from 'lucide-react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Skeleton } from '@/components/ui/skeleton'
import { useChatStore } from '@/stores/chat-store'
import { useMessages } from '@/hooks/use-messages'
import { useEncryption } from '@/hooks/use-encryption'
import { MessageBubble } from './message-bubble'
import { MessageInput } from './message-input'
import { TypingIndicator } from './typing-indicator'

export function ChatWindow() {
  const { activeConversation, user, messages, isLoadingMessages } = useChatStore()
  const { markAsRead } = useMessages(activeConversation?.id)
  const { decryptConversationMessages } = useEncryption()
  const scrollRef = useRef<HTMLDivElement>(null)
  const prevMessagesLengthRef = useRef(0)
  // Track which conversation we've already processed to avoid duplicate calls
  const processedConversationRef = useRef<number | null>(null)

  const conversationMessages = activeConversation ? messages[activeConversation.id] || [] : []

  // Scroll to bottom on new messages
  useEffect(() => {
    if (conversationMessages.length > prevMessagesLengthRef.current) {
      scrollRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
    prevMessagesLengthRef.current = conversationMessages.length
  }, [conversationMessages.length])

  // Mark as read and decrypt when conversation opens
  // Only run when activeConversation.id changes, not on every re-render
  useEffect(() => {
    const convId = activeConversation?.id
    if (!convId) {
      processedConversationRef.current = null
      return
    }
    
    // Skip if we already processed this conversation
    if (processedConversationRef.current === convId) {
      return
    }
    
    processedConversationRef.current = convId
    markAsRead(convId)
    decryptConversationMessages(convId)
  }, [activeConversation?.id, markAsRead, decryptConversationMessages])

  const getInitials = (name: string | null, email: string) => {
    if (name) {
      return name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    }
    return email.slice(0, 2).toUpperCase()
  }

  if (!activeConversation) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-muted/30 text-center p-8">
        <div className="w-24 h-24 bg-primary/10 rounded-full flex items-center justify-center mb-6">
          <Lock className="w-12 h-12 text-primary" />
        </div>
        <h2 className="text-2xl font-semibold mb-2">DolySMS</h2>
        <p className="text-muted-foreground max-w-sm">
          Select a conversation to start messaging, or create a new chat.
          All messages are end-to-end encrypted.
        </p>
      </div>
    )
  }

  return (
    <div className="flex-1 flex flex-col bg-muted/30">
      {/* Header */}
      <div className="p-4 bg-card border-b flex items-center gap-3">
        <div className="relative">
          <Avatar>
            <AvatarFallback className="bg-primary text-primary-foreground">
              {getInitials(
                activeConversation.otherParticipant.fullName,
                activeConversation.otherParticipant.email
              )}
            </AvatarFallback>
          </Avatar>
          {activeConversation.otherParticipant.isOnline && (
            <span className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-card rounded-full" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="font-semibold truncate">
            {activeConversation.otherParticipant.fullName ||
              activeConversation.otherParticipant.email}
          </h2>
          <p className="text-sm text-muted-foreground flex items-center gap-1">
            {activeConversation.otherParticipant.isOnline ? (
              <span className="text-green-500">Online</span>
            ) : (
              <span>Offline</span>
            )}
            <Lock className="w-3 h-3 ml-2" />
            <span className="text-xs">End-to-end encrypted</span>
          </p>
        </div>
        <Button variant="ghost" size="icon">
          <MoreVertical className="w-5 h-5" />
        </Button>
      </div>

      {/* Messages */}
      <ScrollArea className="flex-1 p-4">
        {isLoadingMessages ? (
          <div className="space-y-4">
            {[...Array(5)].map((_, i) => (
              <div
                key={i}
                className={`flex ${i % 2 === 0 ? 'justify-start' : 'justify-end'}`}
              >
                <Skeleton className={`h-12 ${i % 2 === 0 ? 'w-48' : 'w-36'} rounded-2xl`} />
              </div>
            ))}
          </div>
        ) : conversationMessages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center">
            <Lock className="w-12 h-12 text-muted-foreground mb-4" />
            <p className="text-muted-foreground">
              No messages yet. Say hello!
            </p>
            <p className="text-xs text-muted-foreground mt-2">
              Messages are end-to-end encrypted
            </p>
          </div>
        ) : (
          <div className="space-y-1">
            {conversationMessages.map((message) => (
              <MessageBubble
                key={message.id}
                message={message}
                isOwn={message.senderId === user?.id}
              />
            ))}
            <div ref={scrollRef} />
          </div>
        )}
        
        {/* Typing Indicator */}
        {activeConversation && (
          <TypingIndicator conversationId={activeConversation.id} />
        )}
      </ScrollArea>

      {/* Input */}
      <MessageInput />
    </div>
  )
}
