import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { logActivity } from '@/lib/activity'
import { notifyUser } from '@/lib/notify'
import { auth } from '@/auth'
import { withErrorHandler, handleError } from '@/lib/error-handler'
import { CreateDepositSchema } from '@/lib/validators/deposit.validator'
import { rateLimiter } from '@/lib/rate-limit'
import { logInfo, logError, getRequestId } from '@/lib/logging'
import { logFinancialAction } from '@/lib/audit'
import { z } from 'zod'
import { broadcastToAdmins } from '@/lib/broadcasters/admin-events'
import { broadcastToCustomer } from '@/lib/broadcasters/customer-events'
import { csrfProtection } from '@/lib/csrf'
import { sanitizeFilename } from '@/lib/upload'

// Node18 does NOT provide File globally. Fix it using undici:
const FileCtor: typeof File | undefined = (globalThis as any).File

function isFileLike(value: unknown): value is { arrayBuffer: () => Promise<ArrayBuffer> } {
  return (
    !!value &&
    typeof value === 'object' &&
    'arrayBuffer' in value &&
    typeof (value as any).arrayBuffer === 'function'
  )
}

export const runtime = 'nodejs'

// Form schema (multipart/form-data)
const DepositFormSchema = z.object({
  amount: z.coerce.number().positive().max(1000000000),
  bank: z.string().min(2).max(100),
  trackingNumber: z.string().max(100).optional().nullable(),
  // z.instanceof(File) breaks Next.js build in Node18
  receipt: z.any().optional()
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

  const items = await prisma.deposit.findMany({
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

  // Rate limiting
  const rateLimitKey = `deposit:${userId}`
  if (rateLimiter.check(rateLimitKey, 10, 60 * 1000)) {
    return NextResponse.json(
      {
        ok: false,
        error: 'rate_limited',
        message: 'درخواست‌های بیش از حد. لطفاً کمی صبر کنید.'
      },
      { status: 429 }
    )
  }

  logInfo('Deposit request started', {
    userId,
    requestId,
    action: 'deposit_create'
  })

  // Accept JSON or multipart
  const contentType = req.headers.get('content-type') || ''
  let amount = 0
  let bank: string | null = null
  let tracking: string | null = null
  let receiptUrl: string | null = null

  try {
    if (contentType.includes('multipart/form-data')) {
      const form = await req.formData()

      const formData = {
        amount: form.get('amount') as string,
        bank: form.get('bank') as string,
        trackingNumber: form.get('trackingNumber') as string | null,
        receipt: form.get('receipt') as any
      }

      // Validate form data
      const validated = DepositFormSchema.parse({
        amount: formData.amount,
        bank: formData.bank,
        trackingNumber: formData.trackingNumber,
        receipt: formData.receipt
      })

      amount = validated.amount
      bank = validated.bank
      tracking = validated.trackingNumber || null

      // File upload logic
      if (
        validated.receipt &&
        ((FileCtor && validated.receipt instanceof FileCtor) ||
          (!FileCtor && isFileLike(validated.receipt)))
      ) {
        const MAX_RECEIPT_SIZE = 5 * 1024 * 1024
        if (validated.receipt.size > MAX_RECEIPT_SIZE) {
          return NextResponse.json(
            { ok: false, error: 'file_too_large', message: 'حجم فایل نباید بیشتر از ۵ مگابایت باشد' },
            { status: 400 }
          )
        }
        try {
          const bytes = Buffer.from(await validated.receipt.arrayBuffer())

          const filename = `receipt-${Date.now()}-${Math.random()
            .toString(36)
            .slice(2)}-${sanitizeFilename(validated.receipt.name ?? 'file')}`

          const fullDir = `${process.cwd()}/public/uploads`
          const fullPath = `${fullDir}/${filename}`

          await import('fs/promises').then((fs) =>
            fs.mkdir(fullDir, { recursive: true })
          )
          await import('fs/promises').then((fs) =>
            fs.writeFile(fullPath, bytes)
          )

          receiptUrl = `/uploads/${filename}`
        } catch (e) {
          // Ignore file upload failures
        }
      }
    } else if (contentType.includes('application/x-www-form-urlencoded')) {
      const raw = await req.text()
      const params = new URLSearchParams(raw)

      const validated = DepositFormSchema.parse({
        amount: params.get('amount'),
        bank: params.get('bank'),
        trackingNumber: params.get('trackingNumber'),
        receipt: null
      })

      amount = validated.amount
      bank = validated.bank
      tracking = validated.trackingNumber || null
    } else {
      // JSON body
      const body = await req.json().catch(() => null)
      if (!body) {
        return NextResponse.json(
          { ok: false, error: 'invalid_body' },
          { status: 400 }
        )
      }

      const validated = CreateDepositSchema.parse(body)
      amount = validated.amount
      bank = validated.reference || null
      tracking = validated.reference || null
    }

    // Create deposit
    const deposit = await prisma.deposit.create({
      data: {
        userId,
        amount,
        status: 'PENDING',
        method: bank || 'UNKNOWN',
        reference: tracking,
        description: `واریز از طریق ${bank}${
          tracking ? ` - شماره پیگیری: ${tracking}` : ''
        }`,
        receiptUrl
      }
    })

    // Notify admin panel listeners (SSE) so pending requests update in real-time
    broadcastToAdmins({
      type: 'NEW_CUSTOMER_REQUEST',
      requestId: deposit.id,
      userId,
      requestType: 'DEPOSIT',
      timestamp: Date.now()
    })

    // Notify the customer stream so their dashboard/panels update immediately
    broadcastToCustomer(userId, {
      type: 'REQUEST_CREATED',
      requestId: deposit.id,
      requestType: 'DEPOSIT',
      timestamp: Date.now()
    })

    // Log activity
    await logActivity({
      action: 'DEPOSIT_REQUEST',
      actorUserId: userId,
      entity: 'deposit',
      entityId: deposit.id,
      meta: { depositId: deposit.id, amount, bank, tracking }
    })

    // Audit log
    await logFinancialAction({
      action: 'DEPOSIT_CREATE',
      userId,
      entity: 'Deposit',
      entityId: deposit.id,
      amount,
      currency: 'IRR',
      status: 'SUCCESS',
      req,
      meta: { bank, tracking }
    })

    // Notify user
    await notifyUser(
      userId,
      'DEPOSIT_REQUESTED',
      `درخواست واریز مبلغ ${amount.toLocaleString()} ریال ثبت شد و در انتظار تایید است.`
    )

    logInfo(
      'Deposit request completed',
      { userId, requestId, action: 'deposit_create' },
      { depositId: deposit.id, amount }
    )

    return NextResponse.json({
      ok: true,
      id: deposit.id,
      message: 'درخواست واریز با موفقیت ثبت شد'
    })
  } catch (error) {
    logError(
      'Deposit request failed',
      { userId, requestId, action: 'deposit_create' },
      { error }
    )
    return handleError(error, req)
  }
})
