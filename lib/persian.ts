const persianDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹']
const englishDigits = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']

export function toPersianDigits(input: string | number): string {
  const s = String(input)
  return s.replace(/[0-9]/g, (d) => persianDigits[Number(d)])
}

export function toEnglishDigits(input: string | number): string {
  const s = String(input)
  return s
    .replace(/[۰-۹]/g, (d) => String(persianDigits.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
}

export function formatNumber(
  value: string | number,
  usePersian = true,
  maxFractionDigits?: number
): string {
  // Normalize to English digits
  let eng = toEnglishDigits(value)
  // Normalize Arabic decimal separator (\u066B) and Arabic comma (\u060C) to '.'
  eng = eng.replace(/\u066B|\u060C/g, '.')
  // Do not treat ASCII comma as decimal here to avoid conflict with thousands grouping
  const parts = eng.split('.')
  // Remove existing thousands separators from integer part: ASCII comma and Arabic thousands (\u066C)
  const intClean = parts[0].replace(/[\,\u066C]/g, '')
  let fracPart = parts.length > 1 ? parts.slice(1).join('.') : ''
  if (typeof maxFractionDigits === 'number') {
    fracPart = fracPart.slice(0, Math.max(0, maxFractionDigits))
  }
  const intWithSep = intClean.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  const withSep = intWithSep + (fracPart ? `.${fracPart}` : '')
  return usePersian ? toPersianDigits(withSep) : withSep
}

export function parseNumber(input: string, allowDecimals = false): number {
  let s = toEnglishDigits(input)
  // Normalize Arabic decimal separator (\u066B) and Arabic comma (\u060C) to '.'
  s = s.replace(/\u066B|\u060C/g, '.')
  // If decimals are allowed, support ASCII comma as decimal only when no dot exists
  if (allowDecimals && s.includes(',') && !s.includes('.'))
    s = s.replace(',', '.')
  // Remove thousands separators: ASCII comma and Arabic thousands (\u066C)
  s = s.replace(/[,\u066C]/g, '')
  const n = Number(s)
  return Number.isFinite(n) ? n : 0
}
