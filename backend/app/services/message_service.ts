import Message, { type MessageStatus } from '#models/message'
import MessageRepository, { type CreateMessageData } from '#repositories/message_repository'
import ConversationRepository from '#repositories/conversation_repository'

export default class MessageService {
  constructor(
    private messageRepository: MessageRepository = new MessageRepository(),
    private conversationRepository: ConversationRepository = new ConversationRepository()
  ) {}

  async createMessage(data: CreateMessageData): Promise<Message> {
    // Verify conversation exists and update last message time
    const conversation = await this.conversationRepository.findById(data.conversationId)
    if (!conversation) {
      throw new Error('Conversation not found')
    }

    // Verify sender is participant
    if (!conversation.isParticipant(data.senderId)) {
      throw new Error('Not authorized to send messages in this conversation')
    }

    // Create message
    const message = await this.messageRepository.create(data)

    // Update conversation last message time (handled by trigger but also here for redundancy)
    await this.conversationRepository.updateLastMessage(data.conversationId)

    return message
  }

  async getConversationMessages(
    conversationId: number,
    userId: number,
    limit: number = 50,
    beforeId?: number
  ): Promise<Message[]> {
    // Verify user is participant
    const conversation = await this.conversationRepository.findById(conversationId)
    if (!conversation || !conversation.isParticipant(userId)) {
      throw new Error('Not authorized to view this conversation')
    }

    return this.messageRepository.getConversationMessages(conversationId, limit, beforeId)
  }

  async updateMessageStatus(
    messageId: number,
    status: MessageStatus,
    userId: number
  ): Promise<Message | null> {
    const message = await this.messageRepository.findByIdWithRelations(messageId)
    if (!message) {
      return null
    }

    // Only recipient can update status to delivered/read
    if (message.senderId === userId) {
      throw new Error('Sender cannot update message status')
    }

    // Verify user is participant
    if (!message.conversation.isParticipant(userId)) {
      throw new Error('Not authorized')
    }

    return this.messageRepository.updateStatus(messageId, status)
  }

  async markConversationAsDelivered(
    conversationId: number,
    recipientId: number
  ): Promise<number[]> {
    // Verify user is participant
    const conversation = await this.conversationRepository.findById(conversationId)
    if (!conversation || !conversation.isParticipant(recipientId)) {
      throw new Error('Not authorized')
    }

    return this.messageRepository.markConversationAsDelivered(conversationId, recipientId)
  }

  async markConversationAsRead(conversationId: number, recipientId: number): Promise<number[]> {
    // Verify user is participant
    const conversation = await this.conversationRepository.findById(conversationId)
    if (!conversation || !conversation.isParticipant(recipientId)) {
      throw new Error('Not authorized')
    }

    return this.messageRepository.markConversationAsRead(conversationId, recipientId)
  }

  async getUnreadCount(conversationId: number, userId: number): Promise<number> {
    return this.messageRepository.getUnreadCount(conversationId, userId)
  }
}
