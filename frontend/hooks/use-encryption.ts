'use client'

import { useCallback } from 'react'
import { useChatStore } from '@/stores/chat-store'
import { encryptMessage, decryptMessage } from '@/lib/crypto'
import type { Message } from '@/types'

export function useEncryption() {
  const { privateKey, activeConversation, updateMessage, startDecrypting, finishDecrypting } = useChatStore()
  
  // Helper to get fresh state without causing re-renders
  const getState = useCallback(() => useChatStore.getState(), [])

  // Encrypt a message for the active conversation
  const encrypt = useCallback(
    async (plainText: string): Promise<{ encryptedContent: string; encryptedKey: string; iv: string } | null> => {
      if (!activeConversation?.otherParticipant.publicKey) {
        console.error('No public key available for recipient')
        return null
      }

      try {
        return await encryptMessage(plainText, activeConversation.otherParticipant.publicKey)
      } catch (error) {
        console.error('Failed to encrypt message:', error)
        return null
      }
    },
    [activeConversation]
  )

  // Decrypt a message
  const decrypt = useCallback(
    async (message: Message): Promise<string | null> => {
      if (!privateKey) {
        console.error('No private key available')
        return null
      }

      try {
        const content = await decryptMessage(
          message.encryptedContent,
          message.encryptedKey,
          message.iv,
          privateKey
        )
        return content
      } catch (error) {
        console.error('Failed to decrypt message:', error)
        return null
      }
    },
    [privateKey]
  )

  // Decrypt all messages in a conversation that haven't been decrypted yet
  const decryptConversationMessages = useCallback(
    async (conversationId: number) => {
      if (!privateKey) return

      // Get fresh state to avoid stale closures and prevent dependency cycles
      const { messages, decryptingIds, user } = getState()
      const conversationMessages = messages[conversationId] || []
      const userId = user?.id

      for (const message of conversationMessages) {
        // Skip if already decrypted or if we sent it (we don't store our own plaintext)
        if (message.content !== undefined) continue

        // Skip if already being decrypted
        if (decryptingIds.has(message.id)) continue

        // Only decrypt messages we received
        if (message.senderId === userId) {
          // For our own messages, we can't decrypt them (encrypted with recipient's key)
          // We'd need to store the plaintext separately or re-encrypt for ourselves
          continue
        }

        try {
          startDecrypting(message.id)

          // Decrypt and update only if still undisclosed
          console.debug('[encryption] decryptConversationMessages start', { conversationId, messageId: message.id })
          const content = await decryptMessage(
            message.encryptedContent,
            message.encryptedKey,
            message.iv,
            privateKey
          )

          // updateMessage will guard against overwriting newer content
          updateMessage(conversationId, message.id, { content })
          console.debug('[encryption] decryptConversationMessages done', { conversationId, messageId: message.id })
        } catch (error) {
          console.error(`Failed to decrypt message ${message.id}:`, error)
          updateMessage(conversationId, message.id, { content: '[Unable to decrypt]' })
        } finally {
          finishDecrypting(message.id)
        }
      }
    },
    [privateKey, updateMessage, startDecrypting, finishDecrypting, getState]
  )

  return {
    encrypt,
    decrypt,
    decryptConversationMessages,
    hasPrivateKey: !!privateKey,
  }
}
