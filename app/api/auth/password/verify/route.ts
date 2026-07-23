import { NextResponse } from 'next/server'
import { z } from 'zod'
import prisma from '@/lib/prisma'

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

  // IMPORTANT: Do NOT consume the OTP here.
  // The reset step needs the same code to still be valid.
  // We only consume the code when the password is actually changed.
  return NextResponse.json({ ok: true })
}
