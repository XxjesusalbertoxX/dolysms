'use client'

import { useState, useCallback, useEffect } from 'react'
import { Search, Loader2, UserPlus } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { useChatStore } from '@/stores/chat-store'
import { useDebounce } from '@/hooks/use-debounce'
import type { User } from '@/types'

interface NewChatDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function NewChatDialog({ open, onOpenChange }: NewChatDialogProps) {
  const { addConversation, setActiveConversation } = useChatStore()
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<User[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [isCreating, setIsCreating] = useState(false)
  const [error, setError] = useState('')

  const debouncedSearch = useDebounce(searchQuery, 300)

  // Search users
  const searchUsers = useCallback(async (query: string) => {
    if (query.length < 2) {
      setSearchResults([])
      return
    }

    setIsSearching(true)
    setError('')

    try {
      const response = await fetch(`/api/users/search?query=${encodeURIComponent(query)}`)
      const data = await response.json()

      if (data.success) {
        setSearchResults(data.data)
      } else {
        setError(data.error || 'Search failed')
      }
    } catch {
      setError('Failed to search users')
    } finally {
      setIsSearching(false)
    }
  }, [])

  // Effect to trigger search when debounced value changes
  useEffect(() => {
    if (debouncedSearch.length >= 2) {
      searchUsers(debouncedSearch)
    } else {
      setSearchResults([])
    }
  }, [debouncedSearch, searchUsers])

  // Handle search input change - only set the query, debounced effect handles the search
  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value
    setSearchQuery(value)
    // Clear results immediately if query is too short (better UX)
    if (value.length < 2) {
      setSearchResults([])
    }
    // Note: Actual search is handled by the useEffect with debouncedSearch
    // to prevent duplicate API calls
  }

  // Start conversation with user
  const startConversation = async (user: User) => {
    setIsCreating(true)
    setError('')

    try {
      const response = await fetch('/api/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: user.email }),
      })

      const data = await response.json()

      if (data.success) {
        addConversation(data.data)
        setActiveConversation(data.data)
        onOpenChange(false)
        setSearchQuery('')
        setSearchResults([])
      } else {
        setError(data.error || 'Failed to start conversation')
      }
    } catch {
      setError('Failed to start conversation')
    } finally {
      setIsCreating(false)
    }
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

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-card rounded-xl shadow-xl w-full max-w-md">
        <div className="p-4 border-b">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold">New Chat</h2>
            <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search by email..."
              value={searchQuery}
              onChange={handleSearchChange}
              className="pl-10"
              autoFocus
            />
          </div>
        </div>

        <div className="max-h-80 overflow-y-auto">
          {error && (
            <div className="p-4 text-sm text-red-500">
              {error}
            </div>
          )}

          {isSearching && (
            <div className="p-8 flex justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          )}

          {!isSearching && searchQuery.length >= 2 && searchResults.length === 0 && (
            <div className="p-8 text-center text-muted-foreground">
              No users found
            </div>
          )}

          {!isSearching && searchQuery.length < 2 && (
            <div className="p-8 text-center text-muted-foreground">
              Enter at least 2 characters to search
            </div>
          )}

          {!isSearching && searchResults.length > 0 && (
            <div className="divide-y">
              {searchResults.map((user) => (
                <button
                  key={user.id}
                  onClick={() => startConversation(user)}
                  disabled={isCreating}
                  className="w-full p-4 flex items-center gap-3 hover:bg-accent transition-colors text-left disabled:opacity-50"
                >
                  <div className="relative">
                    <Avatar>
                      <AvatarFallback className="bg-primary text-primary-foreground">
                        {getInitials(user.fullName, user.email)}
                      </AvatarFallback>
                    </Avatar>
                    {user.isOnline && (
                      <span className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-card rounded-full" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <span className="font-medium block truncate">
                      {user.fullName || user.email}
                    </span>
                    <span className="text-sm text-muted-foreground block truncate">
                      {user.email}
                    </span>
                  </div>
                  <UserPlus className="w-5 h-5 text-muted-foreground" />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
