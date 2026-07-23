'use client'
/**
 * UX-focused error handling utilities
 * Provides user-friendly error messages and retry mechanisms
 */

import * as React from 'react'
import { toDisplayError, type ApiError } from './errors'
import { ToastActionElement } from '@/components/ui/toast'
import { Button } from '@/components/ui/button'

/**
 * Check if an error is retryable (network errors, timeouts, etc.)
 */
export function isRetryableError(error: unknown): boolean {
  if (error instanceof Error) {
    const message = error.message.toLowerCase()
    return (
      message.includes('network') ||
      message.includes('fetch') ||
      message.includes('timeout') ||
      message.includes('failed to fetch') ||
      message.includes('connection') ||
      message.includes('aborted')
    )
  }

  if (typeof error === 'object' && error !== null) {
    const anyError = error as any
    // Network errors (status 0, 408, 502, 503, 504)
    if (
      anyError.status === 0 ||
      [408, 502, 503, 504].includes(anyError.status)
    ) {
      return true
    }
    // Network error messages
    if (anyError.isNetworkError || anyError.isTimeoutError) {
      return true
    }
  }

  return false
}

/**
 * Get user-friendly error message
 */
export function getUserFriendlyErrorMessage(error: unknown): string {
  return toDisplayError(error)
}

/**
 * Create a retry action button for toast notifications
 */
export function createRetryAction(
  onRetry: () => void | Promise<void>,
  label: string = 'تلاش مجدد'
): ToastActionElement {
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={async () => {
        await onRetry()
      }}
      className="h-8"
    >
      {label}
    </Button>
  )
}

/**
 * Enhanced error handler that provides retry mechanism
 */
export interface ErrorHandlerOptions {
  onRetry?: () => void | Promise<void>
  retryLabel?: string
  showRetry?: boolean
}

export function handleErrorWithRetry(
  error: unknown,
  options: ErrorHandlerOptions = {}
): {
  message: string
  isRetryable: boolean
  action?: ToastActionElement
} {
  const message = getUserFriendlyErrorMessage(error)
  const isRetryable = isRetryableError(error)
  const showRetry =
    options.showRetry !== false && isRetryable && options.onRetry

  return {
    message,
    isRetryable,
    action: showRetry
      ? createRetryAction(options.onRetry!, options.retryLabel)
      : undefined
  }
}
