import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireRole } from '@/lib/authz'
import { checkAdminRateLimit } from '@/lib/admin-rate-limit'
import {
  getCashBalance,
  getUserDebt,
  getAllAssetBalances,
  getSystemDebtCalculationMode
} from '@/lib/finance'
import { getPendingData } from '@/lib/dashboard-data'

export const runtime = 'nodejs'

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  let adminCtx: any
  try {
    adminCtx = await requireRole(['SUPER_ADMIN', 'ADMIN'])
  } catch {
    return NextResponse.json(
      { ok: false, error: 'unauthorized' },
      { status: 401 }
    )
  }

  const adminId = adminCtx?.userId ?? adminCtx?.id
  await checkAdminRateLimit('ADMINISTRATIVE', req, adminId)
  const resolvedParams = await params
  const requestId = resolvedParams.id

  const [deposit, withdrawal, transfer, trade] = await Promise.all([
    prisma.deposit.findUnique({
      where: { id: requestId },
      select: { id: true, userId: true, amount: true, status: true, createdAt: true }
    }),
    prisma.withdrawal.findUnique({
      where: { id: requestId },
      select: { id: true, userId: true, amount: true, status: true, createdAt: true }
    }),
    prisma.transfer.findUnique({
      where: { id: requestId },
      select: { id: true, fromUserId: true, toUserId: true, amount: true, status: true, createdAt: true }
    }),
    prisma.trade.findUnique({
      where: { id: requestId },
      select: { id: true, userId: true, side: true, quantity: true, price: true, status: true, createdAt: true }
    })
  ])

  if (!deposit && !withdrawal && !transfer && !trade) {
    return NextResponse.json(
      { ok: false, error: 'not_found' },
      { status: 404 }
    )
  }

  const found = deposit ?? withdrawal ?? trade
  let userId: string
  let requestType: string
  let requestAmount = 0
  let requestMeta: Record<string, unknown> = {}

  if (deposit) {
    userId = deposit.userId
    requestType = 'DEPOSIT'
    requestAmount = Number(deposit.amount)
  } else if (withdrawal) {
    userId = withdrawal.userId
    requestType = 'WITHDRAWAL'
    requestAmount = Number(withdrawal.amount)
  } else if (transfer) {
    userId = transfer.fromUserId
    requestType = 'TRANSFER'
    requestAmount = Number(transfer.amount)
    requestMeta = {
      fromUserId: transfer.fromUserId,
      toUserId: transfer.toUserId
    }
  } else {
    userId = trade!.userId
    requestType = 'TRADE'
    requestAmount = Number(trade!.price) * Number(trade!.quantity)
    requestMeta = {
      side: trade!.side,
      quantity: Number(trade!.quantity),
      price: Number(trade!.price)
    }
  }

  const [customer, cashBalance, debt, debtMode, pendingData] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        phone: true,
        isActive: true,
        frozen: true,
        createdAt: true
      }
    }),
    getCashBalance(userId),
    getUserDebt(userId),
    getSystemDebtCalculationMode(),
    getPendingData(userId)
  ])

  const products = await prisma.product.findMany({
    where: { isActive: true },
    select: { symbol: true }
  })
  const symbols = products.map((p: { symbol: string }) => p.symbol)
  const assetBalances = await getAllAssetBalances(userId, symbols)

  const notices: string[] = []
  if (Number(debt) > 0) {
    notices.push(`کاربر ${Number(debt).toLocaleString('fa-IR')} تومان بدهی دارد`)
  }
  if (Number(cashBalance) < Number(debt)) {
    notices.push('بدهی کاربر از موجودی نقدی بیشتر است')
  }
  const pendingCount =
    pendingData.deposits.length +
    pendingData.withdrawals.length +
    pendingData.transfers.length +
    pendingData.trades.length
  if (pendingCount > 0) {
    notices.push(`${pendingCount} درخواست در انتظار بررسی دارد`)
  }

  return NextResponse.json({
    ok: true,
    requestId,
    requestType,
    requestAmount,
    requestMeta,
    customer,
    accountStatus: {
      cashBalance: Number(cashBalance),
      debt: Number(debt),
      debtMode,
      assetBalances,
      pendingRequests: {
        deposits: pendingData.deposits.length,
        withdrawals: pendingData.withdrawals.length,
        transfers: pendingData.transfers.length,
        trades: pendingData.trades.length
      }
    },
    notices
  })
}
