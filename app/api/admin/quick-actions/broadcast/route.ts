import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireRole } from '@/lib/authz'
import { enqueueText } from '@/lib/sms-service'
import { handleAdminApiError } from '@/lib/admin-api-error'
import { z } from 'zod'
import { initZodFa } from '@/lib/zod-fa'
import { checkAdminRateLimit } from '@/lib/admin-rate-limit'
initZodFa()

const BroadcastSchema = z.object({
  message: z.string().min(1, 'متن پیام الزامی است').max(5000),
}).strict()

export const runtime = 'nodejs'

export async function POST(req: Request) {
  try {
    const admin = await requireRole(['SUPER_ADMIN', 'ADMIN'])
    const adminId = (admin as any)?.userId ?? (admin as any)?.id
    await checkAdminRateLimit('COMMUNICATION', req, adminId)
    const raw = await req.json().catch(() => ({}))
    const parsed = BroadcastSchema.safeParse(raw)
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: 'validation_error', details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      )
    }
    const { message } = parsed.data
    const users = await prisma.user.findMany({
      where: { isActive: true, phone: { not: '' } }
    })
    for (const u of users) {
      if (u.phone) enqueueText(u.phone, message)
    }
    return NextResponse.json({ ok: true, count: users.length })
  } catch (error) {
    return handleAdminApiError(error, 'Broadcast error:')
  }
}
