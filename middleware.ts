import { NextResponse, type NextRequest } from 'next/server'
import { jwtVerify } from 'jose'
import { jwtSecret } from '@/lib/jwt-secret'

const ADMIN_NO_STORE = 'private, no-store, no-cache, max-age=0, must-revalidate'

// ── Maintenance mode cache ──────────────────────────────────────────────────
// In-memory cache shared across middleware invocations within the same runtime
// instance.  TTL is 5 seconds so the status propagates quickly after toggle.
let maintenanceCache: { enabled: boolean; timestamp: number } | null = null
const MAINTENANCE_CACHE_TTL = 5_000

async function isMaintenanceModeEnabled(origin: string): Promise<boolean> {
  const now = Date.now()
  if (maintenanceCache && now - maintenanceCache.timestamp < MAINTENANCE_CACHE_TTL) {
    return maintenanceCache.enabled
  }
  try {
    const url = new URL('/api/maintenance-status', origin).toString()
    const res = await fetch(url, { signal: AbortSignal.timeout(2_000) })
    const data = await res.json()
    maintenanceCache = { enabled: !!data.enabled, timestamp: now }
    return !!data.enabled
  } catch {
    // Fail open – if the status API is unreachable allow access
    maintenanceCache = { enabled: false, timestamp: now }
    return false
  }
}

/**
 * Check whether the incoming request carries a valid admin JWT.
 *
 * Reuses the same cookie name and verification logic as the admin route
 * protection below so that behaviour is consistent.
 */
async function isAdminRequest(request: NextRequest): Promise<boolean> {
  try {
    const cookieName =
      process.env.NODE_ENV === 'production'
        ? '__Secure-next-auth.admin.session-token'
        : 'next-auth.admin.session-token'
    const token = request.cookies.get(cookieName)?.value
    if (!token) return false

    const { payload } = await jwtVerify(token, jwtSecret)
    const role = payload.role as string
    return role === 'ADMIN' || role === 'SUPER_ADMIN'
  } catch {
    return false
  }
}

/**
 * Return a maintenance-mode rewrite response.
 *
 * Why rewrite instead of redirect:
 *   - The original URL stays in the address bar, avoiding confusion.
 *   - No redirect loop risk because /maintenance is excluded from the matcher.
 */
function maintenanceResponse(request: NextRequest): NextResponse {
  const res = NextResponse.rewrite(new URL('/maintenance', request.url))
  res.headers.set('Cache-Control', ADMIN_NO_STORE)
  return res
}

export async function middleware(request: NextRequest) {
  const { pathname, origin } = request.nextUrl

  // ── Always-allow routes ─────────────────────────────────────────────────
  // Static assets: _next/static has immutable caching; favicon is tiny.
  if (
    pathname.startsWith('/_next/static/') ||
    pathname === '/favicon.ico'
  ) {
    const response = NextResponse.next()
    response.headers.set(
      'Cache-Control',
      pathname.startsWith('/_next/static/')
        ? 'public, max-age=31536000, immutable'
        : 'public, max-age=86400'
    )
    return response
  }

  // ── Maintenance mode check ──────────────────────────────────────────────
  // When maintenance mode is ON, only authenticated admins may pass through.
  // Guests, customers, and unauthenticated users see the maintenance page.
  if (await isMaintenanceModeEnabled(origin)) {
    // Admins bypass maintenance mode entirely.
    if (!(await isAdminRequest(request))) {
      return maintenanceResponse(request)
    }
  }

  // ── Admin route protection ──────────────────────────────────────────────
  // This block runs AFTER the maintenance check so that admins who bypass
  // maintenance are still subject to the normal admin auth gate.
  if (pathname.startsWith('/admin') || pathname.startsWith('/api/admin')) {
    try {
      const cookieName =
        process.env.NODE_ENV === 'production'
          ? '__Secure-next-auth.admin.session-token'
          : 'next-auth.admin.session-token'

      const token = request.cookies.get(cookieName)?.value

      if (!token) {
        if (pathname.startsWith('/admin')) {
          const res = NextResponse.redirect(new URL('/auth/admin', request.url))
          res.headers.set('Cache-Control', ADMIN_NO_STORE)
          return res
        }
        return NextResponse.json(
          { ok: false, error: 'unauthorized' },
          { status: 401, headers: { 'Cache-Control': ADMIN_NO_STORE } }
        )
      }

      const { payload } = await jwtVerify(token, jwtSecret)
      const userId = payload.userId as string
      const role = payload.role as string

      if (!userId) {
        if (pathname.startsWith('/admin')) {
          const res = NextResponse.redirect(new URL('/auth/admin', request.url))
          res.headers.set('Cache-Control', ADMIN_NO_STORE)
          return res
        }
        return NextResponse.json(
          { ok: false, error: 'unauthorized' },
          { status: 401, headers: { 'Cache-Control': ADMIN_NO_STORE } }
        )
      }

      if (role !== 'ADMIN' && role !== 'SUPER_ADMIN') {
        if (pathname.startsWith('/admin')) {
          const res = NextResponse.redirect(new URL('/auth/admin', request.url))
          res.headers.set('Cache-Control', ADMIN_NO_STORE)
          return res
        }
        return NextResponse.json(
          { ok: false, error: 'forbidden' },
          { status: 403, headers: { 'Cache-Control': ADMIN_NO_STORE } }
        )
      }
    } catch {
      if (pathname.startsWith('/admin')) {
        const res = NextResponse.redirect(new URL('/auth/admin', request.url))
        res.headers.set('Cache-Control', ADMIN_NO_STORE)
        return res
      }
      return NextResponse.json(
        { ok: false, error: 'unauthorized' },
        { status: 401, headers: { 'Cache-Control': ADMIN_NO_STORE } }
      )
    }
  }

  // ── Response headers ────────────────────────────────────────────────────
  const response = NextResponse.next()
  response.headers.set('Cache-Control', ADMIN_NO_STORE)
  response.headers.set('X-Content-Type-Options', 'nosniff')
  response.headers.set('X-Frame-Options', 'DENY')
  response.headers.set('X-XSS-Protection', '1; mode=block')
  return response
}

export const config = {
  // Match all routes EXCEPT:
  //   _next/static  – static chunks / images (immutable)
  //   favicon.ico   – favicon
  //   auth          – login pages (so admins can sign in during maintenance)
  //   api/auth      – authentication endpoints
  //   api/maintenance-status – the status endpoint itself (avoid fetch loop)
  //   maintenance   – the maintenance page itself (avoid rewrite loop)
  matcher: [
    '/((?!_next/static|favicon\\.ico|auth|api/auth|api/maintenance-status|maintenance).*)'
  ]
}
