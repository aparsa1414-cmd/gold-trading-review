import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/authz'
import prisma from '@/lib/prisma'
import { markAllAdminNotificationsRead } from '@/lib/admin-notifications-service'
import { checkAdminRateLimit } from '@/lib/admin-rate-limit'

export const runtime = 'nodejs'

export async function POST(req: Request) {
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

    await checkAdminRateLimit('COMMUNICATION', req, adminId)

    const count = await markAllAdminNotificationsRead(adminId)

    return NextResponse.json({ ok: true, count })
  } catch (error) {
    console.error('Error marking all notifications as read:', error)
    return NextResponse.json(
      { ok: false, error: 'server_error' },
      { status: 500 }
    )
  }
}
