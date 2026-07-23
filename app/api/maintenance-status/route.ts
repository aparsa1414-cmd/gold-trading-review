import { NextResponse } from 'next/server'
import { getSettings } from '@/lib/settings'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET() {
  try {
    const settings = await getSettings()
    return NextResponse.json({ enabled: !!settings.maintenanceMode })
  } catch {
    return NextResponse.json({ enabled: false })
  }
}
