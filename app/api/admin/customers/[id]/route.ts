import { NextResponse } from 'next/server'
import { revalidateTag } from 'next/cache'
import prisma from '@/lib/prisma'
import { CACHE_TAGS } from '@/lib/cache'
import { requireRole, requireAdmin } from '@/lib/authz'
import { logActivity } from '@/lib/activity'
import { getCashBalance, getUserDebt, getSystemDebtCalculationMode } from '@/lib/finance'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { initZodFa } from '@/lib/zod-fa'
import { checkAdminRateLimit } from '@/lib/admin-rate-limit'
initZodFa()

const UpdateCustomerSchema = z.object({
  firstName: z.string().min(1).max(100).optional(),
  lastName: z.string().min(1).max(100).optional(),
  phone: z.string().min(10).max(20).optional(),
  isActive: z.boolean().optional(),
  frozen: z.boolean().optional(),
  password: z.string().min(6).max(100).optional(),
}).strict()

export const runtime = 'nodejs'

// Summary view with balances/transactions/notes
export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin()
  } catch {
    return NextResponse.json(
      { ok: false, error: 'unauthorized' },
      { status: 401 }
    )
  }
  const resolvedParams = await params
  const user = await prisma.user.findUnique({
    where: { id: resolvedParams.id },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      phone: true,
      isActive: true,
      kycStatus: true,
      frozen: true,
      createdAt: true
    } as any
  })
  if (!user)
    return NextResponse.json({ ok: false, error: 'not_found' }, { status: 404 })
  const [balances, transactions, notes] = await Promise.all([
    (prisma as any).balance.findMany({ where: { userId: resolvedParams.id } }),
    prisma.transaction.findMany({
      where: { userId: resolvedParams.id },
      orderBy: { createdAt: 'desc' },
      take: 100
    }),
    (prisma as any).userNote.findMany({
      where: { userId: resolvedParams.id },
      orderBy: { createdAt: 'desc' },
      take: 50
    })
  ])

  const [cash, debtMode] = await Promise.all([
    getCashBalance(resolvedParams.id),
    getSystemDebtCalculationMode()
  ])
  const debt = await getUserDebt(resolvedParams.id, debtMode)

  return NextResponse.json({
    ok: true,
    user,
    balances,
    transactions,
    notes,
    cash,
    debt,
    debtMode
  })
}

// Update fields (name/phone/active/password)
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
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
  const resolvedParams = await params
  const raw = await req.json().catch(() => ({}))
  const parsed = UpdateCustomerSchema.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: 'validation_error', details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    )
  }
  const { firstName, lastName, phone, isActive, frozen, password } = parsed.data
  const data: any = {}
  if (firstName !== undefined) data.firstName = firstName
  if (lastName !== undefined) data.lastName = lastName
  if (phone !== undefined) {
    const { toEnglishDigits } = await import('@/lib/persian')
    const d = toEnglishDigits(phone).replace(/\D/g, '')
    const p = d.length === 10 ? '0' + d : d
    data.phone = p
  }
  if (isActive !== undefined) data.isActive = isActive
  if (frozen !== undefined) data.frozen = frozen
  if (password !== undefined) data.hashedPassword = await bcrypt.hash(password, 10)
  const u = await prisma.user.update({ where: { id: resolvedParams.id }, data })
  await logActivity({
    action: 'ADMIN_USER_EDIT',
    entity: 'User',
    entityId: u.id
  })
  revalidateTag(CACHE_TAGS.ADMIN_CUSTOMERS)
  return NextResponse.json({ ok: true })
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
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
  const resolvedParams = await params
  await prisma.user.delete({ where: { id: resolvedParams.id } })
  revalidateTag(CACHE_TAGS.ADMIN_CUSTOMERS)
  return NextResponse.json({ ok: true })
}
