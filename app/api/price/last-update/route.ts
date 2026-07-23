import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'

export const runtime = 'nodejs'

export async function GET() {
  try {
    // Get the most recent price update from the database
    // This could be from a price_config update or a specific price update log
    const lastPriceUpdate = await prisma.priceConfig.findFirst({
      orderBy: { updatedAt: 'desc' },
      select: { updatedAt: true }
    })

    // If no price config found, use current time as fallback
    const timestamp = lastPriceUpdate?.updatedAt || new Date()

    return NextResponse.json({
      ok: true,
      timestamp: timestamp.toISOString(),
      lastUpdate: timestamp
    })
  } catch (error) {
    console.error('Last price update API error:', error)
    // Return current time as fallback
    return NextResponse.json({
      ok: true,
      timestamp: new Date().toISOString(),
      lastUpdate: new Date()
    })
  }
}
