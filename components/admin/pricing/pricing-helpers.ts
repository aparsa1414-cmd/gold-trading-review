export interface ProductItem {
  id: string
  name: string
  symbol: string
  unit?: string | null
  category?: string | null
  price?: number
  isActive?: boolean
}

export interface PriceSetV2Item {
  id: string
  productId: string
  version: number
  sellToCustomerPrice: number
  buyFromCustomerPrice: number
  basePrice: number
  pricingSource: string
  liveProvider?: string | null
  providerSymbol?: string | null
  fallbackToManual?: boolean
  maxAllowedStaleSeconds?: number | null
  mode?: string
  rates?: Record<string, number> | null
  sellFormula?: string | null
  buyFormula?: string | null
  sellSpread?: number | null
  buySpread?: number | null
  sellSpreadType?: string | null
  buySpreadType?: string | null
  status: string
  active: boolean
  available: boolean
  startsAt?: string | null
  endsAt?: string | null
  createdBy?: string | null
  updatedBy?: string | null
  parentSetId?: string | null
  supersededAt?: string | null
  createdAt: string
  updatedAt: string
  product?: { id: string; name: string; symbol: string } | null
}

export interface EffectivePrices {
  [productId: string]: {
    buy?: number
    sell?: number
    product?: any
  }
}

export interface ProductWithPrice {
  product: ProductItem
  activePriceSet: PriceSetV2Item | null
  effectivePrices: { buy?: number; sell?: number }
}

export function toFaSource(source?: string | null): string {
  switch (source) {
    case 'MANUAL': return 'دستی'
    case 'LIVE_API': return 'API زنده'
    case 'LIVE_API_FORMULA': return 'API زنده + فرمول'
    default: return '—'
  }
}

export function toFaStatus(status?: string | null): string {
  switch (status) {
    case 'PUBLISHED': return 'منتشر شده'
    case 'DRAFT': return 'پیش‌نویس'
    case 'SCHEDULED': return 'زمان‌بندی شده'
    case 'ARCHIVED': return 'بایگانی شده'
    default: return '—'
  }
}

export function toFaMode(mode?: string | null): string {
  switch (mode) {
    case 'SPOT': return 'لحظه‌ای'
    case 'FIXED': return 'قیمت ثابت'
    case 'FORMULA': return 'فرمولی'
    default: return '—'
  }
}

export function toFaUnit(unit?: string | null): string {
  switch (unit) {
    case 'GRAM': return 'گرم'
    case 'PIECE': return 'عدد'
    case 'UNIT': return 'واحد'
    case 'MESGHAL': return 'مثقال'
    default: return unit || '—'
  }
}

export function formatPrice(price: number | null | undefined): string {
  if (price === null || price === undefined) return '—'
  return price.toLocaleString('fa-IR')
}

export function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '—'
  try {
    const d = new Date(dateStr)
    return d.toLocaleDateString('fa-IR', {
      year: 'numeric', month: 'short', day: 'numeric',
      hour: '2-digit', minute: '2-digit'
    })
  } catch {
    return '—'
  }
}

export function getV2Status(
  activePriceSet: PriceSetV2Item | null
): 'active' | 'fallback' | 'none' {
  if (!activePriceSet) return 'none'
  if (activePriceSet.active && activePriceSet.status === 'PUBLISHED') return 'active'
  return 'fallback'
}

export function toFaV2Status(status: 'active' | 'fallback' | 'none'): { label: string; color: string } {
  switch (status) {
    case 'active':
      return { label: 'قیمت V2 فعال', color: 'text-green-600 bg-green-50 dark:text-green-400 dark:bg-green-900/30' }
    case 'fallback':
      return { label: 'فقط قیمت قدیمی / fallback', color: 'text-amber-600 bg-amber-50 dark:text-amber-400 dark:bg-amber-900/30' }
    case 'none':
      return { label: 'بدون قیمت', color: 'text-red-600 bg-red-50 dark:text-red-400 dark:bg-red-900/30' }
  }
}

export type ScheduleStatus = 'active' | 'scheduled' | 'expired' | 'inactive' | 'archived'

export function getScheduleStatus(priceSet: PriceSetV2Item | null): ScheduleStatus {
  if (!priceSet) return 'inactive'
  if (priceSet.status === 'ARCHIVED') return 'archived'
  if (priceSet.status === 'SCHEDULED') {
    if (priceSet.startsAt && new Date(priceSet.startsAt) > new Date()) return 'scheduled'
    if (priceSet.endsAt && new Date(priceSet.endsAt) < new Date()) return 'expired'
    return 'scheduled'
  }
  const now = new Date()
  if (priceSet.startsAt && new Date(priceSet.startsAt) > now) return 'scheduled'
  if (priceSet.endsAt && new Date(priceSet.endsAt) < now) return 'expired'
  return priceSet.active ? 'active' : 'inactive'
}

export function toFaScheduleStatus(status: ScheduleStatus): string {
  switch (status) {
    case 'active': return 'فعال'
    case 'scheduled': return 'در انتظار شروع'
    case 'expired': return 'منقضی شده'
    case 'inactive': return 'غیرفعال'
    case 'archived': return 'بایگانی شده'
  }
}

/* ─── Formula Preview (client-side safe, no eval) ─── */

const ALLOWED_PREVIEW_TOKENS = new Set([
  'BASE', 'LABOR', 'COMMISSION', 'TAX', 'DISCOUNT', 'MARGIN_PCT', 'MARGIN_ADD', 'QTY'
])

function normalizePreviewTokens(formula: string): string {
  return formula
    .replace(/\s+/g, ' ')
    .replace(/قیمت پایه/g, 'BASE')
    .replace(/پایه/g, 'BASE')
    .replace(/اجرت/g, 'LABOR')
    .replace(/کارمزد/g, 'COMMISSION')
    .replace(/مالیات/g, 'TAX')
    .replace(/تخفیف/g, 'DISCOUNT')
    .replace(/درصد سود/g, 'MARGIN_PCT')
    .replace(/سود ثابت/g, 'MARGIN_ADD')
    .replace(/حاشیه/g, 'MARGIN_ADD')
    .replace(/مقدار/g, 'QTY')
    .replace(/٪/g, '')
}

function detectUnsupportedTokens(formula: string): string[] {
  const normalized = normalizePreviewTokens(formula)
  const matches = normalized.match(/[A-Z][A-Z0-9_]*/g) || []
  return [...new Set(matches)].filter(t => !ALLOWED_PREVIEW_TOKENS.has(t))
}

type ArithToken =
  | { type: 'num'; value: number }
  | { type: 'op'; value: string }
  | { type: 'lparen' }
  | { type: 'rparen' }

function tokenizeArithmetic(expr: string): ArithToken[] | null {
  const tokens: ArithToken[] = []
  let i = 0
  while (i < expr.length) {
    const ch = expr[i]
    if (ch === ' ' || ch === '\t') { i++; continue }
    if ((ch >= '0' && ch <= '9') || ch === '.') {
      let num = ''
      while (i < expr.length && ((expr[i] >= '0' && expr[i] <= '9') || expr[i] === '.')) {
        num += expr[i++]
      }
      if (num === '.' || num === '') continue
      const val = Number(num)
      if (!Number.isFinite(val)) return null
      tokens.push({ type: 'num', value: val })
      continue
    }
    if (ch === '+' || ch === '-' || ch === '*' || ch === '/') {
      tokens.push({ type: 'op', value: ch })
      i++
      continue
    }
    if (ch === '(') { tokens.push({ type: 'lparen' }); i++; continue }
    if (ch === ')') { tokens.push({ type: 'rparen' }); i++; continue }
    return null
  }
  return tokens
}

function safeEval(tokens: ArithToken[]): number {
  let pos = 0
  function peek() { return tokens[pos] }
  function consume() { return tokens[pos++] }

  function parseAddSub(): number {
    let left = parseMulDiv()
    while (pos < tokens.length && peek()?.type === 'op' && ((peek() as any).value === '+' || (peek() as any).value === '-')) {
      const op = (consume() as any).value
      const right = parseMulDiv()
      left = op === '+' ? left + right : left - right
    }
    return left
  }

  function parseMulDiv(): number {
    let left = parseUnary()
    while (pos < tokens.length && peek()?.type === 'op' && ((peek() as any).value === '*' || (peek() as any).value === '/')) {
      const op = (consume() as any).value
      const right = parseUnary()
      if (op === '/' && right === 0) throw new Error('division_by_zero')
      left = op === '*' ? left * right : left / right
    }
    return left
  }

  function parseUnary(): number {
    if (peek()?.type === 'op' && (peek() as any).value === '-') {
      consume()
      return -parsePrimary()
    }
    if (peek()?.type === 'op' && (peek() as any).value === '+') {
      consume()
      return parsePrimary()
    }
    return parsePrimary()
  }

  function parsePrimary(): number {
    if (peek()?.type === 'num') {
      return (consume() as any).value
    }
    if (peek()?.type === 'lparen') {
      consume()
      const val = parseAddSub()
      if (peek()?.type !== 'rparen') throw new Error('mismatched_parens')
      consume()
      return val
    }
    throw new Error('unexpected_token')
  }

  const result = parseAddSub()
  if (pos !== tokens.length) throw new Error('unexpected_tokens')
  if (!Number.isFinite(result)) throw new Error('non_finite')
  return result
}

function evaluatePreviewFormula(
  formula: string,
  basePrice: number,
  rates: Record<string, number>
): { result: number | null; error: string | null } {
  if (!formula.trim()) return { result: null, error: 'empty' }

  let expr = normalizePreviewTokens(formula)

  const vars: Record<string, number> = {
    BASE: basePrice,
    QTY: rates.QTY ?? 1,
    LABOR: rates.LABOR ?? 0,
    COMMISSION: rates.COMMISSION ?? 0,
    TAX: rates.TAX ?? 0,
    DISCOUNT: rates.DISCOUNT ?? 0,
    MARGIN_PCT: rates.MARGIN_PCT ?? 0,
    MARGIN_ADD: basePrice * ((rates.MARGIN_PCT ?? 0) / 100)
  }

  for (const [token, value] of Object.entries(vars)) {
    const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    expr = expr.replace(new RegExp(escaped, 'g'), String(value))
  }

  const unsupported = detectUnsupportedTokens(expr)
  if (unsupported.length > 0) return { result: null, error: 'unsupported_tokens' }

  const tokens = tokenizeArithmetic(expr)
  if (!tokens || tokens.length === 0) return { result: null, error: 'invalid_expression' }

  try {
    const result = safeEval(tokens)
    if (!Number.isFinite(result)) return { result: null, error: 'non_finite' }
    return { result, error: null }
  } catch {
    return { result: null, error: 'calculation_error' }
  }
}

export interface FormulaPreviewInput {
  basePrice: number
  rates: Record<string, number>
  sellFormula: string
  buyFormula: string
  sellSpread: number
  buySpread: number
}

export interface FormulaPreviewResult {
  sellResult: number | null
  buyResult: number | null
  sellError: string | null
  buyError: string | null
  unsupportedTokens: string[]
}

export function previewFormulaPrices(input: FormulaPreviewInput): FormulaPreviewResult {
  const { basePrice, rates, sellFormula, buyFormula, sellSpread, buySpread } = input

  const unsupportedSet = new Set<string>()
  detectUnsupportedTokens(sellFormula).forEach(t => unsupportedSet.add(t))
  detectUnsupportedTokens(buyFormula).forEach(t => unsupportedSet.add(t))

  if (unsupportedSet.size > 0) {
    return {
      sellResult: null, buyResult: null,
      sellError: 'این متغیر در فرمول پشتیبانی نمی‌شود.',
      buyError: 'این متغیر در فرمول پشتیبانی نمی‌شود.',
      unsupportedTokens: [...unsupportedSet]
    }
  }

  const sellEval = evaluatePreviewFormula(sellFormula, basePrice, rates)
  const buyEval = evaluatePreviewFormula(buyFormula, basePrice, rates)

  let sellResult: number | null = null
  let buyResult: number | null = null
  let sellError: string | null = null
  let buyError: string | null = null

  if (sellEval.error) {
    sellError = 'ابتدا فرمول و مقادیر را کامل کنید تا قیمت نهایی محاسبه شود.'
  } else {
    sellResult = Math.round((sellEval.result ?? 0) + sellSpread)
  }

  if (buyEval.error) {
    buyError = 'ابتدا فرمول و مقادیر را کامل کنید تا قیمت نهایی محاسبه شود.'
  } else {
    buyResult = Math.round((buyEval.result ?? 0) - buySpread)
  }

  return { sellResult, buyResult, sellError, buyError, unsupportedTokens: [] }
}

/* ─── Validation ─── */

export function validateQuickEditInput(input: {
  sellToCustomerPrice?: number
  buyFromCustomerPrice?: number
  basePrice?: number
  pricingSource?: string
  liveProvider?: string | null
  providerSymbol?: string | null
  mode?: string
  sellFormula?: string | null
  buyFormula?: string | null
}): string[] {
  const errors: string[] = []
  const isFormula = input.mode === 'FORMULA'

  if (isFormula) {
    if (input.basePrice === undefined || input.basePrice <= 0) {
      errors.push('قیمت پایه باید بزرگتر از صفر باشد')
    }
    if (!input.sellFormula) {
      errors.push('فرمول فروش به مشتری الزامی است')
    } else {
      const bad = detectUnsupportedTokens(input.sellFormula)
      if (bad.length > 0) errors.push(`فرمول فروش حاوی متغیر پشتیبانی نشده: ${bad.join(', ')}`)
    }
    if (!input.buyFormula) {
      errors.push('فرمول خرید از مشتری الزامی است')
    } else {
      const bad = detectUnsupportedTokens(input.buyFormula)
      if (bad.length > 0) errors.push(`فرمول خرید حاوی متغیر پشتیبانی نشده: ${bad.join(', ')}`)
    }
    if (input.sellToCustomerPrice !== undefined && input.buyFromCustomerPrice !== undefined &&
        input.sellToCustomerPrice > 0 && input.buyFromCustomerPrice > 0 &&
        input.sellToCustomerPrice <= input.buyFromCustomerPrice) {
      errors.push('قیمت فروش به مشتری باید بزرگتر از قیمت خرید از مشتری باشد')
    }
  } else {
    if (input.sellToCustomerPrice === undefined || input.sellToCustomerPrice <= 0) {
      errors.push('قیمت فروش به مشتری باید بزرگتر از صفر باشد')
    }
    if (input.buyFromCustomerPrice === undefined || input.buyFromCustomerPrice <= 0) {
      errors.push('قیمت خرید از مشتری باید بزرگتر از صفر باشد')
    }
    if (input.basePrice === undefined || input.basePrice <= 0) {
      errors.push('قیمت پایه باید بزرگتر از صفر باشد')
    }
    if (input.sellToCustomerPrice && input.buyFromCustomerPrice &&
        input.sellToCustomerPrice <= input.buyFromCustomerPrice) {
      errors.push('قیمت فروش به مشتری باید بزرگتر از قیمت خرید از مشتری باشد')
    }
  }

  if (input.pricingSource === 'LIVE_API' || input.pricingSource === 'LIVE_API_FORMULA') {
    if (!input.liveProvider) errors.push('ارائه‌دهنده API زنده الزامی است')
    if (!input.providerSymbol) errors.push('نماد ارائه‌دهنده API زنده الزامی است')
  }

  return errors
}

/* ─── Payload builder ─── */

export function buildQuickEditPayload(input: {
  productId: string
  sellToCustomerPrice?: number
  buyFromCustomerPrice?: number
  basePrice: number
  pricingSource?: string
  liveProvider?: string | null
  providerSymbol?: string | null
  fallbackToManual?: boolean
  status?: string
  active?: boolean
  mode?: string
  rates?: Record<string, number>
  sellFormula?: string | null
  buyFormula?: string | null
  sellSpread?: number | null
  buySpread?: number | null
  sellSpreadType?: string | null
  buySpreadType?: string | null
  maxAllowedStaleSeconds?: number | null
}) {
  const payload: Record<string, any> = {
    productId: input.productId,
    pricingSource: input.pricingSource || 'MANUAL',
    liveProvider: input.liveProvider || null,
    providerSymbol: input.providerSymbol || null,
    fallbackToManual: input.fallbackToManual ?? false,
    status: input.status || 'PUBLISHED',
    active: input.active ?? true
  }

  const isFormula = input.mode === 'FORMULA'

  if (isFormula) {
    payload.mode = 'FORMULA'
    payload.basePrice = input.basePrice
    payload.rates = input.rates || {}
    payload.sellFormula = input.sellFormula || null
    payload.buyFormula = input.buyFormula || null
    payload.sellSpread = input.sellSpread ?? null
    payload.buySpread = input.buySpread ?? null
    payload.sellSpreadType = input.sellSpreadType || 'FIXED'
    payload.buySpreadType = input.buySpreadType || 'FIXED'
    payload.sellToCustomerPrice = Math.round(input.sellToCustomerPrice ?? 0)
    payload.buyFromCustomerPrice = Math.round(input.buyFromCustomerPrice ?? 0)
  } else {
    payload.sellToCustomerPrice = Math.round(input.sellToCustomerPrice ?? 0)
    payload.buyFromCustomerPrice = Math.round(input.buyFromCustomerPrice ?? 0)
    payload.basePrice = input.basePrice
  }

  if (input.pricingSource === 'LIVE_API' || input.pricingSource === 'LIVE_API_FORMULA') {
    payload.maxAllowedStaleSeconds = input.maxAllowedStaleSeconds ?? null
  }

  return payload
}

export function isFinanceRole(role?: string): boolean {
  return role === 'FINANCE'
}

export function canMutate(role?: string): boolean {
  return role === 'SUPER_ADMIN' || role === 'ADMIN'
}
