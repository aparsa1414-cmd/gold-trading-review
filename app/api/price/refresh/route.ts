import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { auth } from '@/auth'
import { broadcastPriceUpdate } from '@/lib/broadcasters/price-signal'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST() {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json(
        { ok: false, error: 'unauthorized' },
        { status: 401 }
      )
    }

    // Update the timestamp of all active price configs to simulate a refresh
    // In a real implementation, this would trigger actual price updates from external sources
    await prisma.priceConfig.updateMany({
      where: { active: true },
      data: { updatedAt: new Date() }
    })

    // ✅ Broadcast price update signal to all connected clients
    broadcastPriceUpdate()

    return NextResponse.json({
      ok: true,
      message: 'Prices refreshed successfully',
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Price refresh API error:', error)
    return NextResponse.json(
      {
        ok: false,
        error: 'Failed to refresh prices'
      },
      { status: 500 }
    )
  }
}
