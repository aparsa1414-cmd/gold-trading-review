import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/authz'
import prisma from '@/lib/prisma'
import { addAdminSecurityHeaders } from '@/lib/security-headers'

export const runtime = 'nodejs'

export async function GET(req: Request) {
  try {
    await requireAdmin()
  } catch {
    return NextResponse.json(
      { ok: false, error: 'unauthorized' },
      { status: 401 }
    )
  }

  try {
    // Get security metrics
    const [
      totalAdmins,
      activeAdmins,
      recentActivities,
      failedLogins,
      suspiciousActivities
    ] = await Promise.all([
      prisma.admin.count(),
      prisma.admin.count({ where: { isActive: true } }),
      prisma.activity.findMany({
        where: {
          action: { in: ['LOGIN_SUCCESS', 'LOGIN_FAILED', 'LOGOUT'] },
          createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } // Last 24 hours
        },
        orderBy: { createdAt: 'desc' },
        take: 50
      }),
      prisma.activity.count({
        where: {
          action: 'LOGIN_FAILED',
          createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) }
        }
      }),
      prisma.activity.count({
        where: {
          action: 'SUSPICIOUS_ACTIVITY',
          createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } // Last 7 days
        }
      })
    ])

    // Get admin activity summary (activities with userId - admin activities are tracked via userId)
    const adminActivities = await prisma.activity.findMany({
      where: {
        userId: { not: null },
        createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) }
      },
      include: {
        user: {
          select: { firstName: true, lastName: true, phone: true }
        }
      },
      orderBy: { createdAt: 'desc' },
      take: 20
    })

    const response = NextResponse.json({
      ok: true,
      metrics: {
        totalAdmins,
        activeAdmins,
        failedLogins,
        suspiciousActivities,
        recentActivities: recentActivities.length
      },
      activities: adminActivities.map((activity) => ({
        id: activity.id,
        action: activity.action,
        details: activity.details,
        createdAt: activity.createdAt,
        user: activity.user
      }))
    })

    return addAdminSecurityHeaders(response)
  } catch (error) {
    console.error('Error fetching security data:', error)
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}
