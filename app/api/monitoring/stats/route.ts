import { NextRequest, NextResponse } from 'next/server'
import { monitoringSystem } from '@/lib/monitoring'
import { cacheManager } from '@/lib/redis'
import { getRedis } from '@/lib/redis'
import { healthCheck } from '@/lib/monitoring'
import { requireAdmin } from '@/lib/authz'

export async function GET(request: NextRequest) {
  try {
    await requireAdmin()
    // Get system health
    const health = await healthCheck()

    // Get monitoring system stats
    const monitoringStats = monitoringSystem.getStats()

    // Get cache stats
    const cacheStats = cacheManager.getStats()

    // Get Redis info
    let redisInfo = {
      connected: false,
      memory: 0,
      keys: 0,
      disabled: process.env.QUEUE_ENABLED !== 'true' || !process.env.REDIS_URL
    }

    if (!redisInfo.disabled) {
      try {
        const redis = getRedis()
        await redis.ping()
        redisInfo.connected = true

        // Get Redis memory usage
        if (typeof redis.info === 'function') {
          const info = await redis.info('memory').catch(() => '')
          const memoryMatch = info?.match?.(/used_memory:(\d+)/)
          if (memoryMatch) {
            redisInfo.memory = parseInt(memoryMatch[1])
          }
        }

        // Get key count
        if (typeof redis.keys === 'function') {
          const keys = await redis.keys('*').catch(() => [])
          redisInfo.keys = Array.isArray(keys) ? keys.length : 0
        }
      } catch (error) {
        console.warn('Redis info error:', error)
      }
    }

    // Get active alerts
    const activeAlerts = monitoringSystem.getActiveAlerts()
    const alerts = {
      active: activeAlerts.length,
      critical: activeAlerts.filter((alert) => alert.severity === 'critical')
        .length,
      warning: activeAlerts.filter((alert) => alert.severity === 'warning')
        .length
    }

    // Get database stats (simulated)
    const databaseStats = {
      connections: 5, // This would be actual connection count
      queries: monitoringStats.metricsCollected,
      slowQueries: 0 // This would be actual slow query count
    }

    // Get performance metrics
    const metricsSummary = monitoringSystem.getMetricsSummary()

    const stats = {
      uptime: health.uptime,
      memory: {
        used: health.memory.heapUsed,
        total: health.memory.heapTotal,
        percentage: (health.memory.heapUsed / health.memory.heapTotal) * 100
      },
      cpu: {
        usage: 0 // This would be actual CPU usage
      },
      database: databaseStats,
      redis: redisInfo,
      cache: {
        hitRate: cacheStats.hitRate,
        hits: cacheStats.hits,
        misses: cacheStats.misses
      },
      alerts,
      metrics: metricsSummary,
      timestamp: new Date().toISOString()
    }

    return NextResponse.json(stats)
  } catch (error) {
    console.error('Monitoring stats error:', error)
    return NextResponse.json(
      { error: 'Failed to get monitoring stats' },
      { status: 500 }
    )
  }
}
