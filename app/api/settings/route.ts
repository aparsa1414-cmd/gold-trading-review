import { NextResponse } from 'next/server'
import { getSettings } from '@/lib/settings'

/**
 * GET /api/settings
 * Returns public settings that clients need
 */
export async function GET() {
  try {
    const settings = await getSettings()

    return NextResponse.json({
      ok: true,
      enableCashPurchaseMode: settings?.enableCashPurchaseMode ?? false
    })
  } catch (error) {
    console.error('[API] Settings fetch error:', error)
    return NextResponse.json(
      { ok: false, error: 'خطا در دریافت تنظیمات' },
      { status: 500 }
    )
  }
}
