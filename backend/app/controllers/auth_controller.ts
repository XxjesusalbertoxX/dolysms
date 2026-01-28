import type { HttpContext } from '@adonisjs/core/http'
import AuthService from '#services/auth_service'
import { registerValidator, loginValidator } from '#validators/auth_validator'

export default class AuthController {
  private authService: AuthService

  constructor() {
    this.authService = new AuthService()
  }

  /**
   * POST /auth/register
   * Register a new user with email, password and RSA public key
   */
  async register({ request, response }: HttpContext) {
    try {
      const data = await request.validateUsing(registerValidator)
      const result = await this.authService.register(data)

      return response.status(201).json({
        success: true,
        data: {
          user: {
            id: result.user.id,
            email: result.user.email,
            fullName: result.user.fullName,
          },
          token: result.token,
        },
      })
    } catch (error) {
      if (error.message === 'Email already registered') {
        return response.status(409).json({
          success: false,
          error: 'Email already registered',
        })
      }
      throw error
    }
  }

  /**
   * POST /auth/login
   * Login with email and password
   */
  async login({ request, response }: HttpContext) {
    try {
      const { email, password } = await request.validateUsing(loginValidator)
      const result = await this.authService.login(email, password)

      return response.json({
        success: true,
        data: {
          user: {
            id: result.user.id,
            email: result.user.email,
            fullName: result.user.fullName,
          },
          token: result.token,
        },
      })
    } catch (error) {
      if (error.message === 'Invalid email or password') {
        return response.status(401).json({
          success: false,
          error: 'Invalid email or password',
        })
      }
      throw error
    }
  }

  /**
   * DELETE /auth/logout
   * Logout and invalidate token
   */
  async logout({ auth, response }: HttpContext) {
    const user = auth.user!
    await this.authService.logout(user)

    return response.json({
      success: true,
      message: 'Logged out successfully',
    })
  }

  /**
   * GET /auth/me
   * Get current authenticated user
   */
  async me({ auth, response }: HttpContext) {
    const user = await this.authService.getCurrentUser(auth.user!)

    return response.json({
      success: true,
      data: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        isOnline: user.isOnline,
        publicKey: user.activeKey?.publicKey || null,
        createdAt: user.createdAt,
      },
    })
  }
}
