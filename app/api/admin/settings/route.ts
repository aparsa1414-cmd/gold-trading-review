import { NextResponse } from 'next/server'
import { requireRole } from '@/lib/authz'
import { getSettings, updateSettings, rollbackSettings } from '@/lib/settings'
import { logActivity } from '@/lib/activity'
import { checkAdminRateLimit } from '@/lib/admin-rate-limit'
import { validateSettingsInput, maskSecrets } from '@/lib/settings-guard'
import prisma from '@/lib/prisma'
import { InMemoryCache, CACHE_HIT_HEADERS, STANDARD_CACHE_HEADERS } from '@/lib/api-cache'
import { z } from 'zod'
import { initZodFa } from '@/lib/zod-fa'
import { handleAdminApiError } from '@/lib/admin-api-error'

initZodFa()

export const runtime = 'nodejs'

const SettingsPostSchema = z.object({
  action: z.literal('rollback'),
}).strict()

const adminSettingsCache = new InMemoryCache<any>(3000)

export async function GET(req: Request) {
  try {
    await requireRole(['SUPER_ADMIN', 'ADMIN'])
    const cacheKey = 'adminSettings:singleton'
    const cached = adminSettingsCache.get(cacheKey)
    if (cached) {
      return NextResponse.json(cached, { headers: CACHE_HIT_HEADERS })
    }

    const s = await getSettings()
    // Mask SMS credentials in the response body
    const masked = s.smsConfig ? { ...s, smsConfig: maskSecrets(s.smsConfig) } : s
    const payload = { ok: true, data: masked, settings: masked }
    adminSettingsCache.set(cacheKey, payload)
    return NextResponse.json(payload, { headers: STANDARD_CACHE_HEADERS })
  } catch (error) {
    return handleAdminApiError(error, 'Settings API error:')
  }
}

export async function PATCH(req: Request) {
  try {
    const actor = await requireRole(['SUPER_ADMIN', 'ADMIN'])
    // ✅ FIXED: Ensure we have admin.id for audit logging
    // requireRole() may return { userId, role, isActive } or the full admin record
    let adminId = actor.id
    if (!adminId && actor.userId) {
      const adminRecord = await prisma.admin.findUnique({
        where: { userId: actor.userId }
      })
      if (adminRecord) {
        adminId = adminRecord.id
      }
    }

    await checkAdminRateLimit('ADMINISTRATIVE', req, adminId)

    const raw = await req.json().catch(() => ({}))
    let input: any
    try {
      input = validateSettingsInput(raw)
    } catch (e: any) {
      return NextResponse.json(
        {
          ok: false,
          error: 'validation_error',
          details: e?.errors ?? e?.message
        },
        { status: 400 }
      )
    }

    const before = await getSettings()
    // Preserve SMS credential values when masked sentinels come from the full settings form
    const existingCreds = before.smsConfig?.credentials ?? {}
    if (input.smsConfig?.credentials && typeof input.smsConfig.credentials === 'object') {
      for (const provider of Object.keys(input.smsConfig.credentials)) {
        const existing = existingCreds[provider] ?? {}
        const incoming = input.smsConfig.credentials[provider] ?? {}
        for (const key of Object.keys(incoming)) {
          if (incoming[key] === '***' && existing[key]) {
            incoming[key] = existing[key]
          }
        }
      }
    }
    const s = await updateSettings(input)

    // Invalidate cache after update
    adminSettingsCache.clear()

    // ✅ FIXED: Ensure adminId exists before logging
    await logActivity({
      action: 'settings.update',
      actorAdminId: adminId,
      entity: 'SiteSettings',
      entityId: '1',
      meta: { before: maskSecrets(before), after: maskSecrets(s) },
      req
    })

    const maskedRes = s.smsConfig ? { ...s, smsConfig: maskSecrets(s.smsConfig) } : s
    return NextResponse.json({ ok: true, data: maskedRes, settings: maskedRes })
  } catch (error) {
    return handleAdminApiError(error, 'Settings PATCH error:')
  }
}

export async function POST(req: Request) {
  try {
    const actor = await requireRole(['SUPER_ADMIN', 'ADMIN'])
    // ✅ FIXED: Ensure we have admin.id for audit logging
    let adminId = actor.id
    if (!adminId && actor.userId) {
      const adminRecord = await prisma.admin.findUnique({
        where: { userId: actor.userId }
      })
      if (adminRecord) {
        adminId = adminRecord.id
      }
    }

    const raw = await req.json().catch(() => ({}))
    const parsed = SettingsPostSchema.safeParse(raw)
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: 'validation_error', details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      )
    }
    await checkAdminRateLimit('ADMINISTRATIVE', req, adminId)
    const s = await rollbackSettings()

    // Invalidate cache after rollback
    adminSettingsCache.clear()

    // ✅ FIXED: Ensure adminId exists before logging
    await logActivity({
      action: 'settings.rollback',
      actorAdminId: adminId,
      entity: 'SiteSettings',
      entityId: '1',
      meta: {},
      req
    })
    return NextResponse.json({ ok: true, settings: s })
  } catch (error) {
    return handleAdminApiError(error, 'Settings POST error:')
  }
}
