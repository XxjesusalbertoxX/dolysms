import type { HttpContext } from '@adonisjs/core/http'
import UserService from '#services/user_service'
import { searchUsersValidator } from '#validators/conversation_validator'

export default class UsersController {
  private userService: UserService

  constructor() {
    this.userService = new UserService()
  }

  /**
   * GET /users/search?query=email
   * Search users by email
   */
  async search({ request, auth, response }: HttpContext) {
    const { query } = await request.validateUsing(searchUsersValidator)
    const users = await this.userService.searchByEmail(query, auth.user!.id)

    return response.json({
      success: true,
      data: users.map((user) => ({
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        isOnline: user.isOnline,
        publicKey: user.activeKey?.publicKey || null,
      })),
    })
  }

  /**
   * GET /users/:id/public-key
   * Get user's public key for encryption
   */
  async getPublicKey({ params, response }: HttpContext) {
    const publicKey = await this.userService.getPublicKey(params.id)

    if (!publicKey) {
      return response.status(404).json({
        success: false,
        error: 'User or public key not found',
      })
    }

    return response.json({
      success: true,
      data: { publicKey },
    })
  }
}
