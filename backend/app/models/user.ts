import { DateTime } from 'luxon'
import hash from '@adonisjs/core/services/hash'
import { compose } from '@adonisjs/core/helpers'
import { BaseModel, column, hasMany, hasOne } from '@adonisjs/lucid/orm'
import { withAuthFinder } from '@adonisjs/auth/mixins/lucid'
import { DbAccessTokensProvider } from '@adonisjs/auth/access_tokens'
import type { HasMany, HasOne } from '@adonisjs/lucid/types/relations'
import UserKey from './user_key.js'
import Conversation from './conversation.js'
import Message from './message.js'

const AuthFinder = withAuthFinder(() => hash.use('scrypt'), {
  uids: ['email'],
  passwordColumnName: 'password',
})

export default class User extends compose(BaseModel, AuthFinder) {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare fullName: string | null

  @column()
  declare email: string

  @column({ serializeAs: null })
  declare password: string

  @column()
  declare avatarUrl: string | null

  @column.dateTime()
  declare lastSeenAt: DateTime | null

  @column()
  declare isOnline: boolean

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime | null

  // Relationships
  @hasOne(() => UserKey, {
    foreignKey: 'userId',
    onQuery: (query) => query.where('isActive', true),
  })
  declare activeKey: HasOne<typeof UserKey>

  @hasMany(() => UserKey, { foreignKey: 'userId' })
  declare keys: HasMany<typeof UserKey>

  @hasMany(() => Message, { foreignKey: 'senderId' })
  declare sentMessages: HasMany<typeof Message>

  static accessTokens = DbAccessTokensProvider.forModel(User)

  // Get all conversations for this user
  async getConversations() {
    return Conversation.query()
      .where('participantOneId', this.id)
      .orWhere('participantTwoId', this.id)
      .preload('participantOne')
      .preload('participantTwo')
      .orderBy('lastMessageAt', 'desc')
  }
}
