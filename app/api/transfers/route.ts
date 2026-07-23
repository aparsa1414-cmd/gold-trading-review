import crypto from 'crypto'
import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { lockCashAmount } from '@/lib/finance'
import { logActivity } from '@/lib/activity'
import { notifyUser } from '@/lib/notify'
import { auth } from '@/auth'
import { withErrorHandler, handleError } from '@/lib/error-handler'
import { logInfo, logError, getRequestId } from '@/lib/logging'
import { logFinancialAction } from '@/lib/audit'
import { broadcastToAdmins } from '@/lib/broadcasters/admin-events'
import { broadcastToCustomer } from '@/lib/broadcasters/customer-events'
import { csrfProtection } from '@/lib/csrf'
import { z } from 'zod'
import { initZodFa } from '@/lib/zod-fa'
initZodFa()

const CreateTransferSchema = z.object({
  toUserId: z.string().min(1),
  amount: z.number().positive().finite(),
  note: z.string().min(1).max(500).optional(),
  toPhone: z.string().min(10).max(20).optional(),
  weightGram: z.number().positive().optional(),
  desiredPrice: z.number().positive().optional(),
}).strict()

export const runtime = 'nodejs'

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

  // ✅ PERFORMANCE: Avoid OR to let indexes kick in.
  const whereFrom: any = { fromUserId: userId }
  const whereTo: any = { toUserId: userId }
  if (status) {
    whereFrom.status = status
    whereTo.status = status
  }

  const [fromItems, toItems] = await Promise.all([
    prisma.transfer.findMany({
      where: whereFrom,
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        fromUserId: true,
        toUserId: true,
        amount: true,
        currency: true,
        status: true,
        meta: true,
        createdAt: true,
        updatedAt: true,
        processedAt: true
      }
    }),
    prisma.transfer.findMany({
      where: whereTo,
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        fromUserId: true,
        toUserId: true,
        amount: true,
        currency: true,
        status: true,
        meta: true,
        createdAt: true,
        updatedAt: true,
        processedAt: true
      }
    })
  ])

  const byId = new Map<string, any>()
  for (const t of [...fromItems, ...toItems]) {
    if (!byId.has(t.id)) byId.set(t.id, t)
  }
  const base = Array.from(byId.values())
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, 100)

  const userIds = Array.from(
    new Set(
      base
        .flatMap((t) => [t.fromUserId, t.toUserId])
        .filter((id): id is string => typeof id === 'string' && id.length > 0)
    )
  )

  const users = userIds.length
    ? await prisma.user.findMany({
        where: { id: { in: userIds } },
        select: { id: true, firstName: true, lastName: true, phone: true }
      })
    : []
  const userById = new Map(users.map((u) => [u.id, u]))

  const items = base.map((t) => ({
    ...t,
    fromUser:
      userById.get(t.fromUserId) ??
      ({ id: t.fromUserId, firstName: null, lastName: null, phone: null } as any),
    toUser:
      userById.get(t.toUserId) ??
      ({ id: t.toUserId, firstName: null, lastName: null, phone: null } as any)
  }))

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

  const fromUserId = session.user.id

  // CSRF Origin/Referer verification
  const csrfOk = await csrfProtection.verifyToken(req as any)
  if (!csrfOk) {
    return NextResponse.json(
      { ok: false, error: 'forbidden' },
      { status: 403 }
    )
  }

  try {
    const raw = await req.json().catch(() => ({}))
    const parsed = CreateTransferSchema.safeParse(raw)
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: 'validation_error', details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      )
    }
    const { toUserId, amount, note, toPhone, weightGram, desiredPrice } =
      parsed.data

    if (fromUserId === toUserId) {
      return NextResponse.json(
        { ok: false, error: 'same_sender_recipient' },
        { status: 400 }
      )
    }

    // Check if recipient exists
    const toUser = await prisma.user.findUnique({ where: { id: toUserId } })
    if (!toUser) {
      return NextResponse.json(
        { ok: false, error: 'recipient_not_found' },
        { status: 404 }
      )
    }

    // amount is in Rial; lockCashAmount stores as Toman, so divide by 10.
    await lockCashAmount(fromUserId, Math.floor(Number(amount) / 10))
    const tr = await prisma.transfer.create({
      data: {
        fromUserId,
        toUserId,
        amount: amount as any,
        currency: 'IRR',
        status: 'PENDING',
        meta: {
          note,
          toPhone: toPhone ?? null,
          weightGram: weightGram ?? null,
          desiredPrice: desiredPrice ?? null
        }
      }
    })

    // Notify admin panel listeners (SSE) so pending requests update in real-time
    broadcastToAdmins({
      type: 'NEW_CUSTOMER_REQUEST',
      requestId: tr.id,
      userId: fromUserId,
      requestType: 'TRANSFER',
      timestamp: Date.now()
    })
      // Notify both sides so any UI that shows requests updates immediately
      broadcastToCustomer(fromUserId, {
        type: 'REQUEST_CREATED',
        requestId: tr.id,
        requestType: 'TRANSFER',
        timestamp: Date.now()
      })
      broadcastToCustomer(toUserId, {
        type: 'REQUEST_CREATED',
        requestId: tr.id,
        requestType: 'TRANSFER',
        timestamp: Date.now()
      })
    await notifyUser(
      fromUserId,
      'TRANSFER_INITIATED',
      `درخواست انتقال ثبت شد. مبلغ: ${Number(amount).toLocaleString('fa-IR')} ریال`
    )

    // Send OTP for confirmation to sender
    const user = await prisma.user.findUnique({ where: { id: fromUserId } })
    if (user?.phone) {
      const code = crypto.randomInt(100000, 999999).toString()
      await prisma.oTPCode.create({
        data: {
          userId: user.id,
          phone: user.phone,
          code,
          purpose: 'WITHDRAWAL',
          expiresAt: new Date(Date.now() + 5 * 60 * 1000)
        }
      })
      await import('@/lib/sms-service').then(({ enqueueVerify }) =>
        enqueueVerify(user.phone!, code, { purpose: 'otp.transfer' })
      )
    }
    await logActivity({
      action: 'TRANSFER_CREATE',
      entity: 'Transfer',
      entityId: tr.id,
      actorUserId: fromUserId
    })

    // Audit log
    await logFinancialAction({
      action: 'TRANSFER_CREATE',
      userId: fromUserId,
      entity: 'Transfer',
      entityId: tr.id,
      amount: Number(amount),
      currency: 'IRR',
      status: 'SUCCESS',
      req,
      meta: { toUserId, note, toPhone, weightGram, desiredPrice }
    })

    logInfo(
      'Transfer request completed',
      { userId: fromUserId, requestId, action: 'transfer_create' },
      { transferId: tr.id, amount, toUserId }
    )

    return NextResponse.json({ ok: true, id: tr.id })
  } catch (error) {
    logError(
      'Transfer request failed',
      { userId: fromUserId, requestId, action: 'transfer_create' },
      { error }
    )
    return handleError(error, req)
  }
})
