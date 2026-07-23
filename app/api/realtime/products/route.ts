import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { isPricingFormulaSafe, evaluateFormula } from '@/lib/pricing'
import { getCorsHeaders } from '@/lib/cors'

const SKIP_DB =
  process.env.SKIP_DB_DURING_BUILD === '1' || !process.env.DATABASE_URL

export const runtime = 'nodejs'

// Global state for product prices
let productPrices: Record<
  string,
  { buy?: number; sell?: number; product?: any; lastUpdate?: number }
> = {}
let lastGlobalUpdate = Date.now()

// Function to fetch and update product prices
async function updateProductPrices() {
  try {
    if (SKIP_DB) {
      // Skip DB during build or when DB URL is missing
      return productPrices
    }
    // Get active pricing configurations
    const pricingConfigs = await prisma.priceConfig.findMany({
      where: {
        active: true,
        available: true,
        status: 'PUBLISHED'
      },
      include: {
        product: {
          select: { id: true, name: true, symbol: true }
        }
      }
    })

    const newPrices: Record<
      string,
      { buy?: number; sell?: number; product?: any; lastUpdate?: number }
    > = {}

    for (const config of pricingConfigs) {
      if (!config.product) continue

      const productId = config.product.id
      if (!newPrices[productId]) {
        newPrices[productId] = {
          product: config.product,
          lastUpdate: Date.now()
        }
      }

      let calculatedPrice = 0

      if (config.mode === 'FIXED' && config.fixedPrice) {
        calculatedPrice = Number(config.fixedPrice)
      } else if (config.mode === 'FORMULA' && config.rates) {
        const rates = config.rates as any
        const BASE = Number(rates.BASE || 0)
        const LABOR = Number(rates.LABOR || 0)
        const COMMISSION = Number(rates.COMMISSION || 0)
        const TAX = Number(rates.TAX || 0)
        const DISCOUNT = Number(rates.DISCOUNT || 0)
        const MARGIN_PCT = Number(rates.MARGIN_PCT || 0)
        const MARGIN = BASE * (MARGIN_PCT / 100)

        // Apply formula
        if (config.formula) {
          try {
            if (!isPricingFormulaSafe(config.formula)) {
              calculatedPrice =
                BASE + LABOR + COMMISSION + TAX - DISCOUNT + MARGIN
            } else {
              const vars = {
                BASE,
                LABOR,
                COMMISSION,
                TAX,
                DISCOUNT,
                MARGIN_PCT,
                MARGIN_ADD: BASE * (MARGIN_PCT / 100),
                MARGIN: BASE * (MARGIN_PCT / 100),
                QTY: 1
              }
              calculatedPrice = evaluateFormula(config.formula, vars)
            }
          } catch (error) {
            console.error('Formula calculation error:', error)
            calculatedPrice =
              BASE + LABOR + COMMISSION + TAX - DISCOUNT + MARGIN
          }
        } else {
          calculatedPrice = BASE + LABOR + COMMISSION + TAX - DISCOUNT + MARGIN
        }
      }

      if (config.side === 'BUY') {
        newPrices[productId].buy = calculatedPrice
      } else if (config.side === 'SELL') {
        newPrices[productId].sell = calculatedPrice
      }
    }

    // Update global state
    productPrices = newPrices
    lastGlobalUpdate = Date.now()

    return newPrices
  } catch (error) {
    console.error('Error updating product prices:', error)
    return productPrices
  }
}

// Update prices every 10 seconds
if (!SKIP_DB) {
  setInterval(updateProductPrices, 10000)
}

// Initial price update
if (!SKIP_DB) {
  updateProductPrices()
}

export async function GET(request: Request) {
  let interval: any
  let closed = false
  const encoder = new TextEncoder()

  const stream = new ReadableStream({
    start(controller) {
      try {
        controller.enqueue(encoder.encode('event: open\n\n'))

        // Send initial prices immediately
        const payload = JSON.stringify({
          prices: productPrices,
          ts: lastGlobalUpdate,
          source: SKIP_DB ? 'mock' : 'database'
        })
        controller.enqueue(encoder.encode(`data: ${payload}\n\n`))
      } catch (error) {
        console.warn('Error in product price stream start:', error)
      }

      // Send updates every 10 seconds
      interval = setInterval(() => {
        if (closed) return
        try {
          const payload = JSON.stringify({
            prices: productPrices,
            ts: lastGlobalUpdate,
            source: SKIP_DB ? 'mock' : 'database'
          })
          controller.enqueue(encoder.encode(`data: ${payload}\n\n`))
        } catch (error) {
          // stream likely closed; stop emitting
          closed = true
          if (interval) clearInterval(interval)
        }
      }, 10000)
    },
    cancel() {
      closed = true
      if (interval) clearInterval(interval)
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
}
