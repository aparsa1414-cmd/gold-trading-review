import { NextRequest, NextResponse } from 'next/server'

// Performance optimization middleware
export function performanceMiddleware(req: NextRequest) {
  const response = NextResponse.next()

  // Add performance headers
  response.headers.set('X-Content-Type-Options', 'nosniff')
  response.headers.set('X-Frame-Options', 'DENY')
  response.headers.set('X-XSS-Protection', '1; mode=block')

  // Cache static assets
  if (req.nextUrl.pathname.startsWith('/_next/static/')) {
    response.headers.set('Cache-Control', 'public, max-age=31536000, immutable')
  }

  // Cache API responses
  if (req.nextUrl.pathname.startsWith('/api/')) {
    const url = req.nextUrl.pathname

    // Different cache strategies for different endpoints
    if (url.includes('/dashboard') || url.includes('/products')) {
      response.headers.set('Cache-Control', 'public, max-age=60, s-maxage=60')
    } else if (url.includes('/pricing')) {
      // Shorter TTL for pricing endpoints
      response.headers.set('Cache-Control', 'public, max-age=5, s-maxage=5')
    } else if (url.includes('/realtime')) {
      // SSE endpoints should disable caching entirely
      response.headers.set(
        'Cache-Control',
        'no-cache, no-store, must-revalidate'
      )
    } else if (url.includes('/pending') || url.includes('/transactions')) {
      response.headers.set(
        'Cache-Control',
        'no-cache, no-store, must-revalidate'
      )
    }
  }

  // Enable compression
  response.headers.set('Vary', 'Accept-Encoding')

  return response
}
