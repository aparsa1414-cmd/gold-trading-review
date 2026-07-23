import { NextResponse } from 'next/server'

/**
 * Standardized API Response Types
 */

export interface SuccessResponse<T = any> {
  ok: true
  data?: T
  message?: string
  meta?: {
    total?: number
    page?: number
    limit?: number
    [key: string]: any
  }
}

export interface ErrorResponse {
  ok: false
  error: string
  message?: string
  details?: any
}

export type ApiResponse<T = any> = SuccessResponse<T> | ErrorResponse

/**
 * Create a success response
 */
export function successResponse<T>(
  data?: T,
  options?: {
    message?: string
    meta?: SuccessResponse['meta']
    status?: number
    headers?: HeadersInit
  }
): NextResponse<SuccessResponse<T>> {
  const response: SuccessResponse<T> = {
    ok: true,
    ...(data !== undefined && { data }),
    ...(options?.message && { message: options.message }),
    ...(options?.meta && { meta: options.meta })
  }

  return NextResponse.json(response, {
    status: options?.status || 200,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers
    }
  })
}

/**
 * Create an error response
 */
export function errorResponse(
  error: string,
  options?: {
    message?: string
    details?: any
    status?: number
    headers?: HeadersInit
  }
): NextResponse<ErrorResponse> {
  const response: ErrorResponse = {
    ok: false,
    error,
    ...(options?.message && { message: options.message }),
    ...(options?.details && { details: options.details })
  }

  return NextResponse.json(response, {
    status: options?.status || 400,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers
    }
  })
}

/**
 * Create a paginated response
 */
export function paginatedResponse<T>(
  items: T[],
  options?: {
    total?: number
    page?: number
    limit?: number
    message?: string
    status?: number
  }
): NextResponse<SuccessResponse<T[]>> {
  return successResponse(items, {
    message: options?.message,
    meta: {
      total: options?.total ?? items.length,
      page: options?.page ?? 1,
      limit: options?.limit ?? items.length
    },
    status: options?.status || 200
  })
}

/**
 * Create a not found response
 */
export function notFoundResponse(
  resource: string = 'منبع'
): NextResponse<ErrorResponse> {
  return errorResponse('not_found', {
    message: `${resource} یافت نشد`,
    status: 404
  })
}

/**
 * Create an unauthorized response
 */
export function unauthorizedResponse(
  message?: string
): NextResponse<ErrorResponse> {
  return errorResponse('unauthorized', {
    message: message || 'دسترسی غیرمجاز. لطفاً وارد شوید.',
    status: 401
  })
}

/**
 * Create a forbidden response
 */
export function forbiddenResponse(
  message?: string
): NextResponse<ErrorResponse> {
  return errorResponse('forbidden', {
    message: message || 'شما دسترسی لازم را ندارید',
    status: 403
  })
}

/**
 * Create a validation error response
 */
export function validationErrorResponse(
  details: any,
  message?: string
): NextResponse<ErrorResponse> {
  return errorResponse('validation_error', {
    message: message || 'خطای اعتبارسنجی اطلاعات',
    details,
    status: 400
  })
}
