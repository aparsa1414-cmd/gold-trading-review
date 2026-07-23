import { z } from 'zod'

/**
 * Bulk Operation Schema
 * Validates bulk approve/reject operations for admin
 */
export const BulkOperationSchema = z
  .object({
    approveDeposits: z
      .array(z.string().cuid('شناسه واریز نامعتبر است'))
      .default([]),
    rejectDeposits: z
      .array(z.string().cuid('شناسه واریز نامعتبر است'))
      .default([]),
    approveWithdrawals: z
      .array(z.string().cuid('شناسه برداشت نامعتبر است'))
      .default([]),
    rejectWithdrawals: z
      .array(z.string().cuid('شناسه برداشت نامعتبر است'))
      .default([]),
    approveTransfers: z
      .array(z.string().cuid('شناسه حواله نامعتبر است'))
      .default([]),
    rejectTransfers: z
      .array(z.string().cuid('شناسه حواله نامعتبر است'))
      .default([]),
    approveTrades: z
      .array(z.string().cuid('شناسه معامله نامعتبر است'))
      .default([]),
    rejectTrades: z
      .array(z.string().cuid('شناسه معامله نامعتبر است'))
      .default([])
  })
  .refine(
    (data) => {
      // At least one array must have items
      const hasAnyOperation = Object.values(data).some(
        (arr) => Array.isArray(arr) && arr.length > 0
      )
      return hasAnyOperation
    },
    { message: 'حداقل یک عملیات باید انتخاب شود' }
  )

export type BulkOperationInput = z.infer<typeof BulkOperationSchema>

/**
 * Admin Request Mutation Schema
 * For PATCH /api/admin/requests/[id]
 */
export const AdminRequestMutationSchema = z.object({
  action: z.enum(['approve', 'reject'], {
    errorMap: () => ({ message: 'عملیات باید approve یا reject باشد' })
  }),
  type: z.enum(['DEPOSIT', 'WITHDRAWAL', 'TRANSFER', 'TRADE'], {
    errorMap: () => ({ message: 'نوع درخواست نامعتبر است' })
  })
})

export type AdminRequestMutationInput = z.infer<
  typeof AdminRequestMutationSchema
>

/**
 * Entity ID Schema (for route params)
 */
export const EntityIdSchema = z.string().cuid('شناسه نامعتبر است')
