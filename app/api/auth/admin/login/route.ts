import { NextRequest, NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import { SignJWT } from 'jose'
import prisma from '@/lib/prisma'
import { toEnglishDigits } from '@/lib/persian'
import { logger } from '@/lib/logger'
import {
  isUserLocked,
  registerFailedAttemptByPhone,
  resetFailedAttempts
} from '@/lib/lockout'
import { rateLimiter, RATE_LIMITS } from '@/lib/rate-limit'
import { jwtSecret } from '@/lib/jwt-secret'

export async function POST(request: NextRequest) {
  try {
    let body
    try {
      body = await request.json()
    } catch {
      return NextResponse.json(
        { success: false, error: 'درخواست نامعتبر است' },
        { status: 400 }
      )
    }
    
    const { phone, password } = body || {}

    if (!phone || !password) {
      return NextResponse.json(
        { success: false, error: 'شماره تلفن و رمز عبور الزامی است' },
        { status: 400 }
      )
    }

    const normalizedPhone = toEnglishDigits(phone.replace(/\s+/g, ''))

    // Rate limiting
    const rateLimitKey = `auth:admin:login:${normalizedPhone}`
    if (
      rateLimiter.check(
        rateLimitKey,
        RATE_LIMITS.AUTH.maxRequests,
        RATE_LIMITS.AUTH.windowMs
      )
    ) {
      logger.warn('Rate limit exceeded for admin login', {
        phone: normalizedPhone
      })
      return NextResponse.json(
        {
          success: false,
          error: 'تلاش‌های زیاد برای ورود - لطفاً بعداً امتحان کنید'
        },
        { status: 429 }
      )
    }

    // Find user
    const user = await prisma.user.findUnique({
      where: { phone: normalizedPhone },
      include: { admin: true }
    })

    if (!user) {
      await new Promise((resolve) => setTimeout(resolve, 100))
      return NextResponse.json(
        { success: false, error: 'شماره تلفن یا رمز عبور اشتباه است' },
        { status: 401 }
      )
    }

    // Check if account is locked
    if (await isUserLocked(user.id)) {
      logger.warn('Admin login attempt on locked account', { userId: user.id })
      return NextResponse.json(
        { success: false, error: 'شماره تلفن یا رمز عبور اشتباه است' },
        { status: 401 }
      )
    }

    // Verify admin status
    if (!user.hashedPassword || !user.admin || !user.admin.isActive) {
      return NextResponse.json(
        { success: false, error: 'شماره تلفن یا رمز عبور اشتباه است' },
        { status: 401 }
      )
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.hashedPassword)

    if (!isPasswordValid) {
      await registerFailedAttemptByPhone(normalizedPhone)
      return NextResponse.json(
        { success: false, error: 'شماره تلفن یا رمز عبور اشتباه است' },
        { status: 401 }
      )
    }

    // Reset failed attempts
    await resetFailedAttempts(user.id)

    // Create JWT token
    const iat = Math.floor(Date.now() / 1000)
    const exp = iat + 60 * 60 * 4 // 4 hours

    const token = await new SignJWT({
      userId: user.id,
      role: 'ADMIN',
      phone: user.phone,
      name: user.firstName
        ? `${user.firstName} ${user.lastName || ''}`.trim()
        : user.phone,
      email: user.email,
      providerId: 'admin-password'
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt(iat)
      .setExpirationTime(exp)
      .setJti(crypto.randomUUID())
      .sign(jwtSecret)

    // Set cookie
    const cookieName =
      process.env.NODE_ENV === 'production'
        ? '__Secure-next-auth.admin.session-token'
        : 'next-auth.admin.session-token'

    const response = NextResponse.json({ success: true }, { status: 200 })

    response.cookies.set(cookieName, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 4 // 4 hours
    })

    // ✅ FIXED: فقط در production لاگ می‌کنیم
    if (process.env.NODE_ENV === 'production') {
      logger.info('Admin login successful', {
        userId: user.id,
        phone: normalizedPhone
      })
    }

    return response
  } catch (error) {
    // Only log unexpected errors in production
    if (process.env.NODE_ENV === 'production') {
      logger.error('Admin login error', { error })
    }
    return NextResponse.json(
      { success: false, error: 'خطا در ورود - لطفاً دوباره تلاش کنید' },
      { status: 500 }
    )
  }
}
