import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireRole } from '@/lib/authz'
import { z } from 'zod'
import { broadcastPriceUpdate } from '@/lib/broadcasters/price-signal'
import { CACHE_TAGS, invalidateCache } from '@/lib/cache'
import { handleAdminApiError } from '@/lib/admin-api-error'
import { checkAdminRateLimit } from '@/lib/admin-rate-limit'

export const runtime = 'nodejs'

const bulkUpdateSchema = z.object({
  ids: z.array(z.string()),
  action: z.enum(['PUBLISH', 'DRAFT', 'ARCHIVE', 'SCHEDULE']),
  changeReason: z.string().optional(),
  startsAt: z.string().datetime().optional(),
  endsAt: z.string().datetime().optional()
})

export async function POST(req: Request) {
  try {
    const admin = await requireRole(['SUPER_ADMIN', 'ADMIN'])
    const adminId = (admin as any)?.userId ?? (admin as any)?.id
    await checkAdminRateLimit('CONTENT', req, adminId)
    const body = await req.json().catch(() => ({}))
    const parsed = bulkUpdateSchema.safeParse(body)

    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: 'invalid',
          details: parsed.error.issues
        },
        { status: 400 }
      )
    }

    const { ids, action, changeReason, startsAt, endsAt } = parsed.data

    // Prepare update data based on action
    let updateData: any = { changeReason }

    switch (action) {
      case 'PUBLISH':
        updateData.status = 'PUBLISHED'
        break
      case 'DRAFT':
        updateData.status = 'DRAFT'
        break
      case 'ARCHIVE':
        updateData.status = 'ARCHIVED'
        break
      case 'SCHEDULE':
        updateData.status = 'SCHEDULED'
        if (startsAt) updateData.startsAt = new Date(startsAt)
        if (endsAt) updateData.endsAt = new Date(endsAt)
        break
    }

    // Update multiple records
    const result = await prisma.priceConfig.updateMany({
      where: { id: { in: ids } },
      data: updateData
    })

    broadcastPriceUpdate()
    await invalidateCache(CACHE_TAGS.PRICING)

    return NextResponse.json({
      ok: true,
      updated: result.count,
      action,
      message: `${result.count} آیتم ${action === 'PUBLISH' ? 'منتشر شد' : action === 'DRAFT' ? 'به پیش‌نویس تبدیل شد' : action === 'ARCHIVE' ? 'آرشیو شد' : 'زمان‌بندی شد'}`
    })
  } catch (error) {
    return handleAdminApiError(error, 'Bulk pricing update error:')
  }
}
