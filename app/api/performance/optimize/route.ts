import { NextRequest, NextResponse } from 'next/server'
import { withPerformanceOptimizations } from '@/lib/performance-middleware'
import { cachingStrategy } from '@/lib/caching-strategy'
import prisma from '@/lib/prisma'
import { measureAsync } from '@/lib/performance'
import { requireAdmin } from '@/lib/authz'

// Performance optimization endpoint
async function optimizePerformance(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const action = searchParams.get('action') || 'all'

  try {
    await requireAdmin()
    const results: Record<string, any> = {}

    // Clear all caches
    if (action === 'all' || action === 'cache') {
      results.cache = await measureAsync('clear-cache', async () => {
        await cachingStrategy.clearAll()
        return { cleared: true, timestamp: new Date().toISOString() }
      })
    }

    // Optimize database
    if (action === 'all' || action === 'database') {
      results.database = await measureAsync('optimize-database', async () => {
        // Analyze tables
        await prisma.$executeRaw`ANALYZE`

        // Get database stats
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

        return {
          optimized: true,
          stats: stats,
          timestamp: new Date().toISOString()
        }
      })
    }

    // Clear query cache
    if (action === 'all' || action === 'queries') {
      results.queries = await measureAsync('clear-query-cache', async () => {
        // Clear Prisma query cache
        await prisma.$disconnect()
        await prisma.$connect()

        return {
          cleared: true,
          timestamp: new Date().toISOString()
        }
      })
    }

    // Get performance metrics
    if (action === 'metrics') {
      results.metrics = await measureAsync('get-metrics', async () => {
        const cacheStats = cachingStrategy.getStats()

        // Get database connection info
        const dbInfo = await prisma.$queryRaw`
          SELECT 
            count(*) as active_connections,
            state,
            query
          FROM pg_stat_activity 
          WHERE state = 'active'
          GROUP BY state
        `

        return {
          cache: cacheStats,
          database: dbInfo,
          timestamp: new Date().toISOString()
        }
      })
    }

    return NextResponse.json(
      {
        ok: true,
        action,
        results,
        timestamp: new Date().toISOString()
      },
      {
        headers: {
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          'X-Performance-Optimized': 'true'
        }
      }
    )
  } catch (error) {
    console.error('Performance optimization error:', error)
    return NextResponse.json(
      {
        ok: false,
        error: 'optimization_failed',
        message: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString()
      },
      { status: 500 }
    )
  }
}

// Apply performance optimizations to the handler
export const GET = withPerformanceOptimizations(optimizePerformance)
export const POST = withPerformanceOptimizations(optimizePerformance)
