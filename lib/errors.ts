// Centralized error code to Persian message mapping and helpers

export type KnownErrorCode =
  | 'unauthorized'
  | 'invalid'
  | 'invalid_input'
  | 'validation_error'
  | 'product_unavailable'
  | 'unavailable'
  | 'product_not_found'
  | 'below_min_order'
  | 'insufficient_cash'
  | 'insufficient_asset'
  | 'no_ids'
  | 'rate_limited'
  | 'limit reached'
  | 'user not found'
  | 'amount required'
  | 'bad_request'
  | 'server_error'
  | 'network_error'
  | 'forbidden'
  | 'account_locked'
  | 'ip_blocked'
  | '2fa_required'
  | 'unknown'

export const ERROR_MESSAGES_FA: Record<KnownErrorCode, string> = {
  unauthorized: 'دسترسی غیرمجاز. لطفاً وارد شوید.',
  invalid: 'درخواست نامعتبر است.',
  invalid_input: 'ورودی‌های ارسالی نامعتبر است.',
  validation_error: 'خطای اعتبارسنجی اطلاعات.',
  product_unavailable: 'کالا در حال حاضر فعال یا در دسترس نیست.',
  unavailable: 'کالا در حال حاضر فعال یا در دسترس نیست.',
  product_not_found: 'کالا یافت نشد.',
  below_min_order: 'مقدار کمتر از حداقل مجاز سفارش است.',
  insufficient_cash: 'موجودی نقدی کافی نیست.',
  insufficient_asset: 'موجودی دارایی کافی نیست.',
  no_ids: 'شناسه‌ای ارسال نشده است.',
  rate_limited: 'درخواست‌های بیش از حد. بعداً تلاش کنید.',
  'limit reached': 'تعداد مجاز درخواست امروز تکمیل شده است.',
  'user not found': 'کاربر یافت نشد.',
  'amount required': 'وارد کردن مبلغ الزامی است.',
  bad_request: 'درخواست نامعتبر بود.',
  server_error: 'خطای داخلی سرور.',
  network_error: 'خطای شبکه. اتصال اینترنت را بررسی کنید.',
  forbidden: 'شما دسترسی لازم را ندارید.',
  account_locked: 'حساب کاربری شما به طور موقت قفل شده است.',
  ip_blocked: 'آدرس IP شما مسدود شده است.',
  '2fa_required': 'احراز هویت دو مرحله‌ای الزامی است.',
  unknown: 'خطای ناشناخته رخ داد.'
}

export function mapErrorToFa(error: any): string {
  const code: string | undefined =
    (typeof error === 'string' ? error : undefined) ||
    error?.error ||
    error?.message ||
    (typeof error?.code === 'string' ? error.code : undefined)

  if (code && (ERROR_MESSAGES_FA as any)[code])
    return (ERROR_MESSAGES_FA as any)[code]

  // Normalize common English phrases from server endpoints
  const normalized = String(code || '').toLowerCase()
  if ((ERROR_MESSAGES_FA as any)[normalized])
    return (ERROR_MESSAGES_FA as any)[normalized]

  return ERROR_MESSAGES_FA.unknown
}

export type ApiError = {
  ok?: false
  error?: string
  message?: string
  details?: any
  status?: number
}

export function toDisplayError(e: unknown): string {
  // Handle string errors
  if (typeof e === 'string') {
    if (e.trim()) {
      return mapErrorToFa(e)
    }
    return ERROR_MESSAGES_FA.unknown
  }

  // Handle null/undefined
  if (!e) {
    return ERROR_MESSAGES_FA.unknown
  }

  // Handle Error instances
  if (e instanceof Error) {
    // Check if it has a details property (from apiFetchInternal)
    if ((e as any).details) {
      const details = (e as any).details
      // Try to extract message from details
      if (details.message) {
        return mapErrorToFa(details.message) || details.message
      }
      if (details.error) {
        return mapErrorToFa(details.error) || details.error
      }
    }
    // Use error message if available
    if (e.message && e.message.trim()) {
      // Check for common error patterns
      if (
        e.message.includes('network') ||
        e.message.includes('fetch') ||
        e.message.includes('Failed to fetch')
      ) {
        return ERROR_MESSAGES_FA.network_error
      }
      if (e.message.includes('unauthorized') || e.message.includes('401')) {
        return ERROR_MESSAGES_FA.unauthorized
      }
      if (e.message.includes('validation') || e.message.includes('invalid')) {
        return ERROR_MESSAGES_FA.validation_error
      }
      return mapErrorToFa(e.message) || e.message
    }
    // Fallback to error name
    if (e.name && e.name !== 'Error') {
      return mapErrorToFa(e.name) || e.name
    }
  }

  // Handle objects
  if (typeof e === 'object') {
    const anyE = e as any

    // Check for HTTP status codes first
    if (typeof anyE.status === 'number') {
      switch (anyE.status) {
        case 401:
          return ERROR_MESSAGES_FA.unauthorized
        case 400:
          return ERROR_MESSAGES_FA.bad_request
        case 500:
          return ERROR_MESSAGES_FA.server_error
        case 404:
          return 'منبع درخواستی یافت نشد.'
        case 403:
          return ERROR_MESSAGES_FA.forbidden
        case 429:
          return ERROR_MESSAGES_FA.rate_limited
        default:
          const statusText = anyE.statusText || anyE.message || 'خطای سرور'
          return `خطای HTTP ${anyE.status}: ${statusText}`
      }
    }

    // Try multiple message sources
    const msg =
      anyE.displayMessage ||
      anyE.message ||
      anyE.error ||
      anyE.errorCode ||
      anyE.code
    if (msg && typeof msg === 'string' && msg.trim()) {
      // Check for common error patterns
      if (
        msg.includes('network') ||
        msg.includes('fetch') ||
        msg.includes('Failed to fetch')
      ) {
        return ERROR_MESSAGES_FA.network_error
      }
      if (msg.includes('unauthorized') || msg.includes('401')) {
        return ERROR_MESSAGES_FA.unauthorized
      }
      if (msg.includes('validation') || msg.includes('invalid')) {
        return ERROR_MESSAGES_FA.validation_error
      }
      return mapErrorToFa(msg) || msg
    }

    // Try to extract from cause
    if (anyE.cause) {
      const causeMsg = toDisplayError(anyE.cause)
      if (causeMsg !== ERROR_MESSAGES_FA.unknown) {
        return causeMsg
      }
    }

    // Try to stringify and extract meaningful info
    try {
      const str = JSON.stringify(anyE)
      if (str && str !== '{}' && str !== '[]') {
        // Look for common error fields in stringified version
        const messageMatch = str.match(/"message":\s*"([^"]+)"/)
        if (messageMatch && messageMatch[1]) {
          return mapErrorToFa(messageMatch[1]) || messageMatch[1]
        }
        const errorMatch = str.match(/"error":\s*"([^"]+)"/)
        if (errorMatch && errorMatch[1]) {
          return mapErrorToFa(errorMatch[1]) || errorMatch[1]
        }
      }
    } catch {
      // Ignore serialization errors
    }
  }

  // Final fallback
  return ERROR_MESSAGES_FA.unknown
}
