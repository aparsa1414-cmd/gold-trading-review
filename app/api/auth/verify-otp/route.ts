import { NextResponse } from 'next/server'
import { z } from 'zod'
import prisma from '@/lib/prisma'
import { registerFailedAttemptByPhone } from '@/lib/lockout'
import { rateLimitKey } from '@/lib/rate-limit'

const schema = z.object({ phone: z.string().min(10), code: z.string().min(4) })

export async function POST(req: Request) {
  const body = await req.json()
  const parse = schema.safeParse(body)
  if (!parse.success)
    return NextResponse.json(
      { ok: false, message: 'اطلاعات نامعتبر' },
      { status: 400 }
    )
  const { phone, code } = parse.data

  const rl = await rateLimitKey(
    `otp-verify:${phone}`,
    10,
    300
  )
  if (!rl.allowed)
    return NextResponse.json(
      { ok: false, message: 'تلاش بیش از حد. بعداً تلاش کنید.' },
      { status: 429 }
    )

  const otp = await prisma.oTPCode.findFirst({
    where: {
      phone,
      code,
      purpose: 'LOGIN',
      expiresAt: { gt: new Date() },
      consumedAt: null
    }
  })
  if (!otp) {
    await registerFailedAttemptByPhone(phone)
    return NextResponse.json(
      { ok: false, message: 'کد نامعتبر یا منقضی است' },
      { status: 400 }
    )
  }

  await prisma.oTPCode.update({
    where: { id: otp.id },
    data: { consumedAt: new Date() }
  })
  return NextResponse.json({ ok: true })
}
