export type UnifiedStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'EXECUTED'
  | 'COMPLETED'
  | 'PAID'
  | 'CONFIRMED'

export function normalizeStatus(
  type: 'TRADE' | 'DEPOSIT' | 'WITHDRAWAL' | 'TRANSFER',
  raw: string
): UnifiedStatus {
  const s = (raw || '').toUpperCase()
  switch (type) {
    case 'TRADE':
      // Trade usually: PENDING | EXECUTED | REJECTED | CANCELLED | FAILED
      if (s === 'EXECUTED') return 'EXECUTED'
      if (s === 'REJECTED') return 'REJECTED'
      if (s === 'PENDING') return 'PENDING'
      if (s === 'CANCELLED') return 'REJECTED'
      if (s === 'FAILED') return 'REJECTED'
      return 'PENDING'
    case 'DEPOSIT':
      // Deposit: PENDING | CONFIRMED | REJECTED
      if (s === 'CONFIRMED') return 'CONFIRMED'
      if (s === 'REJECTED') return 'REJECTED'
      if (s === 'PENDING') return 'PENDING'
      return 'PENDING'
    case 'WITHDRAWAL':
      // Withdrawal: PENDING | APPROVED | PAID | REJECTED
      if (s === 'PAID') return 'PAID'
      if (s === 'APPROVED') return 'APPROVED'
      if (s === 'REJECTED') return 'REJECTED'
      if (s === 'PENDING') return 'PENDING'
      return 'PENDING'
    case 'TRANSFER':
      // Transfer: PENDING | COMPLETED | REJECTED
      if (s === 'COMPLETED') return 'COMPLETED'
      if (s === 'REJECTED') return 'REJECTED'
      if (s === 'PENDING') return 'PENDING'
      return 'PENDING'
    default:
      return 'PENDING'
  }
}
