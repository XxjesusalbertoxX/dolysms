'use client'

import { cn } from '@/lib/utils'
import { Check, CheckCheck } from 'lucide-react'
import type { Message } from '@/types'

interface MessageBubbleProps {
  message: Message
  isOwn: boolean
}

export function MessageBubble({ message, isOwn }: MessageBubbleProps) {
  const formatTime = (dateString: string) => {
    const date = new Date(dateString)
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  }

  const renderStatus = () => {
    if (!isOwn) return null

    switch (message.status) {
      case 'sent':
        return <Check className="w-4 h-4 text-muted-foreground" />
      case 'delivered':
        return <CheckCheck className="w-4 h-4 text-muted-foreground" />
      case 'read':
        return <CheckCheck className="w-4 h-4 text-blue-500" />
      default:
        return null
    }
  }

  // Display content or a neutral placeholder while decrypting
  let displayContent = ''
  if (message.content === undefined) {
    displayContent = 'Decrypting...'
  } else if (message.content === '[Unable to decrypt]') {
    displayContent = 'Unable to decrypt message'
  } else {
    displayContent = message.content
  }

  return (
    <div
      className={cn(
        'flex mb-2',
        isOwn ? 'justify-end' : 'justify-start'
      )}
    >
      <div
        className={cn(
          'max-w-[70%] rounded-2xl px-4 py-2 shadow-sm',
          isOwn
            ? 'bg-primary text-primary-foreground rounded-br-md'
            : 'bg-card border rounded-bl-md'
        )}
      >
        <p className="text-sm whitespace-pre-wrap break-words">{displayContent}</p>
        <div
          className={cn(
            'flex items-center gap-1 mt-1',
            isOwn ? 'justify-end' : 'justify-start'
          )}
        >
          <span
            className={cn(
              'text-[10px]',
              isOwn ? 'text-primary-foreground/70' : 'text-muted-foreground'
            )}
          >
            {formatTime(message.createdAt)}
          </span>
          {renderStatus()}
        </div>
      </div>
    </div>
  )
}
