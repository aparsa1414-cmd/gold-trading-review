import { NextResponse } from 'next/server'
import { requireRole } from '@/lib/authz'
import {
  getSystemDebtCalculationMode,
  setSystemDebtCalculationMode,
  type DebtCalculationMode
} from '@/lib/finance'
import { logActivity } from '@/lib/activity'
import { maskSecrets } from '@/lib/settings-guard'
import prisma from '@/lib/prisma'
import { checkAdminRateLimit } from '@/lib/admin-rate-limit'
import { InMemoryCache, CACHE_HIT_HEADERS, STANDARD_CACHE_HEADERS } from '@/lib/api-cache'
import { handleAdminApiError } from '@/lib/admin-api-error'
import { z } from 'zod'
import { initZodFa } from '@/lib/zod-fa'
initZodFa()

const DebtModeSchema = z.object({
  mode: z.enum(['FROZEN_SUM', 'MARK_TO_MARKET']),
}).strict()

export const runtime = 'nodejs'

const debtModeCache = new InMemoryCache<any>(3000)

/**
 * GET /api/admin/settings/debt-mode
 * Returns the current debt calculation mode
 */
export async function GET(req: Request) {
  try {
    await requireRole(['SUPER_ADMIN', 'ADMIN'])

    const cacheKey = 'debtMode:singleton'
    const cached = debtModeCache.get(cacheKey)
    if (cached) {
      return NextResponse.json(cached, { headers: CACHE_HIT_HEADERS })
    }

    const mode = await getSystemDebtCalculationMode()

    const payload = { ok: true, mode }
    debtModeCache.set(cacheKey, payload)

    return NextResponse.json(payload, { headers: STANDARD_CACHE_HEADERS })
  } catch (error) {
    return handleAdminApiError(error, 'Error getting debt calculation mode:')
  }
}

/**
 * PATCH /api/admin/settings/debt-mode
 * Updates the debt calculation mode
 * Body: { mode: 'FROZEN_SUM' | 'MARK_TO_MARKET' }
 */
export async function PATCH(req: Request) {
  try {
    const actor = await requireRole(['SUPER_ADMIN', 'ADMIN'])

    // Get admin ID for audit logging
    let adminId = actor.id
    if (!adminId && actor.userId) {
      const adminRecord = await prisma.admin.findUnique({
        where: { userId: actor.userId }
      })
      if (adminRecord) {
        adminId = adminRecord.id
      }
    }

    await checkAdminRateLimit('FINANCIAL_CRITICAL', req, adminId)

    const raw = await req.json().catch(() => ({}))
    const parsed = DebtModeSchema.safeParse(raw)
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: 'validation_error', details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      )
    }
    const { mode } = parsed.data

    const before = await getSystemDebtCalculationMode()
    await setSystemDebtCalculationMode(mode as DebtCalculationMode)

    // Invalidate cache after update
    debtModeCache.clear()

    const after = mode as DebtCalculationMode

    // Log activity
    await logActivity({
      action: 'settings.debt_mode.update',
      actorAdminId: adminId,
      entity: 'SiteSettings',
      entityId: 'singleton',
      meta: {
        before: maskSecrets({ mode: before }),
        after: maskSecrets({ mode: after })
      },
      req
    })

    return NextResponse.json({
      ok: true,
      mode: after
    })
  } catch (error) {
    return handleAdminApiError(error, 'Error setting debt calculation mode:')
  }
}
