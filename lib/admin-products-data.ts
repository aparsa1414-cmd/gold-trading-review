import prisma from '@/lib/prisma'
import { unstable_cache } from 'next/cache'
import { serializeProducts, type SerializableProduct } from '@/lib/serializers'
import { CACHE_TAGS } from '@/lib/cache'

export async function getAdminProductsData(): Promise<SerializableProduct[]> {
  const getCached = unstable_cache(
    async () => {
      const items = await prisma.product.findMany({
        orderBy: { createdAt: 'desc' },
        take: 200
      })
      return serializeProducts(items)
    },
    ['admin-products'],
    { revalidate: 10, tags: [CACHE_TAGS.PRODUCTS] }
  )

  return getCached()
}
