import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireRole } from '@/lib/authz'
import { broadcastPriceUpdate } from '@/lib/broadcasters/price-signal'
import { handleAdminApiError } from '@/lib/admin-api-error'
import { z } from 'zod'
import { initZodFa } from '@/lib/zod-fa'
import { checkAdminRateLimit } from '@/lib/admin-rate-limit'
initZodFa()

const QuickPriceSchema = z.object({
  symbol: z.string().min(1).max(100),
  price: z.number().finite().min(0).max(1_000_000_000_000),
}).strict()

export const runtime = 'nodejs'

export async function POST(req: Request) {
  try {
    const admin = await requireRole(['SUPER_ADMIN', 'ADMIN'])
    const adminId = (admin as any)?.userId ?? (admin as any)?.id ?? 'unknown'
    await checkAdminRateLimit('FINANCIAL_CRITICAL', req, adminId)
    const raw = await req.json().catch(() => ({}))
    const parsed = QuickPriceSchema.safeParse(raw)
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: 'validation_error', details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      )
    }
    const { symbol, price } = parsed.data
    await prisma.priceConfig.upsert({
      where: { id: symbol },
      update: { rates: { price } as any },
      create: { id: symbol, formula: 'FIXED', rates: { price } as any } as any
    })

    // ✅ Broadcast price update signal to all connected clients
    broadcastPriceUpdate()

    return NextResponse.json({ ok: true })
  } catch (error) {
    return handleAdminApiError(error, 'Quick price error:')
  }
}
