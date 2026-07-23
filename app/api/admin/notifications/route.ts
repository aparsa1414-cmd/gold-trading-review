import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireAdmin } from '@/lib/authz'
import {
  listAdminNotificationsForAdmin,
  getUnreadNotificationCount
} from '@/lib/admin-notifications-service'
import { InMemoryCache, CACHE_HIT_HEADERS, STANDARD_CACHE_HEADERS } from '@/lib/api-cache'

export const runtime = 'nodejs'

const adminNotificationsCache = new InMemoryCache<any>(3000)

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

  try {
    // ✅ FIXED: Get admin.id for persistent notifications
    let adminId = admin.id
    if (!adminId && admin.userId) {
      const adminRecord = await prisma.admin.findUnique({
        where: { userId: admin.userId }
      })
      if (adminRecord) {
        adminId = adminRecord.id
      }
    }

    if (!adminId) {
      return NextResponse.json(
        { ok: false, error: 'admin_not_found' },
        { status: 404 }
      )
    }

    const cacheKey = `adminNotifications:${adminId}`
    const cached = adminNotificationsCache.get(cacheKey)
    if (cached) {
      return NextResponse.json(cached, { headers: CACHE_HIT_HEADERS })
    }

    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000)
    const suspiciousSince = new Date(Date.now() - 24 * 60 * 60 * 1000)

    const [
      persisted,
      pendingDeposits,
      pendingWithdrawals,
      pendingTrades,
      pendingTransfers,
      expiredDeposits,
      expiredWithdrawals,
      expiredTrades,
      suspiciousCount
    ] = await Promise.all([
      listAdminNotificationsForAdmin(adminId, { limit: 50 }),
      prisma.deposit.count({ where: { status: 'PENDING' } }),
      prisma.withdrawal.count({ where: { status: 'PENDING' } }),
      prisma.trade.count({ where: { status: 'PENDING' } }),
      prisma.transfer.count({ where: { status: 'PENDING' } }),
      prisma.deposit.count({
        where: { status: 'PENDING', createdAt: { lt: fiveMinutesAgo } }
      }),
      prisma.withdrawal.count({
        where: { status: 'PENDING', createdAt: { lt: fiveMinutesAgo } }
      }),
      prisma.trade.count({
        where: { status: 'PENDING', createdAt: { lt: fiveMinutesAgo } }
      }),
      prisma.activity.count({
        where: {
          action: { contains: 'SUSPICIOUS', mode: 'insensitive' },
          createdAt: { gte: suspiciousSince }
        }
      })
    ])

    const totalPending =
      pendingDeposits + pendingWithdrawals + pendingTrades + pendingTransfers

    const expiredCount = expiredDeposits + expiredWithdrawals + expiredTrades

    const responsePayload = {
      ok: true,
      notifications: persisted.notifications.map((n) => ({
        id: n.id,
        type: n.type,
        title: n.title,
        description: n.description,
        link: n.link,
        createdAt: n.createdAt,
        read: n.read
      })),
      counts: {
        pending: totalPending,
        expired: expiredCount,
        suspicious: suspiciousCount
      }
    }

    adminNotificationsCache.set(cacheKey, responsePayload)
    return NextResponse.json(responsePayload, { headers: STANDARD_CACHE_HEADERS })
  } catch (error) {
    console.error('Error fetching admin notifications:', error)
    return NextResponse.json(
      {
        ok: false,
        error: 'server_error'
      },
      { status: 500 }
    )
  }
}
