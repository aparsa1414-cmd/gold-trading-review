import prisma from '@/lib/prisma'
import { unstable_cache } from 'next/cache'

export async function getDepositsData(userId: string) {
  // ✅ P2 FIX: Cache deposits data for 30 seconds to improve performance
  const getCachedDeposits = unstable_cache(
    async (id: string) => {
      const items = await prisma.deposit.findMany({
        where: { userId: id },
        orderBy: { createdAt: 'desc' },
        take: 100
      })
      return items
    },
    ['user-deposits'],
    { revalidate: 30 } // Cache for 30 seconds
  )

  return getCachedDeposits(userId)
}
