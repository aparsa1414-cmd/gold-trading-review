import prisma from '@/lib/prisma'
import type { PriceConfig } from '@prisma/client'
import { toLegacyBuyConfig, toLegacySellConfig, toLegacyNeutralConfig } from '@/lib/price-set-adapter'

export type PricingInput = {
  productId: string
  side: 'BUY' | 'SELL'
  quantity?: number
  tier?: string
  now?: Date
}

export type PriceQuote = {
  price: number
  formula?: string
  components?: Record<string, number>
  updatedAt?: string
}

// NOTE: MARGIN is intentionally excluded.
// It was previously listed but never defined in the vars object,
// causing guaranteed silent failures at evaluation time.
// Use MARGIN_ADD (which is computed as basePrice * marginPct / 100) instead.
const ALLOWED_FORMULA_TOKENS = new Set([
  'BASE',
  'LABOR',
  'COMMISSION',
  'TAX',
  'DISCOUNT',
  'MARGIN_PCT',
  'MARGIN_ADD',
  'QTY'
])

// Characters allowed in a safe pricing formula after token substitution:
// digits, decimal point, arithmetic operators, parentheses, whitespace only.
const SAFE_CHARS_REGEX = /^[0-9+\-*/().\s]+$/

export function normalizeFormulaTokens(formula: string): string {
  return formula
    .replace(/\s+/g, ' ')
    .replace(/پایه/g, 'BASE')
    .replace(/اجرت/g, 'LABOR')
    .replace(/کارمزد/g, 'COMMISSION')
    .replace(/مالیات/g, 'TAX')
    .replace(/تخفیف/g, 'DISCOUNT')
    .replace(/حاشیه/g, 'MARGIN_ADD')
    .replace(/مقدار/g, 'QTY')
    .replace(/٪/g, '%')
}

/**
 * Tokenize a formula string into typed tokens.
 * Returns null if any unrecognised character is encountered.
 */
type FormulaToken =
  | { type: 'number'; value: number }
  | { type: 'var'; name: string }
  | { type: 'op'; value: string }
  | { type: 'lparen' }
  | { type: 'rparen' }

function tokenizeFormula(normalized: string): FormulaToken[] | null {
  const tokens: FormulaToken[] = []
  let i = 0
  while (i < normalized.length) {
    const ch = normalized[i]

    // Skip whitespace
    if (ch === ' ' || ch === '\t') {
      i++
      continue
    }

    // Numeric literal (integer or decimal)
    if (ch >= '0' && ch <= '9') {
      let num = ''
      while (i < normalized.length && (normalized[i] >= '0' && normalized[i] <= '9' || normalized[i] === '.')) {
        num += normalized[i++]
      }
      const val = Number(num)
      if (!Number.isFinite(val)) return null
      tokens.push({ type: 'number', value: val })
      continue
    }

    // Uppercase-only identifier — must be an allowed variable
    if (ch >= 'A' && ch <= 'Z') {
      let name = ''
      while (i < normalized.length && ((normalized[i] >= 'A' && normalized[i] <= 'Z') || (normalized[i] >= '0' && normalized[i] <= '9') || normalized[i] === '_')) {
        name += normalized[i++]
      }
      // Reject if the very next character is a lowercase letter or dot (would indicate an identifier we missed)
      if (i < normalized.length && (normalized[i] === '.' || (normalized[i] >= 'a' && normalized[i] <= 'z'))) {
        return null
      }
      if (!ALLOWED_FORMULA_TOKENS.has(name)) return null
      tokens.push({ type: 'var', name })
      continue
    }

    // Reject any lowercase letter or dot access immediately
    if ((ch >= 'a' && ch <= 'z') || ch === '.') {
      return null
    }

    // Arithmetic operators
    if (ch === '+' || ch === '-' || ch === '*' || ch === '/') {
      tokens.push({ type: 'op', value: ch })
      i++
      continue
    }

    if (ch === '(') { tokens.push({ type: 'lparen' }); i++; continue }
    if (ch === ')') { tokens.push({ type: 'rparen' }); i++; continue }

    // Percent is not a JS operator — reject
    if (ch === '%') return null

    // Any other character is rejected
    return null
  }
  return tokens
}

export function isPricingFormulaSafe(formula: string): boolean {
  const normalized = normalizeFormulaTokens(formula)
  const tokens = tokenizeFormula(normalized)
  return tokens !== null && tokens.length > 0
}

/**
 * Evaluate a pre-validated formula using the provided variable bindings.
 * Uses a recursive-descent parser — no `new Function()` or `eval()`.
 * Throws if the formula is invalid or contains division by zero.
 */
export function evaluateFormula(
  formula: string,
  vars: Record<string, number>
): number {
  const normalized = normalizeFormulaTokens(formula)
  const tokens = tokenizeFormula(normalized)
  if (!tokens || tokens.length === 0) throw new Error('unsafe_formula')

  // Substitute variables with their numeric values
  const nums: (number | string)[] = tokens.map((tok) => {
    if (tok.type === 'var') {
      const val = vars[tok.name]
      if (val === undefined) throw new Error(`unknown_variable:${tok.name}`)
      return val
    }
    if (tok.type === 'number') return tok.value
    if (tok.type === 'op') return tok.value
    if (tok.type === 'lparen') return '('
    if (tok.type === 'rparen') return ')'
    throw new Error('unsafe_formula')
  })

  // Now evaluate the flat token list with a simple recursive-descent parser
  let pos = 0

  function peek(): number | string | undefined {
    return nums[pos]
  }

  function consume(): number | string {
    return nums[pos++]
  }

  // Forward declarations
  function parseExpr(): number {
    return parseAddSub()
  }

  function parseAddSub(): number {
    let left = parseMulDiv()
    while (pos < nums.length && (peek() === '+' || peek() === '-')) {
      const op = consume() as string
      const right = parseMulDiv()
      left = op === '+' ? left + right : left - right
    }
    return left
  }

  function parseMulDiv(): number {
    let left = parseUnary()
    while (pos < nums.length && (peek() === '*' || peek() === '/')) {
      const op = consume() as string
      const right = parseUnary()
      if (op === '/' && right === 0) throw new Error('division_by_zero')
      left = op === '*' ? left * right : left / right
    }
    return left
  }

  function parseUnary(): number {
    if (peek() === '-') {
      consume()
      return -parsePrimary()
    }
    if (peek() === '+') {
      consume()
      return parsePrimary()
    }
    return parsePrimary()
  }

  function parsePrimary(): number {
    const tok = consume()
    if (typeof tok === 'number') return tok
    if (tok === '(') {
      const val = parseExpr()
      if (consume() !== ')') throw new Error('mismatched_parens')
      return val
    }
    throw new Error('unexpected_token')
  }

  const result = parseExpr()
  if (pos !== nums.length) throw new Error('unexpected_token')
  if (!Number.isFinite(result)) throw new Error('non_finite_result')
  return result
}

/**
 * Business Semantics:
 *
 * - Customer BUY (side='BUY'): Customer wants to buy gold from shop
 *   → Shop sells to customer → Use HIGHER "sell-to-customer" price
 *   → Use PriceConfig with side='BUY' (shop's sell price config)
 *
 * - Customer SELL (side='SELL'): Customer wants to sell gold to shop
 *   → Shop buys from customer → Use LOWER "buy-from-customer" price
 *   → Use PriceConfig with side='SELL' (shop's buy price config)
 *
 * PriceConfig.side mapping:
 * - side='BUY' → Config for shop selling to customer (higher price)
 * - side='SELL' → Config for shop buying from customer (lower price)
 * - side=null → Neutral config (fallback)
 */

/**
 * Calculate effective trade price based on business semantics.
 *
 * @param params.side - Trade side from customer perspective ('BUY' or 'SELL')
 * @param params.basePrice - Base market price
 * @param params.buyConfig - PriceConfig with side='BUY' (shop sells to customer - higher price)
 * @param params.sellConfig - PriceConfig with side='SELL' (shop buys from customer - lower price)
 * @param params.neutralConfig - PriceConfig with side=null (fallback)
 */
export function getEffectiveTradePrice(params: {
  side: 'BUY' | 'SELL'
  basePrice: number
  buyConfig?: PriceConfig | null
  sellConfig?: PriceConfig | null
  neutralConfig?: PriceConfig | null
  quantity?: number
}): { price: number; components: Record<string, number>; formula?: string } {
  const {
    side,
    basePrice,
    buyConfig,
    sellConfig,
    neutralConfig,
    quantity = 1
  } = params

  // Business logic: Map customer side to shop's config
  // Customer BUY → Shop SELLS → Use buyConfig (shop's sell price - higher)
  // Customer SELL → Shop BUYS → Use sellConfig (shop's buy price - lower)
  const cfg =
    side === 'BUY'
      ? (buyConfig ?? neutralConfig)
      : (sellConfig ?? neutralConfig)

  const components: Record<string, number> = { base: basePrice }

  if (!cfg) {
    return { price: basePrice, components }
  }

  // Respect availability
  if (cfg.available === false) {
    throw new Error('unavailable')
  }

  // If fixed mode, return fixed price
  if (cfg.mode === 'FIXED' && cfg.fixedPrice != null) {
    return {
      price: Number(cfg.fixedPrice),
      formula: undefined,
      components: { ...components, mode: 'FIXED' as any }
    }
  }

  const rates = (cfg.rates as any) ?? {}

  // Apply margin percent over BASE if provided
  let marginValue = 0
  if (rates.MARGIN_PCT != null) {
    const pct = Number(rates.MARGIN_PCT)
    if (Number.isFinite(pct)) {
      marginValue = basePrice * (pct / 100)
      components.margin = marginValue
    }
  }

  // Apply spreads based on the config's side, not the trade side
  // buySpread: added to price when using buyConfig (shop sells - higher)
  // sellSpread: subtracted from price when using sellConfig (shop buys - lower)
  let spreadValue = 0

  if (side === 'BUY' && cfg.buySpread) {
    // Customer buys → shop sells → add buySpread (makes price higher)
    if ((cfg as any).buySpreadType === 'PERCENT') {
      spreadValue = basePrice * (Number(cfg.buySpread) / 100)
    } else {
      spreadValue = Number(cfg.buySpread)
    }
    components.buySpread = spreadValue
  } else if (side === 'SELL' && cfg.sellSpread) {
    // Customer sells → shop buys → subtract sellSpread (makes price lower)
    if ((cfg as any).sellSpreadType === 'PERCENT') {
      spreadValue = basePrice * (Number(cfg.sellSpread) / 100)
    } else {
      spreadValue = Number(cfg.sellSpread)
    }
    components.sellSpread = spreadValue
  }

  // Calculate price: base + margin + spread (spread is positive for BUY, negative for SELL)
  let price = basePrice + marginValue
  if (side === 'BUY') {
    price += spreadValue // Add spread for buy (higher price)
  } else {
    price -= spreadValue // Subtract spread for sell (lower price)
  }

  // Apply formula if present
  if (cfg.formula) {
    try {
      if (cfg.formula.length > 500) {
        throw new Error('formula_too_long')
      }

      const marginPct = Number(rates.MARGIN_PCT ?? 0)
      const vars: Record<string, number> = {
        BASE: basePrice,
        QTY: quantity,
        LABOR: Number(rates.LABOR ?? 0),
        COMMISSION: Number(rates.COMMISSION ?? 0),
        TAX: Number(rates.TAX ?? 0),
        DISCOUNT: Number(rates.DISCOUNT ?? 0),
        MARGIN_PCT: marginPct,
        MARGIN_ADD:
          basePrice * (Number.isFinite(marginPct) ? marginPct / 100 : 0)
      }

      if (!isPricingFormulaSafe(cfg.formula)) {
        throw new Error('unsafe_formula')
      }

      const calc = evaluateFormula(cfg.formula, vars)
      if (Number.isFinite(calc)) {
        price = calc
      }
      components.formula = calc
    } catch (err) {
      console.error('[PricingFormulaError]', {
        formula: cfg.formula,
        configId: (cfg as any).id,
        productId: (cfg as any).productId,
        error: err instanceof Error ? err.message : String(err)
      })
    }
  }

  if (!Number.isFinite(price) || price <= 0) {
    console.error('[PricingInvalidPrice]', {
      price,
      formula: cfg?.formula,
      configId: (cfg as any)?.id,
      productId: (cfg as any)?.productId,
      side,
      basePrice
    })
    throw new Error('invalid_price_result')
  }

  return {
    price,
    formula: cfg.formula ?? undefined,
    components
  }
}

export async function getPriceQuote(input: PricingInput): Promise<PriceQuote> {
  const now = input.now ?? new Date()
  const product = await prisma.product.findUnique({
    where: { id: input.productId }
  })
  if (!product) throw new Error('product_not_found')

  // V2: Try active ProductPriceSet first
  const priceSet = await prisma.productPriceSet.findFirst({
    where: {
      productId: product.id,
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

  if (priceSet) {
    const canUseDirectly =
      priceSet.pricingSource === 'MANUAL' ||
      priceSet.fallbackToManual === true

    if (canUseDirectly) {
      const buyConfig = { ...toLegacyBuyConfig(priceSet), mode: 'FIXED' } as any
      const sellConfig = { ...toLegacySellConfig(priceSet), mode: 'FIXED' } as any
      const neutralConfig = { ...toLegacyNeutralConfig(priceSet), mode: 'FIXED' } as any

      const basePrice = Number(priceSet.basePrice)
      const result = getEffectiveTradePrice({
        side: input.side,
        basePrice,
        buyConfig,
        sellConfig,
        neutralConfig,
        quantity: input.quantity
      })

      return {
        price: result.price,
        formula: result.formula,
        components: result.components,
        updatedAt: priceSet.updatedAt.toISOString()
      }
    }
  }

  // V1 fallback: Fetch all relevant configs in parallel for better performance
  const [buyConfig, sellConfig, neutralConfig] = await Promise.all([
    // Config for shop selling to customer (customer BUY) - higher price
    prisma.priceConfig.findFirst({
      where: {
        productId: product.id,
        active: true,
        status: 'PUBLISHED',
        side: 'BUY',
        AND: [
          { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
          { OR: [{ endsAt: null }, { endsAt: { gte: now } }] }
        ]
      },
      orderBy: { updatedAt: 'desc' }
    }),
    // Config for shop buying from customer (customer SELL) - lower price
    prisma.priceConfig.findFirst({
      where: {
        productId: product.id,
        active: true,
        status: 'PUBLISHED',
        side: 'SELL',
        AND: [
          { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
          { OR: [{ endsAt: null }, { endsAt: { gte: now } }] }
        ]
      },
      orderBy: { updatedAt: 'desc' }
    }),
    // Neutral config (fallback)
    prisma.priceConfig.findFirst({
      where: {
        productId: product.id,
        active: true,
        status: 'PUBLISHED',
        side: null,
        AND: [
          { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
          { OR: [{ endsAt: null }, { endsAt: { gte: now } }] }
        ]
      },
      orderBy: { updatedAt: 'desc' }
    })
  ])

  // Determine base price from the most relevant config
  const primaryConfig =
    input.side === 'BUY'
      ? (buyConfig ?? neutralConfig)
      : (sellConfig ?? neutralConfig)

  const rates = (primaryConfig?.rates as any) ?? {}
  let basePrice = rates.BASE
  if (basePrice == null) {
    basePrice = product.price != null ? Number(product.price) : undefined
  }
  if (basePrice == null) {
    basePrice = 2500
    console.warn('[Pricing] BASE fallback used', {
      productId: input.productId,
      productName: product.name,
      ratesBASE: rates.BASE,
      productPrice: product.price
    })
  }
  basePrice = Number(basePrice)

  // Use the explicit pricing function
  const result = getEffectiveTradePrice({
    side: input.side,
    basePrice,
    buyConfig,
    sellConfig,
    neutralConfig,
    quantity: input.quantity
  })

  return {
    price: result.price,
    formula: result.formula,
    components: result.components,
    updatedAt: primaryConfig?.updatedAt?.toISOString()
  }
}
