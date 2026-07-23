import { NextResponse } from 'next/server'
import { requireRole } from '@/lib/authz'
import { getSettings, updateSettings } from '@/lib/settings'
import prisma from '@/lib/prisma'
import { logActivity } from '@/lib/activity'
import { checkAdminRateLimit } from '@/lib/admin-rate-limit'
import { validateSmsSettingsInput, maskSecrets } from '@/lib/settings-guard'
import { handleAdminApiError } from '@/lib/admin-api-error'
import { z } from 'zod'
import { initZodFa } from '@/lib/zod-fa'
initZodFa()

const SmsPostSchema = z.object({
  action: z.enum(['stats', 'balances', 'ping']),
}).strict()

export const runtime = 'nodejs'

export async function GET() {
  try {
    await requireRole(['SUPER_ADMIN', 'ADMIN'])
    const s = await getSettings()
    const smsConfig = s.smsConfig ?? {}
    const res = NextResponse.json({ ok: true, smsConfig: maskSecrets(smsConfig) })
    res.headers.set('Cache-Control', 'no-store')
    return res
  } catch (error) {
    return handleAdminApiError(error, 'SMS settings GET error:')
  }
}

export async function PATCH(req: Request) {
  try {
    // Only SUPER_ADMIN can mutate SMS settings
    const actor = await requireRole(['SUPER_ADMIN'])
    let adminId = actor.id
    if (!adminId && actor.userId) {
      const adminRecord = await prisma.admin.findUnique({
        where: { userId: actor.userId },
      })
      if (adminRecord) {
        adminId = adminRecord.id
      }
    }

    await checkAdminRateLimit('ADMINISTRATIVE', req, adminId)
    const body = await req.json().catch(() => ({}))
    let normalized: any
    try {
      normalized = validateSmsSettingsInput(body)
    } catch (e: any) {
      return NextResponse.json(
        {
          ok: false,
          error: 'validation_error',
          details: e?.errors ?? e?.message,
        },
        { status: 400 }
      )
    }

    // Cross-field validation for emergency bypass
    const hasEnabled = typeof normalized.enabled === 'boolean'
    const hasBypass =
      typeof normalized.emergencyOtpBypassWhenDisabled === 'boolean'

    if (hasBypass && normalized.emergencyOtpBypassWhenDisabled === true) {
      if (hasEnabled && normalized.enabled === true) {
        return NextResponse.json(
          {
            ok: false,
            error: 'validation_error',
            details:
              'در حالت فعال بودن پیامک نمی‌توان bypass اضطراری را فعال کرد',
          },
          { status: 400 }
        )
      }
      if (!normalized.disabledReason || !normalized.disabledReason.trim()) {
        return NextResponse.json(
          {
            ok: false,
            error: 'validation_error',
            details: 'در زمان فعال‌سازی bypass اضطراری، دلیل غیرفعال‌سازی الزامی است',
          },
          { status: 400 }
        )
      }
    }

    const before = await getSettings()
    const existingSmsConfig = before.smsConfig ?? {}

    // Preserve existing credential values when masked sentinels are returned
    const existingCreds = existingSmsConfig.credentials ?? {}
    if (normalized.credentials && typeof normalized.credentials === 'object') {
      for (const provider of Object.keys(normalized.credentials)) {
        const existing = existingCreds[provider] ?? {}
        const incoming = normalized.credentials[provider] ?? {}
        for (const key of Object.keys(incoming)) {
          if (incoming[key] === '***' && existing[key]) {
            incoming[key] = existing[key]
          }
        }
      }
    }

    // If bypass just got toggled ON, stamp the meta fields
    const wasBypass =
      existingSmsConfig.emergencyOtpBypassWhenDisabled === true
    if (
      normalized.emergencyOtpBypassWhenDisabled === true &&
      !wasBypass
    ) {
      normalized.disabledAt = new Date().toISOString()
      normalized.disabledByAdminId = adminId
    }

    const s = await updateSettings({ smsConfig: normalized })
    await logActivity({
      action: 'settings.sms.update',
      actorAdminId: adminId,
      entity: 'SiteSettings',
      entityId: '1',
      meta: {
        before: maskSecrets(existingSmsConfig),
        after: maskSecrets(s.smsConfig ?? {}),
      },
      req,
    })
    const res = NextResponse.json({
      ok: true,
      smsConfig: maskSecrets(s.smsConfig ?? {}),
    })
    res.headers.set('Cache-Control', 'no-store')
    return res
  } catch (error) {
    return handleAdminApiError(error, 'SMS settings PATCH error:')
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

  await checkAdminRateLimit('ADMINISTRATIVE', req, adminId)
  const raw = await req.json().catch(() => ({}))
  const parsed = SmsPostSchema.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: 'validation_error', details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    )
  }
  const { action } = parsed.data
    if (action === 'stats') {
      const now = new Date()
      const y = now.getUTCFullYear()
      const m = now.getUTCMonth() + 1
      const [_sum, count, byProvider] = await Promise.all([
        prisma.sMSMessage.aggregate({
          _sum: { cost: true },
          where: { year: y, month: m }
        }),
        prisma.sMSMessage.count({ where: { year: y, month: m } }),
        prisma.sMSMessage.groupBy({
          by: ['provider'],
          _count: { provider: true },
          where: { year: y, month: m }
        })
      ])
      const res = NextResponse.json({
        ok: true,
        year: y,
        month: m,
        totalCost: _sum._sum.cost ?? 0,
        totalCount: count,
        byProvider
      })
      res.headers.set('Cache-Control', 'no-store')
      return res
    }
    if (action === 'balances' || action === 'ping') {
      const s = await getSettings()
      const cfg = (s.smsConfig ?? {}) as any
      const cred = cfg.credentials ?? {}
      const results: any = {}
      // SMSIR
      if (cred.SMSIR?.apiKey) {
        try {
          const r = await fetch('https://api.sms.ir/v1/credit', {
            headers: {
              'x-api-key': cred.SMSIR.apiKey,
              Accept: 'application/json'
            }
          })
          const j = (await r.json().catch(() => ({}))) as any
          results.SMSIR = {
            ok: r.ok && (j?.status === 1 || j?.data?.credit >= 0),
            credit: Number(j?.data?.credit ?? 0),
            raw: j
          }
        } catch (e: any) {
          results.SMSIR = { ok: false, error: String(e?.message ?? e) }
        }
      }
      // Kavenegar
      if (cred.KAVENEGAR?.apiKey) {
        try {
          const url = `https://api.kavenegar.com/v1/${cred.KAVENEGAR.apiKey}/account/info.json`
          const r = await fetch(url)
          const j = (await r.json().catch(() => ({}))) as any
          const credit = Number(j?.entries?.remaincredit ?? 0)
          results.KAVENEGAR = {
            ok: j?.return?.status === 200 || credit >= 0,
            credit,
            raw: j
          }
        } catch (e: any) {
          results.KAVENEGAR = { ok: false, error: String(e?.message ?? e) }
        }
      }
      // Ghasedak
      if (cred.GHASEDAK?.apiKey) {
        try {
          const r = await fetch('https://api.ghasedak.me/v2/account/info', {
            headers: { apikey: cred.GHASEDAK.apiKey, Accept: 'application/json' }
          })
          const j = (await r.json().catch(() => ({}))) as any
          const ok = j?.result?.code === 200 || j?.items?.balance >= 0
          const credit = Number(j?.items?.balance ?? 0)
          results.GHASEDAK = { ok, credit, raw: j }
        } catch (e: any) {
          results.GHASEDAK = { ok: false, error: String(e?.message ?? e) }
        }
      }
      // ✅ FIXED: Ensure adminId exists before logging (already set above in POST handler)
      await logActivity({
        action: 'settings.sms.ping',
        actorAdminId: adminId,
        entity: 'SiteSettings',
        entityId: '1',
        meta: { providers: Object.keys(results) },
        req
      })
      const res = NextResponse.json({ ok: true, results })
      res.headers.set('Cache-Control', 'no-store')
      return res
    }
    return NextResponse.json(
      { ok: false, error: 'unknown_action' },
      { status: 400 }
    )
  } catch (error) {
    return handleAdminApiError(error, 'SMS settings POST error:')
  }
}
