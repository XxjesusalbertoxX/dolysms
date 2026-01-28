import type { HttpContext } from '@adonisjs/core/http'
import ConversationService from '#services/conversation_service'
import { createConversationValidator } from '#validators/conversation_validator'

export default class ConversationsController {
  private conversationService: ConversationService

  constructor() {
    this.conversationService = new ConversationService()
  }

  /**
   * GET /conversations
   * Get all conversations for current user
   */
  async index({ auth, response }: HttpContext) {
    const conversations = await this.conversationService.getUserConversations(auth.user!.id)

    return response.json({
      success: true,
      data: conversations,
    })
  }

  /**
   * POST /conversations
   * Create or get existing conversation with another user
   */
  async store({ request, auth, response }: HttpContext) {
    try {
      const { email } = await request.validateUsing(createConversationValidator)
      const conversation = await this.conversationService.getOrCreateConversation(
        auth.user!.id,
        email
      )

      // Load participants
      await conversation.load('participantOne', (query) => query.preload('activeKey'))
      await conversation.load('participantTwo', (query) => query.preload('activeKey'))

      const isParticipantOne = conversation.participantOneId === auth.user!.id
      const otherParticipant = isParticipantOne
        ? conversation.participantTwo
        : conversation.participantOne

      return response.status(201).json({
        success: true,
        data: {
          id: conversation.id,
          otherParticipant: {
            id: otherParticipant.id,
            email: otherParticipant.email,
            fullName: otherParticipant.fullName,
            isOnline: otherParticipant.isOnline,
            publicKey: otherParticipant.activeKey?.publicKey || null,
          },
          createdAt: conversation.createdAt,
          lastMessageAt: conversation.lastMessageAt,
        },
      })
    } catch (error) {
      if (error.message === 'User not found') {
        return response.status(404).json({
          success: false,
          error: 'User not found',
        })
      }
      if (error.message === 'Cannot start conversation with yourself') {
        return response.status(400).json({
          success: false,
          error: 'Cannot start conversation with yourself',
        })
      }
      throw error
    }
  }

  /**
   * GET /conversations/:id
   * Get a specific conversation
   */
  async show({ params, auth, response }: HttpContext) {
    const conversation = await this.conversationService.findByIdWithParticipants(params.id)

    if (!conversation) {
      return response.status(404).json({
        success: false,
        error: 'Conversation not found',
      })
    }

    // Verify user is participant
    if (!conversation.isParticipant(auth.user!.id)) {
      return response.status(403).json({
        success: false,
        error: 'Not authorized to view this conversation',
      })
    }

    const isParticipantOne = conversation.participantOneId === auth.user!.id
    const otherParticipant = isParticipantOne
      ? conversation.participantTwo
      : conversation.participantOne

    return response.json({
      success: true,
      data: {
        id: conversation.id,
        otherParticipant: {
          id: otherParticipant.id,
          email: otherParticipant.email,
          fullName: otherParticipant.fullName,
          isOnline: otherParticipant.isOnline,
          publicKey: otherParticipant.activeKey?.publicKey || null,
        },
        createdAt: conversation.createdAt,
        lastMessageAt: conversation.lastMessageAt,
      },
    })
  }
}
