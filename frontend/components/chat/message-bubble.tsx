'use client'

import { cn } from '@/lib/utils'
import { Check, CheckCheck, Loader2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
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

  // Local cache to avoid flicker if store briefly clears content
  const lastGoodRef = useRef<string | undefined>(undefined)
  const [displayContent, setDisplayContent] = useState<string | null>(null)

  useEffect(() => {
    // If we have a plaintext (not the error marker), cache it
    if (message.content && message.content !== '[Unable to decrypt]') {
      lastGoodRef.current = message.content
      setDisplayContent(message.content)
      return
    }

    // If content is the error marker, show it (do not override cached good content)
    if (message.content === '[Unable to decrypt]') {
      setDisplayContent('Unable to decrypt message')
      return
    }

    // message.content is undefined: fall back to cached content if available
    if (lastGoodRef.current !== undefined) {
      setDisplayContent(lastGoodRef.current)
    } else {
      setDisplayContent(null)
    }
  }, [message.content])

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
        {displayContent === null ? (
          <div className="flex items-center gap-2 text-sm">
            <Loader2 className="w-3 h-3 animate-spin" />
            <span className="italic opacity-70">Decrypting...</span>
          </div>
        ) : (
          <p className={cn(
            "text-sm whitespace-pre-wrap break-words",
            message.content === '[Unable to decrypt]' && "italic opacity-70"
          )}>{displayContent}</p>
        )}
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
