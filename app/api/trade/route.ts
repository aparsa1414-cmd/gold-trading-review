import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { logActivity } from '@/lib/activity'
import { auth } from '@/auth'
import { getPriceQuote } from '@/lib/pricing'
import {
  incrementCashBalance,
  decrementCashBalance,
  lockCashAmount,
  releaseLockedCash,
  createTransaction
} from '@/lib/finance'
import { withErrorHandler } from '@/lib/error-handler'
import { successResponse } from '@/lib/api-response'
import { logInfo, logError, getRequestId } from '@/lib/logging'
import { logFinancialAction } from '@/lib/audit'
import {
  AuthenticationError,
  NotFoundError,
  ValidationError
} from '@/lib/error-handler'
import { validateRequestBody, CreateTradeSchema } from '@/lib/validators'
import { rateLimiter, RATE_LIMITS } from '@/lib/rate-limit'
import { broadcastToAdmins } from '@/lib/broadcasters/admin-events'
import { broadcastToCustomer } from '@/lib/broadcasters/customer-events'
import { csrfProtection } from '@/lib/csrf'

export const runtime = 'nodejs'

export const POST = withErrorHandler(async (req: Request) => {
  const session = await auth()
  if (!session?.user?.id) {
    throw new AuthenticationError()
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

  // Rate limiting for trade submission
  const rateLimitKey = `trade:${userId}`
  if (
    rateLimiter.check(
      rateLimitKey,
      RATE_LIMITS.TRADE.maxRequests,
      RATE_LIMITS.TRADE.windowMs
    )
  ) {
    return NextResponse.json(
      {
        ok: false,
        error: 'rate_limited',
        message: 'درخواست‌های بیش از حد. لطفاً کمی صبر کنید.'
      },
      { status: 429 }
    )
  }

  logInfo('Trade creation started', {
    userId,
    requestId,
    action: 'trade_create'
  })

  // Validate request body using Zod schema
  const { side, productId, quantity, clientPrice, note, settlementMode } =
    await validateRequestBody(CreateTradeSchema, req)

  // ✅ NEW: Get settings to check if cash purchase mode is enabled
  const { getSettings } = await import('@/lib/settings')
  const settings = await getSettings()
  const cashModeEnabled = settings?.enableCashPurchaseMode ?? false

  // ✅ NEW: Validate cash balance if cash mode is enabled and user chose CASH
  if (side === 'BUY' && cashModeEnabled && settlementMode === 'CASH') {
    const { getCashBalance } = await import('@/lib/finance')
    const currentBalance = await getCashBalance(userId)
    
    // Get price quote first to calculate total
    let price: number
    try {
      const quote = await getPriceQuote({ productId, side, quantity })
      price = quote.price
    } catch (error) {
      logError(
        'Error getting price quote for validation',
        { userId, requestId, action: 'trade_create' },
        { error, productId, side, quantity }
      )
      throw new Error('قیمت در حال حاضر در دسترس نیست')
    }
    
    const totalAmount = price * quantity
    
    if (currentBalance < totalAmount) {
      throw new ValidationError(
        `موجودی نقدی کافی نیست. موجودی فعلی: ${Math.round(currentBalance).toLocaleString('fa-IR')} تومان، مبلغ مورد نیاز: ${Math.round(totalAmount).toLocaleString('fa-IR')} تومان`
      )
    }
  }

  // Note: Admin restriction removed for testing purposes
  // Admins can now create trades for testing and demonstration

  // Get the product to validate it exists
  const product = await prisma.product.findUnique({
    where: { id: productId, isActive: true }
  })

  if (!product) {
    throw new NotFoundError('کالا')
  }

  const productUnit = String(product.unit || 'GRAM').toUpperCase()
  const minOrderQty = product.minOrderQty ? Number(product.minOrderQty) : 0

  if (Number.isFinite(minOrderQty) && minOrderQty > 0 && quantity < minOrderQty) {
    throw new ValidationError(
      `حداقل مقدار سفارش برای این کالا ${minOrderQty.toLocaleString('fa-IR')} است`
    )
  }

  if (productUnit === 'PIECE') {
    const rounded = Math.round(quantity)
    if (Math.abs(quantity - rounded) > 1e-9) {
      throw new ValidationError('برای کالاهای واحد «عدد»، مقدار باید عدد صحیح باشد')
    }
  }

  // Get price quote for the trade
  let price: number
  try {
    const quote = await getPriceQuote({ productId, side, quantity })
    // ✅ Security/consistency: مشتری نباید بتواند قیمت واحد را override کند
    // مبلغ معامله فقط از quantity و قیمت محاسبه می‌شود
    price = quote.price
  } catch (error) {
    logError(
      'Error getting price quote',
      { userId, requestId, action: 'trade_create' },
      { error, productId, side, quantity }
    )
    throw new Error('قیمت در حال حاضر در دسترس نیست')
  }

  // Create the trade
  const tradeData: any = {
    userId: session.user.id,
    productId,
    side,
    quantity: quantity,
    price: price,
    status: 'PENDING'
  }

  // Only add note if it exists
  if (note && note.trim()) {
    tradeData.note = note.trim()
  }

  // Store settlementMode in meta if cash mode is active
  if (cashModeEnabled && settlementMode) {
    tradeData.meta = { settlementMode }
  }

  const trade = await prisma.trade.create({
    data: tradeData,
    include: {
      product: {
        select: { id: true, name: true, symbol: true }
      },
      user: {
        select: { id: true, firstName: true, lastName: true, phone: true }
      }
    }
  })

  // Notify admin panel listeners (SSE) so pending requests update in real-time
  broadcastToAdmins({
    type: 'NEW_CUSTOMER_REQUEST',
    requestId: trade.id,
    userId,
    requestType: 'TRADE',
    timestamp: Date.now()
  })

  // Notify the customer stream so their dashboard/panels update immediately
  broadcastToCustomer(userId, {
    type: 'REQUEST_CREATED',
    requestId: trade.id,
    requestType: 'TRADE',
    timestamp: Date.now()
  })

  logInfo(
    'Trade created successfully',
    { userId, requestId, action: 'trade_create' },
    {
      tradeId: trade.id,
      productId: trade.productId,
      side: trade.side,
      quantity: Number(trade.quantity),
      price: Number(trade.price),
      status: trade.status
    }
  )

  // Log the activity
  await logActivity({
    action: 'TRADE_CREATE',
    entity: 'Trade',
    entityId: trade.id,
    actorUserId: session.user.id
  })

  // Audit log
  await logFinancialAction({
    action: 'TRADE_CREATE',
    userId: session.user.id,
    entity: 'Trade',
    entityId: trade.id,
    amount: Number(trade.price) * Number(trade.quantity),
    productSymbol: trade.product.symbol,
    quantity: Number(trade.quantity),
    price: Number(trade.price),
    status: 'SUCCESS',
    req
  })

  return successResponse({
    id: trade.id,
    price: Number(trade.price),
    status: trade.status
  })
})
