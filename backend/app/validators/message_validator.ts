import vine from '@vinejs/vine'

export const sendMessageValidator = vine.compile(
  vine.object({
    conversationId: vine.number().positive(),
    encryptedContent: vine.string().minLength(1),
    encryptedKey: vine.string().minLength(1),
    iv: vine.string().minLength(1),
  })
)

export const getMessagesValidator = vine.compile(
  vine.object({
    conversationId: vine.number().positive(),
    limit: vine.number().positive().max(100).optional(),
    beforeId: vine.number().positive().optional(),
  })
)

export const updateStatusValidator = vine.compile(
  vine.object({
    messageId: vine.number().positive(),
    status: vine.enum(['delivered', 'read'] as const),
  })
)
