import prisma from '@/lib/prisma'

export interface CreateAdminNotificationParams {
  adminId?: string // If not provided, notification is created for all admins
  type:
    | 'pending_request'
    | 'expired_request'
    | 'suspicious_activity'
    | 'system_error'
    | 'info'
  title: string
  description?: string
  link?: string
  meta?: Record<string, unknown>
}

export interface AdminNotification {
  id: string
  adminId: string
  type: string
  title: string
  description: string | null
  link: string | null
  meta: Record<string, unknown> | null
  read: boolean
  readAt: Date | null
  createdAt: Date
}

/**
 * Create an admin notification.
 * If adminId is not provided, creates notification for all active admins.
 */
export async function createAdminNotification(
  params: CreateAdminNotificationParams
): Promise<AdminNotification[]> {
  const { adminId, type, title, description, link, meta } = params

  if (adminId) {
    // Create for specific admin
    const notification = await prisma.adminNotification.create({
      data: {
        adminId,
        type,
        title,
        description: description || null,
        link: link || null,
        meta: (meta || undefined) as any
      }
    })
    return [notification as AdminNotification]
  } else {
    // Create for all active admins
    const activeAdmins = await prisma.admin.findMany({
      where: { isActive: true },
      select: { id: true }
    })

    if (activeAdmins.length === 0) {
      return []
    }

    const notifications = await Promise.all(
      activeAdmins.map((admin) =>
        prisma.adminNotification.create({
          data: {
            adminId: admin.id,
            type,
            title,
            description: description || null,
            link: link || null,
            meta: (meta || undefined) as any
          }
        })
      )
    )

    return notifications as AdminNotification[]
  }
}

/**
 * List notifications for a specific admin.
 */
export async function listAdminNotificationsForAdmin(
  adminId: string,
  options: { limit?: number; cursor?: string; unreadOnly?: boolean } = {}
): Promise<{
  notifications: AdminNotification[]
  hasMore: boolean
  nextCursor?: string
}> {
  const { limit = 50, cursor, unreadOnly = false } = options

  const where: any = { adminId }
  if (unreadOnly) {
    where.read = false
  }

  if (cursor) {
    where.id = { lt: cursor }
  }

  const notifications = await prisma.adminNotification.findMany({
    where,
    orderBy: [{ createdAt: 'desc' }],
    take: limit + 1 // Fetch one extra to check if there's more
  })

  const hasMore = notifications.length > limit
  const result = hasMore ? notifications.slice(0, limit) : notifications

  return {
    notifications: result as AdminNotification[],
    hasMore,
    nextCursor: hasMore ? result[result.length - 1].id : undefined
  }
}

/**
 * Mark a notification as read.
 */
export async function markAdminNotificationRead(
  adminId: string,
  notificationId: string
): Promise<boolean> {
  const result = await prisma.adminNotification.updateMany({
    where: {
      id: notificationId,
      adminId // Security: ensure admin can only mark their own notifications as read
    },
    data: {
      read: true,
      readAt: new Date()
    }
  })

  return result.count > 0
}

/**
 * Mark all notifications as read for an admin.
 */
export async function markAllAdminNotificationsRead(
  adminId: string
): Promise<number> {
  const result = await prisma.adminNotification.updateMany({
    where: {
      adminId,
      read: false
    },
    data: {
      read: true,
      readAt: new Date()
    }
  })

  return result.count
}

/**
 * Delete a notification.
 */
export async function deleteAdminNotification(
  adminId: string,
  notificationId: string
): Promise<boolean> {
  const result = await prisma.adminNotification.deleteMany({
    where: {
      id: notificationId,
      adminId // Security: ensure admin can only delete their own notifications
    }
  })

  return result.count > 0
}

/**
 * Get unread count for an admin.
 */
export async function getUnreadNotificationCount(
  adminId: string
): Promise<number> {
  return prisma.adminNotification.count({
    where: {
      adminId,
      read: false
    }
  })
}
