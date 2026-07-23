/**
 * Financial Action Audit Trail Helper
 * Logs financial operations with balance snapshots for dispute resolution
 */

import { logActivity } from './activity'
import { getCashBalance, getAllAssetBalances } from './finance'
import { logInfo, logError, getRequestId } from './logging'
import type { NextRequest } from 'next/server'

interface FinancialActionParams {
  action:
    | 'TRADE_CREATE'
    | 'TRADE_APPROVE'
    | 'TRADE_REJECT'
    | 'DEPOSIT_CREATE'
    | 'DEPOSIT_APPROVE'
    | 'DEPOSIT_REJECT'
    | 'WITHDRAWAL_CREATE'
    | 'WITHDRAWAL_APPROVE'
    | 'WITHDRAWAL_REJECT'
    | 'TRANSFER_CREATE'
    | 'TRANSFER_APPROVE'
    | 'TRANSFER_REJECT'
  userId: string
  adminId?: string
  entity: string
  entityId: string
  amount?: number
  currency?: string
  productSymbol?: string
  quantity?: number
  price?: number
  status: 'SUCCESS' | 'FAILED' | 'PENDING'
  error?: Error
  balanceBefore?: { cash: number; assets: Record<string, number> }
  balanceAfter?: { cash: number; assets: Record<string, number> }
  req?: NextRequest | Request
  meta?: Record<string, any>
}

export async function logFinancialAction(
  params: FinancialActionParams
): Promise<void> {
  const {
    action,
    userId,
    adminId,
    entity,
    entityId,
    amount,
    currency = 'IRR',
    productSymbol,
    quantity,
    price,
    status,
    error,
    balanceBefore,
    balanceAfter,
    req,
    meta
  } = params

  const requestId = req ? getRequestId(req) : undefined

  // Capture balance snapshots if this is a financial operation that changes balances
  const needsBalanceSnapshot = [
    'TRADE_APPROVE',
    'DEPOSIT_APPROVE',
    'WITHDRAWAL_APPROVE',
    'TRANSFER_APPROVE'
  ].includes(action)

  let beforeSnapshot = balanceBefore
  let afterSnapshot = balanceAfter

  // Capture before snapshot if needed and not provided
  if (needsBalanceSnapshot && !beforeSnapshot && status === 'SUCCESS') {
    try {
      beforeSnapshot = {
        cash: await getCashBalance(userId),
        assets: await getAllAssetBalances(
          userId,
          productSymbol ? [productSymbol] : []
        )
      }
    } catch (err) {
      logError(
        'Failed to capture balance snapshot (before)',
        {
          action,
          userId,
          requestId
        },
        { error: err }
      )
    }
  }

  // Capture after snapshot if needed and not provided
  if (
    needsBalanceSnapshot &&
    !afterSnapshot &&
    status === 'SUCCESS' &&
    beforeSnapshot
  ) {
    try {
      afterSnapshot = {
        cash: await getCashBalance(userId),
        assets: await getAllAssetBalances(
          userId,
          productSymbol ? [productSymbol] : []
        )
      }
    } catch (err) {
      logError(
        'Failed to capture balance snapshot (after)',
        {
          action,
          userId,
          requestId
        },
        { error: err }
      )
    }
  }

  // Prepare audit metadata
  const auditMeta = {
    amount,
    currency,
    productSymbol,
    quantity,
    price,
    status,
    balanceBefore: beforeSnapshot,
    balanceAfter: afterSnapshot,
    error: error
      ? {
          message: error.message,
          name: error.name,
          stack:
            process.env.NODE_ENV === 'development' ? error.stack : undefined
        }
      : undefined,
    requestId,
    ...meta
  }

  // Log to Activity table (existing hash chain)
  try {
    await logActivity({
      action,
      actorUserId: userId,
      actorAdminId: adminId,
      entity,
      entityId,
      meta: auditMeta,
      req
    })
  } catch (err) {
    logError(
      'Failed to log activity',
      {
        action,
        userId,
        requestId
      },
      { error: err }
    )
  }

  // Log to structured logger
  if (status === 'FAILED' || error) {
    logError(
      'Financial action failed',
      {
        action,
        userId,
        adminId,
        requestId
      },
      {
        entityId,
        ...auditMeta,
        amount,
        error: error?.message
      }
    )
  } else {
    logInfo(
      'Financial action completed',
      {
        action,
        userId,
        adminId,
        requestId
      },
      {
        entityId,
        ...auditMeta,
        amount
      }
    )
  }
}
