import prisma from '@/lib/prisma'
import { unstable_cache } from 'next/cache'

export async function getWithdrawalsData(userId: string) {
  // ✅ P2 FIX: Cache withdrawals data for 30 seconds to improve performance
  const getCachedWithdrawals = unstable_cache(
    async (id: string) => {
      const items = await prisma.withdrawal.findMany({
        where: { userId: id },
        orderBy: { createdAt: 'desc' },
        take: 100
      })
      return items
    },
    ['user-withdrawals'],
    { revalidate: 30 } // Cache for 30 seconds
  )

  return getCachedWithdrawals(userId)
}
