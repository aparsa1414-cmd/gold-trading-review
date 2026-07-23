import prisma from '@/lib/prisma'
import { unstable_cache } from 'next/cache'
import { getCashBalancesBatch } from '@/lib/finance'
import { CACHE_TAGS } from '@/lib/cache'

const DEFAULT_LIMIT = 20

export async function getAdminCustomersData(
  search?: string,
  kyc?: string,
  page = 1,
  limit = DEFAULT_LIMIT
) {
  const getCached = unstable_cache(
    async (
      searchTerm?: string,
      kycStatus?: string,
      pageNum = 1,
      pageLimit = DEFAULT_LIMIT
    ) => {
      const where: any = {}

      if (searchTerm) {
        where.OR = [
          { firstName: { contains: searchTerm, mode: 'insensitive' as const } },
          { lastName: { contains: searchTerm, mode: 'insensitive' as const } },
          { phone: { contains: searchTerm } },
          { email: { contains: searchTerm, mode: 'insensitive' as const } }
        ]
      }

      if (kycStatus) {
        where.kycStatus = kycStatus
      }

      const skip = (pageNum - 1) * pageLimit
      const [total, customers] = await Promise.all([
        prisma.user.count({ where }),
        prisma.user.findMany({
          where,
          select: {
            id: true,
            firstName: true,
            lastName: true,
            phone: true,
            email: true,
            isActive: true,
            kycStatus: true,
            createdAt: true
          },
          orderBy: { createdAt: 'desc' },
          skip,
          take: pageLimit
        })
      ])

      const cashBalances = await getCashBalancesBatch(customers.map((c) => c.id))

      return {
        items: customers.map((customer) => ({
          ...customer,
          cash: cashBalances[customer.id] ?? 0
        })),
        pagination: {
          page: pageNum,
          limit: pageLimit,
          total,
          totalPages: Math.max(1, Math.ceil(total / pageLimit))
        }
      }
    },
    ['admin-customers', search || '', kyc || '', String(page), String(limit)],
    { revalidate: 10, tags: [CACHE_TAGS.ADMIN_CUSTOMERS] }
  )

  return getCached(search, kyc, page, limit)
}
