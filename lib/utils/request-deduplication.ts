/**
 * Request Deduplication Utility
 * جلوگیری از duplicate API calls با caching درخواست‌های در حال انجام
 */

interface PendingRequest<T> {
  promise: Promise<T>
  timestamp: number
}

class RequestDeduplication {
  private pendingRequests = new Map<string, PendingRequest<any>>()
  private readonly DEFAULT_TTL = 1000 // 1 second

  /**
   * Execute a request with deduplication
   * اگر درخواست مشابهی در حال انجام باشد، همان promise را برمی‌گرداند
   */
  async deduplicate<T>(
    key: string,
    requestFn: () => Promise<T>,
    ttl: number = this.DEFAULT_TTL
  ): Promise<T> {
    // Check if there's a pending request
    const pending = this.pendingRequests.get(key)

    if (pending) {
      // Check if request is still valid (not expired)
      const age = Date.now() - pending.timestamp
      if (age < ttl) {
        return pending.promise
      } else {
        // Request expired, remove it
        this.pendingRequests.delete(key)
      }
    }

    // Create new request
    const promise = requestFn()
      .then((result) => {
        // Remove from pending after completion
        this.pendingRequests.delete(key)
        return result
      })
      .catch((error) => {
        // Remove from pending on error
        this.pendingRequests.delete(key)
        throw error
      })

    // Store pending request
    this.pendingRequests.set(key, {
      promise,
      timestamp: Date.now()
    })

    return promise
  }

  /**
   * Clear all pending requests
   */
  clear(): void {
    this.pendingRequests.clear()
  }

  /**
   * Clear expired requests
   */
  clearExpired(ttl: number = this.DEFAULT_TTL): void {
    const now = Date.now()
    for (const [key, request] of this.pendingRequests.entries()) {
      if (now - request.timestamp >= ttl) {
        this.pendingRequests.delete(key)
      }
    }
  }

  /**
   * Get number of pending requests
   */
  getPendingCount(): number {
    return this.pendingRequests.size
  }
}

// Singleton instance
export const requestDeduplication = new RequestDeduplication()

/**
 * Helper function to create a deduplicated fetch
 */
export async function deduplicatedFetch<T>(
  url: string,
  options?: RequestInit,
  ttl?: number
): Promise<T> {
  const key = `${options?.method || 'GET'}:${url}`

  return requestDeduplication.deduplicate(
    key,
    async () => {
      const response = await fetch(url, options)
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }
      return response.json() as Promise<T>
    },
    ttl
  )
}

/**
 * React hook for deduplicated requests
 */
export function useDeduplicatedRequest<T>() {
  const deduplicate = React.useCallback(
    (key: string, requestFn: () => Promise<T>, ttl?: number) => {
      return requestDeduplication.deduplicate(key, requestFn, ttl)
    },
    []
  )

  React.useEffect(() => {
    // Cleanup expired requests every 5 seconds
    const interval = setInterval(() => {
      requestDeduplication.clearExpired()
    }, 5000)

    return () => clearInterval(interval)
  }, [])

  return deduplicate
}

// Add React import for hook
import * as React from 'react'
