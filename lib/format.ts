export function formatCurrencyIRR(amount: number): string {
  try {
    return new Intl.NumberFormat('fa-IR', {
      style: 'currency',
      currency: 'IRR',
      maximumFractionDigits: 0
    }).format(amount)
  } catch {
    return `${amount.toLocaleString('fa-IR')} ریال`
  }
}

// Formats a number as Toman with Persian digits and the "تومان" suffix.
// Note: 1 تومان = 10 ریال. This function assumes the input is already in Toman units.
export function formatCurrencyToman(amountToman: number): string {
  try {
    const n = Number.isFinite(amountToman) ? amountToman : 0
    return `${n.toLocaleString('fa-IR')} تومان`
  } catch {
    return `${amountToman} تومان`
  }
}

// Convert Rial→Toman (integer division by 10)
export function rialToToman(amountRial: number): number {
  const n = Number(amountRial)
  if (!Number.isFinite(n)) return 0
  return Math.floor(n / 10)
}

// Convert Toman→Rial (×10)
export function tomanToRial(amountToman: number): number {
  const n = Number(amountToman)
  if (!Number.isFinite(n)) return 0
  return Math.round(n * 10)
}

export function formatDateFa(ts: string | number | Date): string {
  const d = new Date(ts)
  try {
    return new Intl.DateTimeFormat('fa-IR', {
      dateStyle: 'medium',
      timeStyle: 'short'
    }).format(d)
  } catch {
    return d.toLocaleString('fa-IR')
  }
}

export function formatDateJalali(ts: string | number | Date): string {
  const d = new Date(ts)
  try {
    // Force Persian (Jalali) calendar explicitly via option to avoid OS defaults
    return new Intl.DateTimeFormat('fa-IR', {
      dateStyle: 'medium',
      timeStyle: 'short',
      calendar: 'persian'
    } as any).format(d)
  } catch {
    // Fallback to Persian locale if calendar not available
    return d.toLocaleString('fa-IR')
  }
}

// Formats a numeric weight in grams with Persian digits and the "گرم" suffix.
export function formatWeightGram(grams: number): string {
  const n = Number(grams)
  const safe = Number.isFinite(n) ? n : 0
  return `${safe.toLocaleString('fa-IR')} گرم`
}

// Maps trade/order/status codes to Persian display labels.
export function formatTradeStatusFa(status?: string): string {
  const s = (status || '').toUpperCase()
  switch (s) {
    case 'PENDING':
      return 'در انتظار'
    case 'APPROVED':
      return 'تایید شده'
    case 'REJECTED':
      return 'رد شده'
    case 'CANCELLED':
      return 'لغو شده'
    case 'CANCELED':
      return 'لغو شده'
    case 'FILLED':
      return 'تکمیل شده'
    case 'COMPLETED':
      return 'تکمیل شده'
    case 'PARTIALLY_FILLED':
      return 'نیمه‌تکمیل'
    case 'PARTIAL':
      return 'نیمه‌تکمیل'
    default:
      return status || '—'
  }
}

// Maps deposit statuses to Persian display labels.
export function formatDepositStatusFa(status?: string): string {
  const s = (status || '').toUpperCase()
  switch (s) {
    case 'PENDING':
      return 'در انتظار تایید'
    case 'APPROVED':
    case 'CONFIRMED':
      return 'تایید شده'
    case 'PAID':
    case 'SETTLED':
      return 'واریز شد'
    case 'REJECTED':
      return 'رد شده'
    case 'FAILED':
      return 'ناموفق'
    default:
      return status || '—'
  }
}

// Maps withdrawal statuses to Persian display labels.
export function formatWithdrawalStatusFa(status?: string): string {
  const s = (status || '').toUpperCase()
  switch (s) {
    case 'PENDING':
      return 'در انتظار تایید'
    case 'APPROVED':
      return 'تایید شده'
    case 'PAID':
      return 'پرداخت شده'
    case 'REJECTED':
      return 'رد شده'
    default:
      return status || '—'
  }
}

// Maps transfer statuses to Persian display labels.
export function formatTransferStatusFa(status?: string): string {
  const s = (status || '').toUpperCase()
  switch (s) {
    case 'PENDING':
      return 'در انتظار تایید'
    case 'COMPLETED':
      return 'انجام شده'
    case 'REJECTED':
      return 'رد شده'
    case 'CANCELLED':
      return 'لغو شده'
    default:
      return status || '—'
  }
}

// Maps transaction types to Persian display labels.
export function formatTxTypeFa(type?: string): string {
  const t = (type || '').toUpperCase()
  switch (t) {
    case 'DEPOSIT':
      return 'واریز'
    case 'WITHDRAWAL':
      return 'برداشت'
    case 'TRANSFER':
      return 'حواله'
    case 'TRADE':
      return 'معامله'
    default:
      return type || '—'
  }
}
