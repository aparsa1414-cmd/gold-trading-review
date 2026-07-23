import { NextResponse } from 'next/server'
import { logger } from '@/lib/logger'
import { mapErrorToFa } from './errors'

/**
 * Custom Application Error Class
 * برای خطاهای قابل کنترل و قابل نمایش به کاربر
 */
export class AppError extends Error {
  public readonly statusCode: number
  public readonly isOperational: boolean
  public readonly errorCode: string
  public readonly details?: any

  constructor(
    statusCode: number,
    message: string,
    errorCode: string = 'unknown',
    isOperational: boolean = true,
    details?: any
  ) {
    super(message)
    this.name = 'AppError'
    this.statusCode = statusCode
    this.isOperational = isOperational
    this.errorCode = errorCode
    this.details = details

    // Maintains proper stack trace for where error was thrown
    Error.captureStackTrace(this, this.constructor)
  }

  toJSON() {
    return {
      error: this.errorCode,
      message: this.message,
      ...(this.details && { details: this.details })
    }
  }
}

/**
 * Validation Error - برای خطاهای اعتبارسنجی
 */
export class ValidationError extends AppError {
  constructor(message: string, details?: any) {
    super(400, message, 'validation_error', true, details)
    this.name = 'ValidationError'
  }
}

/**
 * Authentication Error - برای خطاهای احراز هویت
 */
export class AuthenticationError extends AppError {
  constructor(message: string = 'دسترسی غیرمجاز') {
    super(401, message, 'unauthorized', true)
    this.name = 'AuthenticationError'
  }
}

/**
 * Authorization Error - برای خطاهای مجوزدهی
 */
export class AuthorizationError extends AppError {
  constructor(message: string = 'شما دسترسی لازم را ندارید') {
    super(403, message, 'forbidden', true)
    this.name = 'AuthorizationError'
  }
}

/**
 * Permission Error - برای خطاهای مجوز (مشابه AuthorizationError اما برای موارد خاص)
 */
export class PermissionError extends AppError {
  constructor(message: string = 'شما دسترسی لازم را ندارید') {
    super(403, message, 'forbidden', true)
    this.name = 'PermissionError'
  }
}

/**
 * Not Found Error - برای منابع یافت نشده
 */
export class NotFoundError extends AppError {
  constructor(resource: string = 'منبع') {
    super(404, `${resource} یافت نشد`, 'not_found', true)
    this.name = 'NotFoundError'
  }
}

/**
 * Rate Limit Error - برای محدودیت تعداد درخواست
 */
export class RateLimitError extends AppError {
  constructor(message: string = 'درخواست‌های بیش از حد. بعداً تلاش کنید') {
    super(429, message, 'rate_limited', true)
    this.name = 'RateLimitError'
  }
}

/**
 * Database Error - برای خطاهای دیتابیس
 */
export class DatabaseError extends AppError {
  constructor(message: string = 'خطای پایگاه داده', details?: any) {
    super(500, message, 'database_error', false, details)
    this.name = 'DatabaseError'
  }
}

/**
 * Centralized Error Handler
 * این تابع تمام خطاها را مدیریت می‌کند و پاسخ مناسب برمی‌گرداند
 */
export function handleError(error: unknown, request?: Request): NextResponse {
  // Log error for debugging
  const errorDetails = {
    message: error instanceof Error ? error.message : String(error),
    stack: error instanceof Error ? error.stack : undefined,
    name: error instanceof Error ? error.name : typeof error,
    url: request?.url,
    method: request?.method,
    timestamp: new Date().toISOString()
  }

  // Handle known AppError instances
  if (error instanceof AppError) {
    // Log operational errors at info level, non-operational at error level
    if (error.isOperational) {
      logger.warn('Operational error occurred', {
        ...errorDetails,
        statusCode: error.statusCode,
        errorCode: error.errorCode
      })
    } else {
      logger.error('Non-operational error occurred', {
        ...errorDetails,
        statusCode: error.statusCode,
        errorCode: error.errorCode
      })
    }

    return NextResponse.json(
      {
        ok: false,
        error: error.errorCode,
        message: mapErrorToFa(error.errorCode),
        ...(error.details && { details: error.details })
      },
      { status: error.statusCode }
    )
  }

  // Handle Prisma errors
  if (error && typeof error === 'object' && 'code' in error) {
    const prismaError = error as any
    if (prismaError.code === 'P2002') {
      logger.warn('Database unique constraint violation', errorDetails)
      return NextResponse.json(
        {
          ok: false,
          error: 'duplicate_entry',
          message: 'این رکورد قبلاً ثبت شده است'
        },
        { status: 409 }
      )
    }
    if (prismaError.code === 'P2025') {
      logger.warn('Database record not found', errorDetails)
      return NextResponse.json(
        {
          ok: false,
          error: 'not_found',
          message: 'رکورد یافت نشد'
        },
        { status: 404 }
      )
    }
  }

  // Handle Zod validation errors
  if (error && typeof error === 'object' && 'issues' in error) {
    const zodError = error as any
    logger.warn('Validation error', {
      ...errorDetails,
      issues: zodError.issues
    })
    return NextResponse.json(
      {
        ok: false,
        error: 'validation_error',
        message: 'خطای اعتبارسنجی اطلاعات',
        details: zodError.issues?.map((issue: any) => ({
          path: issue.path.join('.'),
          message: issue.message
        }))
      },
      { status: 400 }
    )
  }

  // Handle unknown errors
  logger.error('Unexpected error occurred', errorDetails)

  // In production, don't expose internal error details
  const isDevelopment = process.env.NODE_ENV === 'development'

  return NextResponse.json(
    {
      ok: false,
      error: 'server_error',
      message: 'خطای داخلی سرور',
      ...(isDevelopment && {
        details: {
          message: error instanceof Error ? error.message : String(error),
          type: error instanceof Error ? error.name : typeof error
        }
      })
    },
    { status: 500 }
  )
}

/**
 * Async Route Handler Wrapper
 * این wrapper تمام route handlers را wrap می‌کند تا خطاها به صورت خودکار مدیریت شوند
 */
export function withErrorHandler<T extends any[]>(
  handler: (...args: T) => Promise<NextResponse>
) {
  return async (...args: T): Promise<NextResponse> => {
    try {
      return await handler(...args)
    } catch (error) {
      // Extract request from args if available
      const request = args.find((arg) => arg instanceof Request) as
        | Request
        | undefined
      return handleError(error, request)
    }
  }
}

/**
 * Helper function to create error responses
 */
export function errorResponse(
  errorCode: string,
  message?: string,
  statusCode: number = 400,
  details?: any
): NextResponse {
  return NextResponse.json(
    {
      ok: false,
      error: errorCode,
      message: message || mapErrorToFa(errorCode as any),
      ...(details && { details })
    },
    { status: statusCode }
  )
}
