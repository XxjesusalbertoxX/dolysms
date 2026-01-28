'use client'

import { ChatList } from '@/components/chat/chat-list'
import { ChatWindow } from '@/components/chat/chat-window'

export default function ChatPage() {
  return (
    <>
      {/* Sidebar - Chat List */}
      <aside className="w-80 lg:w-96 hidden md:flex flex-col">
        <ChatList />
      </aside>

      {/* Main - Chat Window */}
      <ChatWindow />
    </>
  )
}
