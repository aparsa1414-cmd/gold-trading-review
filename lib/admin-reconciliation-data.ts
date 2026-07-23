import prisma from '@/lib/prisma'
import { unstable_cache } from 'next/cache'

export async function getAdminReconciliationData() {
  const getCached = unstable_cache(
    async () => {
      const logs = await prisma.reconciliationLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 100
      })
      return logs
    },
    ['admin-reconciliation'],
    { revalidate: 30 }
  )

  return getCached()
}
