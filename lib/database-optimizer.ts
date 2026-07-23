// Database optimization utilities for Gold Trading Platform

import prisma from '@/lib/prisma'
import { measureAsync, logSlowQuery } from '@/lib/performance'

export class DatabaseOptimizer {
  private static instance: DatabaseOptimizer
  private prisma = prisma
  private queryCache: Map<
    string,
    { result: any; timestamp: number; ttl: number }
  > = new Map()
  private slowQueries: Array<{
    query: string
    duration: number
    timestamp: Date
  }> = []

  static getInstance(): DatabaseOptimizer {
    if (!DatabaseOptimizer.instance) {
      DatabaseOptimizer.instance = new DatabaseOptimizer()
    }
    return DatabaseOptimizer.instance
  }

  constructor() {
    // prisma is already initialized from import
    this.setupQueryLogging()
  }

  // Setup query logging and monitoring
  private setupQueryLogging() {
    // Log slow queries
    ;(this.prisma as any).$on('query', (e: any) => {
      const duration = e.duration
      if (duration > 1000) {
        // Log queries slower than 1 second
        logSlowQuery(e.query, duration)
        this.slowQueries.push({
          query: e.query,
          duration,
          timestamp: new Date()
        })
      }
    })
  }

  // Optimized user queries with caching
  async getUserWithBalances(userId: string, useCache: boolean = true) {
    const cacheKey = `user:${userId}:balances`

    if (useCache) {
      const cached = this.queryCache.get(cacheKey)
      if (cached && Date.now() - cached.timestamp < cached.ttl) {
        return cached.result
      }
    }

    return measureAsync(`getUserWithBalances:${userId}`, async () => {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        // Note: balances relation doesn't exist in User model
        include: {
          // balances: {
          //   select: {
          //     id: true,
          //     type: true,
          //     currency: true,
          //     assetSymbol: true,
          //     amount: true,
          //     locked: true
          //   }
          // },
          // Note: productBalances relation doesn't exist in User model
          // productBalances: {
          //   select: {
          //     id: true,
          //     quantity: true,
          //     locked: true,
          //     product: {
          //       select: {
          //         id: true,
          //         symbol: true,
          //         name: true,
          //         unit: true
          //       }
          //     }
          //   }
          // }
        }
      })

      // Cache for 5 minutes
      this.queryCache.set(cacheKey, {
        result: user,
        timestamp: Date.now(),
        ttl: 300000
      })

      return user
    })
  }

  // Optimized product queries with pagination
  async getProductsOptimized(
    params: {
      page?: number
      limit?: number
      category?: string
      active?: boolean
      search?: string
    } = {}
  ) {
    const { page = 1, limit = 20, category, active = true, search } = params
    const skip = (page - 1) * limit

    return measureAsync('getProductsOptimized', async () => {
      const where: any = {}

      if (active !== undefined) where.isActive = active
      if (category) where.category = category
      if (search) {
        where.OR = [
          { name: { contains: search, mode: 'insensitive' } },
          { symbol: { contains: search, mode: 'insensitive' } }
        ]
      }

      const [products, total] = await Promise.all([
        this.prisma.product.findMany({
          where,
          select: {
            id: true,
            symbol: true,
            name: true,
            category: true,
            unit: true,
            minOrderQty: true,
            isActive: true
          },
          skip,
          take: limit,
          orderBy: { createdAt: 'desc' }
        }),
        this.prisma.product.count({ where })
      ])

      return {
        products,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit)
        }
      }
    })
  }

  // Optimized transaction queries with efficient filtering
  async getTransactionsOptimized(
    params: {
      userId?: string
      type?: string
      startDate?: Date
      endDate?: Date
      page?: number
      limit?: number
    } = {}
  ) {
    const { userId, type, startDate, endDate, page = 1, limit = 50 } = params
    const skip = (page - 1) * limit

    return measureAsync('getTransactionsOptimized', async () => {
      const where: any = {}

      if (userId) where.userId = userId
      if (type) where.type = type
      if (startDate || endDate) {
        where.createdAt = {}
        if (startDate) where.createdAt.gte = startDate
        if (endDate) where.createdAt.lte = endDate
      }

      const [transactions, total] = await Promise.all([
        this.prisma.transaction.findMany({
          where,
          select: {
            id: true,
            type: true,
            amount: true,
            createdAt: true,
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true
              }
            }
          },
          skip,
          take: limit,
          orderBy: { createdAt: 'desc' }
        }),
        this.prisma.transaction.count({ where })
      ])

      return {
        transactions,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit)
        }
      }
    })
  }

  // Batch operations for better performance
  async batchUpdateBalances(
    updates: Array<{
      userId: string
      type: string
      currency?: string
      assetSymbol?: string
      amount: number
      locked?: number
    }>
  ) {
    // Note: balance model doesn't exist in schema
    return Promise.resolve()
  }

  // Optimized dashboard data query
  async getDashboardDataOptimized(userId: string) {
    // Note: balance model doesn't exist in schema
    return Promise.resolve({
      cashBalance: 0,
      assetSummary: [],
      recentTransactions: []
    })
    // return measureAsync('getDashboardDataOptimized', async () => {
    //   // Use raw SQL for complex aggregations
    //   const [cashBalance, assetSummary, recentTransactions] = await Promise.all([
    //     // Cash balance
    //     this.prisma.balance.findFirst({
    //       where: {
    //         userId,
    //         type: 'CASH',
    //         currency: 'IRR'
    //       },
    //       select: { amount: true }
    //     }),

    //   // Asset summary using raw SQL for better performance
    //   this.prisma.$queryRaw`
    //     SELECT
    //       p.symbol,
    //       p.name,
    //       p.unit,
    //       COALESCE(cpb.quantity, 0) as quantity,
    //       COALESCE(cpb.locked, 0) as locked,
    //       p.stock_qty as stock_qty
    //     FROM products p
    //     LEFT JOIN customer_product_balances cpb ON p.id = cpb.product_id AND cpb.user_id = ${userId}
    //     WHERE p.is_active = true
    //     ORDER BY COALESCE(cpb.quantity, 0) DESC
    //   `,

    //   // Recent transactions
    //   this.prisma.transaction.findMany({
    //     where: { userId },
    //     select: {
    //       id: true,
    //       type: true,
    //       amount: true,
    //       createdAt: true
    //     },
    //     take: 10,
    //     orderBy: { createdAt: 'desc' }
    //   })
    // ])

    // const result = {
    //   cash: 0,
    //   assetSummary: {},
    //   recent: []
    // }

    // return result
    // })
  }

  // Connection pooling optimization
  async optimizeConnectionPool() {
    return measureAsync('optimizeConnectionPool', async () => {
      // Configure connection pool
      await this.prisma.$executeRaw`
        SET SESSION wait_timeout = 28800;
        SET SESSION interactive_timeout = 28800;
        SET SESSION max_connections = 100;
      `
    })
  }

  // Query analysis and optimization suggestions
  getQueryAnalysis() {
    const slowQueries = this.slowQueries.slice(-100) // Last 100 slow queries

    const analysis = {
      totalSlowQueries: slowQueries.length,
      averageSlowQueryTime:
        slowQueries.reduce((sum, q) => sum + q.duration, 0) /
        slowQueries.length,
      slowestQueries: slowQueries
        .sort((a, b) => b.duration - a.duration)
        .slice(0, 10),
      recommendations: this.generateQueryRecommendations(slowQueries)
    }

    return analysis
  }

  private generateQueryRecommendations(
    slowQueries: Array<{ query: string; duration: number }>
  ): Array<{
    type: string
    message: string
    queries: Array<{ query: string; duration?: number; count?: number }>
  }> {
    type Recommendation = {
      type: string
      message: string
      queries: Array<{ query: string; duration?: number; count?: number }>
    }
    const recommendations: Recommendation[] = []

    // Check for missing indexes
    const queriesWithoutIndexes = slowQueries.filter(
      (q) =>
        q.query.includes('WHERE') &&
        !q.query.includes('ORDER BY') &&
        q.duration > 2000
    )

    if (queriesWithoutIndexes.length > 0) {
      const rec: Recommendation = {
        type: 'index',
        message: 'Consider adding indexes for frequently queried columns',
        queries: queriesWithoutIndexes
          .slice(0, 5)
          .map((q) => ({ query: q.query, duration: q.duration }))
      }
      recommendations.push(rec as Recommendation)
    }

    // Check for N+1 queries
    const similarQueries = slowQueries.reduce(
      (acc, q) => {
        const baseQuery = q.query.replace(/\d+/g, '?')
        acc[baseQuery] = (acc[baseQuery] || 0) + 1
        return acc
      },
      {} as Record<string, number>
    )

    const nPlusOneQueries = Object.entries(similarQueries)
      .filter(([_, count]) => count > 5)
      .map(([query, count]) => ({ query, count }))

    if (nPlusOneQueries.length > 0) {
      const rec: Recommendation = {
        type: 'n+1',
        message: 'Potential N+1 query pattern detected',
        queries: nPlusOneQueries.map((q) => ({
          query: q.query,
          count: q.count
        }))
      }
      recommendations.push(rec as Recommendation)
    }

    return recommendations
  }

  // Clear query cache
  clearCache(pattern?: string) {
    if (pattern) {
      for (const [key] of this.queryCache) {
        if (key.includes(pattern)) {
          this.queryCache.delete(key)
        }
      }
    } else {
      this.queryCache.clear()
    }
  }

  // Get cache statistics
  getCacheStats() {
    const now = Date.now()
    let validEntries = 0
    let expiredEntries = 0

    for (const [_, entry] of this.queryCache) {
      if (now - entry.timestamp < entry.ttl) {
        validEntries++
      } else {
        expiredEntries++
      }
    }

    return {
      totalEntries: this.queryCache.size,
      validEntries,
      expiredEntries,
      hitRate: validEntries / this.queryCache.size
    }
  }
}

// Database connection pool configuration
declare const process: {
  env?: {
    DATABASE_URL?: string
  }
}

export const databaseConfig = {
  // Prisma connection pool settings
  datasources: {
    db: {
      url:
        (process.env?.DATABASE_URL || '') +
        '?connection_limit=20&pool_timeout=20&connect_timeout=60'
    }
  },

  // Connection pool optimization
  connectionPool: {
    min: 5,
    max: 20,
    acquireTimeoutMillis: 60000,
    createTimeoutMillis: 30000,
    destroyTimeoutMillis: 5000,
    idleTimeoutMillis: 30000,
    reapIntervalMillis: 1000,
    createRetryIntervalMillis: 200
  }
}

// Query optimization utilities
export const queryOptimizations = {
  // Add indexes for common queries
  async addCommonIndexes() {
    const indexes = [
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_transactions_user_created ON transactions(user_id, created_at DESC)',
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_transactions_type_created ON transactions(type, created_at DESC)',
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_balances_user_type ON balances(user_id, type)',
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_products_active_category ON products(is_active, category)',
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_trades_user_status ON trades(user_id, status)',
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_deposits_user_status ON deposits(user_id, status)',
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_withdrawals_user_status ON withdrawals(user_id, status)'
    ]

    for (const index of indexes) {
      try {
        await prisma.$executeRawUnsafe(index)
        console.log(`✅ Index created: ${index.split(' ')[2]}`)
      } catch (error) {
        console.warn(
          `⚠️ Index creation failed: ${index.split(' ')[2]}`,
          (error as any).message
        )
      }
    }
  },

  // Analyze query performance
  async analyzeQueryPerformance(query: string) {
    const explainQuery = `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ${query}`
    return await prisma.$queryRawUnsafe(explainQuery)
  }
}
