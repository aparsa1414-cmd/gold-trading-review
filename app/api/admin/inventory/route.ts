import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireRole } from '@/lib/authz'
import { handleAdminApiError } from '@/lib/admin-api-error'

export const runtime = 'nodejs'

export async function GET(req: Request) {
  try {
    await requireRole(['SUPER_ADMIN', 'ADMIN', 'FINANCE'])

    const { searchParams } = new URL(req.url)
    const userId = searchParams.get('userId')
    const productId = searchParams.get('productId')

    const where: any = {}
    if (userId) where.userId = userId
    if (productId) where.productId = productId

    // Get executed trades to calculate inventory
    const trades = await prisma.trade.findMany({
      where: {
        ...where,
        status: 'EXECUTED'
      },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            phone: true
          }
        },
        product: {
          select: {
            id: true,
            name: true,
            symbol: true
          }
        }
      },
      orderBy: [{ user: { firstName: 'asc' } }, { product: { name: 'asc' } }]
    })

    // Calculate inventory balances
    const inventoryMap = new Map()

    for (const trade of trades) {
      const key = `${trade.userId}-${trade.productId}`
      const current = inventoryMap.get(key) || {
        userId: trade.userId,
        productId: trade.productId,
        quantity: 0,
        user: trade.user,
        product: trade.product
      }

      if (trade.side === 'BUY') {
        current.quantity += Number(trade.quantity)
      } else {
        current.quantity -= Number(trade.quantity)
      }

      inventoryMap.set(key, current)
    }

    // Filter out zero or negative balances
    const inventory = Array.from(inventoryMap.values()).filter(
      (item) => item.quantity > 0
    )

    return NextResponse.json({ ok: true, items: inventory })
  } catch (error) {
    return handleAdminApiError(error, 'Inventory API error:')
  }
}
