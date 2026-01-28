import vine from '@vinejs/vine'

export const createConversationValidator = vine.compile(
  vine.object({
    email: vine.string().email().normalizeEmail(),
  })
)

export const searchUsersValidator = vine.compile(
  vine.object({
    query: vine.string().minLength(2).maxLength(254),
  })
)
