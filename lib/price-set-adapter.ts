import type { ProductPriceSet } from '@prisma/client'

export interface LegacyConfigLike {
  id?: string
  productId?: string | null
  side?: string | null
  mode: string
  fixedPrice: number | null
  formula: string | null
  rates: Record<string, any> | null
  buySpread: number | null
  sellSpread: number | null
  buySpreadType: string | null
  sellSpreadType: string | null
  available: boolean
  active: boolean
  status: string | null
}

export function toLegacyBuyConfig(
  priceSet: ProductPriceSet
): LegacyConfigLike {
  return {
    id: priceSet.id,
    productId: priceSet.productId,
    side: 'BUY',
    mode: priceSet.mode,
    fixedPrice: Number(priceSet.sellToCustomerPrice),
    formula: priceSet.sellFormula ?? null,
    rates: (priceSet.rates ?? {}) as Record<string, any>,
    buySpread: priceSet.buySpread ? Number(priceSet.buySpread) : null,
    sellSpread: null,
    buySpreadType: priceSet.buySpreadType ?? null,
    sellSpreadType: null,
    available: priceSet.available,
    active: priceSet.active,
    status: priceSet.status
  }
}

export function toLegacySellConfig(
  priceSet: ProductPriceSet
): LegacyConfigLike {
  return {
    id: priceSet.id,
    productId: priceSet.productId,
    side: 'SELL',
    mode: priceSet.mode,
    fixedPrice: Number(priceSet.buyFromCustomerPrice),
    formula: priceSet.buyFormula ?? null,
    rates: (priceSet.rates ?? {}) as Record<string, any>,
    sellSpread: priceSet.sellSpread ? Number(priceSet.sellSpread) : null,
    buySpread: null,
    sellSpreadType: priceSet.sellSpreadType ?? null,
    buySpreadType: null,
    available: priceSet.available,
    active: priceSet.active,
    status: priceSet.status
  }
}

export function toLegacyNeutralConfig(
  priceSet: ProductPriceSet
): LegacyConfigLike {
  return {
    id: priceSet.id,
    productId: priceSet.productId,
    side: null,
    mode: priceSet.mode,
    fixedPrice: Number(priceSet.basePrice),
    formula: null,
    rates: (priceSet.rates ?? {}) as Record<string, any>,
    buySpread: null,
    sellSpread: null,
    buySpreadType: null,
    sellSpreadType: null,
    available: priceSet.available,
    active: priceSet.active,
    status: priceSet.status
  }
}
