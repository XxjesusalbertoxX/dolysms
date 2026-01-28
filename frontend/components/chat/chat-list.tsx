'use client'

import { useState } from 'react'
import { Search, MessageSquarePlus } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { useChatStore } from '@/stores/chat-store'
import { cn } from '@/lib/utils'
import type { Conversation } from '@/types'
import { NewChatDialog } from './new-chat-dialog'

interface ChatListProps {
  onSelectConversation?: (conversation: Conversation) => void
}

export function ChatList({ onSelectConversation }: ChatListProps) {
  const { conversations, activeConversation, setActiveConversation } = useChatStore()
  const [searchQuery, setSearchQuery] = useState('')
  const [showNewChat, setShowNewChat] = useState(false)

  const filteredConversations = conversations.filter((conv) => {
    const name = conv.otherParticipant.fullName || conv.otherParticipant.email
    return name.toLowerCase().includes(searchQuery.toLowerCase())
  })

  const handleSelect = (conversation: Conversation) => {
    setActiveConversation(conversation)
    onSelectConversation?.(conversation)
  }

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

  const formatTime = (dateString: string | null) => {
    if (!dateString) return ''
    const date = new Date(dateString)
    const now = new Date()
    const diff = now.getTime() - date.getTime()
    const days = Math.floor(diff / (1000 * 60 * 60 * 24))

    if (days === 0) {
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    } else if (days === 1) {
      return 'Yesterday'
    } else if (days < 7) {
      return date.toLocaleDateString([], { weekday: 'short' })
    } else {
      return date.toLocaleDateString([], { month: 'short', day: 'numeric' })
    }
  }

  return (
    <div className="flex flex-col h-full bg-card border-r">
      {/* Header */}
      <div className="p-4 border-b">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-xl font-bold">Chats</h1>
          <Button size="icon" variant="ghost" onClick={() => setShowNewChat(true)}>
            <MessageSquarePlus className="w-5 h-5" />
          </Button>
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search conversations..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
      </div>

      {/* Conversations List */}
      <ScrollArea className="flex-1">
        {filteredConversations.length === 0 ? (
          <div className="p-4 text-center text-muted-foreground">
            {searchQuery ? 'No conversations found' : 'No conversations yet. Start a new chat!'}
          </div>
        ) : (
          <div className="divide-y">
            {filteredConversations.map((conversation) => (
              <button
                key={conversation.id}
                onClick={() => handleSelect(conversation)}
                className={cn(
                  'w-full p-4 flex items-center gap-3 hover:bg-accent transition-colors text-left',
                  activeConversation?.id === conversation.id && 'bg-accent'
                )}
              >
                <div className="relative">
                  <Avatar>
                    <AvatarFallback className="bg-primary text-primary-foreground">
                      {getInitials(
                        conversation.otherParticipant.fullName,
                        conversation.otherParticipant.email
                      )}
                    </AvatarFallback>
                  </Avatar>
                  {conversation.otherParticipant.isOnline && (
                    <span className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-card rounded-full" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="font-medium truncate">
                      {conversation.otherParticipant.fullName || conversation.otherParticipant.email}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {formatTime(conversation.lastMessageAt)}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground truncate">
                    {conversation.otherParticipant.email}
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}
      </ScrollArea>

      {/* New Chat Dialog */}
      <NewChatDialog open={showNewChat} onOpenChange={setShowNewChat} />
    </div>
  )
}
