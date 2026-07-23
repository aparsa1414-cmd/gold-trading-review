import { NextResponse, type NextRequest } from 'next/server'

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl

  // Add performance headers for all requests
  const response = NextResponse.next()
  response.headers.set('X-Content-Type-Options', 'nosniff')
  response.headers.set('X-Frame-Options', 'DENY')
  response.headers.set('X-XSS-Protection', '1; mode=block')

  // Cache static assets
  if (pathname.startsWith('/_next/static/')) {
    response.headers.set('Cache-Control', 'public, max-age=31536000, immutable')
    return response
  }

  // Skip proxy for API routes completely
  if (pathname.startsWith('/api/')) {
    return response
  }

  // For now, allow all page routes without authentication
  // Authentication will be handled at the component level
  return response
}

export const config = {
  matcher: ['/((?!_next|public|favicon.ico).*)']
}
