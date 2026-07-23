import prisma from '@/lib/prisma'
import type { ProductPriceSet } from '@prisma/client'
import { isPricingFormulaSafe } from '@/lib/pricing'

export type PriceSetMode = 'SPOT' | 'FIXED' | 'FORMULA'
export type PriceSetStatus = 'DRAFT' | 'PUBLISHED' | 'SCHEDULED' | 'ARCHIVED'
export type PriceSetSource = 'MANUAL' | 'LIVE_API' | 'LIVE_API_FORMULA'

export interface PriceSetInput {
  productId: string
  sellToCustomerPrice: number
  buyFromCustomerPrice: number
  basePrice: number
  currencyUnit?: string
  pricingSource?: PriceSetSource
  liveProvider?: string | null
  providerSymbol?: string | null
  fallbackToManual?: boolean
  maxAllowedStaleSeconds?: number | null
  mode?: PriceSetMode
  rates?: Record<string, number>
  sellFormula?: string | null
  buyFormula?: string | null
  sellSpread?: number | null
  buySpread?: number | null
  sellSpreadType?: string | null
  buySpreadType?: string | null
  status?: PriceSetStatus
  active?: boolean
  available?: boolean
  startsAt?: string | Date | null
  endsAt?: string | Date | null
}

export interface PriceSetValidationResult {
  valid: boolean
  errors: string[]
}

const VALID_MODES = new Set(['SPOT', 'FIXED', 'FORMULA'])
const VALID_STATUSES = new Set(['DRAFT', 'PUBLISHED', 'SCHEDULED', 'ARCHIVED'])
const VALID_SOURCES = new Set(['MANUAL', 'LIVE_API', 'LIVE_API_FORMULA'])

export function validateProductPriceSetInput(
  input: Partial<PriceSetInput>
): PriceSetValidationResult {
  const errors: string[] = []

  if (input.sellToCustomerPrice !== undefined) {
    if (input.sellToCustomerPrice <= 0) {
      errors.push('sellToCustomerPrice must be greater than 0')
    } else if (!Number.isFinite(input.sellToCustomerPrice)) {
      errors.push('sellToCustomerPrice must be a finite number')
    }
  }

  if (input.buyFromCustomerPrice !== undefined) {
    if (input.buyFromCustomerPrice <= 0) {
      errors.push('buyFromCustomerPrice must be greater than 0')
    } else if (!Number.isFinite(input.buyFromCustomerPrice)) {
      errors.push('buyFromCustomerPrice must be a finite number')
    }
  }

  if (
    input.sellToCustomerPrice !== undefined &&
    input.buyFromCustomerPrice !== undefined &&
    input.sellToCustomerPrice <= input.buyFromCustomerPrice
  ) {
    errors.push(
      'sellToCustomerPrice (shop selling price) must be greater than buyFromCustomerPrice (shop buying price)'
    )
  }

  if (input.basePrice !== undefined) {
    if (input.basePrice <= 0) {
      errors.push('basePrice must be greater than 0')
    } else if (!Number.isFinite(input.basePrice)) {
      errors.push('basePrice must be a finite number')
    }
  }

  if (input.mode !== undefined && !VALID_MODES.has(input.mode)) {
    errors.push(
      `Invalid mode "${input.mode}". Valid values: ${Array.from(VALID_MODES).join(', ')}`
    )
  }

  if (input.status !== undefined && !VALID_STATUSES.has(input.status)) {
    errors.push(
      `Invalid status "${input.status}". Valid values: ${Array.from(VALID_STATUSES).join(', ')}`
    )
  }

  if (input.pricingSource !== undefined) {
    if (!VALID_SOURCES.has(input.pricingSource)) {
      errors.push(
        `Invalid pricingSource "${input.pricingSource}". Valid values: ${Array.from(VALID_SOURCES).join(', ')}`
      )
    }
    if (
      (input.pricingSource === 'LIVE_API' || input.pricingSource === 'LIVE_API_FORMULA') &&
      (!input.liveProvider || !input.providerSymbol)
    ) {
      errors.push(
        'liveProvider and providerSymbol are required when pricingSource is LIVE_API or LIVE_API_FORMULA'
      )
    }
  }

  if (input.maxAllowedStaleSeconds !== undefined && input.maxAllowedStaleSeconds !== null) {
    if (!Number.isInteger(input.maxAllowedStaleSeconds) || input.maxAllowedStaleSeconds <= 0) {
      errors.push('maxAllowedStaleSeconds must be a positive integer')
    }
  }

  if (input.startsAt && input.endsAt) {
    const start = input.startsAt instanceof Date ? input.startsAt : new Date(input.startsAt)
    const end = input.endsAt instanceof Date ? input.endsAt : new Date(input.endsAt)
    if (!isNaN(start.getTime()) && !isNaN(end.getTime()) && start >= end) {
      errors.push('startsAt must be before endsAt')
    }
  }

  if (input.sellFormula && !isPricingFormulaSafe(input.sellFormula)) {
    errors.push('sellFormula is not safe or contains invalid tokens')
  }
  if (input.buyFormula && !isPricingFormulaSafe(input.buyFormula)) {
    errors.push('buyFormula is not safe or contains invalid tokens')
  }

  return { valid: errors.length === 0, errors }
}

export async function getActiveProductPriceSet(
  productId: string
): Promise<ProductPriceSet | null> {
  const now = new Date()

  return prisma.productPriceSet.findFirst({
    where: {
      productId,
      active: true,
      status: 'PUBLISHED',
      available: true,
      AND: [
        { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
        { OR: [{ endsAt: null }, { endsAt: { gte: now } }] }
      ]
    },
    orderBy: { version: 'desc' }
  })
}

export async function getProductPriceSetHistory(
  productId: string,
  limit = 100
): Promise<ProductPriceSet[]> {
  return prisma.productPriceSet.findMany({
    where: { productId },
    orderBy: { version: 'desc' },
    take: limit
  })
}

async function getNextVersion(productId: string): Promise<number> {
  const latest = await prisma.productPriceSet.findFirst({
    where: { productId },
    orderBy: { version: 'desc' },
    select: { version: true }
  })
  return (latest?.version ?? 0) + 1
}

export async function createProductPriceSet(
  input: PriceSetInput,
  actorId?: string
): Promise<ProductPriceSet> {
  const validation = validateProductPriceSetInput(input)
  if (!validation.valid) {
    throw new Error(`PriceSet validation failed: ${validation.errors.join('; ')}`)
  }

  const version = await getNextVersion(input.productId)
  const status = input.status ?? 'DRAFT'
  const active = status === 'PUBLISHED' ? (input.active ?? true) : false

  const setData: any = {
    productId: input.productId,
    version,
    sellToCustomerPrice: input.sellToCustomerPrice,
    buyFromCustomerPrice: input.buyFromCustomerPrice,
    basePrice: input.basePrice,
    currencyUnit: input.currencyUnit ?? 'TOMAN',
    pricingSource: input.pricingSource ?? 'MANUAL',
    liveProvider: input.liveProvider ?? undefined,
    providerSymbol: input.providerSymbol ?? undefined,
    fallbackToManual: input.fallbackToManual ?? false,
    maxAllowedStaleSeconds: input.maxAllowedStaleSeconds ?? undefined,
    mode: input.mode ?? 'SPOT',
    rates: input.rates ?? undefined,
    sellFormula: input.sellFormula ?? undefined,
    buyFormula: input.buyFormula ?? undefined,
    sellSpread: input.sellSpread ?? undefined,
    buySpread: input.buySpread ?? undefined,
    sellSpreadType: input.sellSpreadType ?? undefined,
    buySpreadType: input.buySpreadType ?? undefined,
    status,
    active,
    available: input.available ?? true,
    startsAt: input.startsAt ? new Date(input.startsAt) : undefined,
    endsAt: input.endsAt ? new Date(input.endsAt) : undefined,
    createdBy: actorId ?? undefined
  }

  if (status === 'PUBLISHED' && active) {
    return prisma.$transaction(async (tx) => {
      await tx.productPriceSet.updateMany({
        where: {
          productId: input.productId,
          active: true
        },
        data: {
          active: false,
          supersededAt: new Date(),
          updatedBy: actorId ?? undefined
        }
      })
      return tx.productPriceSet.create({ data: setData })
    })
  }

  return prisma.productPriceSet.create({ data: setData })
}

export async function activateProductPriceSet(
  id: string,
  actorId?: string
): Promise<ProductPriceSet> {
  const target = await prisma.productPriceSet.findUnique({ where: { id } })
  if (!target) {
    throw new Error('ProductPriceSet not found')
  }

  return prisma.$transaction(async (tx) => {
    await tx.productPriceSet.updateMany({
      where: {
        productId: target.productId,
        active: true,
        id: { not: id }
      },
      data: {
        active: false,
        supersededAt: new Date(),
        updatedBy: actorId ?? undefined
      }
    })

    return tx.productPriceSet.update({
      where: { id },
      data: {
        active: true,
        status: 'PUBLISHED',
        available: true,
        updatedBy: actorId ?? undefined
      }
    })
  })
}

export async function archiveProductPriceSet(
  id: string,
  actorId?: string
): Promise<ProductPriceSet> {
  return prisma.productPriceSet.update({
    where: { id },
    data: {
      status: 'ARCHIVED',
      active: false,
      available: false,
      supersededAt: new Date(),
      updatedBy: actorId ?? undefined
    }
  })
}

export async function supersedeProductPriceSet(
  previousId: string,
  overrides: Partial<PriceSetInput>,
  actorId?: string
): Promise<ProductPriceSet> {
  const previous = await prisma.productPriceSet.findUnique({
    where: { id: previousId }
  })
  if (!previous) {
    throw new Error('Previous ProductPriceSet not found')
  }

  const merged: PriceSetInput = {
    productId: previous.productId,
    sellToCustomerPrice:
      overrides.sellToCustomerPrice ?? Number(previous.sellToCustomerPrice),
    buyFromCustomerPrice:
      overrides.buyFromCustomerPrice ?? Number(previous.buyFromCustomerPrice),
    basePrice: overrides.basePrice ?? Number(previous.basePrice),
    currencyUnit: overrides.currencyUnit ?? previous.currencyUnit,
    pricingSource: (overrides.pricingSource ?? previous.pricingSource) as PriceSetSource,
    liveProvider:
      overrides.liveProvider !== undefined
        ? overrides.liveProvider
        : previous.liveProvider,
    providerSymbol:
      overrides.providerSymbol !== undefined
        ? overrides.providerSymbol
        : previous.providerSymbol,
    fallbackToManual:
      overrides.fallbackToManual ?? previous.fallbackToManual,
    maxAllowedStaleSeconds:
      overrides.maxAllowedStaleSeconds !== undefined
        ? overrides.maxAllowedStaleSeconds
        : previous.maxAllowedStaleSeconds,
    mode: (overrides.mode ?? previous.mode) as PriceSetMode,
    rates:
      overrides.rates !== undefined
        ? overrides.rates
        : (previous.rates as Record<string, number> | undefined),
    sellFormula:
      overrides.sellFormula !== undefined
        ? overrides.sellFormula
        : previous.sellFormula,
    buyFormula:
      overrides.buyFormula !== undefined
        ? overrides.buyFormula
        : previous.buyFormula,
    sellSpread:
      overrides.sellSpread !== undefined
        ? overrides.sellSpread
        : previous.sellSpread
          ? Number(previous.sellSpread)
          : null,
    buySpread:
      overrides.buySpread !== undefined
        ? overrides.buySpread
        : previous.buySpread
          ? Number(previous.buySpread)
          : null,
    sellSpreadType:
      overrides.sellSpreadType !== undefined
        ? overrides.sellSpreadType
        : previous.sellSpreadType,
    buySpreadType:
      overrides.buySpreadType !== undefined
        ? overrides.buySpreadType
        : previous.buySpreadType,
    status: overrides.status ?? 'PUBLISHED',
    active: overrides.active ?? true,
    available:
      overrides.available !== undefined
        ? overrides.available
        : previous.available,
    startsAt:
      overrides.startsAt !== undefined
        ? overrides.startsAt
        : previous.startsAt
          ? previous.startsAt.toISOString()
          : null,
    endsAt:
      overrides.endsAt !== undefined
        ? overrides.endsAt
        : previous.endsAt
          ? previous.endsAt.toISOString()
          : null
  }

  const created = await createProductPriceSet(merged, actorId)

  if (created) {
    await prisma.productPriceSet.update({
      where: { id: previousId },
      data: {
        parentSetId: created.id,
        supersededAt: new Date(),
        active: false,
        updatedBy: actorId ?? undefined
      }
    })
  }

  return created
}
