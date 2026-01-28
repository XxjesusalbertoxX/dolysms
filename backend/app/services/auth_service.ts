import User from '#models/user'
import UserRepository, { type CreateUserData } from '#repositories/user_repository'
import { errors as authErrors } from '@adonisjs/auth'

export default class AuthService {
  constructor(private userRepository: UserRepository = new UserRepository()) {}

  async register(data: CreateUserData): Promise<{ user: User; token: string }> {
    // Check if user already exists
    const existingUser = await this.userRepository.findByEmail(data.email)
    if (existingUser) {
      throw new Error('Email already registered')
    }

    // Create user with public key
    const user = await this.userRepository.create(data)

    // Generate access token
    const token = await User.accessTokens.create(user, ['*'], {
      name: 'auth_token',
      expiresIn: '30 days',
    })

    return {
      user,
      token: token.value!.release(),
    }
  }

  async login(email: string, password: string): Promise<{ user: User; token: string }> {
    try {
      // Verify credentials using AuthFinder
      const user = await User.verifyCredentials(email, password)

      // Update online status
      await this.userRepository.updateOnlineStatus(user.id, true)

      // Generate access token
      const token = await User.accessTokens.create(user, ['*'], {
        name: 'auth_token',
        expiresIn: '30 days',
      })

      return {
        user,
        token: token.value!.release(),
      }
    } catch (error) {
      if (error instanceof authErrors.E_INVALID_CREDENTIALS) {
        throw new Error('Invalid email or password')
      }
      throw error
    }
  }

  async logout(user: User, tokenId?: number): Promise<void> {
    // Update online status
    await this.userRepository.updateOnlineStatus(user.id, false)

    // Revoke current token or all tokens
    if (tokenId) {
      await User.accessTokens.delete(user, tokenId)
    } else {
      // Revoke all tokens
      const tokens = await User.accessTokens.all(user)
      for (const token of tokens) {
        await User.accessTokens.delete(user, token.identifier)
      }
    }
  }

  async getCurrentUser(user: User): Promise<User> {
    // Load active key
    await user.load('activeKey')
    return user
  }
}
