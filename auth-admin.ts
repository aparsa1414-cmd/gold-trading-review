/**
 * Separate NextAuth instance for Admin
 * Uses different cookie name to prevent session conflicts with customer
 */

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

export const adminAuthOptions = {
  secret: process.env.NEXTAUTH_SECRET,
  trustHost: true,
  session: {
    strategy: 'jwt' as const,
    maxAge: 60 * 60 * 4, // 4 hours
    updateAge: 60 * 30 // 30 minutes
  },
  cookies: {
    sessionToken: {
      // âœ… FIXED: Separate cookie name for admin to prevent session conflicts
      name:
        process.env.NODE_ENV === 'production'
          ? `__Secure-next-auth.admin.session-token`
          : `next-auth.admin.session-token`,
      options: {
        httpOnly: true,
        sameSite: 'lax' as const,
        path: '/',
        secure: process.env.NODE_ENV === 'production'
      }
    }
  },
  pages: {
    signIn: '/auth/admin'
  },
  debug: false, // âœ… FIXED: ØºÛŒØ±ÙØ¹Ø§Ù„ Ú©Ø±Ø¯Ù† debug mode Ø¨Ø±Ø§ÛŒ Ø§ÙØ²Ø§ÛŒØ´ Ø³Ø±Ø¹Øª
  providers: [
    Credentials({
      id: 'admin-password',
      name: 'ÙˆØ±ÙˆØ¯ Ø§Ø¯Ù…ÛŒÙ†',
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
          const phone = toEnglishDigits(credentials.phone as string)

          // Rate limiting for admin login attempts
          const rateLimitKey = `auth:admin:login:${phone}`
          if (
            rateLimiter.check(
              rateLimitKey,
              RATE_LIMITS.AUTH.maxRequests,
              RATE_LIMITS.AUTH.windowMs
            )
          ) {
            logger.warn('Rate limit exceeded for admin login', { phone })
            throw new Error('Too many login attempts. Please try again later.')
          }

          const user = await prisma.user.findUnique({
            where: { phone },
            include: {
              admin: true
            }
          })

          if (!user) {
            await new Promise((resolve) => setTimeout(resolve, 100))
            return null
          }

          // Check if account is locked
          if (await isUserLocked(user.id)) {
            logger.warn('Admin login attempt on locked account', {
              userId: user.id
            })
            throw new Error(
              'Account is temporarily locked due to multiple failed login attempts.'
            )
          }

          if (!user.hashedPassword || !user.admin) {
            return null
          }

          // Verify admin is active
          if (!user.admin.isActive) {
            logger.warn('Login attempt by inactive admin', { userId: user.id })
            return null
          }

          const isPasswordValid = await bcrypt.compare(
            credentials.password as string,
            user.hashedPassword
          )

          if (!isPasswordValid) {
            await registerFailedAttemptByPhone(phone)
            return null
          }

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
            role: 'ADMIN'
          }
        } catch (error) {
          logger.error('Admin auth error', { error, phone: credentials?.phone })
          if (error instanceof Error && error.message.includes('locked')) {
            throw error
          }
          return null
        }
      }
    })
  ],
  callbacks: {
    async jwt({ token, user, account }: any) {
      if (user) {
        token.userId = (user as any).userId
        token.role = (user as any).role
        token.phone = (user as any).phone
        token.providerId = account?.provider || 'admin-password'
      }
      return token
    },
    async session({ session, token }: any) {
      if (token) {
        session.user.id = token.userId as string
        session.user.role = token.role as string
        ;(session as any).userId = token.userId
        ;(session as any).providerId = token.providerId
      }
      return session
    }
  }
}

const adminHandler = NextAuth(adminAuthOptions)

export const adminAuth = adminHandler.auth
export const adminHandlers = adminHandler.handlers

