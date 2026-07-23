import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { checkAdminRateLimit } from '@/lib/admin-rate-limit'

export const runtime = 'nodejs'

const schema = z.object({
  email: z.string().email().optional(),
  phone: z.string().min(8).optional(),
  password: z.string().min(6),
  role: z.enum(['SUPER_ADMIN', 'ADMIN', 'FINANCE']).optional()
}).strict()

export async function POST(req: Request) {
  if (process.env.NODE_ENV === 'production') {
    return NextResponse.json(
      { ok: false, message: 'disabled in production' },
      { status: 403 }
    )
  }
  await checkAdminRateLimit('ADMINISTRATIVE', req, 'bootstrap')
  const body = await req.json().catch(() => null)
  const parse = schema.safeParse(body)
  if (!parse.success)
    return NextResponse.json(
      { ok: false, message: 'invalid payload' },
      { status: 400 }
    )
  const { email, phone, password, role } = parse.data
  if (!email && !phone)
    return NextResponse.json(
      { ok: false, message: 'email or phone required' },
      { status: 400 }
    )

  const hashed = await bcrypt.hash(password, 10)
  let user = await prisma.user.findFirst({
    where: { OR: [{ email: email ?? '' }, { phone: phone ?? '' }] }
  })
  if (!user) {
    user = await prisma.user.create({
      data: {
        email: email ?? '',
        phone: phone ?? '',
        hashedPassword: hashed,
        isActive: true
      }
    })
  } else {
    await prisma.user.update({
      where: { id: user.id },
      data: {
        hashedPassword: hashed,
        isActive: true,
        email: email ?? user.email ?? undefined,
        phone: phone ?? user.phone ?? undefined
      }
    })
  }

  await prisma.admin.upsert({
    where: { userId: user.id },
    update: { isActive: true, role: (role ?? 'SUPER_ADMIN') as any },
    create: {
      userId: user.id,
      isActive: true,
      role: (role ?? 'SUPER_ADMIN') as any,
      permissions: ['*']
    }
  })

  return NextResponse.json({ ok: true, userId: user.id })
}
