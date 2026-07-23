import { NextResponse } from 'next/server'
import { requireRole } from '@/lib/authz'
import { broadcastPriceUpdate } from '@/lib/broadcasters/price-signal'
import { handleAdminApiError } from '@/lib/admin-api-error'
import { checkAdminRateLimit } from '@/lib/admin-rate-limit'
import { activateProductPriceSet } from '@/lib/price-set'
import { invalidatePriceCache } from '@/lib/price-cache'

export const runtime = 'nodejs'

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const admin = await requireRole(['SUPER_ADMIN', 'ADMIN'])
    const adminId = (admin as any)?.userId ?? (admin as any)?.id
    await checkAdminRateLimit('CONTENT', req, adminId)

    const record = await activateProductPriceSet(id, adminId)

    invalidatePriceCache()
    broadcastPriceUpdate()

    return NextResponse.json({
      ok: true,
      item: {
        ...record,
        sellToCustomerPrice: Number(record.sellToCustomerPrice),
        buyFromCustomerPrice: Number(record.buyFromCustomerPrice),
        basePrice: Number(record.basePrice)
      }
    })
  } catch (error) {
    const message = String((error as any)?.message || '')
    if (message.includes('not found')) {
      return NextResponse.json({ ok: false, error: 'not_found' }, { status: 404 })
    }
    return handleAdminApiError(error, 'Pricing V2 activate error:')
  }
}
