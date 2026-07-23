import { NextResponse } from 'next/server'
import { z } from 'zod'
import prisma from '@/lib/prisma'
import bcrypt from 'bcryptjs'
import { validateStrongPassword } from '@/lib/utils'

const schema = z.object({
  phone: z.string().min(10),
  code: z.string().min(4),
  // Strong password policy is enforced below; keep schema aligned to avoid confusing UX.
  newPassword: z.string().min(10)
})

export async function POST(req: Request) {
  const body = await req.json()
  const parse = schema.safeParse(body)
  if (!parse.success)
    return NextResponse.json(
      { ok: false, message: 'اطلاعات نامعتبر' },
      { status: 400 }
    )
  const { phone, code, newPassword } = parse.data

  // Enforce strong password policy
  const pwdCheck = validateStrongPassword(newPassword)
  if (!pwdCheck.ok) {
    return NextResponse.json(
      { ok: false, message: 'رمز عبور ضعیف است', details: pwdCheck.errors },
      { status: 400 }
    )
  }

  const otp = await prisma.oTPCode.findFirst({
    where: {
      phone,
      code,
      purpose: 'CHANGE_PASSWORD',
      expiresAt: { gt: new Date() },
      consumedAt: null
    }
  })
  if (!otp)
    return NextResponse.json(
      { ok: false, message: 'کد نامعتبر یا منقضی است' },
      { status: 400 }
    )

  const user = await prisma.user.findFirst({ where: { phone } })
  if (!user)
    return NextResponse.json(
      { ok: false, message: 'کد نامعتبر یا منقضی است' },
      { status: 400 }
    )

  const hashed = await bcrypt.hash(newPassword, 10)
  await prisma.user.update({
    where: { id: user.id },
    data: { hashedPassword: hashed }
  })
  await prisma.oTPCode.update({
    where: { id: otp.id },
    data: { consumedAt: new Date() }
  })
  try {
    const { notifySIEM } = await import('@/lib/monitoring')
    await notifySIEM({
      type: 'password_reset',
      severity: 'high',
      actorUserId: user.id
    })
  } catch {}
  return NextResponse.json({ ok: true })
}
