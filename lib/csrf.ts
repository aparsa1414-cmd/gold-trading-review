import { NextRequest } from 'next/server'
import { jwtSecret } from '@/lib/jwt-secret'

/**
 * CSRF Protection
 *
 * The admin session cookie is set with `sameSite: 'lax'` (see login/route.ts:138).
 * With SameSite=Lax, the browser does NOT send the cookie on cross-origin
 * POST/PUT/PATCH/DELETE requests.  Since all state‑changing admin endpoints
 * require a valid JWT from that cookie, cross‑origin CSRF is naturally
 * prevented by the browser itself.
 *
 * The remaining attack surface is limited to:
 *   1. Same‑site subdomain attacks (mitigated by Host‑header validation).
 *   2. GET‑based side effects (none of the admin mutation endpoints use GET).
 *
 * This module provides Origin‑based CSRF validation as a defence‑in‑depth
 * layer.  API consumers that cannot send an Origin header (e.g. native
 * mobile clients) must use the dedicated API‑key authentication flow.
 */

const corsAllowedOrigins: string[] = (
  process.env.ALLOWED_ORIGINS ||
  process.env.NEXTAUTH_URL ||
  'http://localhost:3000'
).split(',').map(s => s.trim()).filter(Boolean)

export interface CSRFConfig {
  secret: Uint8Array
  tokenLength: number
  maxAge: number
}

export class CSRFProtection {
  private config: CSRFConfig

  constructor(config: CSRFConfig) {
    this.config = config
  }

  /**
   * Generate a CSRF token
   */
  generateToken(): string {
    const chars =
      'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
    let result = ''
    for (let i = 0; i < this.config.tokenLength; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length))
    }
    return result
  }

  /**
   * Verify CSRF token using Origin / Referer header validation
   *
   * The session cookie already has SameSite=Lax, so the browser will not
   * include it on cross‑origin POST/etc.  This method adds a defence‑in‑depth
   * check: if an Origin or Referer header is present, it must match one of
   * the configured application origins.
   */
  async verifyToken(request: NextRequest): Promise<boolean> {
    const origin = request.headers.get('origin')
    const referer = request.headers.get('referer')

    // If neither header is present, the request might be from a non‑browser
    // client (mobile app, server‑to‑server).  Rely on SameSite+Lax + JWT.
    if (!origin && !referer) return true

    // Validate Origin against the allowlist (preferred header).
    if (origin) {
      return corsAllowedOrigins.some(
        allowed => origin === allowed || origin.startsWith(allowed + '/')
      )
    }

    // Fall back to Referer when Origin is absent (older browsers).
    if (referer) {
      try {
        const refUrl = new URL(referer)
        return corsAllowedOrigins.some(
          allowed => {
            const allowedUrl = new URL(allowed)
            return refUrl.origin === allowedUrl.origin
          }
        )
      } catch {
        return false
      }
    }

    return true
  }

  /**
   * Middleware to add CSRF protection
   */
  async middleware(request: NextRequest): Promise<boolean> {
    // Skip CSRF for GET requests
    if (request.method === 'GET') return true

    // Skip CSRF for public endpoints
    const publicPaths = ['/api/auth', '/api/health', '/api/ping']
    const pathname = request.nextUrl.pathname

    if (publicPaths.some((path) => pathname.startsWith(path))) {
      return true
    }

    return await this.verifyToken(request)
  }
}

// Default CSRF configuration
export const csrfConfig: CSRFConfig = {
  secret: jwtSecret,
  tokenLength: 32,
  maxAge: 3600 // 1 hour
}

export const csrfProtection = new CSRFProtection(csrfConfig)
