import { NextResponse } from 'next/server'
import { revalidateTag } from 'next/cache'
import prisma from '@/lib/prisma'
import { requireRole } from '@/lib/authz'
import { z } from 'zod'
import { CACHE_TAGS } from '@/lib/cache'
import { handleAdminApiError } from '@/lib/admin-api-error'
import { checkAdminRateLimit } from '@/lib/admin-rate-limit'

export const runtime = 'nodejs'

const updateSchema = z.object({
  name: z.string().min(2).optional(),
  symbol: z.string().min(2).optional(),
  price: z.number().positive().optional(),
  category: z.string().optional(),
  unit: z.enum(['GRAM', 'PIECE', 'UNIT', 'MESGHAL']).optional(),
  minOrderQty: z.number().positive().optional(),
  isActive: z.boolean().optional(),
  productType: z.enum(['COIN', 'MELTED', 'GOLD18', 'CUSTOM']).optional()
})

export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const resolvedParams = await params
  await requireRole(['SUPER_ADMIN', 'ADMIN', 'FINANCE'])
  const item = await prisma.product.findUnique({
    where: { id: resolvedParams.id }
  })
  if (!item)
    return NextResponse.json({ ok: false, error: 'not_found' }, { status: 404 })
  return NextResponse.json({ ok: true, item })
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const resolvedParams = await params
    const admin = await requireRole(['SUPER_ADMIN', 'ADMIN'])
    const adminId = (admin as any)?.userId ?? (admin as any)?.id
    await checkAdminRateLimit('CONTENT', req, adminId)
    const body = await req.json().catch(() => ({}))
    const parsed = updateSchema.safeParse(body)
    if (!parsed.success)
      return NextResponse.json({ ok: false, error: 'invalid' }, { status: 400 })

    const data: any = {}
    if (parsed.data.name) data.name = parsed.data.name
    if (parsed.data.symbol) data.symbol = parsed.data.symbol
    if (parsed.data.price) data.price = parsed.data.price
    if (parsed.data.category) data.category = parsed.data.category
    if (parsed.data.unit) data.unit = parsed.data.unit
    if (parsed.data.minOrderQty) data.minOrderQty = parsed.data.minOrderQty
    if (parsed.data.isActive !== undefined) data.isActive = parsed.data.isActive
    if (parsed.data.productType) data.productType = parsed.data.productType

    const item = await prisma.product.update({
      where: { id: resolvedParams.id },
      data
    })
    revalidateTag(CACHE_TAGS.PRODUCTS)
    return NextResponse.json({ ok: true, item })
  } catch (error) {
    return handleAdminApiError(error, 'PATCH /api/admin/products/[id]:')
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const resolvedParams = await params
    const admin = await requireRole(['SUPER_ADMIN', 'ADMIN'])
    const adminId = (admin as any)?.userId ?? (admin as any)?.id
    await checkAdminRateLimit('CONTENT', req, adminId)

    // بررسی وابستگی به PriceConfig
    const priceConfigCount = await prisma.priceConfig.count({
      where: { productId: resolvedParams.id }
    })
    if (priceConfigCount > 0) {
      return NextResponse.json(
        {
          ok: false,
          error: 'این کالا دارای تنظیمات قیمت‌گذاری است. ابتدا قیمت‌گذاری‌ها را حذف کنید.'
        },
        { status: 409 }
      )
    }

    // بررسی وابستگی به Trade
    const tradeCount = await prisma.trade.count({
      where: { productId: resolvedParams.id }
    })
    if (tradeCount > 0) {
      return NextResponse.json(
        {
          ok: false,
          error: 'این کالا در معاملات استفاده شده و قابل حذف نیست.'
        },
        { status: 409 }
      )
    }

    await prisma.product.delete({ where: { id: resolvedParams.id } })
    revalidateTag(CACHE_TAGS.PRODUCTS)
    return NextResponse.json({ ok: true })
  } catch (error) {
    return handleAdminApiError(error, 'DELETE /api/admin/products/[id]:')
  }
}
