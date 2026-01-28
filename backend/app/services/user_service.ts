import User from '#models/user'
import UserRepository from '#repositories/user_repository'

export default class UserService {
  constructor(private userRepository: UserRepository = new UserRepository()) {}

  async findById(id: number): Promise<User | null> {
    return this.userRepository.findById(id)
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.userRepository.findByEmail(email)
  }

  async searchByEmail(query: string, currentUserId: number): Promise<User[]> {
    if (!query || query.length < 2) {
      return []
    }
    return this.userRepository.searchByEmail(query, currentUserId)
  }

  async getPublicKey(userId: number): Promise<string | null> {
    return this.userRepository.getPublicKey(userId)
  }

  async updatePublicKey(userId: number, publicKey: string): Promise<void> {
    await this.userRepository.updatePublicKey(userId, publicKey)
  }

  async setOnlineStatus(userId: number, isOnline: boolean): Promise<void> {
    await this.userRepository.updateOnlineStatus(userId, isOnline)
  }
}
