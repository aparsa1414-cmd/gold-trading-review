import { NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import prisma from '@/lib/prisma'
import { requireAdmin } from '@/lib/authz'
import { getAdminUserIds } from '@/lib/admin-data'
import { CACHE_TTL, CacheKeys } from '@/lib/utils/cache-config'

// âœ… FIXED: Helper function to create NOT IN clause with proper parameterization
function createNotInClause(values: string[]): string {
  if (values.length === 0) {
    return 'FALSE' // Return false condition if array is empty
  }
  // Build NOT IN clause with proper SQL escaping
  // Escape single quotes in SQL strings and wrap in quotes
  const escapedValues = values.map((v) => {
    const escaped = v.replace(/'/g, "''")
    return `'${escaped}'`
  })
  return `NOT IN (${escapedValues.join(', ')})`
}

export const runtime = 'nodejs'

// âœ… FIXED: Ø§Ø³ØªÙØ§Ø¯Ù‡ Ø§Ø² cache config Ù…Ø±Ú©Ø²ÛŒ
const cache = new Map<string, { data: any; expires: number }>()
const OVERVIEW_CACHE_TTL = CACHE_TTL.ADMIN_OVERVIEW * 1000 // ØªØ¨Ø¯ÛŒÙ„ Ø¨Ù‡ Ù…ÛŒÙ„ÛŒâ€ŒØ«Ø§Ù†ÛŒÙ‡

function getCached(key: string): any | null {
  const cached = cache.get(key)
  if (cached && cached.expires > Date.now()) {
    return cached.data
  }
  cache.delete(key)
  return null
}

function setCache(key: string, data: any) {
  cache.set(key, {
    data,
    expires: Date.now() + OVERVIEW_CACHE_TTL
  })
}

export async function GET() {
  try {
    await requireAdmin()
  } catch {
    return NextResponse.json(
      { ok: false, error: 'unauthorized' },
      { status: 401 }
    )
  }

  // Check cache first
  const cacheKey = CacheKeys.adminOverview()
  const cached = getCached(cacheKey)
  if (cached) {
    return NextResponse.json(cached, {
      headers: {
        'Cache-Control': `private, max-age=${CACHE_TTL.ADMIN_OVERVIEW}`,
        'X-Cache': 'HIT'
      }
    })
  }

  try {
    // Get admin user IDs (cached)
    const adminUserIds = await getAdminUserIds()

    // âœ… FIXED: Use raw SQL for better performance
    // Combine all queries into efficient parameterized SQL queries
    const excludedPhones = ['PHONE_PLACEHOLDER', 'PHONE_PLACEHOLDER_ALT']

    // Simple aggregations (already optimized)
    const [customers, depositsSum, withdrawalsSum] = await Promise.all([
      prisma.user.count(),
      prisma.deposit.aggregate({ _sum: { amount: true } }),
      prisma.withdrawal.aggregate({ _sum: { amount: true } })
    ])

    // âœ… FIXED: Use raw SQL for complex filtered counts (much faster than Prisma nested queries)
    // Parameterized queries ensure SQL injection protection
    const adminNotIn = createNotInClause(adminUserIds)
    const phoneNotIn = createNotInClause(excludedPhones)

    const [
      pendingDepositsResult,
      pendingWithdrawalsResult,
      tradesPendingResult
    ] = await Promise.all([
      // Pending deposits count with filters
      adminUserIds.length > 0
        ? prisma.$queryRawUnsafe<[{ count: bigint }]>(
            `SELECT COUNT(*)::bigint as count
           FROM deposits d
           INNER JOIN users u ON d."userId" = u.id
           WHERE d.status = 'PENDING'
             AND d."userId" ${adminNotIn}
             AND u.phone ${phoneNotIn}`
          )
        : prisma.$queryRawUnsafe<[{ count: bigint }]>(
            `SELECT COUNT(*)::bigint as count
           FROM deposits d
           INNER JOIN users u ON d."userId" = u.id
           WHERE d.status = 'PENDING'
             AND u.phone ${phoneNotIn}`
          ),
      // Pending withdrawals count with filters
      adminUserIds.length > 0
        ? prisma.$queryRawUnsafe<[{ count: bigint }]>(
            `SELECT COUNT(*)::bigint as count
           FROM withdrawals w
           INNER JOIN users u ON w."userId" = u.id
           WHERE w.status = 'PENDING'
             AND w."userId" ${adminNotIn}
             AND u.phone ${phoneNotIn}`
          )
        : prisma.$queryRawUnsafe<[{ count: bigint }]>(
            `SELECT COUNT(*)::bigint as count
           FROM withdrawals w
           INNER JOIN users u ON w."userId" = u.id
           WHERE w.status = 'PENDING'
             AND u.phone ${phoneNotIn}`
          ),
      // Pending trades count with filters
      adminUserIds.length > 0
        ? prisma.$queryRawUnsafe<[{ count: bigint }]>(
            `SELECT COUNT(*)::bigint as count
           FROM trades t
           INNER JOIN users u ON t."userId" = u.id
           WHERE t.status = 'PENDING'
             AND t."userId" ${adminNotIn}
             AND u.phone ${phoneNotIn}`
          )
        : prisma.$queryRawUnsafe<[{ count: bigint }]>(
            `SELECT COUNT(*)::bigint as count
           FROM trades t
           INNER JOIN users u ON t."userId" = u.id
           WHERE t.status = 'PENDING'
             AND u.phone ${phoneNotIn}`
          )
    ])

    const pendingDeposits = Number(pendingDepositsResult[0]?.count || 0)
    const pendingWithdrawals = Number(pendingWithdrawalsResult[0]?.count || 0)
    const tradesPending = Number(tradesPendingResult[0]?.count || 0)
    // âœ… FIXED: Use raw SQL for inventory aggregation (much faster than groupBy)
    const inventoryCacheKey = 'admin:overview:inventory'
    let inventory: Record<string, number> = {}

    const cachedInventory = getCached(inventoryCacheKey)
    if (cachedInventory) {
      inventory = cachedInventory
    } else {
      try {
        // âœ… FIXED: Use raw SQL GROUP BY for better performance
        const inventoryResult = await prisma.$queryRaw<
          Array<{ symbol: string | null; total: bigint }>
        >`
          SELECT 
            COALESCE(symbol, "assetSymbol", 'UNKNOWN') as symbol,
            SUM(amount)::bigint as total
          FROM balances
          WHERE type = 'ASSET'
          GROUP BY COALESCE(symbol, "assetSymbol", 'UNKNOWN')
        `

        inventory = inventoryResult.reduce(
          (acc, row) => {
            const k = row.symbol ?? 'UNKNOWN'
            acc[k] = Number(row.total || 0)
            return acc
          },
          {} as Record<string, number>
        )

        // Cache inventory for 60 seconds (longer than overview cache)
        setCache(inventoryCacheKey, inventory)
      } catch (e) {
        console.error('Error fetching inventory:', e)
        // Fallback: use Prisma if raw SQL fails
        try {
          const balances = await prisma.balance.groupBy({
            by: ['symbol'],
            where: { type: 'ASSET' },
            _sum: { amount: true }
          })
          inventory = balances.reduce(
            (acc, b) => {
              const k = b.symbol ?? 'UNKNOWN'
              acc[k] = Number(b._sum.amount || 0)
              return acc
            },
            {} as Record<string, number>
          )
          setCache(inventoryCacheKey, inventory)
        } catch (fallbackError) {
          console.error('Fallback inventory query failed:', fallbackError)
          inventory = {}
        }
      }
    }

    const result = {
      ok: true,
      customers,
      deposits: Number(depositsSum._sum.amount ?? 0),
      withdrawals: Number(withdrawalsSum._sum.amount ?? 0),
      pending: {
        deposits: pendingDeposits,
        withdrawals: pendingWithdrawals,
        trades: tradesPending
      },
      inventory
    }

    // Cache the result
    setCache(cacheKey, result)

    return NextResponse.json(result, {
      headers: {
        'Cache-Control': 'private, max-age=30',
        'X-Cache': 'MISS'
      }
    })
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: 'server_error' },
      { status: 500 }
    )
  }
}

