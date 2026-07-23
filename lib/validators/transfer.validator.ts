import { z } from 'zod'

/**
 * Transfer Status Enum
 */
export const TransferStatusSchema = z.enum(
  ['PENDING', 'COMPLETED', 'REJECTED'],
  {
    errorMap: () => ({ message: 'وضعیت حواله نامعتبر است' })
  }
)

/**
 * Create Transfer Schema
 */
export const CreateTransferSchema = z.object({
  toUserId: z
    .string()
    .min(1, 'شناسه گیرنده الزامی است')
    .cuid('شناسه گیرنده نامعتبر است'),
  amount: z
    .number({
      required_error: 'مبلغ الزامی است',
      invalid_type_error: 'مبلغ باید عدد باشد'
    })
    .positive('مبلغ باید بیشتر از صفر باشد')
    .max(1000000000, 'مبلغ نمی‌تواند بیشتر از 1,000,000,000 ریال باشد'),
  note: z
    .string()
    .max(500, 'توضیحات نمی‌تواند بیشتر از 500 کاراکتر باشد')
    .optional(),
  toPhone: z
    .string()
    .regex(/^09\d{9}$/, 'شماره تلفن نامعتبر است (فرمت: 09xxxxxxxxx)')
    .optional(),
  weightGram: z
    .number({
      invalid_type_error: 'وزن باید عدد باشد'
    })
    .positive('وزن باید بیشتر از صفر باشد')
    .max(10000, 'وزن نمی‌تواند بیشتر از 10000 گرم باشد')
    .optional(),
  desiredPrice: z
    .number({
      invalid_type_error: 'قیمت باید عدد باشد'
    })
    .positive('قیمت باید بیشتر از صفر باشد')
    .optional()
})

export type CreateTransferInput = z.infer<typeof CreateTransferSchema>

/**
 * Transfer Query Schema (for GET requests)
 */
export const TransferQuerySchema = z.object({
  status: TransferStatusSchema.optional()
})

export type TransferQueryInput = z.infer<typeof TransferQuerySchema>
