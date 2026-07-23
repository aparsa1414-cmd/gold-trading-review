import crypto from 'crypto'
import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { logActivity } from '@/lib/activity'
import { lockCashAmount } from '@/lib/finance'
import { notifyUser } from '@/lib/notify'
import { auth } from '@/auth'
import { withErrorHandler, handleError } from '@/lib/error-handler'
import { CreateWithdrawalSchema } from '@/lib/validators/withdrawal.validator'
import { rateLimiter } from '@/lib/rate-limit'
import { logInfo, logError, getRequestId } from '@/lib/logging'
import { logFinancialAction } from '@/lib/audit'
import { z } from 'zod'
import { initZodFa } from '@/lib/zod-fa'
import { broadcastToAdmins } from '@/lib/broadcasters/admin-events'
import { broadcastToCustomer } from '@/lib/broadcasters/customer-events'
import { csrfProtection } from '@/lib/csrf'

initZodFa()

export const runtime = 'nodejs'

// Extended schema for withdrawal with IBAN/card
const WithdrawalRequestSchema = CreateWithdrawalSchema.extend({
  iban: z.string().max(50).optional(),
  card: z.string().max(50).optional()
})

export const GET = withErrorHandler(async (req: Request) => {
  const session = await auth()
  if (!session?.user?.id) {
    return NextResponse.json(
      { ok: false, error: 'unauthorized' },
      { status: 401 }
    )
  }

  const userId = session.user.id

  const { searchParams } = new URL(req.url)
  const status = searchParams.get('status') as any
  const where: any = { userId }
  if (status) where.status = status

  const items = await prisma.withdrawal.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: 100
  })

  return NextResponse.json({ ok: true, items })
})

export const POST = withErrorHandler(async (req: Request) => {
  const session = await auth()
  if (!session?.user?.id) {
    return NextResponse.json(
      { ok: false, error: 'unauthorized' },
      { status: 401 }
    )
  }

  const userId = session.user.id

  // CSRF Origin/Referer verification
  const csrfOk = await csrfProtection.verifyToken(req as any)
  if (!csrfOk) {
    return NextResponse.json(
      { ok: false, error: 'forbidden' },
      { status: 403 }
    )
  }

  const requestId = getRequestId(req)

  // Rate limiting - 5 requests per minute
  const rateLimitKey = `withdrawal:${userId}`
  if (rateLimiter.check(rateLimitKey, 5, 60 * 1000)) {
    return NextResponse.json(
      {
        ok: false,
        error: 'rate_limited',
        message: 'درخواست‌های بیش از حد. لطفاً کمی صبر کنید.'
      },
      { status: 429 }
    )
  }

  logInfo('Withdrawal request started', {
    userId,
    requestId,
    action: 'withdrawal_create'
  })

  try {
    const raw = await req.json().catch(() => ({}))
    const parsed = WithdrawalRequestSchema.safeParse(raw)
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: 'validation_error', details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      )
    }
    const { amount, iban, card } = parsed.data

    const u = await prisma.user.findUnique({ where: { id: userId } })
    if (!u) {
      return NextResponse.json(
        { ok: false, error: 'user_not_found' },
        { status: 404 }
      )
    }

    // Daily limit check: 3 times per day
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const countToday = await prisma.withdrawal.count({
      where: { userId: u.id, createdAt: { gte: today } }
    })
    if (countToday >= Number(process.env.WD_MAX_PER_DAY ?? 3)) {
      return NextResponse.json(
        {
          ok: false,
          error: 'daily_limit_reached',
          message: 'حد مجاز درخواست‌های روزانه رسیده است'
        },
        { status: 429 }
      )
    }

    // Lock amount: amount is in Rial (converted from Toman by the form);
    // lockCashAmount stores as Toman, so divide by 10.
    await lockCashAmount(u.id, Math.floor(Number(amount) / 10))

    const wd = await prisma.withdrawal.create({
      data: {
        userId: u.id,
        amount: amount as any,
        currency: 'IRR',
        status: 'PENDING',
        meta: { iban, card }
      }
    })

    // Notify admin panel listeners (SSE) so pending requests update in real-time
    broadcastToAdmins({
      type: 'NEW_CUSTOMER_REQUEST',
      requestId: wd.id,
      userId: u.id,
      requestType: 'WITHDRAWAL',
      timestamp: Date.now()
    })

    // Notify the customer stream so their dashboard/panels update immediately
    broadcastToCustomer(u.id, {
      type: 'REQUEST_CREATED',
      requestId: wd.id,
      requestType: 'WITHDRAWAL',
      timestamp: Date.now()
    })
    await logActivity({
      action: 'WITHDRAW_CREATE',
      entity: 'Withdrawal',
      entityId: wd.id,
      actorUserId: userId
    })

    // Audit log
    await logFinancialAction({
      action: 'WITHDRAWAL_CREATE',
      userId,
      entity: 'Withdrawal',
      entityId: wd.id,
      amount: Number(amount),
      currency: 'IRR',
      status: 'SUCCESS',
      req,
      meta: { iban, card }
    })

    // Send OTP for confirm
    if (u.phone) {
      const code = crypto.randomInt(100000, 999999).toString()
      await prisma.oTPCode.create({
        data: {
          userId: u.id,
          phone: u.phone,
          code,
          purpose: 'WITHDRAWAL',
          expiresAt: new Date(Date.now() + 5 * 60 * 1000)
        }
      })
      // enqueue verify sms via service
      await import('@/lib/sms-service').then(({ enqueueVerify }) =>
        enqueueVerify(u.phone!, code, { purpose: 'otp.withdrawal' })
      )
    }

    await notifyUser(
      u.id,
      'WITHDRAWAL_REQUESTED',
      `درخواست برداشت ثبت شد. مبلغ: ${Number(amount).toLocaleString('fa-IR')} ریال`
    )

    logInfo(
      'Withdrawal request completed',
      { userId, requestId, action: 'withdrawal_create' },
      { withdrawalId: wd.id, amount }
    )

    return NextResponse.json({ ok: true, id: wd.id })
  } catch (error) {
    logError(
      'Withdrawal request failed',
      { userId, requestId, action: 'withdrawal_create' },
      { error }
    )
    return handleError(error, req)
  }
})
