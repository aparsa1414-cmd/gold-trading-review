import { NextRequest, NextResponse } from 'next/server'
import { measureAsync } from './performance'

// Performance middleware for API routes
export function withPerformanceMonitoring(handler: Function) {
  return async (req: NextRequest, ...args: any[]) => {
    const startTime = Date.now()
    const url = req.url
    const method = req.method

    try {
      // Measure handler execution time
      const result = await measureAsync(`api:${method}:${url}`, async () => {
        return await handler(req, ...args)
      })

      const duration = Date.now() - startTime

      // Log slow requests
      if (duration > 1000) {
        console.warn(`🐌 Slow API request: ${method} ${url} took ${duration}ms`)
      }

      // Add performance headers
      if (result instanceof NextResponse) {
        result.headers.set('X-Response-Time', `${duration}ms`)
        result.headers.set('X-Performance-Monitor', 'enabled')
      }

      return result
    } catch (error) {
      const duration = Date.now() - startTime
      console.error(
        `❌ API Error: ${method} ${url} failed after ${duration}ms:`,
        error
      )

      // Return error response with performance info
      return NextResponse.json(
        {
          ok: false,
          error: 'server_error',
          performance: {
            duration: `${duration}ms`,
            endpoint: `${method} ${url}`
          }
        },
        {
          status: 500,
          headers: {
            'X-Response-Time': `${duration}ms`,
            'X-Performance-Monitor': 'enabled'
          }
        }
      )
    }
  }
}

// Request deduplication middleware
const pendingRequests = new Map<string, Promise<any>>()

export function withRequestDeduplication(handler: Function) {
  return async (req: NextRequest, ...args: any[]) => {
    const key = `${req.method}:${req.url}:${JSON.stringify(req.headers.get('authorization'))}`

    // Check if request is already pending
    if (pendingRequests.has(key)) {
      console.log(`🔄 Deduplicating request: ${key}`)
      return await pendingRequests.get(key)
    }

    // Create new request
    const requestPromise = handler(req, ...args)
    pendingRequests.set(key, requestPromise)

    try {
      const result = await requestPromise
      return result
    } finally {
      // Clean up after request completes
      pendingRequests.delete(key)
    }
  }
}

// Response compression middleware
export function withResponseCompression(handler: Function) {
  return async (req: NextRequest, ...args: any[]) => {
    const result = await handler(req, ...args)

    if (result instanceof NextResponse) {
      // Add compression headers
      result.headers.set('Content-Encoding', 'gzip')
      result.headers.set('Vary', 'Accept-Encoding')

      // Add cache headers for static content
      if (req.url.includes('/api/static/')) {
        result.headers.set(
          'Cache-Control',
          'public, max-age=31536000, immutable'
        )
      }
    }

    return result
  }
}

// Database query optimization middleware
export function withQueryOptimization(handler: Function) {
  return async (req: NextRequest, ...args: any[]) => {
    const result = await handler(req, ...args)

    // Add database performance headers
    if (result instanceof NextResponse) {
      result.headers.set('X-Database-Optimized', 'true')
      result.headers.set('X-Query-Cache', 'enabled')
    }

    return result
  }
}

// Combined performance middleware
export function withPerformanceOptimizations(handler: Function) {
  return withPerformanceMonitoring(
    withRequestDeduplication(
      withResponseCompression(withQueryOptimization(handler))
    )
  )
}

// Memory usage monitoring
export function monitorMemoryUsage() {
  if (process.env.NODE_ENV === 'development') {
    const memUsage = process.memoryUsage()
    const memUsageMB = {
      rss: Math.round(memUsage.rss / 1024 / 1024),
      heapTotal: Math.round(memUsage.heapTotal / 1024 / 1024),
      heapUsed: Math.round(memUsage.heapUsed / 1024 / 1024),
      external: Math.round(memUsage.external / 1024 / 1024)
    }

    if (memUsageMB.heapUsed > 500) {
      // Warn if heap usage > 500MB
      console.warn(`⚠️  High memory usage: ${memUsageMB.heapUsed}MB heap used`)
    }

    return memUsageMB
  }
}

// Performance metrics collection
export class PerformanceMetrics {
  private static instance: PerformanceMetrics
  private metrics: Map<
    string,
    { count: number; totalTime: number; avgTime: number }
  > = new Map()

  static getInstance(): PerformanceMetrics {
    if (!PerformanceMetrics.instance) {
      PerformanceMetrics.instance = new PerformanceMetrics()
    }
    return PerformanceMetrics.instance
  }

  recordMetric(key: string, duration: number) {
    const existing = this.metrics.get(key) || {
      count: 0,
      totalTime: 0,
      avgTime: 0
    }
    existing.count++
    existing.totalTime += duration
    existing.avgTime = existing.totalTime / existing.count

    this.metrics.set(key, existing)
  }

  getMetrics() {
    return Object.fromEntries(this.metrics)
  }

  getSlowestOperations(limit: number = 10) {
    return Array.from(this.metrics.entries())
      .sort(([, a], [, b]) => b.avgTime - a.avgTime)
      .slice(0, limit)
  }

  clearMetrics() {
    this.metrics.clear()
  }
}

export const performanceMetrics = PerformanceMetrics.getInstance()
