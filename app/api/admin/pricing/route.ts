import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireRole } from '@/lib/authz'
import { z } from 'zod'
import { broadcastPriceUpdate } from '@/lib/broadcasters/price-signal'
import { serializePriceConfigsWithProducts } from '@/lib/serializers'
import { CACHE_TAGS, invalidateCache } from '@/lib/cache'
import { handleAdminApiError } from '@/lib/admin-api-error'
import { checkAdminRateLimit } from '@/lib/admin-rate-limit'
import { initZodFa } from '@/lib/zod-fa'
import { isPricingFormulaSafe } from '@/lib/pricing'
initZodFa()

export const runtime = 'nodejs'

const DeleteSchema = z.object({
  id: z.string().min(1),
}).strict()

const createSchema = z.object({
  id: z.string().optional(),
  productId: z.string().optional(),
  side: z.enum(['BUY', 'SELL']).optional(),
  tier: z.string().optional(),
  buySpread: z.number().optional(),
  sellSpread: z.number().optional(),
  buySpreadType: z.enum(['FIXED', 'PERCENT']).optional(),
  sellSpreadType: z.enum(['FIXED', 'PERCENT']).optional(),
  formula: z.string().max(500).optional(),
  rates: z.any().optional(),
  startsAt: z.string().optional(),
  endsAt: z.string().optional(),
  active: z.boolean().optional(),
  available: z.boolean().optional(),
  mode: z.enum(['SPOT', 'FIXED', 'FORMULA']).optional(),
  fixedPrice: z.number().optional(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'SCHEDULED', 'ARCHIVED']).optional(),
  changeReason: z.string().optional(),
  createdBy: z.string().optional()
})

export async function GET(req: Request) {
  try {
    // Avoid DB access at build time or when DB URL is missing
    if (process.env.SKIP_DB_DURING_BUILD === '1' || !process.env.DATABASE_URL) {
      return NextResponse.json({ ok: true, items: [] })
    }
    await requireRole(['SUPER_ADMIN', 'ADMIN', 'FINANCE'])
    const { searchParams } = new URL(req.url)
    const productId = searchParams.get('productId') ?? undefined
    const active = searchParams.get('active')
    const status = searchParams.get('status')
    const where: any = {}
    if (productId) where.productId = productId
    if (active === 'true') where.active = true
    if (active === 'false') where.active = false
    if (status) where.status = status
    const items = await prisma.priceConfig.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      take: 200,
      include: {
        product: {
          select: {
            id: true,
            name: true,
            symbol: true,
            price: true,
            minOrderQty: true
          }
        }
      }
    })
    // ✅ FIXED: Serialize Decimal fields to numbers before returning
    const serializedItems = serializePriceConfigsWithProducts(items as any)
    return NextResponse.json({ ok: true, items: serializedItems })
  } catch (error) {
    return handleAdminApiError(error, 'Pricing API error:')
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
        { ok: false, error: 'invalid', details: parsed.error.issues },
        { status: 400 }
      )
    }

    const data = parsed.data as any

    // Validate formula syntax before saving
    if (data.formula && !isPricingFormulaSafe(data.formula)) {
      return NextResponse.json(
        { ok: false, error: 'Invalid pricing formula' },
        { status: 400 }
      )
    }

    // Handle startsAt - convert to Date or null
    if (data.startsAt && data.startsAt.trim() !== '') {
      try {
        const date = new Date(data.startsAt)
        data.startsAt = !isNaN(date.getTime()) ? date : null
      } catch (error) {
        console.error('Invalid startsAt date:', data.startsAt)
        data.startsAt = null
      }
    } else {
      data.startsAt = null
    }

    // Handle endsAt - convert to Date or null
    if (data.endsAt && data.endsAt.trim() !== '') {
      try {
        const date = new Date(data.endsAt)
        data.endsAt = !isNaN(date.getTime()) ? date : null
      } catch (error) {
        console.error('Invalid endsAt date:', data.endsAt)
        data.endsAt = null
      }
    } else {
      data.endsAt = null
    }

    if (!data.status) data.status = 'PUBLISHED'

    const writeData: any = {
      product: data.productId
        ? { connect: { id: data.productId } }
        : undefined,
      side: data.side,
      buySpread: data.buySpread,
      sellSpread: data.sellSpread,
      buySpreadType: data.buySpreadType,
      sellSpreadType: data.sellSpreadType,
      formula: data.formula,
      rates: data.rates,
      startsAt: data.startsAt,
      endsAt: data.endsAt,
      active: data.active,
      available: data.available,
      mode: data.mode,
      fixedPrice: data.fixedPrice,
      status: data.status,
      changeReason: data.changeReason,
      createdBy: data.createdBy
    }

    const item = data.id
      ? await prisma.priceConfig.update({
          where: { id: data.id },
          data: writeData
        })
      : await prisma.priceConfig.create({
          data: writeData
        })

    // Fetch the created/updated item with product details
    const createdItem = await prisma.priceConfig.findUnique({
      where: { id: item.id },
      include: {
        product: {
          select: {
            id: true,
            name: true,
            symbol: true,
            price: true,
            minOrderQty: true
          }
        }
      }
    })

    broadcastPriceUpdate()
    await invalidateCache(CACHE_TAGS.PRICING)

    // ✅ FIXED: Serialize Decimal fields to numbers before returning
    if (createdItem) {
      const serializedItem = serializePriceConfigsWithProducts([
        createdItem as any
      ])[0]
      return NextResponse.json({ ok: true, item: serializedItem })
    }

    return NextResponse.json({ ok: true, item: null })
  } catch (error) {
    return handleAdminApiError(error, 'Pricing POST error:')
  }
}

export async function DELETE(req: Request) {
  try {
    const admin = await requireRole(['SUPER_ADMIN', 'ADMIN'])
    const adminId = (admin as any)?.userId ?? (admin as any)?.id
    await checkAdminRateLimit('CONTENT', req, adminId)
    const body = await req.json().catch(() => ({}))
    const parsed = DeleteSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: 'validation_error', details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      )
    }
    const { id } = parsed.data

    await prisma.priceConfig.delete({
      where: { id }
    })

    broadcastPriceUpdate()
    await invalidateCache(CACHE_TAGS.PRICING)

    return NextResponse.json({ ok: true })
  } catch (error) {
    return handleAdminApiError(error, 'Delete pricing error:')
  }
}
