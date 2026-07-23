import NextAuth from 'next-auth'
import Credentials from 'next-auth/providers/credentials'
import bcrypt from 'bcryptjs'
import prisma from '@/lib/prisma'
import { toEnglishDigits } from '@/lib/persian'
import { logger } from '@/lib/logger'
import {
  isUserLocked,
  registerFailedAttemptByPhone,
  resetFailedAttempts
} from '@/lib/lockout'
import { rateLimiter, RATE_LIMITS } from '@/lib/rate-limit'

export const runtime = 'nodejs'

export const authOptions = {
  secret: process.env.NEXTAUTH_SECRET,
  trustHost: true,
  session: {
    strategy: 'jwt' as const,
    maxAge: 60 * 60 * 4, // 4 hours (reduced for security)
    updateAge: 60 * 30 // 30 minutes (refresh session)
  },
  cookies: {
    sessionToken: {
      // âœ… FIXED: Separate cookie name for customer to prevent session conflicts with admin
      name:
        process.env.NODE_ENV === 'production'
          ? `__Secure-next-auth.customer.session-token`
          : `next-auth.customer.session-token`,
      options: {
        httpOnly: true,
        sameSite: 'lax' as const,
        path: '/',
        secure: process.env.NODE_ENV === 'production'
      }
    }
  },
  pages: {
    signIn: '/auth/signin'
  },
  debug: false, // âœ… FIXED: ØºÛŒØ±ÙØ¹Ø§Ù„ Ú©Ø±Ø¯Ù† debug mode Ø¨Ø±Ø§ÛŒ Ø§ÙØ²Ø§ÛŒØ´ Ø³Ø±Ø¹Øª
  providers: [
    // âœ… FIXED: Only customer provider - admin uses separate instance
    Credentials({
      id: 'customer-password',
      name: 'ÙˆØ±ÙˆØ¯ Ù…Ø´ØªØ±ÛŒ',
      credentials: {
        phone: {
          label: 'Ø´Ù…Ø§Ø±Ù‡ ØªÙ„ÙÙ†',
          type: 'text',
          placeholder: 'PHONE_PLACEHOLDER'
        },
        password: { label: 'Ø±Ù…Ø² Ø¹Ø¨ÙˆØ±', type: 'password' }
      },
      async authorize(credentials) {
        if (!credentials?.phone || !credentials?.password) {
          return null
        }

        try {
          const rawPhone = credentials.phone as string
          const phone = toEnglishDigits(rawPhone).replace(/\s+/g, '')

          // Phone normalization - silent in dev

          // Rate limiting for login attempts
          const rateLimitKey = `auth:login:${phone}`
          if (
            rateLimiter.check(
              rateLimitKey,
              RATE_LIMITS.AUTH.maxRequests,
              RATE_LIMITS.AUTH.windowMs
            )
          ) {
            throw new Error('Too many login attempts. Please try again later.')
          }

          const user = await prisma.user.findUnique({
            where: { phone },
            include: {
              admin: true
            }
          })

          if (!user) {
            // Don't reveal if user exists - return null after delay
            await new Promise((resolve) => setTimeout(resolve, 100))
            return null
          }

          // User found - silent in dev

          // âœ… FIXED: Prevent admin users from logging in via customer provider
          // This ensures admin and customer sessions don't conflict
          if (user.admin) {
            // Admin user via customer provider - silent in dev
            logger.warn('Admin user attempted to login via customer provider', {
              userId: user.id
            })
            // Don't reveal if user exists - return null after delay
            await new Promise((resolve) => setTimeout(resolve, 100))
            return null
          }

          // Check if account is locked
          const isLocked = await isUserLocked(user.id)
          if (isLocked) {
            // User locked - silent in dev
            logger.warn('Login attempt on locked account', { userId: user.id })
            throw new Error(
              'Account is temporarily locked due to multiple failed login attempts.'
            )
          }

          if (!user.hashedPassword) {
            return null
          }

          // Password comparison - silent in dev

          const isPasswordValid = await bcrypt.compare(
            credentials.password as string,
            user.hashedPassword
          )

          // Password comparison result - silent in dev

          if (!isPasswordValid) {
            // Register failed attempt
            await registerFailedAttemptByPhone(phone)
            return null
          }

          // Login successful - silent in dev

          // Reset failed attempts on successful login
          await resetFailedAttempts(user.id)

          return {
            id: user.id,
            email: user.email,
            name: user.firstName
              ? `${user.firstName} ${user.lastName || ''}`.trim()
              : user.phone,
            phone: user.phone,
            userId: user.id,
            role: 'USER'
          }
        } catch (error) {
          if (
            error instanceof Error &&
            (error.message.includes('locked') ||
              error.message.includes('Too many login attempts'))
          ) {
            throw error
          }
          return null
        }
      }
    })
    // âœ… FIXED: Admin provider removed - admin uses separate instance (auth-admin.ts)
  ],
  callbacks: {
    async jwt({ token, user, account }: any) {
      if (user) {
        token.userId = (user as any).userId
        token.role = (user as any).role
        token.phone = (user as any).phone
        // âœ… FIXED: Store provider ID to differentiate admin vs customer sessions
        token.providerId = account?.provider || 'unknown'
      }
      return token
    },
    async session({ session, token }: any) {
      if (token) {
        // Store minimal session data for security
        session.user.id = token.userId as string
        session.user.role = token.role as string
        // Only store phone if necessary, removed from session for security
        ;(session as any).userId = token.userId
        ;(session as any).providerId = token.providerId
      }

      return session
    }
  }
}

const handler = NextAuth(authOptions)

export const auth = handler.auth
// âœ… FIXED: Export handlers for route handler - NextAuth v5 returns { handlers: { GET, POST }, auth }
export const handlers = handler.handlers

