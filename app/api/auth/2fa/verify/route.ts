import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import prisma from '@/lib/prisma'
import { z } from 'zod'

const schema = z.object({ code: z.string().min(4) })

export async function POST(req: Request) {
  const session = await auth()
  if (!session?.user?.id)
    return NextResponse.json({ ok: false }, { status: 401 })
  const body = await req.json()
  const parse = schema.safeParse(body)
  if (!parse.success)
    return NextResponse.json({ ok: false, message: 'نامعتبر' }, { status: 400 })
  const { code } = parse.data

  const otp = await prisma.oTPCode.findFirst({
    where: {
      userId: session.user.id,
      code,
      purpose: 'WITHDRAWAL',
      expiresAt: { gt: new Date() },
      consumedAt: null
    }
  })
  if (!otp)
    return NextResponse.json(
      { ok: false, message: 'کد اشتباه یا منقضی' },
      { status: 400 }
    )
  await prisma.oTPCode.update({
    where: { id: otp.id },
    data: { consumedAt: new Date() }
  })
  return NextResponse.json({ ok: true })
}
