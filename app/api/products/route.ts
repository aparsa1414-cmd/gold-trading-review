import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { serializeProducts } from '@/lib/serializers'

export const runtime = 'nodejs'

// Fast HEAD for health-checks / preflight: avoid DB work.
export async function HEAD() {
  return new Response(null, {
    status: 200,
    headers: { 'Cache-Control': 'public, max-age=60' }
  })
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const activeOnly = searchParams.get('active') !== 'false'

  let items = await prisma.product.findMany({
    where: { isActive: activeOnly ? true : undefined },
    orderBy: { createdAt: 'desc' },
    take: 500,
    select: {
      id: true,
      name: true,
      symbol: true,
      price: true,
      category: true,
      unit: true,
      minOrderQty: true,
      isActive: true,
      createdAt: true,
      updatedAt: true
    }
  })

  // If no products found, create sample products
  if (items.length === 0) {
    console.log('No products found, creating sample products...')
    await createSampleProducts()
    items = await prisma.product.findMany({
      where: { isActive: activeOnly ? true : undefined },
      orderBy: { createdAt: 'desc' },
      take: 500,
      select: {
        id: true,
        name: true,
        symbol: true,
        price: true,
        category: true,
        unit: true,
        minOrderQty: true,
        isActive: true,
        createdAt: true,
        updatedAt: true
      }
    })
  }

  return NextResponse.json(
    { ok: true, items: serializeProducts(items as any) },
    {
      headers: { 'Cache-Control': 'public, max-age=60' }
    }
  )
}

async function createSampleProducts() {
  try {
    const sampleProducts = [
      {
        symbol: 'GOLD18',
        name: 'طلای ۱۸ عیار',
        price: 2500000,
        category: 'طلا',
        unit: 'GRAM',
        minOrderQty: 1,
        isActive: true
      },
      {
        symbol: 'COIN',
        name: 'سکه طلا',
        price: 3000000,
        category: 'سکه',
        unit: 'PIECE',
        minOrderQty: 1,
        isActive: true
      },
      {
        symbol: 'MELTED',
        name: 'طلا آب‌شده',
        price: 2400000,
        category: 'طلا',
        unit: 'GRAM',
        minOrderQty: 1,
        isActive: true
      }
    ]

    for (const productData of sampleProducts) {
      const existing = await prisma.product.findFirst({
        where: { symbol: productData.symbol }
      })

      if (!existing) {
        const product = await prisma.product.create({
          data: productData
        })

        // Skip pricing configs for now to avoid database issues
      }
    }
  } catch (error) {
    console.error('Error creating sample products:', error)
  }
}
