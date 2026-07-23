import { NextResponse } from 'next/server'
import { requireRole } from '@/lib/authz'
import prisma from '@/lib/prisma'
import { updateSettings, getSettings } from '@/lib/settings'
import { z } from 'zod'
import { initZodFa } from '@/lib/zod-fa'
import { checkAdminRateLimit } from '@/lib/admin-rate-limit'
initZodFa()

const FraudPatchSchema = z.object({}).passthrough()

const FraudPostSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('freeze'),
    userId: z.string().min(1),
    reason: z.string().min(1).max(500).optional(),
  }).strict(),
  z.object({
    action: z.literal('force2fa'),
    userId: z.string().min(1),
  }).strict(),
])

export const runtime = 'nodejs'

export async function GET() {
  try {
    await requireRole(['SUPER_ADMIN', 'ADMIN', 'FINANCE'])
  } catch {
    return NextResponse.json(
      { ok: false, error: 'unauthorized' },
      { status: 401 }
    )
  }
  try {
    const s = await getSettings()
    return NextResponse.json({
      ok: true,
      fraudConfig: (s as any).fraudConfig ?? {}
    })
  } catch (e: any) {
    return NextResponse.json(
      { ok: false, error: e?.message ?? 'server_error' },
      { status: 500 }
    )
  }
}

export async function PATCH(req: Request) {
  let admin: any
  try {
    admin = await requireRole(['SUPER_ADMIN', 'ADMIN'])
  } catch {
    return NextResponse.json(
      { ok: false, error: 'unauthorized' },
      { status: 401 }
    )
  }
  const adminId = (admin as any)?.userId ?? (admin as any)?.id
  await checkAdminRateLimit('ADMINISTRATIVE', req, adminId)
  try {
    const raw = await req.json().catch(() => ({}))
    const parsed = FraudPatchSchema.safeParse(raw)
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: 'validation_error', details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      )
    }
    const s = await updateSettings({ fraudConfig: parsed.data })
    return NextResponse.json({
      ok: true,
      fraudConfig: (s as any).fraudConfig ?? {}
    })
  } catch (e: any) {
    return NextResponse.json(
      { ok: false, error: e?.message ?? 'server_error' },
      { status: 500 }
    )
  }
}

export async function POST(req: Request) {
  let admin: any
  try {
    admin = await requireRole(['SUPER_ADMIN', 'ADMIN'])
  } catch {
    return NextResponse.json(
      { ok: false, error: 'unauthorized' },
      { status: 401 }
    )
  }
  const adminId = (admin as any)?.userId ?? (admin as any)?.id
  await checkAdminRateLimit('ADMINISTRATIVE', req, adminId)
  try {
    const raw = await req.json().catch(() => ({}))
    const parsed = FraudPostSchema.safeParse(raw)
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: 'validation_error', details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      )
    }
    if (parsed.data.action === 'freeze') {
      const { userId, reason } = parsed.data
      await prisma.user.update({
        where: { id: userId },
        data: { frozen: true }
      })

      // ثبت لاگ فعالیت
      await prisma.activity.create({
        data: {
          userId: userId,
          action: 'ACCOUNT_FROZEN',
          details: { reason: reason || 'قفل دستی توسط ادمین' }
        }
      })

      return NextResponse.json({ ok: true })
    }
    if (parsed.data.action === 'force2fa') {
      const { userId } = parsed.data
      await prisma.user.update({
        where: { id: userId },
        data: { twoFactorEnabled: true }
      })
      return NextResponse.json({ ok: true })
    }
    return NextResponse.json(
      { ok: false, error: 'unknown_action' },
      { status: 400 }
    )
  } catch (e: any) {
    return NextResponse.json(
      { ok: false, error: e?.message ?? 'server_error' },
      { status: 500 }
    )
  }
}
