/**
 * Fetch with Retry Utility
 * Wrapper برای fetch که به صورت خودکار retry می‌کند
 */

import { fetchJsonWithRetry, fetchWithRetry } from './retry'

/**
 * Fetch JSON with retry and error handling
 */
export async function fetchApi<T>(
  url: string,
  options?: RequestInit,
  retryOptions?: {
    maxRetries?: number
    delay?: number
    backoff?: 'linear' | 'exponential'
  }
): Promise<T> {
  try {
    return await fetchJsonWithRetry<T>(url, options, {
      maxRetries: retryOptions?.maxRetries ?? 3,
      delay: retryOptions?.delay ?? 1000,
      backoff: retryOptions?.backoff ?? 'exponential',
      onRetry: (attempt, error) => {
        console.warn(
          `Retrying API call (attempt ${attempt}):`,
          url,
          error.message
        )
      }
    })
  } catch (error) {
    console.error('API call failed after retries:', url, error)
    throw error
  }
}

/**
 * React hook for API calls with retry
 */
import { useState, useCallback } from 'react'

export function useApiCall<T>() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<Error | null>(null)

  const call = useCallback(
    async (
      url: string,
      options?: RequestInit,
      retryOptions?: {
        maxRetries?: number
        delay?: number
        backoff?: 'linear' | 'exponential'
      }
    ): Promise<T | null> => {
      setLoading(true)
      setError(null)

      try {
        const result = await fetchApi<T>(url, options, retryOptions)
        return result
      } catch (err) {
        const error = err instanceof Error ? err : new Error(String(err))
        setError(error)
        return null
      } finally {
        setLoading(false)
      }
    },
    []
  )

  return { call, loading, error }
}
