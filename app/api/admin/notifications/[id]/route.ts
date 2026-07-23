import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/authz'
import prisma from '@/lib/prisma'
import { deleteAdminNotification } from '@/lib/admin-notifications-service'
import { checkAdminRateLimit } from '@/lib/admin-rate-limit'

export const runtime = 'nodejs'

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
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

    const resolvedParams = await params
    const notificationId = resolvedParams.id

    const success = await deleteAdminNotification(adminId, notificationId)

    if (!success) {
      return NextResponse.json(
        { ok: false, error: 'not_found' },
        { status: 404 }
      )
    }

    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('Error deleting notification:', error)
    return NextResponse.json(
      { ok: false, error: 'server_error' },
      { status: 500 }
    )
  }
}
