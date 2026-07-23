import { NextResponse } from 'next/server'
import { requireRole } from '@/lib/authz'
import { getOtpDevEcho, setOtpDevEcho } from '@/lib/dev-flags'
import { z } from 'zod'
import { initZodFa } from '@/lib/zod-fa'
import { checkAdminRateLimit } from '@/lib/admin-rate-limit'
initZodFa()

const OtpConfigSchema = z.object({
  enabled: z.boolean(),
}).strict()

export const runtime = 'nodejs'

export async function GET() {
  try {
    await requireRole(['SUPER_ADMIN', 'ADMIN'])
  } catch {
    return NextResponse.json(
      { ok: false, error: 'unauthorized' },
      { status: 401 }
    )
  }
  return NextResponse.json({ ok: true, OTP_DEV_ECHO: getOtpDevEcho() })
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
  if (process.env.NODE_ENV === 'production')
    return NextResponse.json({ ok: false, error: 'forbidden' }, { status: 403 })
  const raw = await req.json().catch(() => ({}))
  const parsed = OtpConfigSchema.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: 'validation_error', details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    )
  }
  const { enabled } = parsed.data
  setOtpDevEcho(enabled)
  return NextResponse.json({ ok: true, OTP_DEV_ECHO: getOtpDevEcho() })
}
