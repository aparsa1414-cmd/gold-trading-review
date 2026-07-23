import { z } from 'zod'

/**
 * Withdrawal Status Enum
 */
export const WithdrawalStatusSchema = z.enum(
  ['PENDING', 'APPROVED', 'PAID', 'REJECTED'],
  {
    errorMap: () => ({ message: 'وضعیت برداشت نامعتبر است' })
  }
)

/**
 * Create Withdrawal Schema
 */
export const CreateWithdrawalSchema = z.object({
  amount: z
    .number({
      required_error: 'مبلغ الزامی است',
      invalid_type_error: 'مبلغ باید عدد باشد'
    })
    .positive('مبلغ باید بیشتر از صفر باشد')
    .max(1000000000, 'مبلغ نمی‌تواند بیشتر از ۱,۰۰۰,۰۰۰,۰۰۰ ریال (معادل ۱۰۰,۰۰۰,۰۰۰ تومان) باشد'),
  description: z
    .string()
    .max(500, 'توضیحات نمی‌تواند بیشتر از 500 کاراکتر باشد')
    .optional(),
  bankAccount: z
    .string()
    .min(10, 'شماره حساب بانکی الزامی است')
    .max(50)
    .optional()
})

export type CreateWithdrawalInput = z.infer<typeof CreateWithdrawalSchema>

/**
 * Update Withdrawal Schema
 */
export const UpdateWithdrawalSchema = z.object({
  status: WithdrawalStatusSchema,
  description: z.string().max(500).optional()
})

export type UpdateWithdrawalInput = z.infer<typeof UpdateWithdrawalSchema>

/**
 * Withdrawal Query Schema (for GET requests)
 */
export const WithdrawalQuerySchema = z.object({
  status: WithdrawalStatusSchema.optional()
})

export type WithdrawalQueryInput = z.infer<typeof WithdrawalQuerySchema>
