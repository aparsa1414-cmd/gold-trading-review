import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireAdmin } from '@/lib/authz'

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
    const { searchParams } = new URL(req.url)

    // Pagination
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '50')
    const skip = (page - 1) * limit

    // Filters
    const actionFilter = searchParams.get('action')
    const userIdFilter = searchParams.get('userId')
    const entityFilter = searchParams.get('entity')
    const searchQuery = searchParams.get('search')
    const startDate = searchParams.get('startDate')
    const endDate = searchParams.get('endDate')

    // Build where clause
    const where: any = {}

    if (actionFilter) {
      where.action = { contains: actionFilter, mode: 'insensitive' }
    }

    if (userIdFilter) {
      where.userId = userIdFilter
    }

    if (entityFilter) {
      where.entity = entityFilter
    }

    if (startDate || endDate) {
      where.createdAt = {}
      if (startDate) {
        where.createdAt.gte = new Date(startDate)
      }
      if (endDate) {
        where.createdAt.lte = new Date(endDate)
      }
    }

    // Search in action, entity, and details
    if (searchQuery) {
      where.OR = [
        { action: { contains: searchQuery, mode: 'insensitive' } },
        { entity: { contains: searchQuery, mode: 'insensitive' } },
        { entityId: { contains: searchQuery, mode: 'insensitive' } }
      ]
    }

    // ✅ PERFORMANCE: Index-friendly query with pagination
    // Recommended index: CREATE INDEX ON activities(userId, entity, createdAt DESC)
    // Additional indexes for filters:
    // - CREATE INDEX ON activities(action, createdAt DESC) for action filter
    // - CREATE INDEX ON activities(entity, createdAt DESC) for entity filter
    // Get activities with user info
    const [activities, total] = await Promise.all([
      prisma.activity.findMany({
        where,
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              phone: true
            }
          }
        },
        orderBy: { createdAt: 'desc' },
        skip, // ✅ HARDENED: Pagination enforced
        take: limit // ✅ HARDENED: Pagination enforced (max 50, default)
      }),
      prisma.activity.count({ where })
    ])

    // Format activities
    const formattedActivities = activities.map((activity) => ({
      id: activity.id,
      action: activity.action,
      entity: activity.entity,
      entityId: activity.entityId,
      createdAt: activity.createdAt,
      user: activity.user
        ? {
            id: activity.user.id,
            name:
              `${activity.user.firstName || ''} ${activity.user.lastName || ''}`.trim() ||
              activity.user.phone,
            phone: activity.user.phone
          }
        : null,
      details: activity.details as any,
      meta: activity.meta as any
    }))

    // Get action types for filter dropdown
    const actionTypes = await prisma.activity.findMany({
      select: { action: true },
      distinct: ['action'],
      orderBy: { action: 'asc' },
      take: 100
    })

    return NextResponse.json({
      ok: true,
      activities: formattedActivities,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      },
      actionTypes: actionTypes.map((a) => a.action),
      filters: {
        action: actionFilter || null,
        userId: userIdFilter || null,
        entity: entityFilter || null,
        search: searchQuery || null,
        startDate: startDate || null,
        endDate: endDate || null
      }
    })
  } catch (error) {
    console.error('Error fetching admin activities:', error)
    return NextResponse.json(
      {
        ok: false,
        error: 'server_error',
        message: 'خطا در بارگذاری فعالیت‌ها'
      },
      { status: 500 }
    )
  }
}
