import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { getRedis } from '@/lib/redis'
import { measureAsync } from '@/lib/performance'

export const runtime = 'nodejs'

export async function GET() {
  const startTime = Date.now()

  try {
    // Check database connection
    const dbHealth = await measureAsync('health:database', async () => {
      await prisma.$queryRaw`SELECT 1`
      return { status: 'healthy', responseTime: 0 }
    })

    // Check Redis connection (treat as disabled/healthy when queue is off)
    const redisHealth = await measureAsync('health:redis', async () => {
      const redis = getRedis()
      const isDisabled =
        process.env.QUEUE_ENABLED !== 'true' || !process.env.REDIS_URL
      const canPing = redis && typeof (redis as any).ping === 'function'
      if (isDisabled || !canPing) {
        return { status: 'disabled', responseTime: 0 }
      }
      await (redis as any).ping()
      return { status: 'healthy', responseTime: 0 }
    })

    // Check memory usage
    const memoryUsage = process.memoryUsage()
    const memoryHealth = {
      rss: Math.round(memoryUsage.rss / 1024 / 1024), // MB
      heapUsed: Math.round(memoryUsage.heapUsed / 1024 / 1024), // MB
      heapTotal: Math.round(memoryUsage.heapTotal / 1024 / 1024), // MB
      status: memoryUsage.heapUsed < 500 * 1024 * 1024 ? 'healthy' : 'warning' // 500MB threshold
    }

    const totalTime = Date.now() - startTime

    const health = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      responseTime: totalTime,
      services: {
        database: dbHealth,
        redis: redisHealth,
        memory: memoryHealth
      },
      uptime: process.uptime(),
      version: process.env.npm_package_version || '1.0.0'
    }

    // Determine overall health status (consider disabled services as healthy)
    const allHealthy = Object.values(health.services).every(
      (service) => service.status === 'healthy' || service.status === 'disabled'
    )

    if (!allHealthy) {
      health.status = 'degraded'
    }

    return NextResponse.json(health, {
      status: allHealthy ? 200 : 503,
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'X-Health-Check': 'true'
      }
    })
  } catch (error) {
    const totalTime = Date.now() - startTime

    return NextResponse.json(
      {
        status: 'unhealthy',
        timestamp: new Date().toISOString(),
        responseTime: totalTime,
        error: error instanceof Error ? error.message : 'Unknown error',
        uptime: process.uptime()
      },
      {
        status: 503,
        headers: {
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          'X-Health-Check': 'true'
        }
      }
    )
  }
}
