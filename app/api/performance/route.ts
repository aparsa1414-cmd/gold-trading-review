import { NextResponse } from 'next/server'
import { auth } from '@/auth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const session = await auth()

    if (!session?.user?.id) {
      return NextResponse.json(
        {
          ok: false,
          error: 'unauthorized'
        },
        { status: 401 }
      )
    }

    // Return basic performance metrics
    return NextResponse.json({
      ok: true,
      timestamp: Date.now(),
      uptime: process.uptime(),
      memory: {
        used: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
        total: Math.round(process.memoryUsage().heapTotal / 1024 / 1024)
      }
    })
  } catch (error) {
    console.error('Performance API error:', error)
    return NextResponse.json(
      {
        ok: false,
        error: 'server_error'
      },
      { status: 500 }
    )
  }
}
