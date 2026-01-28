/*
|--------------------------------------------------------------------------
| Routes file
|--------------------------------------------------------------------------
|
| The routes file is used for defining the HTTP routes.
|
*/

import router from '@adonisjs/core/services/router'
import { middleware } from '#start/kernel'

// Controllers
const AuthController = () => import('#controllers/auth_controller')
const UsersController = () => import('#controllers/users_controller')
const ConversationsController = () => import('#controllers/conversations_controller')
const MessagesController = () => import('#controllers/messages_controller')

// Health check
router.get('/', async () => {
  return { status: 'ok', app: 'DolySMS API', version: '1.0.0' }
})

router.get('/health', async () => {
  return { status: 'healthy', timestamp: new Date().toISOString() }
})

// Auth routes (public)
router
  .group(() => {
    router.post('/register', [AuthController, 'register'])
    router.post('/login', [AuthController, 'login'])
  })
  .prefix('/auth')

// Auth routes (protected)
router
  .group(() => {
    router.delete('/logout', [AuthController, 'logout'])
    router.get('/me', [AuthController, 'me'])
  })
  .prefix('/auth')
  .use(middleware.auth())

// Users routes (protected)
router
  .group(() => {
    router.get('/search', [UsersController, 'search'])
    router.get('/:id/public-key', [UsersController, 'getPublicKey'])
  })
  .prefix('/users')
  .use(middleware.auth())

// Conversations routes (protected)
router
  .group(() => {
    router.get('/', [ConversationsController, 'index'])
    router.post('/', [ConversationsController, 'store'])
    router.get('/:id', [ConversationsController, 'show'])
    router.get('/:conversationId/messages', [MessagesController, 'index'])
    router.patch('/:conversationId/messages/read', [MessagesController, 'markAsRead'])
  })
  .prefix('/conversations')
  .use(middleware.auth())

// Messages routes (protected)
router
  .group(() => {
    router.post('/', [MessagesController, 'store'])
  })
  .prefix('/messages')
  .use(middleware.auth())
