import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireRole } from '@/lib/authz'
import {
  approveDepositAtomically,
  approveWithdrawalAtomically
} from '@/lib/finance'
import { isDateLocked } from '@/lib/reconciliation'
import { auth } from '@/auth'
import { logError, getRequestId } from '@/lib/logging'
import { broadcastToCustomer } from '@/lib/broadcasters/customer-events'
import { handleAdminApiError } from '@/lib/admin-api-error'
import { z } from 'zod'
import { initZodFa } from '@/lib/zod-fa'
import { checkAdminRateLimit } from '@/lib/admin-rate-limit'
initZodFa()

const BulkApproveSchema = z.object({
  deposits: z.array(z.string().min(1)).max(100).optional().default([]),
  withdrawals: z.array(z.string().min(1)).max(100).optional().default([]),
}).strict()

export const runtime = 'nodejs'

export async function POST(req: Request) {
  const session = await auth()
  const requestId = getRequestId(req)

  try {
    await requireRole(['SUPER_ADMIN', 'ADMIN', 'FINANCE'])

  const adminId = session?.user?.id
  if (!adminId) {
    return NextResponse.json(
      { ok: false, error: 'unauthorized' },
      { status: 401 }
    )
  }

  await checkAdminRateLimit('FINANCIAL_CRITICAL', req, adminId)

  const raw = await req.json().catch(() => ({}))
  const parsed = BulkApproveSchema.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: 'validation_error', details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    )
  }
  const { deposits, withdrawals } = parsed.data

  const depositResults = {
    succeeded: [] as string[],
    failed: [] as Array<{ id: string; error: string; code?: string }>
  }

  const withdrawalResults = {
    succeeded: [] as string[],
    failed: [] as Array<{ id: string; error: string; code?: string }>
  }

  // ✅ FIXED: Use atomic approval function for deposits
  for (const id of deposits) {
    try {
      // Check if period is locked (reconciliation)
      const existingDeposit = await prisma.deposit.findUnique({
        where: { id }
      })

      if (!existingDeposit) {
        depositResults.failed.push({
          id,
          error: 'Deposit not found',
          code: 'INSUFFICIENT_DATA'
        })
        logError(
          'Deposit not found in quick bulk approve',
          { adminId, requestId, action: 'quick_bulk_deposit_approve' },
          { depositId: id }
        )
        continue
      }

      if (await isDateLocked(existingDeposit.createdAt)) {
        depositResults.failed.push({
          id,
          error: 'Period is locked',
          code: 'PERIOD_LOCKED'
        })
        logError(
          'Deposit period locked in quick bulk approve',
          { adminId, requestId, action: 'quick_bulk_deposit_approve' },
          { depositId: id }
        )
        continue
      }

      // ✅ CRITICAL: Use atomic approval function
      const approvalResult = await approveDepositAtomically(id, adminId, req)

      if (!approvalResult.success) {
        depositResults.failed.push({
          id,
          error: approvalResult.error,
          code: approvalResult.code
        })
        logError(
          'Deposit approval failed in quick bulk operation',
          { adminId, requestId, action: 'quick_bulk_deposit_approve' },
          {
            depositId: id,
            error: approvalResult.error,
            code: approvalResult.code
          }
        )
        continue
      }

      // Real-time: notify customer dashboard
      broadcastToCustomer(approvalResult.deposit.userId, {
        type: 'REQUEST_APPROVED',
        requestId: approvalResult.deposit.id,
        requestType: 'DEPOSIT',
        timestamp: Date.now()
      })

      depositResults.succeeded.push(id)
    } catch (error) {
      depositResults.failed.push({
        id,
        error: error instanceof Error ? error.message : String(error)
      })
      logError(
        'Unexpected error in quick bulk deposit approval',
        { adminId, requestId, action: 'quick_bulk_deposit_approve' },
        {
          depositId: id,
          error: error instanceof Error ? error.message : String(error)
        }
      )
    }
  }

  // ✅ FIXED: Use atomic approval function for withdrawals
  for (const id of withdrawals) {
    try {
      // Check if period is locked (reconciliation)
      const existingWithdrawal = await prisma.withdrawal.findUnique({
        where: { id }
      })

      if (!existingWithdrawal) {
        withdrawalResults.failed.push({
          id,
          error: 'Withdrawal not found',
          code: 'INSUFFICIENT_DATA'
        })
        logError(
          'Withdrawal not found in quick bulk approve',
          { adminId, requestId, action: 'quick_bulk_withdrawal_approve' },
          { withdrawalId: id }
        )
        continue
      }

      if (await isDateLocked(existingWithdrawal.createdAt)) {
        withdrawalResults.failed.push({
          id,
          error: 'Period is locked',
          code: 'PERIOD_LOCKED'
        })
        logError(
          'Withdrawal period locked in quick bulk approve',
          { adminId, requestId, action: 'quick_bulk_withdrawal_approve' },
          { withdrawalId: id }
        )
        continue
      }

      // ✅ CRITICAL: Use atomic approval function
      const approvalResult = await approveWithdrawalAtomically(id, adminId, req)

      if (!approvalResult.success) {
        withdrawalResults.failed.push({
          id,
          error: approvalResult.error,
          code: approvalResult.code
        })
        logError(
          'Withdrawal approval failed in quick bulk operation',
          { adminId, requestId, action: 'quick_bulk_withdrawal_approve' },
          {
            withdrawalId: id,
            error: approvalResult.error,
            code: approvalResult.code
          }
        )
        continue
      }

      // Real-time: notify customer dashboard
      broadcastToCustomer(approvalResult.withdrawal.userId, {
        type: 'REQUEST_APPROVED',
        requestId: approvalResult.withdrawal.id,
        requestType: 'WITHDRAWAL',
        timestamp: Date.now()
      })

      withdrawalResults.succeeded.push(id)
    } catch (error) {
      withdrawalResults.failed.push({
        id,
        error: error instanceof Error ? error.message : String(error)
      })
      logError(
        'Unexpected error in quick bulk withdrawal approval',
        { adminId, requestId, action: 'quick_bulk_withdrawal_approve' },
        {
          withdrawalId: id,
          error: error instanceof Error ? error.message : String(error)
        }
      )
    }
  }

  return NextResponse.json({
    ok: true,
    results: {
      deposits: {
        succeeded: depositResults.succeeded.length,
        failed: depositResults.failed.length,
        failures: depositResults.failed
      },
      withdrawals: {
        succeeded: withdrawalResults.succeeded.length,
        failed: withdrawalResults.failed.length,
        failures: withdrawalResults.failed
      }
    }
  })
  } catch (error) {
    return handleAdminApiError(error, 'Quick bulk approve error:')
  }
}
