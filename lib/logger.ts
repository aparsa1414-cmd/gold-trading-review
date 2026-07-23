/**
 * Centralized Logging System
 * استفاده از یک logging system مرکزی برای تمام پروژه
 * در production فقط خطاها و warnings لاگ می‌شوند
 */

type LogLevel = 'debug' | 'info' | 'warn' | 'error'

interface LogEntry {
  level: LogLevel
  message: string
  data?: any
  timestamp: string
  [key: string]: any
}

class Logger {
  private isDevelopment = process.env.NODE_ENV === 'development'
  private isProduction = process.env.NODE_ENV === 'production'

  private formatMessage(
    level: LogLevel,
    message: string,
    data?: any
  ): LogEntry {
    return {
      level,
      message,
      timestamp: new Date().toISOString(),
      ...(data && { data })
    }
  }

  private shouldLog(level: LogLevel): boolean {
    if (this.isDevelopment) return true

    // In production, only log warnings and errors
    if (this.isProduction) {
      return level === 'warn' || level === 'error'
    }

    return true
  }

  private log(level: LogLevel, message: string, data?: any): void {
    if (!this.shouldLog(level)) return

    const entry = this.formatMessage(level, message, data)

    // Use appropriate console method based on level
    switch (level) {
      case 'debug':
        // Disabled to reduce console noise
        break
      case 'info':
        // Disabled to reduce console noise
        break
      case 'warn':
        // Only log warnings in production (disabled in dev to reduce noise)
        if (!this.isDevelopment) {
          console.warn('[WARN]', entry.message, data || '')
        }
        break
      case 'error':
        // Only log errors in production to reduce dev console noise
        if (!this.isDevelopment) {
          // Log error with proper formatting
          if (data && typeof data === 'object' && Object.keys(data).length > 0) {
            console.error('[ERROR]', entry.message, JSON.stringify(data, null, 2))
          } else if (data) {
            console.error('[ERROR]', entry.message, data)
          } else {
            console.error('[ERROR]', entry.message)
          }
        }
        break
    }

    // In production, you might want to send logs to an external service
    // Example: send to Sentry, LogRocket, etc.
    if (this.isProduction && level === 'error') {
      // TODO: Send to external logging service
      // Example: Sentry.captureException(new Error(message), { extra: data })
    }
  }

  debug(message: string, data?: any): void {
    this.log('debug', message, data)
  }

  info(message: string, data?: any): void {
    this.log('info', message, data)
  }

  warn(message: string, data?: any): void {
    this.log('warn', message, data)
  }

  error(message: string, data?: any): void {
    // Safely serialize data to prevent empty objects
    let serializedData: any = data
    if (data && typeof data === 'object') {
      try {
        // Try to serialize, handling circular references
        const seen = new WeakSet()
        serializedData = JSON.parse(
          JSON.stringify(data, (key, value) => {
            if (typeof value === 'object' && value !== null) {
              if (seen.has(value)) {
                return '[Circular]'
              }
              seen.add(value)
            }
            // Convert Error objects to serializable format
            if (value instanceof Error) {
              return {
                name: value.name,
                message: value.message,
                stack: value.stack,
                ...((value as any).details && {
                  details: (value as any).details
                })
              }
            }
            return value
          })
        )
      } catch (e) {
        // If serialization fails, create a safe representation
        serializedData = {
          _serializationError: 'Failed to serialize error data',
          _originalType: typeof data,
          _hasKeys: Object.keys(data || {}).length > 0,
          _keys: Object.keys(data || {}),
          _stringified: String(data)
        }
      }
    }
    this.log('error', message, serializedData)
  }

  /**
   * Log API request
   */
  request(method: string, url: string, data?: any): void {
    if (this.isDevelopment) {
      this.debug(`API ${method} ${url}`, data)
    }
  }

  /**
   * Log API response
   */
  response(method: string, url: string, status: number, data?: any): void {
    if (this.isDevelopment) {
      this.debug(`API ${method} ${url} → ${status}`, data)
    } else if (status >= 400) {
      this.warn(`API ${method} ${url} → ${status}`, data)
    }
  }
}

export const logger = new Logger()
