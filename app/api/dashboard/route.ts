import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import { getDashboardOverview } from '@/lib/dashboard-data'

export const runtime = 'nodejs'

export async function GET() {
  try {
    const session = await auth()
    const userId = (session as any)?.userId || (session as any)?.user?.id

    if (!userId) {
      return NextResponse.json({
        ok: false,
        cash: 0,
        assetSummary: {},
        totalValue: 0,
        totalWeight: 0,
        recent: [],
        performance: [],
        lastUpdated: new Date().toISOString(),
        message: 'لطفاً وارد حساب کاربری خود شوید'
      }, { status: 401 })
    }

    const data = await getDashboardOverview(userId)

    // ✅ FIXED: افزایش cache از 5 به 30 ثانیه برای بهبود عملکرد
    return NextResponse.json(data, {
      headers: {
        'Cache-Control': 'private, max-age=30'
      }
    })
  } catch (error) {
    console.error('Dashboard API error:', error)
    return NextResponse.json(
      {
        ok: false,
        error: 'server_error'
      },
      { status: 500 }
    )
  }
}
