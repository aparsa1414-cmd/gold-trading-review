import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireRole } from '@/lib/authz'
import { z } from 'zod'
import { broadcastPriceUpdate } from '@/lib/broadcasters/price-signal'
import { handleAdminApiError } from '@/lib/admin-api-error'
import { checkAdminRateLimit } from '@/lib/admin-rate-limit'
import { supersedeProductPriceSet } from '@/lib/price-set'
import { invalidatePriceCache } from '@/lib/price-cache'

export const runtime = 'nodejs'

const updateSchema = z.object({
  sellToCustomerPrice: z.number().positive().optional(),
  buyFromCustomerPrice: z.number().positive().optional(),
  basePrice: z.number().positive().optional(),
  currencyUnit: z.string().optional(),
  pricingSource: z.enum(['MANUAL', 'LIVE_API', 'LIVE_API_FORMULA']).optional(),
  liveProvider: z.string().nullable().optional(),
  providerSymbol: z.string().nullable().optional(),
  fallbackToManual: z.boolean().optional(),
  maxAllowedStaleSeconds: z.number().int().positive().nullable().optional(),
  mode: z.enum(['SPOT', 'FIXED', 'FORMULA']).optional(),
  rates: z.record(z.number()).optional(),
  sellFormula: z.string().nullable().optional(),
  buyFormula: z.string().nullable().optional(),
  sellSpread: z.number().nullable().optional(),
  buySpread: z.number().nullable().optional(),
  sellSpreadType: z.string().nullable().optional(),
  buySpreadType: z.string().nullable().optional(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'SCHEDULED', 'ARCHIVED']).optional(),
  active: z.boolean().optional(),
  available: z.boolean().optional(),
  startsAt: z.string().nullable().optional(),
  endsAt: z.string().nullable().optional()
})

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    await requireRole(['SUPER_ADMIN', 'ADMIN', 'FINANCE'])

    const record = await prisma.productPriceSet.findUnique({
      where: { id },
      include: {
        product: {
          select: { id: true, name: true, symbol: true }
        }
      }
    })

    if (!record) {
      return NextResponse.json({ ok: false, error: 'not_found' }, { status: 404 })
    }

    return NextResponse.json({
      ok: true,
      item: {
        ...record,
        sellToCustomerPrice: Number(record.sellToCustomerPrice),
        buyFromCustomerPrice: Number(record.buyFromCustomerPrice),
        basePrice: Number(record.basePrice),
        sellSpread: record.sellSpread ? Number(record.sellSpread) : null,
        buySpread: record.buySpread ? Number(record.buySpread) : null
      }
    })
  } catch (error) {
    return handleAdminApiError(error, 'Pricing V2 GET by id error:')
  }
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const admin = await requireRole(['SUPER_ADMIN', 'ADMIN'])
    const adminId = (admin as any)?.userId ?? (admin as any)?.id
    await checkAdminRateLimit('CONTENT', req, adminId)

    const body = await req.json().catch(() => ({}))
    const parsed = updateSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: 'validation_error', details: parsed.error.issues },
        { status: 400 }
      )
    }

    const record = await supersedeProductPriceSet(id, parsed.data as any, adminId)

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
    if (message.includes('not found')) {
      return NextResponse.json({ ok: false, error: 'not_found' }, { status: 404 })
    }
    if (message.includes('validation failed')) {
      return NextResponse.json(
        { ok: false, error: 'validation_error', details: message },
        { status: 400 }
      )
    }
    return handleAdminApiError(error, 'Pricing V2 PATCH error:')
  }
}
