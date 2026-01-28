import Conversation from '#models/conversation'
import ConversationRepository from '#repositories/conversation_repository'
import UserRepository from '#repositories/user_repository'

export interface ConversationWithDetails extends Conversation {
  otherParticipant?: {
    id: number
    email: string
    fullName: string | null
    isOnline: boolean
    publicKey: string | null
  }
  unreadCount?: number
}

export default class ConversationService {
  constructor(
    private conversationRepository: ConversationRepository = new ConversationRepository(),
    private userRepository: UserRepository = new UserRepository()
  ) {}

  async findById(id: number): Promise<Conversation | null> {
    return this.conversationRepository.findById(id)
  }

  async findByIdWithParticipants(id: number): Promise<Conversation | null> {
    return this.conversationRepository.findByIdWithParticipants(id)
  }

  async getOrCreateConversation(currentUserId: number, otherUserEmail: string): Promise<Conversation> {
    // Find the other user
    const otherUser = await this.userRepository.findByEmail(otherUserEmail)
    if (!otherUser) {
      throw new Error('User not found')
    }

    if (otherUser.id === currentUserId) {
      throw new Error('Cannot start conversation with yourself')
    }

    return this.conversationRepository.findOrCreate(currentUserId, otherUser.id)
  }

  async getUserConversations(userId: number): Promise<ConversationWithDetails[]> {
    const conversations = await this.conversationRepository.getUserConversations(userId)

    return conversations.map((conv) => {
      const isParticipantOne = conv.participantOneId === userId
      const otherParticipant = isParticipantOne ? conv.participantTwo : conv.participantOne

      return {
        ...conv.serialize(),
        otherParticipant: {
          id: otherParticipant.id,
          email: otherParticipant.email,
          fullName: otherParticipant.fullName,
          isOnline: otherParticipant.isOnline,
          publicKey: otherParticipant.activeKey?.publicKey || null,
        },
      } as ConversationWithDetails
    })
  }

  async verifyParticipant(conversationId: number, userId: number): Promise<boolean> {
    const conversation = await this.conversationRepository.findById(conversationId)
    if (!conversation) {
      return false
    }
    return conversation.isParticipant(userId)
  }

  async getOtherParticipantId(conversationId: number, userId: number): Promise<number | null> {
    const conversation = await this.conversationRepository.findById(conversationId)
    if (!conversation) {
      return null
    }
    return conversation.getOtherParticipant(userId)
  }
}
