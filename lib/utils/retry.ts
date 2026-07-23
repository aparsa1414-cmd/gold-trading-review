/**
 * Retry Utility
 * برای retry کردن failed requests
 */

interface RetryOptions {
  maxRetries?: number
  delay?: number
  backoff?: 'linear' | 'exponential'
  onRetry?: (attempt: number, error: Error) => void
}

/**
 * Retry a function with exponential backoff
 */
export async function retry<T>(
  fn: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const {
    maxRetries = 3,
    delay = 1000,
    backoff = 'exponential',
    onRetry
  } = options

  let lastError: Error | null = null

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn()
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error))

      if (attempt < maxRetries) {
        const waitTime =
          backoff === 'exponential'
            ? delay * Math.pow(2, attempt)
            : delay * (attempt + 1)

        if (onRetry) {
          onRetry(attempt + 1, lastError)
        }

        await new Promise((resolve) => setTimeout(resolve, waitTime))
      }
    }
  }

  throw lastError || new Error('Retry failed')
}

/**
 * Fetch with retry
 */
export async function fetchWithRetry(
  url: string,
  options?: RequestInit,
  retryOptions?: RetryOptions
): Promise<Response> {
  return retry(async () => {
    const response = await fetch(url, options)
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`)
    }
    return response
  }, retryOptions)
}

/**
 * Fetch JSON with retry
 */
export async function fetchJsonWithRetry<T>(
  url: string,
  options?: RequestInit,
  retryOptions?: RetryOptions
): Promise<T> {
  const response = await fetchWithRetry(url, options, retryOptions)
  return response.json() as Promise<T>
}

/**
 * React hook for retry logic
 */
import { useState, useCallback } from 'react'

export function useRetry<T>() {
  const [isRetrying, setIsRetrying] = useState(false)
  const [retryCount, setRetryCount] = useState(0)

  const executeWithRetry = useCallback(
    async (fn: () => Promise<T>, options?: RetryOptions): Promise<T> => {
      setIsRetrying(true)
      setRetryCount(0)

      try {
        const result = await retry(fn, {
          ...options,
          onRetry: (attempt) => {
            setRetryCount(attempt)
            options?.onRetry?.(attempt, new Error('Retry attempt'))
          }
        })
        return result
      } finally {
        setIsRetrying(false)
      }
    },
    []
  )

  return {
    executeWithRetry,
    isRetrying,
    retryCount
  }
}
