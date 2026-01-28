'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, LogOut, Lock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useChatStore } from '@/stores/chat-store'
import { useSocket } from '@/hooks/use-socket'
import { disconnectSocket } from '@/lib/socket'

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const { user, setUser, setPrivateKey, setConversations, reset } = useChatStore()
  const [isLoading, setIsLoading] = useState(true)
  
  // Initialize socket connection
  useSocket()

  // Check authentication and load user data
  useEffect(() => {
    const checkAuth = async () => {
      try {
        const response = await fetch('/api/auth/me')
        const data = await response.json()

        if (!response.ok || !data.success) {
          router.push('/login')
          return
        }

        setUser(data.data.user, data.data.token)
        setPrivateKey(data.data.privateKey)

        // Load conversations
        const convResponse = await fetch('/api/conversations')
        const convData = await convResponse.json()
        if (convData.success) {
          setConversations(convData.data)
        }
      } catch (error) {
        console.error('Auth check failed:', error)
        router.push('/login')
      } finally {
        setIsLoading(false)
      }
    }

    checkAuth()
  }, [router, setUser, setPrivateKey, setConversations])

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'DELETE' })
    } catch (error) {
      console.error('Logout error:', error)
    } finally {
      disconnectSocket()
      reset()
      router.push('/login')
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-primary mb-4" />
        <p className="text-muted-foreground">Loading...</p>
      </div>
    )
  }

  if (!user) {
    return null
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* Top Header */}
      <header className="h-14 bg-primary flex items-center justify-between px-4 shadow-md">
        <div className="flex items-center gap-2 text-primary-foreground">
          <Lock className="w-5 h-5" />
          <h1 className="text-lg font-bold">DolySMS</h1>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-sm text-primary-foreground/80 hidden sm:block">
            {user.email}
          </span>
          <Button
            variant="ghost"
            size="icon"
            onClick={handleLogout}
            className="text-primary-foreground hover:bg-primary-foreground/10"
          >
            <LogOut className="w-5 h-5" />
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex overflow-hidden">
        {children}
      </main>
    </div>
  )
}
