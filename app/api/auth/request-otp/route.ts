export const runtime = 'nodejs'
import crypto from 'crypto'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import prisma from '@/lib/prisma'
import { toEnglishDigits } from '@/lib/persian'
import { logActivity } from '@/lib/activity'
import { rateLimitKey } from '@/lib/rate-limit'

const schema = z.object({ phone: z.string().min(10) })

export async function POST(req: Request) {
  const body = await req.json()
  const parse = schema.safeParse(body)
  if (!parse.success)
    return NextResponse.json(
      { ok: false, message: 'شماره موبایل نامعتبر است' },
      { status: 400 }
    )
  let { phone } = parse.data as { phone: string }
  // Normalize phone: keep last 11 digits, ensure leading 0
  const digits = toEnglishDigits(phone).replace(/\D/g, '')
  const last11 = digits.slice(-11)
  if (last11.length === 11)
    phone = last11.startsWith('0') ? last11 : '0' + last11.slice(-10)

  // Rate limit per phone
  const rl = await rateLimitKey(
    `otp:${phone}`,
    Number(process.env.SMS_RL_LIMIT ?? 5),
    Number(process.env.SMS_RL_WINDOW ?? 300)
  )
  if (!rl.allowed)
    return NextResponse.json(
      { ok: false, message: 'تلاش بیش از حد. بعداً تلاش کنید.' },
      { status: 429 }
    )
  const code = crypto.randomInt(100000, 999999).toString()
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000)

  await prisma.oTPCode.create({
    data: { phone, code, purpose: 'LOGIN', expiresAt }
  })
  try {
    const { enqueueVerify } = await import('@/lib/sms-service')
    await enqueueVerify(phone, code)
  } catch (e) {
    // Echo code in dev if enabled
    if (
      process.env.NODE_ENV !== 'production' &&
      process.env.OTP_DEV_ECHO === 'true'
    ) {
      console.log('[OTP][DEV] code for', phone, '=>', code)
      // ✅ FIXED: Removed logActivity call - OTP requests are pre-authentication, no actor available
      // This was just telemetry and not security-critical
      return NextResponse.json({
        ok: true,
        devCode: code,
        devHint: 'OTP_DEV_ECHO'
      })
    }
    console.warn('[OTP] SMS skipped:', (e as any)?.message)
  }
  // ✅ FIXED: Removed logActivity call - OTP requests are pre-authentication, no actor available
  // This was just telemetry and not security-critical

  return NextResponse.json({ ok: true })
}
