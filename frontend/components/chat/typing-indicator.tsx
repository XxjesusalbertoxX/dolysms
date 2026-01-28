'use client'

import { useChatStore } from '@/stores/chat-store'

interface TypingIndicatorProps {
  conversationId: number
}

export function TypingIndicator({ conversationId }: TypingIndicatorProps) {
  const { typingUsers, activeConversation } = useChatStore()
  
  const typingInConversation = typingUsers[conversationId] || []
  
  if (typingInConversation.length === 0) return null

  return (
    <div className="flex items-center gap-2 px-4 py-2 text-sm text-muted-foreground">
      <div className="flex gap-1">
        <span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
        <span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
        <span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
      </div>
      <span>
        {activeConversation?.otherParticipant.fullName || activeConversation?.otherParticipant.email} is typing...
      </span>
    </div>
  )
}
