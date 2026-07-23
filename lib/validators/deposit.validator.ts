import { z } from 'zod'

/**
 * Deposit Status Enum
 */
export const DepositStatusSchema = z.enum(
  ['PENDING', 'CONFIRMED', 'REJECTED'],
  {
    errorMap: () => ({ message: 'وضعیت واریز نامعتبر است' })
  }
)

/**
 * Create Deposit Schema
 */
export const CreateDepositSchema = z.object({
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
  reference: z.string().max(100).optional()
})

export type CreateDepositInput = z.infer<typeof CreateDepositSchema>

/**
 * Update Deposit Schema
 */
export const UpdateDepositSchema = z.object({
  status: DepositStatusSchema,
  description: z.string().max(500).optional()
})

export type UpdateDepositInput = z.infer<typeof UpdateDepositSchema>

/**
 * Deposit Query Schema (for GET requests)
 */
export const DepositQuerySchema = z.object({
  status: DepositStatusSchema.optional()
})

export type DepositQueryInput = z.infer<typeof DepositQuerySchema>
