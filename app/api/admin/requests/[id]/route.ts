import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireAdmin } from '@/lib/authz'
import {
  getCashBalance,
  getAllAssetBalances,
  approveDepositAtomically,
  approveWithdrawalAtomically,
  approveTransferAtomically,
  approveTradeAtomically
} from '@/lib/finance'
import { broadcastToCustomer } from '@/lib/broadcasters/customer-events'
import { z } from 'zod'
import { logActivity, maskSecrets } from '@/lib/activity-logger'
import { checkAdminRateLimit } from '@/lib/admin-rate-limit'
import { logInfo, logError, getRequestId } from '@/lib/logging'
import { logFinancialAction } from '@/lib/audit'
import { broadcastToAdmins } from '@/lib/broadcasters/admin-events'
import { getRequestExpiryConfig } from '@/lib/request-expiry'

export const runtime = 'nodejs'

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const resolvedParams = await params
  const requestId = getRequestId(req)

  try {
    var adminCtx = await requireAdmin()
  } catch (error) {
    logError(
      'Unauthorized admin request attempt',
      { requestId, action: 'admin_request_mutation' },
      { error }
    )
    const errorMessage = error instanceof Error ? error.message : String(error)
    if (errorMessage === 'FORBIDDEN') {
      return NextResponse.json({ ok: false, error: 'forbidden' }, { status: 403 })
    }
    return NextResponse.json({ ok: false, error: 'unauthorized' }, { status: 401 })
  }

  const adminId = (adminCtx as any)?.userId

  await checkAdminRateLimit('FINANCIAL_CRITICAL', req, adminId)

  try {
    const schema = z.object({
      action: z.enum(['approve', 'reject']),
      type: z.enum(['DEPOSIT', 'WITHDRAWAL', 'TRANSFER', 'TRADE'])
    })
    const parsed = schema.parse(await req.json())
    const { action, type } = parsed
    const { id: entityId } = resolvedParams

    logInfo(
      'Admin request mutation started',
      { adminId, requestId, action: 'admin_request_mutation' },
      { entityId, type, action }
    )

    let result: any
    let userPhone = ''
    let userName = ''
    let amount = 0
    let currency = 'IRR'
    let productName = ''
    let productAmount = 0
    let side: 'BUY' | 'SELL' | undefined

    switch (type) {
      // ─────────────────────────────────────────────────────────────────────
      case 'DEPOSIT': {
        const existing = await prisma.deposit.findUnique({ where: { id: entityId } })
        if (!existing) {
          return NextResponse.json({ ok: false, error: 'not_found' }, { status: 404 })
        }
        if (existing.status !== 'PENDING') throw new Error('ALREADY_PROCESSED')

        const beforeBalance = { cash: await getCashBalance(existing.userId), assets: {} }

        if (action === 'approve') {
          // ✅ Atomic: status update + transaction record in one DB transaction
          const atomicResult = await approveDepositAtomically(entityId, adminId, req)
          if (!atomicResult.success) throw new Error(atomicResult.error)
          result = atomicResult.deposit

          const afterBalance = { cash: await getCashBalance(existing.userId), assets: {} }
          await logFinancialAction({
            action: 'DEPOSIT_APPROVE',
            userId: existing.userId,
            adminId,
            entity: 'Deposit',
            entityId,
            amount: Number(existing.amount),
            currency: existing.currency,
            status: 'SUCCESS',
            balanceBefore: beforeBalance,
            balanceAfter: afterBalance,
            req
          })
        } else {
          result = await prisma.deposit.update({
            where: { id: entityId },
            data: { status: 'REJECTED', updatedAt: new Date() }
          })
          await logFinancialAction({
            action: 'DEPOSIT_REJECT',
            userId: existing.userId,
            adminId,
            entity: 'Deposit',
            entityId,
            amount: Number(existing.amount),
            currency: existing.currency,
            status: 'SUCCESS',
            req
          })
        }

        userPhone = existing.userId
        userName = 'کاربر'
        amount = Number(existing.amount)
        currency = existing.currency

        await prisma.resolutionNotification.upsert({
          where: { entityType_entityId: { entityType: 'DEPOSIT', entityId } },
          create: {
            entityType: 'DEPOSIT',
            entityId,
            userId: existing.userId,
            status: action === 'approve' ? 'CONFIRMED' : 'REJECTED',
            payload: { action, type: 'DEPOSIT' }
          },
          update: {
            status: action === 'approve' ? 'CONFIRMED' : 'REJECTED',
            seenAt: null,
            payload: { action, type: 'DEPOSIT' }
          }
        })

        broadcastToCustomer(existing.userId, {
          type: action === 'approve' ? 'REQUEST_APPROVED' : 'REQUEST_REJECTED',
          requestId: entityId,
          requestType: 'DEPOSIT',
          timestamp: Date.now()
        })
        break
      }

      // ─────────────────────────────────────────────────────────────────────
      case 'WITHDRAWAL': {
        const existing = await prisma.withdrawal.findUnique({ where: { id: entityId } })
        if (!existing) {
          return NextResponse.json({ ok: false, error: 'not_found' }, { status: 404 })
        }
        if (existing.status !== 'PENDING') throw new Error('ALREADY_PROCESSED')

        const beforeBalance = { cash: await getCashBalance(existing.userId), assets: {} }

        if (action === 'approve') {
          // ✅ Atomic: balance validation + status update + transaction record in one DB transaction
          const atomicResult = await approveWithdrawalAtomically(entityId, adminId, req)
          if (!atomicResult.success) throw new Error(atomicResult.error)
          result = atomicResult.withdrawal

          const afterBalance = { cash: await getCashBalance(existing.userId), assets: {} }
          await logFinancialAction({
            action: 'WITHDRAWAL_APPROVE',
            userId: existing.userId,
            adminId,
            entity: 'Withdrawal',
            entityId,
            amount: Number(existing.amount),
            currency: existing.currency,
            status: 'SUCCESS',
            balanceBefore: beforeBalance,
            balanceAfter: afterBalance,
            req
          })
        } else {
          result = await prisma.withdrawal.update({
            where: { id: entityId },
            data: { status: 'REJECTED', updatedAt: new Date() }
          })
          await logFinancialAction({
            action: 'WITHDRAWAL_REJECT',
            userId: existing.userId,
            adminId,
            entity: 'Withdrawal',
            entityId,
            amount: Number(existing.amount),
            currency: existing.currency,
            status: 'SUCCESS',
            req
          })
        }

        amount = Number(existing.amount)
        currency = existing.currency

        await prisma.resolutionNotification.upsert({
          where: { entityType_entityId: { entityType: 'WITHDRAWAL', entityId } },
          create: {
            entityType: 'WITHDRAWAL',
            entityId,
            userId: existing.userId,
            status: action === 'approve' ? 'APPROVED' : 'REJECTED',
            payload: { action, type: 'WITHDRAWAL' }
          },
          update: {
            status: action === 'approve' ? 'APPROVED' : 'REJECTED',
            seenAt: null,
            payload: { action, type: 'WITHDRAWAL' }
          }
        })

        broadcastToCustomer(existing.userId, {
          type: action === 'approve' ? 'REQUEST_APPROVED' : 'REQUEST_REJECTED',
          requestId: entityId,
          requestType: 'WITHDRAWAL',
          timestamp: Date.now()
        })
        break
      }

      // ─────────────────────────────────────────────────────────────────────
      case 'TRANSFER': {
        const existing = await prisma.transfer.findUnique({ where: { id: entityId } })
        if (!existing) {
          return NextResponse.json({ ok: false, error: 'not_found' }, { status: 404 })
        }
        if (existing.status === 'COMPLETED' || existing.status === 'REJECTED') {
          throw new Error('ALREADY_PROCESSED')
        }

        const beforeBalanceFrom = { cash: await getCashBalance(existing.fromUserId), assets: {} }
        const beforeBalanceTo = { cash: await getCashBalance(existing.toUserId), assets: {} }

        if (action === 'approve') {
          // ✅ Atomic: status update + two transaction records in one DB transaction
          const atomicResult = await approveTransferAtomically(entityId, adminId, req)
          if (!atomicResult.success) throw new Error(atomicResult.error)
          result = atomicResult.transfer

          const afterBalanceFrom = { cash: await getCashBalance(existing.fromUserId), assets: {} }
          const afterBalanceTo = { cash: await getCashBalance(existing.toUserId), assets: {} }
          await logFinancialAction({
            action: 'TRANSFER_APPROVE',
            userId: existing.fromUserId,
            adminId,
            entity: 'Transfer',
            entityId,
            amount: Number(existing.amount),
            currency: existing.currency,
            status: 'SUCCESS',
            balanceBefore: beforeBalanceFrom,
            balanceAfter: afterBalanceFrom,
            req,
            meta: {
              toUserId: existing.toUserId,
              toBalanceBefore: beforeBalanceTo,
              toBalanceAfter: afterBalanceTo
            }
          })
        } else {
          result = await prisma.transfer.update({
            where: { id: entityId },
            data: { status: 'REJECTED', updatedAt: new Date() }
          })
          await logFinancialAction({
            action: 'TRANSFER_REJECT',
            userId: existing.fromUserId,
            adminId,
            entity: 'Transfer',
            entityId,
            amount: Number(existing.amount),
            currency: existing.currency,
            status: 'SUCCESS',
            req
          })
        }

        amount = Number(existing.amount)
        currency = existing.currency

        await prisma.resolutionNotification.upsert({
          where: { entityType_entityId: { entityType: 'TRANSFER', entityId } },
          create: {
            entityType: 'TRANSFER',
            entityId,
            userId: existing.fromUserId,
            status: action === 'approve' ? 'COMPLETED' : 'REJECTED',
            payload: { action, type: 'TRANSFER' }
          },
          update: {
            status: action === 'approve' ? 'COMPLETED' : 'REJECTED',
            seenAt: null,
            payload: { action, type: 'TRANSFER' }
          }
        })

        broadcastToCustomer(existing.fromUserId, {
          type: action === 'approve' ? 'REQUEST_APPROVED' : 'REQUEST_REJECTED',
          requestId: entityId,
          requestType: 'TRANSFER',
          timestamp: Date.now()
        })
        broadcastToCustomer(existing.toUserId, {
          type: action === 'approve' ? 'REQUEST_APPROVED' : 'REQUEST_REJECTED',
          requestId: entityId,
          requestType: 'TRANSFER',
          timestamp: Date.now()
        })
        break
      }

      // ─────────────────────────────────────────────────────────────────────
      case 'TRADE': {
        try {
          const existingTrade = await prisma.trade.findUnique({
            where: { id: entityId },
            include: { product: true }
          })
          if (!existingTrade) throw new Error('Trade not found')

          // ⚠️ Expiry check MUST come before idempotency check (گاردریل مهم)
          const cfg = await getRequestExpiryConfig()
          if (
            existingTrade.createdAt &&
            Date.now() - existingTrade.createdAt.getTime() > cfg.tradeExpiryMinutes * 60000
          ) {
            return NextResponse.json(
              { ok: false, error: 'expired', message: 'request_expired' },
              { status: 410 }
            )
          }

          // Idempotency check (after expiry)
          if (existingTrade.status !== 'PENDING') throw new Error('ALREADY_PROCESSED')

          const beforeBalance = {
            cash: await getCashBalance(existingTrade.userId),
            assets: await getAllAssetBalances(existingTrade.userId, [existingTrade.product.symbol])
          }

          if (action === 'approve') {
            // ✅ Atomic: status update + transaction record in one DB transaction
            const atomicResult = await approveTradeAtomically(entityId, adminId, req)
            if (!atomicResult.success) throw new Error(atomicResult.error)
            result = atomicResult.trade
          } else {
            // Reject: simple status update + resolution notification in one transaction
            result = await prisma.$transaction(async (tx) => {
              const updatedTrade = await tx.trade.update({
                where: { id: entityId },
                data: { status: 'REJECTED', updatedAt: new Date() }
              })
              await tx.resolutionNotification.upsert({
                where: { entityType_entityId: { entityType: 'TRADE', entityId } },
                create: {
                  entityType: 'TRADE',
                  entityId,
                  userId: updatedTrade.userId,
                  status: 'REJECTED',
                  payload: { action, type: 'TRADE', side: updatedTrade.side }
                },
                update: {
                  status: 'REJECTED',
                  seenAt: null,
                  payload: { action, type: 'TRADE', side: updatedTrade.side }
                }
              })
              return updatedTrade
            })
          }

          // For approve, upsert resolution notification after the atomic operation
          if (action === 'approve') {
            await prisma.resolutionNotification.upsert({
              where: { entityType_entityId: { entityType: 'TRADE', entityId } },
              create: {
                entityType: 'TRADE',
                entityId,
                userId: result.userId,
                status: 'EXECUTED',
                payload: { action, type: 'TRADE', side: result.side }
              },
              update: {
                status: 'EXECUTED',
                seenAt: null,
                payload: { action, type: 'TRADE', side: result.side }
              }
            })
          }

          const afterBalance = {
            cash: await getCashBalance(result.userId),
            assets: await getAllAssetBalances(result.userId, [existingTrade.product.symbol])
          }

          await logFinancialAction({
            action: action === 'approve' ? 'TRADE_APPROVE' : 'TRADE_REJECT',
            userId: result.userId,
            adminId,
            entity: 'Trade',
            entityId: result.id,
            amount: Number(result.price) * Number(result.quantity),
            productSymbol: existingTrade.product.symbol,
            quantity: Number(result.quantity),
            price: Number(result.price),
            status: 'SUCCESS',
            balanceBefore: beforeBalance,
            balanceAfter: afterBalance,
            req
          })

          side = result.side as 'BUY' | 'SELL'
          amount = Number(result.quantity)
          productName = existingTrade.product.name
          productAmount = Number(result.quantity)
        } catch (error) {
          if (error instanceof Error && error.message === 'Trade not found') {
            return NextResponse.json({ ok: false, error: 'Trade not found' }, { status: 404 })
          }
          throw error
        }

        broadcastToCustomer(result.userId, {
          type: action === 'approve' ? 'REQUEST_APPROVED' : 'REQUEST_REJECTED',
          requestId: result.id,
          requestType: 'TRADE',
          timestamp: Date.now()
        })
        break
      }

      default:
        return NextResponse.json({ ok: false, error: 'Invalid request type' }, { status: 400 })
    }

    try {
      const eventUserId =
        type === 'TRANSFER' ? (result as any)?.fromUserId : (result as any)?.userId
      if (eventUserId) {
        broadcastToAdmins({
          type: 'REQUEST_PROCESSED',
          requestId: entityId,
          userId: eventUserId,
          requestType: type,
          action,
          timestamp: Date.now()
        })
      }
    } catch {
      // Non-blocking
    }

    logActivity({
      action: 'ADMIN_REQUEST_MUTATION',
      actorAdminId: adminId,
      entity: type,
      entityId: entityId,
      details: maskSecrets({ action, type, resultId: (result as any)?.id })
    }).catch(() => {})

    logInfo(
      'Admin request mutation completed',
      { adminId, requestId, action: 'admin_request_mutation' },
      { entityId, type, action }
    )

    return NextResponse.json({
      ok: true,
      message: `Request ${action === 'approve' ? 'approved' : 'rejected'} successfully`,
      data: result
    })
  } catch (error) {
    logError(
      'Error updating request',
      { adminId, requestId, action: 'admin_request_mutation' },
      { error }
    )
    const errorMessage = error instanceof Error ? error.message : String(error)

    if (errorMessage.includes('Invalid') || errorMessage.includes('validation')) {
      return NextResponse.json(
        { ok: false, error: 'validation_error', message: 'اطلاعات ارسالی نامعتبر است' },
        { status: 400 }
      )
    }
    if (errorMessage.includes('not found') || errorMessage.includes('Record')) {
      return NextResponse.json(
        { ok: false, error: 'not_found', message: 'درخواست یافت نشد' },
        { status: 404 }
      )
    }

    return NextResponse.json(
      { ok: false, error: 'server_error', message: 'خطای سرور - لطفاً دوباره تلاش کنید' },
      { status: 500 }
    )
  }
}
