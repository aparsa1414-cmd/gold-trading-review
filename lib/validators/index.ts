/**
 * Central export for all validators
 */
export * from './trade.validator'
export * from './user.validator'
export * from './deposit.validator'
export * from './withdrawal.validator'
export * from './transfer.validator'
export * from './admin.validator'

/**
 * Helper function to validate and parse request body
 */
import { z } from 'zod'
import { ValidationError } from '@/lib/error-handler'

export async function validateRequest<T extends z.ZodTypeAny>(
  schema: T,
  data: unknown
): Promise<z.infer<T>> {
  try {
    return await schema.parseAsync(data)
  } catch (error) {
    if (error instanceof z.ZodError) {
      throw new ValidationError('خطای اعتبارسنجی اطلاعات', error.errors)
    }
    throw error
  }
}

/**
 * Helper function to validate request body from Request object
 */
export async function validateRequestBody<T extends z.ZodTypeAny>(
  schema: T,
  request: Request
): Promise<z.infer<T>> {
  try {
    const body = await request.json()
    return await validateRequest(schema, body)
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new ValidationError('بدنه درخواست JSON نامعتبر است')
    }
    throw error
  }
}
