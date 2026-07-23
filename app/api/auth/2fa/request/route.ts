export const runtime = 'nodejs'
import crypto from 'crypto'
import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import prisma from '@/lib/prisma'
import { sendVerifySms } from '@/lib/sms'
import { rateLimitKey } from '@/lib/rate-limit'

export async function POST() {
  const session = await auth()
  if (!session?.user?.id)
    return NextResponse.json({ ok: false }, { status: 401 })
  const user = await prisma.user.findUnique({ where: { id: session.user.id } })
  if (!user?.phone)
    return NextResponse.json(
      { ok: false, message: 'شماره ثبت نشده' },
      { status: 400 }
    )

  const rl = await rateLimitKey(
    `2fa:${user.phone}`,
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
    data: {
      userId: user.id,
      phone: user.phone,
      code,
      purpose: 'WITHDRAWAL',
      expiresAt
    }
  })
  await sendVerifySms({ to: user.phone, code })
  return NextResponse.json({ ok: true })
}
