import Message, { type MessageStatus } from '#models/message'
import { DateTime } from 'luxon'

export interface CreateMessageData {
  conversationId: number
  senderId: number
  encryptedContent: string
  encryptedKey: string
  iv: string
}

export default class MessageRepository {
  async findById(id: number): Promise<Message | null> {
    return Message.find(id)
  }

  async findByIdWithRelations(id: number): Promise<Message | null> {
    return Message.query().where('id', id).preload('sender').preload('conversation').first()
  }

  async create(data: CreateMessageData): Promise<Message> {
    return Message.create({
      conversationId: data.conversationId,
      senderId: data.senderId,
      encryptedContent: data.encryptedContent,
      encryptedKey: data.encryptedKey,
      iv: data.iv,
      status: 'sent',
    })
  }

  async getConversationMessages(
    conversationId: number,
    limit: number = 50,
    beforeId?: number
  ): Promise<Message[]> {
    const query = Message.query()
      .where('conversationId', conversationId)
      .preload('sender')
      .orderBy('createdAt', 'desc')
      .limit(limit)

    if (beforeId) {
      query.where('id', '<', beforeId)
    }

    const messages = await query
    return messages.reverse() // Return in chronological order
  }

  async updateStatus(messageId: number, status: MessageStatus): Promise<Message | null> {
    const message = await Message.find(messageId)
    if (!message) return null

    message.status = status

    if (status === 'delivered' && !message.deliveredAt) {
      message.deliveredAt = DateTime.now()
    }

    if (status === 'read' && !message.readAt) {
      message.readAt = DateTime.now()
      if (!message.deliveredAt) {
        message.deliveredAt = DateTime.now()
      }
    }

    await message.save()
    return message
  }

  async markConversationAsDelivered(conversationId: number, recipientId: number): Promise<number[]> {
    const messages = await Message.query()
      .where('conversationId', conversationId)
      .whereNot('senderId', recipientId)
      .where('status', 'sent')

    const updatedIds: number[] = []

    for (const message of messages) {
      message.status = 'delivered'
      message.deliveredAt = DateTime.now()
      await message.save()
      updatedIds.push(message.id)
    }

    return updatedIds
  }

  async markConversationAsRead(conversationId: number, recipientId: number): Promise<number[]> {
    const messages = await Message.query()
      .where('conversationId', conversationId)
      .whereNot('senderId', recipientId)
      .whereNot('status', 'read')

    const updatedIds: number[] = []
    const now = DateTime.now()

    for (const message of messages) {
      message.status = 'read'
      message.readAt = now
      if (!message.deliveredAt) {
        message.deliveredAt = now
      }
      await message.save()
      updatedIds.push(message.id)
    }

    return updatedIds
  }

  async getUnreadCount(conversationId: number, userId: number): Promise<number> {
    const result = await Message.query()
      .where('conversationId', conversationId)
      .whereNot('senderId', userId)
      .whereNot('status', 'read')
      .count('* as total')

    return Number(result[0].$extras.total) || 0
  }
}
