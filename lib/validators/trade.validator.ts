import { z } from 'zod'

/**
 * Trade Side Enum
 */
export const TradeSideSchema = z.enum(['BUY', 'SELL'], {
  errorMap: () => ({ message: 'نوع معامله باید BUY یا SELL باشد' })
})

/**
 * Trade Status Enum
 */
export const TradeStatusSchema = z.enum(
  ['PENDING', 'EXECUTED', 'CANCELLED', 'FAILED', 'REJECTED', 'FILLED'],
  {
    errorMap: () => ({ message: 'وضعیت معامله نامعتبر است' })
  }
)

/**
 * Create Trade Schema
 */
export const CreateTradeSchema = z.object({
  side: TradeSideSchema,
  productId: z
    .string()
    .min(1, 'شناسه کالا الزامی است')
    .cuid('شناسه کالا نامعتبر است'),
  quantity: z
    .number({
      required_error: 'مقدار الزامی است',
      invalid_type_error: 'مقدار باید عدد باشد'
    })
    .positive('مقدار باید بیشتر از صفر باشد')
    .max(10000, 'مقدار نمی‌تواند بیشتر از 10000 باشد')
    .refine((val) => val > 0, 'مقدار باید بیشتر از صفر باشد'),
  clientPrice: z
    .number({
      invalid_type_error: 'قیمت باید عدد باشد'
    })
    .positive('قیمت باید بیشتر از صفر باشد')
    .optional(),
  note: z
    .string()
    .max(500, 'توضیحات نمی‌تواند بیشتر از 500 کاراکتر باشد')
    .optional(),
  // نحوه تسویه: نقدی (پیش‌فرض) یا اعتباری
  settlementMode: z.enum(['CASH', 'CREDIT']).optional()
})

export type CreateTradeInput = z.infer<typeof CreateTradeSchema>

/**
 * Update Trade Schema
 */
export const UpdateTradeSchema = z.object({
  status: TradeStatusSchema.optional(),
  note: z.string().max(500).optional()
})

export type UpdateTradeInput = z.infer<typeof UpdateTradeSchema>

/**
 * Trade Query Schema (for filtering)
 */
export const TradeQuerySchema = z.object({
  status: TradeStatusSchema.optional(),
  side: TradeSideSchema.optional(),
  productId: z.string().cuid().optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20)
})

export type TradeQueryInput = z.infer<typeof TradeQuerySchema>
