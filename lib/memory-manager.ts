// Memory management utilities for preventing memory leaks
import { performance } from 'perf_hooks'

interface MemoryStats {
  rss: number
  heapUsed: number
  heapTotal: number
  external: number
  timestamp: number
}

class MemoryManager {
  private static instance: MemoryManager
  private memoryStats: MemoryStats[] = []
  private maxMemoryMB = 500 // 500MB limit
  private checkInterval: NodeJS.Timeout | null = null

  static getInstance(): MemoryManager {
    if (!MemoryManager.instance) {
      MemoryManager.instance = new MemoryManager()
    }
    return MemoryManager.instance
  }

  startMonitoring(): void {
    if (this.checkInterval) return

    this.checkInterval = setInterval(() => {
      this.checkMemoryUsage()
    }, 30000) // Check every 30 seconds

    console.log('🧠 Memory monitoring started')
  }

  stopMonitoring(): void {
    if (this.checkInterval) {
      clearInterval(this.checkInterval)
      this.checkInterval = null
    }
    console.log('🧠 Memory monitoring stopped')
  }

  private checkMemoryUsage(): void {
    const memUsage = process.memoryUsage()
    const memUsageMB = {
      rss: Math.round(memUsage.rss / 1024 / 1024),
      heapUsed: Math.round(memUsage.heapUsed / 1024 / 1024),
      heapTotal: Math.round(memUsage.heapTotal / 1024 / 1024),
      external: Math.round(memUsage.external / 1024 / 1024),
      timestamp: Date.now()
    }

    this.memoryStats.push(memUsageMB)

    // Keep only last 100 measurements
    if (this.memoryStats.length > 100) {
      this.memoryStats = this.memoryStats.slice(-100)
    }

    // Check if memory usage is too high
    if (memUsageMB.heapUsed > this.maxMemoryMB) {
      console.warn(`⚠️ High memory usage detected: ${memUsageMB.heapUsed}MB`)
      this.triggerGarbageCollection()
    }

    // Log memory usage in development
    if (process.env.NODE_ENV === 'development') {
      console.log(
        `🧠 Memory: ${memUsageMB.heapUsed}MB used, ${memUsageMB.heapTotal}MB total`
      )
    }
  }

  private triggerGarbageCollection(): void {
    if (global.gc) {
      console.log('🗑️ Triggering garbage collection...')
      global.gc()
    } else {
      console.warn(
        '⚠️ Garbage collection not available. Run with --expose-gc flag'
      )
    }
  }

  getMemoryStats(): MemoryStats[] {
    return [...this.memoryStats]
  }

  getCurrentMemoryUsage(): MemoryStats {
    const memUsage = process.memoryUsage()
    return {
      rss: Math.round(memUsage.rss / 1024 / 1024),
      heapUsed: Math.round(memUsage.heapUsed / 1024 / 1024),
      heapTotal: Math.round(memUsage.heapTotal / 1024 / 1024),
      external: Math.round(memUsage.external / 1024 / 1024),
      timestamp: Date.now()
    }
  }

  // Force garbage collection
  forceGC(): void {
    this.triggerGarbageCollection()
  }

  // Clear memory stats
  clearStats(): void {
    this.memoryStats = []
  }
}

export const memoryManager = MemoryManager.getInstance()

// Auto-start monitoring in production
if (process.env.NODE_ENV === 'production') {
  memoryManager.startMonitoring()
}

// Graceful shutdown
process.on('beforeExit', () => {
  memoryManager.stopMonitoring()
})

export default memoryManager
