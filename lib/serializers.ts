/**
 * Serializers for Prisma models
 *
 * ✅ CRITICAL: Prisma Decimal objects cannot be passed from Server Components to Client Components.
 * This file provides serializers that convert Decimal fields to plain numbers for safe JSON serialization.
 *
 * Rule: "No Prisma.Decimal across server → client boundary."
 *
 * Models affected:
 * - Product: price (Decimal), minOrderQty (Decimal?)
 * - PriceConfig: buySpread (Decimal?), sellSpread (Decimal?), fixedPrice (Decimal?)
 * - Trade: quantity (Decimal), price (Decimal)
 * - Deposit: amount (Decimal)
 * - Withdrawal: amount (Decimal)
 * - Transfer: amount (Decimal)
 * - Transaction: amount (Decimal)
 *
 * Usage:
 * - Always serialize Prisma models before passing them as props to Client Components
 * - Use these serializers in server components and API routes that return data to clients
 */

import type { Product, PriceConfig } from '@prisma/client'
import type { Decimal } from '@prisma/client/runtime/library'

/**
 * Helper function to safely convert Prisma Decimal to number
 */
function decimalToNumber(value: Decimal | null | undefined): number {
  if (value === null || value === undefined) return 0
  if (typeof value === 'number') return value
  if (typeof value === 'string') return Number(value) || 0
  // Prisma Decimal has toNumber() method
  if (typeof (value as any).toNumber === 'function') {
    return (value as any).toNumber()
  }
  return Number(value) || 0
}

/**
 * Serializable Product type (Decimal fields converted to number)
 */
export type SerializableProduct = Omit<Product, 'price' | 'minOrderQty'> & {
  price: number
  minOrderQty: number | null
}

/**
 * Serialize a single Product model (handles both full and partial products)
 */
export function serializeProduct(
  product: Product | Partial<Product>
): SerializableProduct {
  return {
    ...product,
    price: 'price' in product ? decimalToNumber(product.price as any) : 0,
    minOrderQty:
      'minOrderQty' in product &&
      product.minOrderQty !== null &&
      product.minOrderQty !== undefined
        ? decimalToNumber(product.minOrderQty as any)
        : null
  } as SerializableProduct
}

/**
 * Serialize an array of Product models
 */
export function serializeProducts(
  products: (Product | Partial<Product>)[]
): SerializableProduct[] {
  return products.map(serializeProduct)
}

/**
 * Serializable PriceConfig type (Decimal fields converted to number)
 */
export type SerializablePriceConfig = Omit<
  PriceConfig,
  'buySpread' | 'sellSpread' | 'fixedPrice'
> & {
  buySpread: number | null
  sellSpread: number | null
  fixedPrice: number | null
}

/**
 * Serialize a single PriceConfig model
 */
export function serializePriceConfig(
  priceConfig: PriceConfig
): SerializablePriceConfig {
  return {
    ...priceConfig,
    buySpread:
      priceConfig.buySpread !== null
        ? decimalToNumber(priceConfig.buySpread)
        : null,
    sellSpread:
      priceConfig.sellSpread !== null
        ? decimalToNumber(priceConfig.sellSpread)
        : null,
    fixedPrice:
      priceConfig.fixedPrice !== null
        ? decimalToNumber(priceConfig.fixedPrice)
        : null
  }
}

/**
 * Serialize an array of PriceConfig models
 */
export function serializePriceConfigs(
  priceConfigs: PriceConfig[]
): SerializablePriceConfig[] {
  return priceConfigs.map(serializePriceConfig)
}

/**
 * Serialize PriceConfig with included Product relation
 */
export function serializePriceConfigWithProduct(
  priceConfig: PriceConfig & { product?: Product | null }
): SerializablePriceConfig & { product?: SerializableProduct | null } {
  const serialized = serializePriceConfig(priceConfig)
  return {
    ...serialized,
    product: priceConfig.product ? serializeProduct(priceConfig.product) : null
  }
}

/**
 * Serialize an array of PriceConfig models with Product relations
 */
export function serializePriceConfigsWithProducts(
  priceConfigs: (PriceConfig & { product?: Product | null })[]
): (SerializablePriceConfig & { product?: SerializableProduct | null })[] {
  return priceConfigs.map(serializePriceConfigWithProduct)
}
