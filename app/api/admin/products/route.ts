import { NextResponse } from 'next/server'
import { revalidateTag } from 'next/cache'
import prisma from '@/lib/prisma'
import { requireRole } from '@/lib/authz'
import { z } from 'zod'
import { serializeProducts } from '@/lib/serializers'
import { CACHE_TAGS } from '@/lib/cache'
import { handleAdminApiError } from '@/lib/admin-api-error'
import { checkAdminRateLimit } from '@/lib/admin-rate-limit'

export const runtime = 'nodejs'

const createSchema = z.object({
  symbol: z.string().min(2),
  name: z.string().min(2),
  price: z.number().positive().optional(),
  productType: z.enum(['COIN', 'MELTED', 'GOLD18', 'CUSTOM']).optional(),
  category: z.string().optional(),
  unit: z.enum(['GRAM', 'PIECE', 'UNIT', 'MESGHAL']).optional(),
  minOrderQty: z.number().positive().optional(),
  isActive: z.boolean().optional()
})

export async function GET(req: Request) {
  await requireRole(['SUPER_ADMIN', 'ADMIN', 'FINANCE'])
  const { searchParams } = new URL(req.url)
  const q = searchParams.get('q')?.trim()
  const onlyActive = searchParams.get('active') === 'true'
  const where: any = {}
  if (q) where.OR = [{ name: { contains: q } }, { symbol: { contains: q } }]
  if (onlyActive) where.isActive = true
  const items = await prisma.product.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: 200
  })
  const serializedItems = serializeProducts(items)
  return NextResponse.json({ ok: true, items: serializedItems })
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

    const data = {
      symbol: parsed.data.symbol,
      name: parsed.data.name,
      price: parsed.data.price || 0,
      productType: parsed.data.productType || 'CUSTOM',
      category: parsed.data.category || 'عمومی',
      unit: parsed.data.unit || 'GRAM',
      minOrderQty: parsed.data.minOrderQty || 0,
      isActive: parsed.data.isActive !== undefined ? parsed.data.isActive : true
    }

    const p = await prisma.product.create({ data })
    revalidateTag(CACHE_TAGS.PRODUCTS)
    const { serializeProduct } = await import('@/lib/serializers')
    return NextResponse.json({ ok: true, item: serializeProduct(p) })
  } catch (error) {
    return handleAdminApiError(error, 'POST /api/admin/products:')
  }
}
