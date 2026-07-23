import { NextResponse } from 'next/server'
import { requireRole } from '@/lib/authz'
import { getSettings } from '@/lib/settings'
import { enqueueText } from '@/lib/sms-service'
import { logActivity } from '@/lib/activity'
import { checkAdminRateLimit } from '@/lib/admin-rate-limit'
import prisma from '@/lib/prisma'
import { handleAdminApiError } from '@/lib/admin-api-error'
import { z } from 'zod'
import { initZodFa } from '@/lib/zod-fa'
initZodFa()

const SmsTestSchema = z.object({
  to: z.string().min(10).max(20),
  text: z.string().min(1).max(500).optional(),
  code: z.string().min(4).max(10).optional(),
}).strict()

export const runtime = 'nodejs'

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
  const parsed = SmsTestSchema.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: 'validation_error', details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    )
  }
  const { to, text, code } = parsed.data
  try {
    const s = await getSettings()
    if (code) {
      const { enqueueVerify } = await import('@/lib/sms-service')
      const tplId = s.smsConfig?.templates?.VERIFY?.id
        ? Number(s.smsConfig.templates.VERIFY.id)
        : undefined
      const pname = s.smsConfig?.templates?.VERIFY?.name ?? 'Code'
      await enqueueVerify(to, code, { templateId: tplId, paramName: pname })
    } else {
      await enqueueText(to, text || 'تست')
    }
    // ✅ FIXED: Ensure adminId exists before logging
    await logActivity({
      action: 'settings.sms.test',
      actorAdminId: adminId,
      entity: 'SiteSettings',
      entityId: '1',
      meta: { to: '***', mode: code ? 'verify' : 'text' },
      req
    })
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    return NextResponse.json(
      { ok: false, error: e?.message ?? 'send_failed' },
      { status: 400 }
    )
  }
  } catch (error) {
    return handleAdminApiError(error, 'SMS test send error:')
  }
}
