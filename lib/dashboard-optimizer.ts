/**
 * Dashboard Performance Optimizer
 *
 * بهینه‌سازی عملکرد داشبورد مشتری
 */

import { useEffect, useRef, useCallback } from 'react'

// Cache for API responses
const apiCache = new Map<string, { data: any; timestamp: number }>()
const CACHE_DURATION = 30 * 1000 // 30 seconds

/**
 * Get cached API response if available and fresh
 */
export function getCachedData(key: string): any | null {
  const cached = apiCache.get(key)
  if (!cached) return null

  const now = Date.now()
  if (now - cached.timestamp > CACHE_DURATION) {
    apiCache.delete(key)
    return null
  }

  return cached.data
}

/**
 * Set cached API response
 */
export function setCachedData(key: string, data: any): void {
  apiCache.set(key, {
    data,
    timestamp: Date.now()
  })
}

/**
 * Clear all cached data
 */
export function clearCache(): void {
  apiCache.clear()
}

/**
 * Clear specific cache entry
 */
export function clearCacheEntry(key: string): void {
  apiCache.delete(key)
}

/**
 * Debounce function to limit API calls
 */
export function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout | null = null

  return function executedFunction(...args: Parameters<T>) {
    const later = () => {
      timeout = null
      func(...args)
    }

    if (timeout) clearTimeout(timeout)
    timeout = setTimeout(later, wait)
  }
}

/**
 * Throttle function to limit execution rate
 */
export function throttle<T extends (...args: any[]) => any>(
  func: T,
  limit: number
): (...args: Parameters<T>) => void {
  let inThrottle: boolean = false

  return function executedFunction(...args: Parameters<T>) {
    if (!inThrottle) {
      func(...args)
      inThrottle = true
      setTimeout(() => (inThrottle = false), limit)
    }
  }
}

/**
 * Hook to prevent unnecessary re-renders
 */
export function useStableCallback<T extends (...args: any[]) => any>(
  callback: T
): T {
  const callbackRef = useRef(callback)

  useEffect(() => {
    callbackRef.current = callback
  }, [callback])

  return useCallback((...args: any[]) => callbackRef.current(...args), []) as T
}

/**
 * Hook for intersection observer (lazy loading)
 */
export function useInView(
  ref: React.RefObject<Element>,
  options?: IntersectionObserverInit
): boolean {
  const [isInView, setIsInView] = useState(false)

  useEffect(() => {
    const element = ref.current
    if (!element) return

    const observer = new IntersectionObserver(([entry]) => {
      setIsInView(entry.isIntersecting)
    }, options)

    observer.observe(element)

    return () => {
      observer.disconnect()
    }
  }, [ref, options])

  return isInView
}

/**
 * Batch multiple state updates
 */
export function batchUpdates(updates: Array<() => void>): void {
  // React 18 automatic batching handles this
  // But we can still group updates for clarity
  updates.forEach((update) => update())
}

/**
 * Optimize array comparisons
 */
export function arraysEqual<T>(a: T[], b: T[]): boolean {
  if (a.length !== b.length) return false
  return a.every((val, idx) => val === b[idx])
}

/**
 * Optimize object comparisons (shallow)
 */
export function shallowEqual(obj1: any, obj2: any): boolean {
  const keys1 = Object.keys(obj1)
  const keys2 = Object.keys(obj2)

  if (keys1.length !== keys2.length) return false

  for (const key of keys1) {
    if (obj1[key] !== obj2[key]) return false
  }

  return true
}

/**
 * Memoize expensive computations
 */
export function memoize<T extends (...args: any[]) => any>(
  fn: T,
  keyFn?: (...args: Parameters<T>) => string
): T {
  const cache = new Map<string, ReturnType<T>>()

  return ((...args: Parameters<T>) => {
    const key = keyFn ? keyFn(...args) : JSON.stringify(args)

    if (cache.has(key)) {
      return cache.get(key)!
    }

    const result = fn(...args)
    cache.set(key, result)
    return result
  }) as T
}

/**
 * Performance monitoring
 */
export class PerformanceMonitor {
  private static marks = new Map<string, number>()

  static start(label: string): void {
    this.marks.set(label, performance.now())
  }

  static end(label: string): number {
    const start = this.marks.get(label)
    if (!start) return 0

    const duration = performance.now() - start
    this.marks.delete(label)

    if (process.env.NODE_ENV === 'development') {
      console.log(`⏱️ ${label}: ${duration.toFixed(2)}ms`)
    }

    return duration
  }

  static measure(label: string, fn: () => void): void {
    this.start(label)
    fn()
    this.end(label)
  }
}

// Fix missing import
import { useState } from 'react'

export default {
  getCachedData,
  setCachedData,
  clearCache,
  clearCacheEntry,
  debounce,
  throttle,
  useStableCallback,
  useInView,
  batchUpdates,
  arraysEqual,
  shallowEqual,
  memoize,
  PerformanceMonitor
}
