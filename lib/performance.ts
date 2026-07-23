// Performance monitoring utilities

export class PerformanceMonitor {
  private static instance: PerformanceMonitor
  private metrics: Map<
    string,
    { start: number; end?: number; duration?: number }
  > = new Map()

  static getInstance(): PerformanceMonitor {
    if (!PerformanceMonitor.instance) {
      PerformanceMonitor.instance = new PerformanceMonitor()
    }
    return PerformanceMonitor.instance
  }

  startTimer(name: string): void {
    this.metrics.set(name, { start: Date.now() })
  }

  endTimer(name: string): number | null {
    const metric = this.metrics.get(name)
    if (!metric) return null

    const end = Date.now()
    const duration = end - metric.start
    metric.end = end
    metric.duration = duration

    // Log slow operations
    if (duration > 1000) {
      console.warn(`Slow operation detected: ${name} took ${duration}ms`)
    }

    return duration
  }

  getDuration(name: string): number | null {
    const metric = this.metrics.get(name)
    return metric?.duration || null
  }

  clearTimer(name: string): void {
    this.metrics.delete(name)
  }

  getAllMetrics(): Record<string, number> {
    const result: Record<string, number> = {}
    for (const [name, metric] of this.metrics.entries()) {
      if (metric.duration) {
        result[name] = metric.duration
      }
    }
    return result
  }
}

// Decorator for measuring function execution time
export function measureTime(name?: string) {
  return function (
    target: any,
    propertyName: string,
    descriptor: PropertyDescriptor
  ) {
    const method = descriptor.value
    const timerName = name || `${target.constructor.name}.${propertyName}`

    descriptor.value = async function (...args: any[]) {
      const monitor = PerformanceMonitor.getInstance()
      monitor.startTimer(timerName)

      try {
        const result = await method.apply(this, args)
        return result
      } finally {
        monitor.endTimer(timerName)
      }
    }
  }
}

// Utility function for measuring async operations
export async function measureAsync<T>(
  name: string,
  operation: () => Promise<T>
): Promise<T> {
  const monitor = PerformanceMonitor.getInstance()
  monitor.startTimer(name)

  try {
    const result = await operation()
    return result
  } finally {
    monitor.endTimer(name)
  }
}

// Database query performance helper
export function logSlowQuery(
  query: string,
  duration: number,
  threshold: number = 1000
): void {
  if (duration > threshold) {
    console.warn(`Slow database query detected:`, {
      query: query.substring(0, 100) + (query.length > 100 ? '...' : ''),
      duration: `${duration}ms`,
      threshold: `${threshold}ms`
    })
  }
}

// Memory usage monitoring
export function logMemoryUsage(context: string): void {
  if (process.env.NODE_ENV === 'development') {
    const usage = process.memoryUsage()
    console.log(`Memory usage (${context}):`, {
      rss: `${Math.round(usage.rss / 1024 / 1024)}MB`,
      heapTotal: `${Math.round(usage.heapTotal / 1024 / 1024)}MB`,
      heapUsed: `${Math.round(usage.heapUsed / 1024 / 1024)}MB`,
      external: `${Math.round(usage.external / 1024 / 1024)}MB`
    })
  }
}
