import { NextResponse } from 'next/server'
import { requireRole } from '@/lib/authz'
import { handleAdminApiError } from '@/lib/admin-api-error'
import { getProductPriceSetHistory } from '@/lib/price-set'

export const runtime = 'nodejs'

export async function GET(
  req: Request,
  { params }: { params: Promise<{ productId: string }> }
) {
  try {
    const { productId } = await params
    await requireRole(['SUPER_ADMIN', 'ADMIN', 'FINANCE'])

    const records = await getProductPriceSetHistory(productId)

    const serialized = records.map((item) => ({
      ...item,
      sellToCustomerPrice: Number(item.sellToCustomerPrice),
      buyFromCustomerPrice: Number(item.buyFromCustomerPrice),
      basePrice: Number(item.basePrice),
      sellSpread: item.sellSpread ? Number(item.sellSpread) : null,
      buySpread: item.buySpread ? Number(item.buySpread) : null
    }))

    return NextResponse.json({ ok: true, items: serialized })
  } catch (error) {
    return handleAdminApiError(error, 'Pricing V2 history error:')
  }
}
