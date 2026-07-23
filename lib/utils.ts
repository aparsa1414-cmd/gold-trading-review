import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Strong password policy: min 10, upper, lower, number, symbol; reject common/ leaked-like patterns
export function validateStrongPassword(password: string): {
  ok: boolean
  errors: string[]
} {
  const errors: string[] = []
  if (typeof password !== 'string')
    return { ok: false, errors: ['invalid_type'] }
  const pwd = password.trim()
  if (pwd.length < 10) errors.push('too_short')
  if (!/[A-Z]/.test(pwd)) errors.push('missing_upper')
  if (!/[a-z]/.test(pwd)) errors.push('missing_lower')
  if (!/[0-9]/.test(pwd)) errors.push('missing_digit')
  if (!/[\p{P}\p{S}]/u.test(pwd)) errors.push('missing_symbol')
  // Disallow easily guessable sequences
  const lower = pwd.toLowerCase()
  const banned = ['password', 'qwerty', '123456', 'abcdef', 'iloveyou']
  if (banned.some((b) => lower.includes(b))) errors.push('too_common')
  // Disallow 3+ repeating characters
  if (/(.)\1{2,}/.test(pwd)) errors.push('repeating_chars')
  // Disallow long numeric-only
  if (/^\d{6,}$/.test(pwd)) errors.push('numeric_only')
  return { ok: errors.length === 0, errors }
}
