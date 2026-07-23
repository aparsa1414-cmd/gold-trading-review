import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireAdmin } from '@/lib/authz'
import { logActivity, SecurityEvents, maskSecrets } from '@/lib/activity-logger'
import { addAdminSecurityHeaders } from '@/lib/security-headers'
import { getAdminUserIds } from '@/lib/admin-data'
import { z } from 'zod'
import { initZodFa } from '@/lib/zod-fa'
import { checkAdminRateLimit } from '@/lib/admin-rate-limit'
initZodFa()

const TransactionPatchSchema = z.object({
  transactionId: z.string().min(1),
  action: z.enum(['approve', 'reject', 'pending']),
  note: z.string().min(1).max(1000).optional(),
}).strict()

export const runtime = 'nodejs'

export async function GET(req: Request) {
  let admin: any
  try {
    admin = await requireAdmin()
  } catch {
    return NextResponse.json(
      { ok: false, error: 'unauthorized' },
      { status: 401 }
    )
  }

  const actorUserId = admin?.userId ?? admin?.user?.id ?? admin?.id
  const actorAdminId = admin?.id && admin?.userId ? admin.id : undefined

  // Log admin access
  await logActivity(
    {
      action: SecurityEvents.USER_ACTION,
      actorAdminId,
      actorUserId,
      entity: 'TRANSACTIONS',
      details: { action: 'VIEW_TRANSACTIONS' }
    },
    req as any
  )

  try {
    // ✅ FIXED: دریافت admin user IDs برای فیلتر کردن تراکنش‌های admin
    const adminUserIds = await getAdminUserIds()

    const { searchParams } = new URL(req.url)
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '50')
    const type = searchParams.get('type') || undefined
    const status = searchParams.get('status') || undefined
    const userId = searchParams.get('userId') || undefined
    const startDate = searchParams.get('startDate') || undefined
    const endDate = searchParams.get('endDate') || undefined
    const search = searchParams.get('search') || undefined

    const skip = (page - 1) * limit

    // Build where clause
    const where: any = {}

    // ✅ FIXED: فیلتر کردن تراکنش‌های admin (فقط اگر userId مشخص نشده باشد)
    if (adminUserIds.length > 0 && !userId) {
      where.userId = { notIn: adminUserIds }
    } else if (userId) {
      // Audit log when admin queries specific user data
      await logActivity(
        {
          action: SecurityEvents.ADMIN_ACTION,
          actorAdminId,
          actorUserId,
          entity: 'TRANSACTIONS',
          entityId: userId,
          details: { action: 'VIEW_USER_TRANSACTIONS', targetUserId: userId }
        },
        req as any
      )
      where.userId = userId
    }

    if (type) where.type = type
    if (status) where.status = status

    if (startDate || endDate) {
      where.createdAt = {}
      if (startDate) where.createdAt.gte = new Date(startDate)
      if (endDate) where.createdAt.lte = new Date(endDate)
    }

    // ✅ FIXED: ساخت where clause برای trades با فیلتر admin
    const tradeWhere: any = {}
    if (adminUserIds.length > 0 && !userId) {
      tradeWhere.userId = { notIn: adminUserIds }
    }
    if (userId) {
      tradeWhere.userId = userId
    }
    if (type === 'TRADE' ? {} : type) {
      tradeWhere.side = type
    }
    if (status) {
      tradeWhere.status = status
    }
    if (startDate || endDate) {
      tradeWhere.createdAt = {}
      if (startDate) tradeWhere.createdAt.gte = new Date(startDate)
      if (endDate) tradeWhere.createdAt.lte = new Date(endDate)
    }

    // Get both transactions and trades
    const [transactions, trades, totalCount] = await Promise.all([
      prisma.transaction.findMany({
        where,
        include: {
          user: {
            select: {
              id: true,
              phone: true,
              firstName: true,
              lastName: true,
              email: true
            }
          }
        },
        orderBy: { createdAt: 'desc' }
      }),
      prisma.trade.findMany({
        where: tradeWhere, // ✅ FIXED: استفاده از tradeWhere با فیلتر admin
        include: {
          user: {
            select: {
              id: true,
              phone: true,
              firstName: true,
              lastName: true,
              email: true
            }
          },
          product: {
            select: {
              id: true,
              name: true,
              symbol: true
            }
          }
        },
        orderBy: { createdAt: 'desc' }
      }),
      prisma.transaction.count({ where }) +
        prisma.trade.count({
          where: tradeWhere // ✅ FIXED: استفاده از tradeWhere برای count
        })
    ])

    // ✅ FIXED: Get summary statistics with admin filter
    const summaryWhere: any = {}
    if (adminUserIds.length > 0) {
      summaryWhere.userId = { notIn: adminUserIds }
    }

    const tradeSummaryWhere: any = {}
    if (adminUserIds.length > 0) {
      tradeSummaryWhere.userId = { notIn: adminUserIds }
    }

    const [totalDeposits, totalWithdrawals, totalTrades, pendingCount] =
      await Promise.all([
        prisma.transaction.aggregate({
          _sum: { amount: true },
          where: {
            type: 'DEPOSIT',
            status: 'COMPLETED',
            ...summaryWhere // ✅ FIXED: فیلتر admin برای deposits
          }
        }),
        prisma.transaction.aggregate({
          _sum: { amount: true },
          where: {
            type: 'WITHDRAWAL',
            status: 'COMPLETED',
            ...summaryWhere // ✅ FIXED: فیلتر admin برای withdrawals
          }
        }),
        // Calculate total trade value from trades table
        (async () => {
          const executedTrades = await prisma.trade.findMany({
            where: {
              status: 'EXECUTED',
              ...tradeSummaryWhere // ✅ FIXED: فیلتر admin برای trades
            },
            select: { quantity: true, price: true }
          })
          const totalValue = executedTrades.reduce(
            (sum, trade) => sum + Number(trade.quantity) * Number(trade.price),
            0
          )
          return { _sum: { amount: totalValue } }
        })(),
        Promise.all([
          prisma.transaction.count({
            where: {
              status: 'PENDING',
              ...summaryWhere // ✅ FIXED: فیلتر admin برای pending transactions
            }
          }),
          prisma.trade.count({
            where: {
              status: 'PENDING',
              ...tradeSummaryWhere // ✅ FIXED: فیلتر admin برای pending trades
            }
          })
        ]).then(([txCount, tradeCount]) => txCount + tradeCount)
      ])

    // Format transactions for display
    const formattedTransactions = [
      // Regular transactions
      ...transactions.map((tx) => ({
        id: tx.id,
        type: tx.type,
        amount: Number(tx.amount),
        status: tx.status,
        description: tx.description,
        reference: tx.reference,
        createdAt: tx.createdAt.toISOString(),
        updatedAt: tx.updatedAt.toISOString(),
        user: {
          id: tx.user.id,
          phone: tx.user.phone,
          name:
            tx.user.firstName && tx.user.lastName
              ? `${tx.user.firstName} ${tx.user.lastName}`.trim()
              : tx.user.phone,
          email: tx.user.email
        },
        meta: tx.meta,
        links: tx.links
      })),
      // Trades as transactions
      ...trades.map((trade) => {
        // Calculate expiry for PENDING trades (5 minutes from creation)
        const REQUEST_EXPIRY_MS = 5 * 60 * 1000
        const createdAtMs = trade.createdAt.getTime()
        const expiresAtMs = createdAtMs + REQUEST_EXPIRY_MS
        const isExpired = trade.status === 'PENDING' && Date.now() >= expiresAtMs
        
        return {
          id: trade.id,
          type: 'TRADE',
          amount: Number(trade.quantity * trade.price),
          status: trade.status,
          isExpired, // ✅ Add isExpired flag for frontend display
          description: `معامله ${trade.side === 'BUY' ? 'خرید' : 'فروش'} ${trade.product.name}`,
          reference: trade.id,
          createdAt: trade.createdAt.toISOString(),
          updatedAt: trade.updatedAt.toISOString(),
          user: {
            id: trade.user.id,
            phone: trade.user.phone,
            name:
              trade.user.firstName && trade.user.lastName
                ? `${trade.user.firstName} ${trade.user.lastName}`.trim()
                : trade.user.phone,
            email: trade.user.email
          },
          meta: {
            tradeId: trade.id,
            product: trade.product,
            quantity: Number(trade.quantity),
            price: Number(trade.price),
            side: trade.side
          },
          links: null
        }
      })
    ]
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      )
      .slice(skip, skip + limit)

    const response = NextResponse.json({
      ok: true,
      transactions: formattedTransactions,
      pagination: {
        page,
        limit,
        total: totalCount,
        pages: Math.ceil(totalCount / limit)
      },
      summary: {
        totalDeposits: Number(totalDeposits._sum.amount || 0),
        totalWithdrawals: Number(totalWithdrawals._sum.amount || 0),
        totalTrades: Number(totalTrades._sum.amount || 0),
        pendingCount
      }
    })

    return addAdminSecurityHeaders(response)
  } catch (error) {
    console.error('Error fetching admin transactions:', error)
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}

export async function PATCH(req: Request) {
  let adminCtx: any
  try {
    adminCtx = await requireAdmin()
  } catch {
    return NextResponse.json(
      { ok: false, error: 'unauthorized' },
      { status: 401 }
    )
  }
  const adminId = (adminCtx as any)?.userId ?? (adminCtx as any)?.id

  await checkAdminRateLimit('FINANCIAL_CRITICAL', req, adminId)

  try {
    const raw = await req.json().catch(() => ({}))
    const parsed = TransactionPatchSchema.safeParse(raw)
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: 'validation_error', details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      )
    }
    const { transactionId, action, note } = parsed.data

    let updateData: any = {}
    let newStatus: string

    switch (action) {
      case 'approve':
        newStatus = 'COMPLETED'
        break
      case 'reject':
        newStatus = 'FAILED'
        break
      case 'pending':
        newStatus = 'PENDING'
        break
    }

    updateData.status = newStatus
    if (note) updateData.description = note

    const updatedTransaction = await prisma.transaction.update({
      where: { id: transactionId },
      data: updateData,
      include: {
        user: {
          select: {
            id: true,
            phone: true,
            firstName: true,
            lastName: true
          }
        }
      }
    })

    return NextResponse.json({
      ok: true,
      message: `Transaction ${action}ed successfully`,
      transaction: {
        id: updatedTransaction.id,
        status: updatedTransaction.status,
        amount: Number(updatedTransaction.amount),
        type: updatedTransaction.type,
        user: updatedTransaction.user
      }
    })
  } catch (error) {
    console.error('Error updating transaction:', error)
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}
