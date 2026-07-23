import { NextResponse } from 'next/server'
import os from 'os'
import { requireAdmin } from '@/lib/authz'

export const runtime = 'nodejs'

export async function GET() {
  try {
    await requireAdmin()
  } catch {
    return NextResponse.json(
      { ok: false, error: 'unauthorized' },
      { status: 401 }
    )
  }
  const memFree = os.freemem()
  const memTotal = os.totalmem()
  const load = os.loadavg?.() ?? []
  return NextResponse.json({ ok: true, memFree, memTotal, load })
}
