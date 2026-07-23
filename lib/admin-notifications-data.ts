import prisma from '@/lib/prisma'
import { requireAdmin } from '@/lib/authz'

type AdminNotificationsSummary = {
  ok: true
  notifications: Array<{
    id: string
    type: string
    title: string
    description: string | null
    link: string | null
    createdAt: Date
    read: boolean
  }>
  counts: {
    unread: number
    pending: number
    expired: number
    suspicious: number
  }
}

type AdminNotificationsError = {
  ok: false
  error: string
  notifications: []
  counts: {
    unread: 0
    pending: 0
    expired: 0
    suspicious: 0
  }
}

const EMPTY_RESPONSE: AdminNotificationsError = {
  ok: false,
  error: 'admin_not_found',
  notifications: [],
  counts: { unread: 0, pending: 0, expired: 0, suspicious: 0 }
}

export async function getAdminNotificationsData(): Promise<
  AdminNotificationsSummary | AdminNotificationsError
> {
  const admin = await requireAdmin().catch(() => null)
  if (!admin) {
    return EMPTY_RESPONSE
  }

  let adminId = admin.id
  if (!adminId && admin.userId) {
    const adminRecord = await prisma.admin.findUnique({
      where: { userId: admin.userId },
      select: { id: true }
    })
    adminId = adminRecord?.id ?? null
  }

  if (!adminId) {
    return EMPTY_RESPONSE
  }

  // Fetch latest notifications (max 50) and aggregate counts from admin_notifications table
  const [notifications, counts] = await Promise.all([
    prisma.adminNotification.findMany({
      where: { adminId },
      orderBy: { createdAt: 'desc' },
      take: 50
    }),
    computeCountsForAdmin(adminId)
  ])

  return {
    ok: true,
    notifications: notifications.map((n) => ({
      id: n.id,
      type: n.type,
      title: n.title,
      description: n.description,
      link: n.link,
      createdAt: n.createdAt,
      read: n.read
    })),
    counts
  }
}

async function computeCountsForAdmin(adminId: string) {
  const [unread, pending, expired, suspicious] = await Promise.all([
    prisma.adminNotification.count({
      where: { adminId, read: false }
    }),
    prisma.adminNotification.count({
      where: { adminId, type: 'pending_request', read: false }
    }),
    prisma.adminNotification.count({
      where: { adminId, type: 'expired_request', read: false }
    }),
    prisma.adminNotification.count({
      where: { adminId, type: 'suspicious_activity', read: false }
    })
  ])

  return {
    unread,
    pending,
    expired,
    suspicious
  }
}
