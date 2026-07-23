import prisma from '@/lib/prisma'
import { unstable_cache } from 'next/cache'
import { CACHE_TAGS } from '@/lib/cache'
import {
  serializePriceConfigsWithProducts,
  serializeProducts,
  type SerializableProduct,
  type SerializablePriceConfig
} from '@/lib/serializers'

export async function getAdminPricingData(statusFilter?: string) {
  const getCached = unstable_cache(
    async (status?: string) => {
      const pricingWhere: any = {}
      if (status && status !== 'ALL') {
        pricingWhere.status = status
      } else {
        pricingWhere.active = true
      }

      const [pricingItems, products] = await Promise.all([
        prisma.priceConfig.findMany({
          where: pricingWhere,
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
        }),
        prisma.product.findMany({
          // ✅ FIXED: در صفحه قیمت‌گذاری ادمین، محصولات «فعال» باید دیده شوند
          where: { isActive: true },
          select: {
            id: true,
            name: true,
            symbol: true,
            unit: true,
            isActive: true,
            category: true,
            price: true,
            minOrderQty: true
          },
          orderBy: { createdAt: 'desc' },
          take: 500
        })
      ])

      // ✅ FIXED: Serialize Decimal fields to numbers
      // Cast to any to satisfy serializer's expected shape (includes full product fields)
      const serializedPricingItems = serializePriceConfigsWithProducts(
        pricingItems as any
      )
      const serializedProducts = serializeProducts(products)

      // Build product prices map
      const prices: Record<
        string,
        { buy?: number; sell?: number; buyConfig?: any; sellConfig?: any }
      > = {}
      const itemsMap = new Map(
        serializedPricingItems.map((item: any) => [
          `${item.productId}_${item.side}`,
          item
        ])
      )

      for (const product of serializedProducts) {
        const buyConfig = itemsMap.get(`${product.id}_BUY`)
        const sellConfig = itemsMap.get(`${product.id}_SELL`)

        prices[product.id] = {
          buyConfig,
          sellConfig,
          buy: (buyConfig as any)?.rates?.BASE
            ? Number((buyConfig as any).rates.BASE)
            : undefined,
          sell: (sellConfig as any)?.rates?.BASE
            ? Number((sellConfig as any).rates.BASE)
            : undefined
        }
      }

      return {
        pricingItems: serializedPricingItems,
        products: serializedProducts,
        productPrices: prices
      }
    },
    ['admin-pricing', statusFilter || 'ALL'],
    { tags: [CACHE_TAGS.PRICING], revalidate: 5 }
  )

  return getCached(statusFilter)
}
