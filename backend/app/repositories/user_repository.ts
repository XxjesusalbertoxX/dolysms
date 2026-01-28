import User from '#models/user'
import UserKey from '#models/user_key'

export interface CreateUserData {
  email: string
  password: string
  fullName?: string
  publicKey: string
}

export default class UserRepository {
  async findById(id: number): Promise<User | null> {
    return User.find(id)
  }

  async findByEmail(email: string): Promise<User | null> {
    return User.findBy('email', email)
  }

  async findByEmailWithKey(email: string): Promise<User | null> {
    return User.query().where('email', email).preload('activeKey').first()
  }

  async create(data: CreateUserData): Promise<User> {
    const user = await User.create({
      email: data.email,
      password: data.password,
      fullName: data.fullName || null,
      isOnline: false,
    })

    // Create the user's public key
    await UserKey.create({
      userId: user.id,
      publicKey: data.publicKey,
      keyVersion: 1,
      isActive: true,
    })

    return user
  }

  async updateOnlineStatus(userId: number, isOnline: boolean): Promise<void> {
    await User.query().where('id', userId).update({
      isOnline,
      lastSeenAt: isOnline ? null : new Date(),
    })
  }

  async searchByEmail(query: string, excludeUserId: number): Promise<User[]> {
    return User.query()
      .where('email', 'ilike', `%${query}%`)
      .andWhereNot('id', excludeUserId)
      .preload('activeKey')
      .limit(10)
  }

  async getPublicKey(userId: number): Promise<string | null> {
    const key = await UserKey.query()
      .where('userId', userId)
      .where('isActive', true)
      .first()

    return key?.publicKey || null
  }

  async updatePublicKey(userId: number, publicKey: string): Promise<UserKey> {
    // Deactivate old keys
    await UserKey.query().where('userId', userId).update({ isActive: false })

    // Get latest version
    const latestKey = await UserKey.query()
      .where('userId', userId)
      .orderBy('keyVersion', 'desc')
      .first()

    const newVersion = (latestKey?.keyVersion || 0) + 1

    // Create new active key
    return UserKey.create({
      userId,
      publicKey,
      keyVersion: newVersion,
      isActive: true,
    })
  }
}
