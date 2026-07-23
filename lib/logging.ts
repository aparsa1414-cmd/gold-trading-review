/**
 * Enhanced Structured Logging with Sentry Integration
 * Lightweight logging utility for small-scale deployment
 */

// Lazy load Sentry to avoid build-time errors if package is not installed
// Use dynamic import to prevent webpack from trying to resolve at build time
let SentryModule: any = null
let sentryLoadAttempted = false
let sentryLoadPromise: Promise<any> | null = null

function getSentry() {
  // Only attempt to load once
  if (sentryLoadAttempted) {
    return SentryModule
  }

  // If already loading, return null (will be set when promise resolves)
  if (sentryLoadPromise) {
    return null
  }

  sentryLoadAttempted = true

  // Only try to load Sentry if we're in production and DSN is configured
  if (
    process.env.NODE_ENV === 'production' &&
    process.env.NEXT_PUBLIC_SENTRY_DSN
  ) {
    // Check if we're in a Node.js environment (server-side)
    if (typeof window === 'undefined') {
      // Use dynamic import to prevent webpack from statically analyzing
      sentryLoadPromise = import('@sentry/nextjs')
        .then((module) => {
          SentryModule = module
          return module
        })
        .catch(() => {
          SentryModule = null
          return null
        })
    }
  }

  return SentryModule
}

type LogLevel = 'debug' | 'info' | 'warn' | 'error'

interface LogContext {
  requestId?: string
  userId?: string
  adminId?: string
  action?: string
  [key: string]: any
}

class StructuredLogger {
  private isDevelopment = process.env.NODE_ENV === 'development'
  private isProduction = process.env.NODE_ENV === 'production'

  private formatLog(
    level: LogLevel,
    message: string,
    context?: LogContext,
    data?: any
  ): string {
    const entry = {
      level,
      message,
      timestamp: new Date().toISOString(),
      ...context,
      ...(data && { data })
    }
    return JSON.stringify(entry)
  }

  private shouldLog(level: LogLevel): boolean {
    if (this.isDevelopment) return true
    return level === 'warn' || level === 'error'
  }

  private log(
    level: LogLevel,
    message: string,
    context?: LogContext,
    data?: any
  ): void {
    if (!this.shouldLog(level)) return

    const formatted = this.formatLog(level, message, context, data)

    // Console output (structured JSON)
    switch (level) {
      case 'debug':
        if (this.isDevelopment) {
          console.debug(formatted)
        }
        break
      case 'info':
        if (this.isDevelopment) {
          console.info(formatted)
        }
        break
      case 'warn':
        console.warn(formatted)
        break
      case 'error':
        console.error(formatted)
        break
    }

    // Send to Sentry in production
    if (this.isProduction && process.env.NEXT_PUBLIC_SENTRY_DSN) {
      const Sentry = getSentry()
      if (Sentry && level === 'error') {
        const error =
          data?.error instanceof Error ? data.error : new Error(message)
        Sentry.captureException(error, {
          level: 'error',
          tags: {
            component: context?.action || 'unknown',
            userId: context?.userId,
            requestId: context?.requestId
          },
          extra: {
            ...context,
            ...data
          }
        })
      } else if (level === 'warn') {
        Sentry.captureMessage(message, {
          level: 'warning',
          tags: {
            component: context?.action || 'unknown'
          },
          extra: {
            ...context,
            ...data
          }
        })
      }
    }
  }

  debug(message: string, context?: LogContext, data?: any): void {
    this.log('debug', message, context, data)
  }

  info(message: string, context?: LogContext, data?: any): void {
    this.log('info', message, context, data)
  }

  warn(message: string, context?: LogContext, data?: any): void {
    this.log('warn', message, context, data)
  }

  error(message: string, context?: LogContext, data?: any): void {
    this.log('error', message, context, data)
  }
}

export const logInfo = (message: string, context?: LogContext, data?: any) => {
  logger.info(message, context, data)
}

export const logError = (message: string, context?: LogContext, data?: any) => {
  logger.error(message, context, data)
}

export const logWarn = (message: string, context?: LogContext, data?: any) => {
  logger.warn(message, context, data)
}

export const logDebug = (message: string, context?: LogContext, data?: any) => {
  logger.debug(message, context, data)
}

export const logger = new StructuredLogger()

/**
 * Get request ID from headers or generate new one
 */
export function getRequestId(req?: Request): string {
  if (!req) return crypto.randomUUID()
  return (
    req.headers.get('x-request-id') ||
    req.headers.get('x-correlation-id') ||
    crypto.randomUUID()
  )
}

/**
 * Set Sentry user context
 */
export function setSentryUser(userId?: string, phone?: string) {
  if (process.env.NEXT_PUBLIC_SENTRY_DSN && userId) {
    const Sentry = getSentry()
    if (Sentry) {
      Sentry.setUser({
        id: userId,
        phone: phone || undefined
      })
    }
  }
}
