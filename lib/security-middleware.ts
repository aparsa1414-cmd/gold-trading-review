import { NextRequest, NextResponse } from 'next/server'
import { csrfProtection } from './csrf'
import { rateLimitKey } from './rate-limit'

export interface SecurityConfig {
  enableCSRF: boolean
  enableRateLimit: boolean
  enableCORS: boolean
  allowedOrigins: string[]
}

const defaultConfig: SecurityConfig = {
  enableCSRF: true,
  enableRateLimit: true,
  enableCORS: true,
  allowedOrigins: [
    'http://localhost:3000',
    'https://localhost:3000'
    // Add your production domains here
  ]
}

export async function securityMiddleware(
  request: NextRequest,
  config: SecurityConfig = defaultConfig
): Promise<NextResponse | null> {
  const response = NextResponse.next()

  // CORS Protection
  if (config.enableCORS) {
    const origin = request.headers.get('origin')
    if (origin && !config.allowedOrigins.includes(origin)) {
      return new NextResponse('CORS policy violation', { status: 403 })
    }
  }

  // Rate Limiting
  if (config.enableRateLimit) {
    const clientIP =
      request.headers.get('x-forwarded-for') ||
      request.headers.get('x-real-ip') ||
      'unknown'
    const rateLimitResult = await rateLimitKey(
      `api:${clientIP}`,
      100, // 100 requests
      60 // per minute
    )

    if (!rateLimitResult.allowed) {
      return new NextResponse('Rate limit exceeded', {
        status: 429,
        headers: {
          'Retry-After': '60' // Default retry after 60 seconds
        }
      })
    }
  }

  // CSRF Protection
  if (config.enableCSRF) {
    const csrfValid = await csrfProtection.middleware(request)
    if (!csrfValid) {
      return new NextResponse('CSRF token validation failed', { status: 403 })
    }
  }

  // Add security headers
  response.headers.set('X-Content-Type-Options', 'nosniff')
  response.headers.set('X-Frame-Options', 'DENY')
  response.headers.set('X-XSS-Protection', '1; mode=block')
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')
  response.headers.set(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(), interest-cohort=()'
  )

  return response
}

// Helper function to create secure API response
export function createSecureResponse(
  data: any,
  status: number = 200
): NextResponse {
  const response = NextResponse.json(data, { status })

  // Add security headers
  response.headers.set('X-Content-Type-Options', 'nosniff')
  response.headers.set('X-Frame-Options', 'DENY')
  response.headers.set('X-XSS-Protection', '1; mode=block')
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')

  return response
}

// Input sanitization
export function sanitizeInput(input: string): string {
  return input
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<[^>]*>/g, '')
    .trim()
}

// SQL injection prevention helper
export function escapeSQL(input: string): string {
  return input
    .replace(/'/g, "''")
    .replace(/;/g, '')
    .replace(/--/g, '')
    .replace(/\/\*/g, '')
    .replace(/\*\//g, '')
}
