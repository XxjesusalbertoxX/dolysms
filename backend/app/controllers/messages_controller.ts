import type { HttpContext } from '@adonisjs/core/http'
import MessageService from '#services/message_service'
import { sendMessageValidator, getMessagesValidator } from '#validators/message_validator'

export default class MessagesController {
  private messageService: MessageService

  constructor() {
    this.messageService = new MessageService()
  }

  /**
   * GET /conversations/:conversationId/messages
   * Get messages for a conversation
   */
  async index({ params, request, auth, response }: HttpContext) {
    try {
      const { limit, beforeId } = await request.validateUsing(getMessagesValidator, {
        data: {
          conversationId: Number(params.conversationId),
          ...request.qs(),
        },
      })

      const messages = await this.messageService.getConversationMessages(
        Number(params.conversationId),
        auth.user!.id,
        limit || 50,
        beforeId
      )

      return response.json({
        success: true,
        data: messages.map((msg) => ({
          id: msg.id,
          conversationId: msg.conversationId,
          senderId: msg.senderId,
          encryptedContent: msg.encryptedContent,
          encryptedKey: msg.encryptedKey,
          iv: msg.iv,
          status: msg.status,
          createdAt: msg.createdAt,
          deliveredAt: msg.deliveredAt,
          readAt: msg.readAt,
        })),
      })
    } catch (error) {
      if (error.message === 'Not authorized to view this conversation') {
        return response.status(403).json({
          success: false,
          error: 'Not authorized to view this conversation',
        })
      }
      throw error
    }
  }

  /**
   * POST /messages
   * Send a new encrypted message (mainly used via Socket, but also available via REST)
   */
  async store({ request, auth, response }: HttpContext) {
    try {
      const data = await request.validateUsing(sendMessageValidator)

      const message = await this.messageService.createMessage({
        conversationId: data.conversationId,
        senderId: auth.user!.id,
        encryptedContent: data.encryptedContent,
        encryptedKey: data.encryptedKey,
        iv: data.iv,
      })

      return response.status(201).json({
        success: true,
        data: {
          id: message.id,
          conversationId: message.conversationId,
          senderId: message.senderId,
          status: message.status,
          createdAt: message.createdAt,
        },
      })
    } catch (error) {
      if (error.message === 'Not authorized to send messages in this conversation') {
        return response.status(403).json({
          success: false,
          error: 'Not authorized to send messages in this conversation',
        })
      }
      throw error
    }
  }

  /**
   * PATCH /conversations/:conversationId/messages/read
   * Mark all messages in conversation as read
   */
  async markAsRead({ params, auth, response }: HttpContext) {
    try {
      const updatedIds = await this.messageService.markConversationAsRead(
        Number(params.conversationId),
        auth.user!.id
      )

      return response.json({
        success: true,
        data: { updatedMessageIds: updatedIds },
      })
    } catch (error) {
      if (error.message === 'Not authorized') {
        return response.status(403).json({
          success: false,
          error: 'Not authorized',
        })
      }
      throw error
    }
  }
}
