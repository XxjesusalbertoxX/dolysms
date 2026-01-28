import { DateTime } from 'luxon'
import { BaseModel, column, belongsTo, hasMany } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import User from './user.js'
import Message from './message.js'

export default class Conversation extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare participantOneId: number

  @column()
  declare participantTwoId: number

  @column.dateTime()
  declare lastMessageAt: DateTime | null

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime

  // Relationships
  @belongsTo(() => User, { foreignKey: 'participantOneId' })
  declare participantOne: BelongsTo<typeof User>

  @belongsTo(() => User, { foreignKey: 'participantTwoId' })
  declare participantTwo: BelongsTo<typeof User>

  @hasMany(() => Message)
  declare messages: HasMany<typeof Message>

  // Helper to get the other participant
  getOtherParticipant(currentUserId: number): number {
    return this.participantOneId === currentUserId
      ? this.participantTwoId
      : this.participantOneId
  }

  // Check if user is participant
  isParticipant(userId: number): boolean {
    return this.participantOneId === userId || this.participantTwoId === userId
  }
}
