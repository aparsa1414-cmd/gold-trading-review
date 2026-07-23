// Request deduplication utility to prevent duplicate API calls

interface PendingRequest<T> {
  promise: Promise<T>
  timestamp: number
}

class RequestDeduplicator {
  private static instance: RequestDeduplicator
  private pendingRequests: Map<string, PendingRequest<any>> = new Map()
  private readonly REQUEST_TIMEOUT = 30000 // 30 seconds

  static getInstance(): RequestDeduplicator {
    if (!RequestDeduplicator.instance) {
      RequestDeduplicator.instance = new RequestDeduplicator()
    }
    return RequestDeduplicator.instance
  }

  async deduplicate<T>(
    key: string,
    requestFn: () => Promise<T>,
    ttl: number = 5000 // 5 seconds default TTL
  ): Promise<T> {
    // Clean up expired requests
    this.cleanupExpiredRequests()

    // Check if there's already a pending request
    const existing = this.pendingRequests.get(key)
    if (existing) {
      // Check if the request is still valid (not expired)
      if (Date.now() - existing.timestamp < ttl) {
        return existing.promise
      } else {
        // Remove expired request
        this.pendingRequests.delete(key)
      }
    }

    // Create new request
    const promise = requestFn()
    this.pendingRequests.set(key, {
      promise,
      timestamp: Date.now()
    })

    // Clean up after completion
    promise.finally(() => {
      this.pendingRequests.delete(key)
    })

    return promise
  }

  private cleanupExpiredRequests(): void {
    const now = Date.now()
    for (const [key, request] of this.pendingRequests.entries()) {
      if (now - request.timestamp > this.REQUEST_TIMEOUT) {
        this.pendingRequests.delete(key)
      }
    }
  }

  clear(): void {
    this.pendingRequests.clear()
  }

  getPendingCount(): number {
    return this.pendingRequests.size
  }
}

// Helper function for API route deduplication
export function deduplicateApiRequest<T>(
  key: string,
  requestFn: () => Promise<T>,
  ttl?: number
): Promise<T> {
  const deduplicator = RequestDeduplicator.getInstance()
  return deduplicator.deduplicate(key, requestFn, ttl)
}

// Helper for creating cache keys
export function createCacheKey(
  prefix: string,
  ...parts: (string | number)[]
): string {
  return `${prefix}:${parts.join(':')}`
}

// Rate limiting with deduplication
export class RateLimiter {
  private static instance: RateLimiter
  private requests: Map<string, { count: number; resetTime: number }> =
    new Map()

  static getInstance(): RateLimiter {
    if (!RateLimiter.instance) {
      RateLimiter.instance = new RateLimiter()
    }
    return RateLimiter.instance
  }

  isAllowed(
    key: string,
    maxRequests: number = 10,
    windowMs: number = 60000 // 1 minute
  ): boolean {
    const now = Date.now()
    const request = this.requests.get(key)

    if (!request || now > request.resetTime) {
      // First request or window expired
      this.requests.set(key, {
        count: 1,
        resetTime: now + windowMs
      })
      return true
    }

    if (request.count >= maxRequests) {
      return false
    }

    request.count++
    return true
  }

  getRemainingRequests(
    key: string,
    maxRequests: number = 10,
    windowMs: number = 60000
  ): number {
    const now = Date.now()
    const request = this.requests.get(key)

    if (!request || now > request.resetTime) {
      return maxRequests
    }

    return Math.max(0, maxRequests - request.count)
  }

  getResetTime(key: string): number | null {
    const request = this.requests.get(key)
    return request ? request.resetTime : null
  }
}
