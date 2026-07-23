import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireRole } from '@/lib/authz'
import {
  approveDepositAtomically,
  approveWithdrawalAtomically,
  approveTransferAtomically,
  approveTradeAtomically
} from '@/lib/finance'
import { withErrorHandler } from '@/lib/error-handler'
import { logInfo, logError, getRequestId } from '@/lib/logging'
import { logFinancialAction } from '@/lib/audit'
import { auth } from '@/auth'
import { isDateLocked } from '@/lib/reconciliation'
import { broadcastToCustomer } from '@/lib/broadcasters/customer-events'
import { z } from 'zod'
import { initZodFa } from '@/lib/zod-fa'
import { checkAdminRateLimit } from '@/lib/admin-rate-limit'
initZodFa()

const BulkOperationSchema = z.object({
  approveDeposits: z.array(z.string().min(1)).max(100).optional().default([]),
  rejectDeposits: z.array(z.string().min(1)).max(100).optional().default([]),
  approveWithdrawals: z.array(z.string().min(1)).max(100).optional().default([]),
  rejectWithdrawals: z.array(z.string().min(1)).max(100).optional().default([]),
  approveTransfers: z.array(z.string().min(1)).max(100).optional().default([]),
  rejectTransfers: z.array(z.string().min(1)).max(100).optional().default([]),
  approveTrades: z.array(z.string().min(1)).max(100).optional().default([]),
  rejectTrades: z.array(z.string().min(1)).max(100).optional().default([]),
}).strict()

export const runtime = 'nodejs'

export const POST = withErrorHandler(async (req: Request) => {
  const session = await auth()
  const requestId = getRequestId(req)

  try {
    await requireRole(['SUPER_ADMIN', 'ADMIN', 'FINANCE'])
  } catch (error) {
    logError(
      'Unauthorized bulk operation attempt',
      { requestId, action: 'bulk_operation' },
      { error }
    )
    throw error
  }

  const adminId = session?.user?.id
  if (!adminId) {
    return NextResponse.json(
      { ok: false, error: 'unauthorized' },
      { status: 401 }
    )
  }

  await checkAdminRateLimit('FINANCIAL_CRITICAL', req, adminId)

  logInfo('Bulk operation started', {
    adminId,
    requestId,
    action: 'bulk_operation'
  })

  const raw = await req.json().catch(() => ({}))
  const parsed = BulkOperationSchema.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: 'validation_error', details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    )
  }
  const {
    approveDeposits = [],
    rejectDeposits = [],
    approveWithdrawals = [],
    rejectWithdrawals = [],
    approveTransfers = [],
    rejectTransfers = [],
    approveTrades = [],
    rejectTrades = []
  } = parsed.data

  // ✅ FIXED: Use atomic approval function for deposits (same pattern as trades)
  const depositApprovalResults = {
    succeeded: [] as string[],
    failed: [] as Array<{ id: string; error: string; code?: string }>
  }

  for (const id of approveDeposits) {
    try {
      // Check if period is locked (reconciliation) - same check as single approval
      const existingDeposit = await prisma.deposit.findUnique({
        where: { id }
      })

      if (!existingDeposit) {
        depositApprovalResults.failed.push({
          id,
          error: 'Deposit not found',
          code: 'INSUFFICIENT_DATA'
        })
        logError(
          'Deposit not found in bulk approval',
          { adminId, requestId, action: 'bulk_deposit_approve' },
          { depositId: id }
        )
        continue
      }

      if (await isDateLocked(existingDeposit.createdAt)) {
        depositApprovalResults.failed.push({
          id,
          error: 'Period is locked',
          code: 'PERIOD_LOCKED'
        })
        logError(
          'Deposit period locked in bulk approval',
          { adminId, requestId, action: 'bulk_deposit_approve' },
          { depositId: id }
        )
        continue
      }

      // ✅ CRITICAL: Use atomic approval function (same as single approval)
      const approvalResult = await approveDepositAtomically(id, adminId, req)

      if (!approvalResult.success) {
        depositApprovalResults.failed.push({
          id,
          error: approvalResult.error,
          code: approvalResult.code
        })
        logError(
          'Deposit approval failed in bulk operation',
          { adminId, requestId, action: 'bulk_deposit_approve' },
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

      // Success
      depositApprovalResults.succeeded.push(id)
    } catch (error) {
      // Unexpected error - log but don't abort other approvals
      depositApprovalResults.failed.push({
        id,
        error: error instanceof Error ? error.message : String(error)
      })
      logError(
        'Unexpected error in bulk deposit approval',
        { adminId, requestId, action: 'bulk_deposit_approve' },
        {
          depositId: id,
          error: error instanceof Error ? error.message : String(error)
        }
      )
    }
  }
  for (const id of rejectDeposits) {
    try {
      const dep = await prisma.deposit.findUnique({ where: { id } })
      if (dep) {
        await prisma.deposit.update({
          where: { id },
          data: { status: 'REJECTED' }
        })

        // Real-time: notify customer dashboard
        broadcastToCustomer(dep.userId, {
          type: 'REQUEST_REJECTED',
          requestId: dep.id,
          requestType: 'DEPOSIT',
          timestamp: Date.now()
        })

        await logFinancialAction({
          action: 'DEPOSIT_REJECT',
          userId: dep.userId,
          adminId,
          entity: 'Deposit',
          entityId: dep.id,
          amount: Number(dep.amount),
          status: 'SUCCESS',
          req
        })
      }
    } catch (error) {
      logError(
        'Failed to reject deposit in bulk operation',
        { adminId, requestId, action: 'bulk_deposit_reject' },
        { depositId: id, error }
      )
    }
  }
  // ✅ FIXED: Use atomic approval function for withdrawals (same pattern as trades)
  const withdrawalApprovalResults = {
    succeeded: [] as string[],
    failed: [] as Array<{ id: string; error: string; code?: string }>
  }

  for (const id of approveWithdrawals) {
    try {
      // Check if period is locked (reconciliation) - same check as single approval
      const existingWithdrawal = await prisma.withdrawal.findUnique({
        where: { id }
      })

      if (!existingWithdrawal) {
        withdrawalApprovalResults.failed.push({
          id,
          error: 'Withdrawal not found',
          code: 'INSUFFICIENT_DATA'
        })
        logError(
          'Withdrawal not found in bulk approval',
          { adminId, requestId, action: 'bulk_withdrawal_approve' },
          { withdrawalId: id }
        )
        continue
      }

      if (await isDateLocked(existingWithdrawal.createdAt)) {
        withdrawalApprovalResults.failed.push({
          id,
          error: 'Period is locked',
          code: 'PERIOD_LOCKED'
        })
        logError(
          'Withdrawal period locked in bulk approval',
          { adminId, requestId, action: 'bulk_withdrawal_approve' },
          { withdrawalId: id }
        )
        continue
      }

      // ✅ CRITICAL: Use atomic approval function (same as single approval)
      const approvalResult = await approveWithdrawalAtomically(id, adminId, req)

      if (!approvalResult.success) {
        withdrawalApprovalResults.failed.push({
          id,
          error: approvalResult.error,
          code: approvalResult.code
        })
        logError(
          'Withdrawal approval failed in bulk operation',
          { adminId, requestId, action: 'bulk_withdrawal_approve' },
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

      // Success
      withdrawalApprovalResults.succeeded.push(id)
    } catch (error) {
      // Unexpected error - log but don't abort other approvals
      withdrawalApprovalResults.failed.push({
        id,
        error: error instanceof Error ? error.message : String(error)
      })
      logError(
        'Unexpected error in bulk withdrawal approval',
        { adminId, requestId, action: 'bulk_withdrawal_approve' },
        {
          withdrawalId: id,
          error: error instanceof Error ? error.message : String(error)
        }
      )
    }
  }
  for (const id of rejectWithdrawals) {
    try {
      const wd = await prisma.withdrawal.findUnique({ where: { id } })
      if (wd) {
        await prisma.withdrawal.update({
          where: { id },
          data: { status: 'REJECTED' }
        })

        // Real-time: notify customer dashboard
        broadcastToCustomer(wd.userId, {
          type: 'REQUEST_REJECTED',
          requestId: wd.id,
          requestType: 'WITHDRAWAL',
          timestamp: Date.now()
        })

        await logFinancialAction({
          action: 'WITHDRAWAL_REJECT',
          userId: wd.userId,
          adminId,
          entity: 'Withdrawal',
          entityId: wd.id,
          amount: Number(wd.amount),
          status: 'SUCCESS',
          req
        })
      }
    } catch (error) {
      logError(
        'Failed to reject withdrawal in bulk operation',
        { adminId, requestId, action: 'bulk_withdrawal_reject' },
        { withdrawalId: id, error }
      )
    }
  }
  // ✅ FIXED: Use atomic approval function for transfers (same pattern as trades)
  const transferApprovalResults = {
    succeeded: [] as string[],
    failed: [] as Array<{ id: string; error: string; code?: string }>
  }

  for (const id of approveTransfers) {
    try {
      // Check if period is locked (reconciliation) - same check as single approval
      const existingTransfer = await prisma.transfer.findUnique({
        where: { id }
      })

      if (!existingTransfer) {
        transferApprovalResults.failed.push({
          id,
          error: 'Transfer not found',
          code: 'INSUFFICIENT_DATA'
        })
        logError(
          'Transfer not found in bulk approval',
          { adminId, requestId, action: 'bulk_transfer_approve' },
          { transferId: id }
        )
        continue
      }

      if (await isDateLocked(existingTransfer.createdAt)) {
        transferApprovalResults.failed.push({
          id,
          error: 'Period is locked',
          code: 'PERIOD_LOCKED'
        })
        logError(
          'Transfer period locked in bulk approval',
          { adminId, requestId, action: 'bulk_transfer_approve' },
          { transferId: id }
        )
        continue
      }

      // ✅ CRITICAL: Use atomic approval function (same as single approval)
      const approvalResult = await approveTransferAtomically(id, adminId, req)

      if (!approvalResult.success) {
        transferApprovalResults.failed.push({
          id,
          error: approvalResult.error,
          code: approvalResult.code
        })
        logError(
          'Transfer approval failed in bulk operation',
          { adminId, requestId, action: 'bulk_transfer_approve' },
          {
            transferId: id,
            error: approvalResult.error,
            code: approvalResult.code
          }
        )
        continue
      }

      // Real-time: notify both parties (sender + recipient)
      broadcastToCustomer(approvalResult.transfer.fromUserId, {
        type: 'REQUEST_APPROVED',
        requestId: approvalResult.transfer.id,
        requestType: 'TRANSFER',
        timestamp: Date.now()
      })
      broadcastToCustomer(approvalResult.transfer.toUserId, {
        type: 'REQUEST_APPROVED',
        requestId: approvalResult.transfer.id,
        requestType: 'TRANSFER',
        timestamp: Date.now()
      })

      // Success
      transferApprovalResults.succeeded.push(id)
    } catch (error) {
      // Unexpected error - log but don't abort other approvals
      transferApprovalResults.failed.push({
        id,
        error: error instanceof Error ? error.message : String(error)
      })
      logError(
        'Unexpected error in bulk transfer approval',
        { adminId, requestId, action: 'bulk_transfer_approve' },
        {
          transferId: id,
          error: error instanceof Error ? error.message : String(error)
        }
      )
    }
  }
  for (const id of rejectTransfers) {
    try {
      const transfer = await prisma.transfer.update({
        where: { id },
        data: { status: 'REJECTED' },
        select: { id: true, fromUserId: true, toUserId: true }
      })

      // Real-time: notify both parties (sender + recipient)
      broadcastToCustomer(transfer.fromUserId, {
        type: 'REQUEST_REJECTED',
        requestId: transfer.id,
        requestType: 'TRANSFER',
        timestamp: Date.now()
      })
      broadcastToCustomer(transfer.toUserId, {
        type: 'REQUEST_REJECTED',
        requestId: transfer.id,
        requestType: 'TRANSFER',
        timestamp: Date.now()
      })
    } catch (error) {
      logError(
        'Failed to reject transfer in bulk operation',
        { adminId, requestId, action: 'bulk_transfer_reject' },
        { transferId: id, error }
      )
    }
  }
  // ✅ FIXED: Use atomic approval function for trades (same as single approval)
  const tradeApprovalResults = {
    succeeded: [] as string[],
    failed: [] as Array<{ id: string; error: string; code?: string }>
  }

  for (const id of approveTrades) {
    try {
      // Check if period is locked (reconciliation) - same check as single approval
      const existingTrade = await prisma.trade.findUnique({
        where: { id },
        include: { product: { select: { symbol: true } } }
      })

      if (!existingTrade) {
        tradeApprovalResults.failed.push({
          id,
          error: 'Trade not found',
          code: 'INSUFFICIENT_DATA'
        })
        logError(
          'Trade not found in bulk approval',
          { adminId, requestId, action: 'bulk_trade_approve' },
          { tradeId: id }
        )
        continue
      }

      if (await isDateLocked(existingTrade.createdAt)) {
        tradeApprovalResults.failed.push({
          id,
          error: 'Period is locked',
          code: 'PERIOD_LOCKED'
        })
        logError(
          'Trade period locked in bulk approval',
          { adminId, requestId, action: 'bulk_trade_approve' },
          { tradeId: id }
        )
        continue
      }

      // ✅ CRITICAL: Use atomic approval function (same as single approval)
      const approvalResult = await approveTradeAtomically(id, adminId, req)

      if (!approvalResult.success) {
        tradeApprovalResults.failed.push({
          id,
          error: approvalResult.error,
          code: approvalResult.code
        })
        logError(
          'Trade approval failed in bulk operation',
          { adminId, requestId, action: 'bulk_trade_approve' },
          {
            tradeId: id,
            error: approvalResult.error,
            code: approvalResult.code
          }
        )
        continue
      }

      // Real-time: notify customer dashboard
      broadcastToCustomer(approvalResult.trade.userId, {
        type: 'REQUEST_APPROVED',
        requestId: approvalResult.trade.id,
        requestType: 'TRADE',
        timestamp: Date.now()
      })

      // Success
      tradeApprovalResults.succeeded.push(id)
    } catch (error) {
      // Unexpected error - log but don't abort other approvals
      tradeApprovalResults.failed.push({
        id,
        error: error instanceof Error ? error.message : String(error)
      })
      logError(
        'Unexpected error in bulk trade approval',
        { adminId, requestId, action: 'bulk_trade_approve' },
        {
          tradeId: id,
          error: error instanceof Error ? error.message : String(error)
        }
      )
    }
  }
  for (const id of rejectTrades) {
    try {
      const trade = await prisma.trade.findUnique({ where: { id } })
      if (trade) {
        await prisma.trade.update({
          where: { id },
          data: { status: 'REJECTED' }
        })

        // Real-time: notify customer dashboard
        broadcastToCustomer(trade.userId, {
          type: 'REQUEST_REJECTED',
          requestId: trade.id,
          requestType: 'TRADE',
          timestamp: Date.now()
        })

        await logFinancialAction({
          action: 'TRADE_REJECT',
          userId: trade.userId,
          adminId,
          entity: 'Trade',
          entityId: trade.id,
          amount: Number(trade.price) * Number(trade.quantity),
          status: 'SUCCESS',
          req
        })
      }
    } catch (error) {
      logError(
        'Failed to reject trade in bulk operation',
        { adminId, requestId, action: 'bulk_trade_reject' },
        { tradeId: id, error }
      )
    }
  }

  logInfo(
    'Bulk operation completed',
    { adminId, requestId, action: 'bulk_operation' },
    {
      approved: {
        deposits: depositApprovalResults.succeeded.length,
        withdrawals: withdrawalApprovalResults.succeeded.length,
        trades: tradeApprovalResults.succeeded.length,
        transfers: transferApprovalResults.succeeded.length
      },
      rejected: {
        deposits: rejectDeposits.length,
        withdrawals: rejectWithdrawals.length,
        trades: rejectTrades.length,
        transfers: rejectTransfers.length
      },
      approvalFailures: {
        deposits: depositApprovalResults.failed.length,
        withdrawals: withdrawalApprovalResults.failed.length,
        trades: tradeApprovalResults.failed.length,
        transfers: transferApprovalResults.failed.length
      }
    }
  )

  return NextResponse.json({
    ok: true,
    results: {
      deposits: {
        succeeded: depositApprovalResults.succeeded.length,
        failed: depositApprovalResults.failed.length,
        failures: depositApprovalResults.failed
      },
      withdrawals: {
        succeeded: withdrawalApprovalResults.succeeded.length,
        failed: withdrawalApprovalResults.failed.length,
        failures: withdrawalApprovalResults.failed
      },
      transfers: {
        succeeded: transferApprovalResults.succeeded.length,
        failed: transferApprovalResults.failed.length,
        failures: transferApprovalResults.failed
      },
      trades: {
        succeeded: tradeApprovalResults.succeeded.length,
        failed: tradeApprovalResults.failed.length,
        failures: tradeApprovalResults.failed
      }
    }
  })
})
