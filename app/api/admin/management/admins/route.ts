import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireRole } from '@/lib/authz'
import { z } from 'zod'
import { initZodFa } from '@/lib/zod-fa'
import { checkAdminRateLimit } from '@/lib/admin-rate-limit'
initZodFa()

const CreateAdminSchema = z.object({
  userId: z.string().min(1, 'userId is required'),
  role: z.enum(['SUPER_ADMIN', 'ADMIN', 'FINANCE']).optional(),
  isActive: z.boolean().optional(),
}).strict()

export const runtime = 'nodejs'

export async function GET() {
  try {
    await requireRole(['SUPER_ADMIN'])
  } catch {
    return NextResponse.json(
      { ok: false, error: 'unauthorized' },
      { status: 401 }
    )
  }
  const items = await prisma.admin.findMany({
    include: {
      user: {
        select: {
          id: true,
          email: true,
          phone: true,
          firstName: true,
          lastName: true
        }
      }
    }
  })
  return NextResponse.json({ ok: true, items })
}

export async function POST(req: Request) {
  try {
    const admin = await requireRole(['SUPER_ADMIN'])
    const adminId = (admin as any)?.userId ?? (admin as any)?.id
    await checkAdminRateLimit('ADMINISTRATIVE', req, adminId)
  } catch {
    return NextResponse.json(
      { ok: false, error: 'unauthorized' },
      { status: 401 }
    )
  }
  const raw = await req.json().catch(() => ({}))
  const parsed = CreateAdminSchema.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: 'validation_error', details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    )
  }
  const { userId, role, isActive } = parsed.data
  const data: any = {}
  if (role) data.role = role
  if (typeof isActive === 'boolean') data.isActive = isActive
  await prisma.admin.upsert({
    where: { userId },
    update: data,
    create: { userId, ...data, permissions: ['*'] }
  })
  return NextResponse.json({ ok: true })
}
