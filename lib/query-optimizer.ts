// Query optimization utilities for Gold Trading Platform
import prisma from '@/lib/prisma'
import { measureAsync } from './performance'
import { cachingStrategy } from './caching-strategy'

export class QueryOptimizer {
  private static instance: QueryOptimizer
  private slowQueryThreshold = 1000 // 1 second
  private queryCache = new Map<
    string,
    { result: any; timestamp: number; ttl: number }
  >()

  static getInstance(): QueryOptimizer {
    if (!QueryOptimizer.instance) {
      QueryOptimizer.instance = new QueryOptimizer()
    }
    return QueryOptimizer.instance
  }

  // Helper method to wrap caching with proper config
  private async getCached(key: string): Promise<any> {
    return await cachingStrategy.get(key)
  }

  private async setCache(key: string, value: any, ttl: number): Promise<void> {
    await cachingStrategy.set(key, value, {
      ttl,
      strategy: 'cache-first',
      compression: true,
      versioning: false,
      invalidation: { patterns: [], events: [] }
    })
  }

  // Optimized user queries
  async getUserById(id: string, useCache: boolean = true): Promise<any> {
    const cacheKey = `user:${id}`

    if (useCache) {
      const cached = await this.getCached(cacheKey)
      if (cached) return cached
    }

    return await measureAsync(`query:getUserById:${id}`, async () => {
      const user = await prisma.user.findUnique({
        where: { id },
        select: {
          id: true,
          phone: true,
          email: true,
          firstName: true,
          lastName: true,
          isActive: true,
          kycStatus: true,
          createdAt: true,
          lastLoginAt: true,
          // Exclude sensitive fields
          hashedPassword: false,
          failedLoginAttempts: false,
          lockedUntil: false
        }
      })

      if (useCache && user) {
        await this.setCache(cacheKey, user, 300)
      }

      return user
    })
  }

  async getUsersByStatus(
    isActive: boolean,
    limit: number = 50,
    offset: number = 0
  ): Promise<any[]> {
    const cacheKey = `users:status:${isActive}:${limit}:${offset}`

    const cached = await this.getCached(cacheKey)
    if (cached) return cached

    return await measureAsync(
      `query:getUsersByStatus:${isActive}`,
      async () => {
        const users = await prisma.user.findMany({
          where: { isActive },
          select: {
            id: true,
            phone: true,
            email: true,
            firstName: true,
            lastName: true,
            isActive: true,
            kycStatus: true,
            createdAt: true,
            lastLoginAt: true
          },
          orderBy: { createdAt: 'desc' },
          take: limit,
          skip: offset
        })

        await this.setCache(cacheKey, users, 180)
        return users
      }
    )
  }

  // Optimized transaction queries
  async getUserTransactions(
    userId: string,
    limit: number = 50,
    offset: number = 0
  ): Promise<any[]> {
    const cacheKey = `transactions:user:${userId}:${limit}:${offset}`

    const cached = await this.getCached(cacheKey)
    if (cached) return cached

    return await measureAsync(
      `query:getUserTransactions:${userId}`,
      async () => {
        const transactions = await prisma.transaction.findMany({
          where: { userId },
          select: {
            id: true,
            type: true,
            amount: true,
            status: true,
            description: true,
            createdAt: true,
            updatedAt: true
          },
          orderBy: { createdAt: 'desc' },
          take: limit,
          skip: offset
        })

        await this.setCache(cacheKey, transactions, 120)
        return transactions
      }
    )
  }

  async getTransactionsByType(
    type: string,
    limit: number = 50,
    offset: number = 0
  ): Promise<any[]> {
    const cacheKey = `transactions:type:${type}:${limit}:${offset}`

    const cached = await this.getCached(cacheKey)
    if (cached) return cached

    return await measureAsync(
      `query:getTransactionsByType:${type}`,
      async () => {
        const transactions = await prisma.transaction.findMany({
          where: { type: type as any },
          select: {
            id: true,
            userId: true,
            type: true,
            amount: true,
            status: true,
            description: true,
            createdAt: true
          },
          orderBy: { createdAt: 'desc' },
          take: limit,
          skip: offset
        })

        await this.setCache(cacheKey, transactions, 120)
        return transactions
      }
    )
  }

  // Optimized product queries
  async getActiveProducts(category?: string): Promise<any[]> {
    const cacheKey = `products:active:${category || 'all'}`

    const cached = await this.getCached(cacheKey)
    if (cached) return cached

    return await measureAsync(
      `query:getActiveProducts:${category || 'all'}`,
      async () => {
        const products = await prisma.product.findMany({
          where: {
            isActive: true,
            ...(category && { category })
          },
          select: {
            id: true,
            name: true,
            symbol: true,
            price: true,
            category: true,
            unit: true,
            minOrderQty: true,
            createdAt: true
          },
          orderBy: { createdAt: 'desc' }
        })

        await this.setCache(cacheKey, products, 600)
        return products
      }
    )
  }

  // Optimized trade queries
  async getUserTrades(
    userId: string,
    status?: string,
    limit: number = 50,
    offset: number = 0
  ): Promise<any[]> {
    const cacheKey = `trades:user:${userId}:${status || 'all'}:${limit}:${offset}`

    const cached = await this.getCached(cacheKey)
    if (cached) return cached

    return await measureAsync(`query:getUserTrades:${userId}`, async () => {
      const trades = await prisma.trade.findMany({
        where: {
          userId,
          ...(status && { status: status as any })
        },
        select: {
          id: true,
          productId: true,
          side: true,
          quantity: true,
          price: true,
          status: true,
          createdAt: true,
          executedAt: true,
          product: {
            select: {
              name: true,
              symbol: true,
              unit: true
            }
          }
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: offset
      })

      await this.setCache(cacheKey, trades, 180)
      return trades
    })
  }

  // Optimized dashboard queries
  async getDashboardData(userId: string): Promise<any> {
    const cacheKey = `dashboard:${userId}`

    const cached = await this.getCached(cacheKey)
    if (cached) return cached

    return await measureAsync(`query:getDashboardData:${userId}`, async () => {
      // Parallel queries for better performance
      const [user, recentTransactions, recentTrades, balances] =
        await Promise.all([
          this.getUserById(userId, false),
          this.getUserTransactions(userId, 10, 0),
          this.getUserTrades(userId, undefined, 10, 0),
          this.getUserBalances(userId)
        ])

      const dashboardData = {
        user,
        recentTransactions,
        recentTrades,
        balances,
        summary: {
          totalTransactions: recentTransactions.length,
          totalTrades: recentTrades.length,
          totalBalance: balances.reduce(
            (sum: number, balance: any) => sum + Number(balance.amount),
            0
          )
        }
      }

      await this.setCache(cacheKey, dashboardData, 120)
      return dashboardData
    })
  }

  // Optimized balance queries
  async getUserBalances(userId: string): Promise<any[]> {
    const cacheKey = `balances:user:${userId}`

    const cached = await this.getCached(cacheKey)
    if (cached) return cached

    return await measureAsync(`query:getUserBalances:${userId}`, async () => {
      const balances = await prisma.balance.findMany({
        where: { userId },
        select: {
          id: true,
          type: true,
          amount: true,
          symbol: true,
          createdAt: true,
          updatedAt: true
        },
        orderBy: { updatedAt: 'desc' }
      })

      await this.setCache(cacheKey, balances, 300)
      return balances
    })
  }

  // Optimized admin queries
  async getAdminOverview(): Promise<any> {
    const cacheKey = 'admin:overview'

    const cached = await this.getCached(cacheKey)
    if (cached) return cached

    return await measureAsync('query:getAdminOverview', async () => {
      // Parallel queries for admin overview
      const [
        totalUsers,
        activeUsers,
        totalTransactions,
        pendingTransactions,
        totalTrades,
        pendingTrades,
        recentActivities
      ] = await Promise.all([
        prisma.user.count(),
        prisma.user.count({ where: { isActive: true } }),
        prisma.transaction.count(),
        prisma.transaction.count({ where: { status: 'PENDING' } }),
        prisma.trade.count(),
        prisma.trade.count({ where: { status: 'PENDING' } }),
        prisma.activity.findMany({
          take: 20,
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            userId: true,
            action: true,
            entity: true,
            createdAt: true,
            user: {
              select: {
                firstName: true,
                lastName: true,
                phone: true
              }
            }
          }
        })
      ])

      const overview = {
        users: {
          total: totalUsers,
          active: activeUsers,
          inactive: totalUsers - activeUsers
        },
        transactions: {
          total: totalTransactions,
          pending: pendingTransactions,
          completed: totalTransactions - pendingTransactions
        },
        trades: {
          total: totalTrades,
          pending: pendingTrades,
          executed: totalTrades - pendingTrades
        },
        recentActivities
      }

      await this.setCache(cacheKey, overview, 120)
      return overview
    })
  }

  // Query performance monitoring
  async monitorQueryPerformance(): Promise<any> {
    return await measureAsync('query:monitorPerformance', async () => {
      // Get database statistics
      const stats = await prisma.$queryRaw`
        SELECT 
          schemaname,
          tablename,
          attname,
          n_distinct,
          correlation
        FROM pg_stats 
        WHERE schemaname = 'public'
        ORDER BY tablename, attname
      `

      // Get slow queries (if pg_stat_statements is enabled)
      let slowQueries = []
      try {
        slowQueries = await prisma.$queryRaw`
          SELECT 
            query,
            calls,
            total_time,
            mean_time,
            rows
          FROM pg_stat_statements 
          WHERE mean_time > ${this.slowQueryThreshold}
          ORDER BY mean_time DESC
          LIMIT 10
        `
      } catch (error) {
        console.warn('pg_stat_statements not available:', error)
      }

      return {
        tableStats: stats,
        slowQueries,
        cacheStats: cachingStrategy.getStats(),
        timestamp: new Date().toISOString()
      }
    })
  }

  // Clear query cache
  async clearQueryCache(): Promise<void> {
    this.queryCache.clear()
    await cachingStrategy.clearAll()
  }

  // Get query statistics
  getQueryStats(): any {
    return {
      cacheSize: this.queryCache.size,
      cacheStats: cachingStrategy.getStats()
    }
  }
}

// Global query optimizer instance
export const queryOptimizer = QueryOptimizer.getInstance()

// Query optimization middleware
export function withQueryOptimization<T extends any[], R>(
  fn: (...args: T) => Promise<R>,
  options: {
    cacheKey?: string
    ttl?: number
    useCache?: boolean
  } = {}
) {
  return async (...args: T): Promise<R> => {
    const { cacheKey, ttl = 300, useCache = true } = options

    if (useCache && cacheKey) {
      const cached = await this.getCached(cacheKey)
      if (cached) return cached
    }

    const result = await fn(...args)

    if (useCache && cacheKey && result) {
      await this.setCache(cacheKey, result, ttl)
    }

    return result
  }
}

export default queryOptimizer
