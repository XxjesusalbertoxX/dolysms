import Conversation from '#models/conversation'

export default class ConversationRepository {
  async findById(id: number): Promise<Conversation | null> {
    return Conversation.find(id)
  }

  async findByIdWithParticipants(id: number): Promise<Conversation | null> {
    return Conversation.query()
      .where('id', id)
      .preload('participantOne', (query) => query.preload('activeKey'))
      .preload('participantTwo', (query) => query.preload('activeKey'))
      .first()
  }

  async findByParticipants(userOneId: number, userTwoId: number): Promise<Conversation | null> {
    // Ensure consistent ordering (smaller ID first)
    const [firstId, secondId] =
      userOneId < userTwoId ? [userOneId, userTwoId] : [userTwoId, userOneId]

    return Conversation.query()
      .where('participantOneId', firstId)
      .where('participantTwoId', secondId)
      .first()
  }

  async create(userOneId: number, userTwoId: number): Promise<Conversation> {
    // Ensure consistent ordering (smaller ID first)
    const [firstId, secondId] =
      userOneId < userTwoId ? [userOneId, userTwoId] : [userTwoId, userOneId]

    return Conversation.create({
      participantOneId: firstId,
      participantTwoId: secondId,
    })
  }

  async findOrCreate(userOneId: number, userTwoId: number): Promise<Conversation> {
    const existing = await this.findByParticipants(userOneId, userTwoId)
    if (existing) {
      return existing
    }
    return this.create(userOneId, userTwoId)
  }

  async getUserConversations(userId: number): Promise<Conversation[]> {
    return Conversation.query()
      .where('participantOneId', userId)
      .orWhere('participantTwoId', userId)
      .preload('participantOne', (query) => query.preload('activeKey'))
      .preload('participantTwo', (query) => query.preload('activeKey'))
      .orderBy('lastMessageAt', 'desc')
  }

  async updateLastMessage(conversationId: number): Promise<void> {
    await Conversation.query().where('id', conversationId).update({
      lastMessageAt: new Date(),
    })
  }
}
