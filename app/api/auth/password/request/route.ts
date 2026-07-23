export const runtime = 'nodejs'
import crypto from 'crypto'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import prisma from '@/lib/prisma'
import { sendVerifySms } from '@/lib/sms'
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
  const { phone } = parse.data

  const rl = await rateLimitKey(
    `recover:${phone}`,
    Number(process.env.SMS_RL_LIMIT ?? 5),
    Number(process.env.SMS_RL_WINDOW ?? 300)
  )
  if (!rl.allowed)
    return NextResponse.json(
      { ok: false, message: 'تلاش بیش از حد. بعداً تلاش کنید.' },
      { status: 429 }
    )

  const user = await prisma.user.findFirst({ where: { phone } })
  if (!user) return NextResponse.json({ ok: true }) // avoid user enumeration

  const code = crypto.randomInt(100000, 999999).toString()
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000)
  await prisma.oTPCode.create({
    data: {
      userId: user.id,
      phone,
      code,
      purpose: 'CHANGE_PASSWORD',
      expiresAt
    }
  })
  await sendVerifySms({ to: phone, code, purpose: 'otp.passwordReset' })
  await logActivity({
    action: 'PASSWORD_RESET_REQUEST',
    actorUserId: user.id,
    req
  })
  return NextResponse.json({ ok: true })
}
