import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireRole } from '@/lib/authz'
import { z } from 'zod'
import { broadcastPriceUpdate } from '@/lib/broadcasters/price-signal'
import { handleAdminApiError } from '@/lib/admin-api-error'
import { checkAdminRateLimit } from '@/lib/admin-rate-limit'
import { createProductPriceSet } from '@/lib/price-set'
import { invalidatePriceCache } from '@/lib/price-cache'

export const runtime = 'nodejs'

const createSchema = z.object({
  productId: z.string().min(1),
  sellToCustomerPrice: z.number().positive(),
  buyFromCustomerPrice: z.number().positive(),
  basePrice: z.number().positive(),
  currencyUnit: z.string().optional().default('TOMAN'),
  pricingSource: z.enum(['MANUAL', 'LIVE_API', 'LIVE_API_FORMULA']).optional().default('MANUAL'),
  liveProvider: z.string().nullable().optional(),
  providerSymbol: z.string().nullable().optional(),
  fallbackToManual: z.boolean().optional().default(false),
  maxAllowedStaleSeconds: z.number().int().positive().nullable().optional(),
  mode: z.enum(['SPOT', 'FIXED', 'FORMULA']).optional().default('SPOT'),
  rates: z.record(z.number()).optional(),
  sellFormula: z.string().nullable().optional(),
  buyFormula: z.string().nullable().optional(),
  sellSpread: z.number().nullable().optional(),
  buySpread: z.number().nullable().optional(),
  sellSpreadType: z.string().nullable().optional(),
  buySpreadType: z.string().nullable().optional(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'SCHEDULED', 'ARCHIVED']).optional().default('DRAFT'),
  active: z.boolean().optional(),
  available: z.boolean().optional().default(true),
  startsAt: z.string().nullable().optional(),
  endsAt: z.string().nullable().optional()
})

export async function GET(req: Request) {
  try {
    if (process.env.SKIP_DB_DURING_BUILD === '1' || !process.env.DATABASE_URL) {
      return NextResponse.json({ ok: true, items: [] })
    }
    await requireRole(['SUPER_ADMIN', 'ADMIN', 'FINANCE'])
    const { searchParams } = new URL(req.url)
    const productId = searchParams.get('productId') ?? undefined
    const active = searchParams.get('active')
    const status = searchParams.get('status')
    const pricingSource = searchParams.get('pricingSource')

    const where: any = {}
    if (productId) where.productId = productId
    if (active === 'true') where.active = true
    if (active === 'false') where.active = false
    if (status) where.status = status
    if (pricingSource) where.pricingSource = pricingSource

    const items = await prisma.productPriceSet.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 200,
      include: {
        product: {
          select: {
            id: true, name: true, symbol: true
          }
        }
      }
    })

    const serialized = items.map((item) => ({
      ...item,
      sellToCustomerPrice: Number(item.sellToCustomerPrice),
      buyFromCustomerPrice: Number(item.buyFromCustomerPrice),
      basePrice: Number(item.basePrice),
      sellSpread: item.sellSpread ? Number(item.sellSpread) : null,
      buySpread: item.buySpread ? Number(item.buySpread) : null
    }))

    return NextResponse.json({ ok: true, items: serialized })
  } catch (error) {
    return handleAdminApiError(error, 'Pricing V2 GET error:')
  }
}

export async function POST(req: Request) {
  try {
    const admin = await requireRole(['SUPER_ADMIN', 'ADMIN'])
    const adminId = (admin as any)?.userId ?? (admin as any)?.id
    await checkAdminRateLimit('CONTENT', req, adminId)

    const body = await req.json().catch(() => ({}))
    const parsed = createSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: 'validation_error', details: parsed.error.issues },
        { status: 400 }
      )
    }

    const record = await createProductPriceSet(parsed.data as any, adminId)

    invalidatePriceCache()
    broadcastPriceUpdate()

    return NextResponse.json({
      ok: true,
      item: {
        ...record,
        sellToCustomerPrice: Number(record.sellToCustomerPrice),
        buyFromCustomerPrice: Number(record.buyFromCustomerPrice),
        basePrice: Number(record.basePrice)
      }
    })
  } catch (error) {
    const message = String((error as any)?.message || '')
    if (message.includes('validation failed')) {
      return NextResponse.json(
        { ok: false, error: 'validation_error', details: message },
        { status: 400 }
      )
    }
    return handleAdminApiError(error, 'Pricing V2 POST error:')
  }
}
