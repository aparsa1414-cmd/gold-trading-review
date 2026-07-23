import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { auth } from '@/auth'
import { normalizeStatus } from '@/lib/status-map'
import { rateLimitKey } from '@/lib/rate-limit'
import { getCorsHeaders } from '@/lib/cors'

export const runtime = 'nodejs'

export async function GET(request: Request) {
  try {
    // Get current user session
    const session = await auth().catch(() => null)
    const userId = session?.user?.id

    if (!userId) {
      return NextResponse.json(
        {
          ok: false,
          error: 'unauthorized'
        },
        { status: 401 }
      )
    }

    // Basic per-user rate limit for SSE open attempts
    const rl = await rateLimitKey(
      `realtime:customer-requests:${userId}`,
      60,
      60
    )
    if (!rl.allowed) {
      return NextResponse.json(
        { ok: false, error: 'rate_limited' },
        { status: 429 }
      )
    }

    const encoder = new TextEncoder()

    let intervalId: NodeJS.Timeout | null = null

    const stream = new ReadableStream({
      async start(controller) {
        try {
          // Send initial connection event
          controller.enqueue(encoder.encode('event: open\n\n'))

          const fetchAndSendRequests = async () => {
            try {
              // Get all pending requests for the user
              const [trades, deposits, withdrawals, transfers] =
                await Promise.all([
                  prisma.trade.findMany({
                    where: { userId, status: 'PENDING' },
                    include: {
                      product: {
                        select: { id: true, name: true, symbol: true }
                      }
                    },
                    orderBy: { createdAt: 'desc' },
                    take: 50
                  }),
                  prisma.deposit.findMany({
                    where: { userId, status: 'PENDING' },
                    select: {
                      id: true,
                      status: true,
                      amount: true,
                      method: true,
                      reference: true,
                      description: true,
                      createdAt: true
                    },
                    orderBy: { createdAt: 'desc' },
                    take: 20
                  }),
                  prisma.withdrawal.findMany({
                    where: { userId, status: 'PENDING' },
                    select: {
                      id: true,
                      status: true,
                      amount: true,
                      method: true,
                      description: true,
                      createdAt: true
                    },
                    orderBy: { createdAt: 'desc' },
                    take: 20
                  }),
                  prisma.transfer.findMany({
                    where: {
                      OR: [{ fromUserId: userId }, { toUserId: userId }],
                      status: 'PENDING'
                    },
                    select: {
                      id: true,
                      status: true,
                      amount: true,
                      meta: true,
                      createdAt: true
                    },
                    orderBy: { createdAt: 'desc' },
                    take: 20
                  })
                ])

              // Counts block
              const tradeCount = trades.length
              const depositCount = deposits.length
              const withdrawalCount = withdrawals.length
              const transferCount = transfers.length

              // Build requests array
              const requests = [
                // Trades
                ...trades.map((trade) => ({
                  id: trade.id,
                  type: 'TRADE' as const,
                  status: trade.status,
                  unifiedStatus: normalizeStatus('TRADE', trade.status as any),
                  createdAt: trade.createdAt.toISOString(),
                  productName: trade.product.name,
                  productSymbol: trade.product.symbol,
                  side: trade.side,
                  quantity: Number(trade.quantity),
                  price: Number(trade.price),
                  note: trade.note || undefined
                })),
                // Deposits
                ...deposits.map((deposit) => ({
                  id: deposit.id,
                  type: 'DEPOSIT' as const,
                  status: deposit.status,
                  unifiedStatus: normalizeStatus(
                    'DEPOSIT',
                    deposit.status as any
                  ),
                  createdAt: deposit.createdAt.toISOString(),
                  amount: Number(deposit.amount),
                  bank: (deposit.method as any) || undefined,
                  trackingNumber: (deposit.reference as any) || undefined,
                  note: deposit.description || undefined // ✅ FIXED: استفاده از description به جای note
                })),
                // Withdrawals
                ...withdrawals.map((withdrawal) => ({
                  id: withdrawal.id,
                  type: 'WITHDRAWAL' as const,
                  status: withdrawal.status,
                  unifiedStatus: normalizeStatus(
                    'WITHDRAWAL',
                    withdrawal.status as any
                  ),
                  createdAt: withdrawal.createdAt.toISOString(),
                  amount: Number(withdrawal.amount),
                  bank: withdrawal.method || undefined, // ✅ FIXED: استفاده از method به جای bank
                  note: withdrawal.description || undefined // ✅ FIXED: استفاده از description به جای note
                })),
                // Transfers
                ...transfers.map((transfer) => {
                  const meta = transfer.meta as Record<string, any> | null
                  return {
                    id: transfer.id,
                    type: 'TRANSFER' as const,
                    status: transfer.status,
                    unifiedStatus: normalizeStatus(
                      'TRANSFER',
                      transfer.status as any
                    ),
                    createdAt: transfer.createdAt.toISOString(),
                    amount: Number(transfer.amount),
                    recipientPhone: meta?.toPhone || undefined,
                    note: meta?.note || undefined // ✅ FIXED: استفاده از meta.note به جای transfer.note
                  }
                })
              ]

              // Sort by creation date (newest first)
              requests.sort(
                (a, b) =>
                  new Date(b.createdAt).getTime() -
                  new Date(a.createdAt).getTime()
              )

              // Send update with all pending requests
              try {
                const payload = JSON.stringify({
                  ok: true,
                  requests,
                  counts: {
                    trades: tradeCount,
                    deposits: depositCount,
                    withdrawals: withdrawalCount,
                    transfers: transferCount,
                    total:
                      tradeCount +
                      depositCount +
                      withdrawalCount +
                      transferCount
                  },
                  timestamp: Date.now()
                })
                controller.enqueue(encoder.encode(`data: ${payload}\n\n`))
              } catch (enqueueError) {
                // Controller is closed, stop the interval
                if (intervalId) {
                  clearInterval(intervalId)
                  intervalId = null
                }
                throw enqueueError
              }
            } catch (error) {
              console.error('Error in customer requests stream:', error)
              // Send error event to client
              try {
                const errorPayload = JSON.stringify({
                  ok: false,
                  error:
                    error instanceof Error ? error.message : 'Unknown error',
                  timestamp: Date.now()
                })
                controller.enqueue(
                  encoder.encode(`event: error\ndata: ${errorPayload}\n\n`)
                )
              } catch {
                // If we can't send error, connection is likely closed
                if (intervalId) {
                  clearInterval(intervalId)
                  intervalId = null
                }
              }
            }
          }

          // Send immediately on connection
          await fetchAndSendRequests()

          // Then check every 5 seconds
          intervalId = setInterval(fetchAndSendRequests, 5000)
        } catch (error) {
          console.error('Error starting customer requests stream:', error)
          // Try to send error to client before closing
          try {
            const errorPayload = JSON.stringify({
              ok: false,
              error:
                error instanceof Error
                  ? error.message
                  : 'Failed to initialize stream',
              timestamp: Date.now()
            })
            controller.enqueue(
              encoder.encode(`event: error\ndata: ${errorPayload}\n\n`)
            )
          } catch {
            // Ignore if we can't send
          }
          // Clean up and close stream
          if (intervalId) {
            clearInterval(intervalId)
            intervalId = null
          }
          controller.close()
        }
      },
      cancel() {
        // Cleanup when connection is closed
        if (intervalId) {
          clearInterval(intervalId)
          intervalId = null
        }
      }
    })

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
        ...getCorsHeaders(request)
      }
    })
  } catch (error) {
    console.error('Customer requests realtime API error:', error)
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}
