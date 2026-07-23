import { getSettings } from '@/lib/settings'

export interface RequestExpiryConfig {
  tradeExpiryMinutes: number
  showExpiredInAdmin: boolean
  showExpiredToCustomer: boolean
  autoDelete: boolean
  retentionHours: number
}

export async function getRequestExpiryConfig(): Promise<RequestExpiryConfig> {
  const settings = await getSettings()
  return {
    tradeExpiryMinutes: Math.max(1, settings.tradeRequestExpiryMinutes ?? 5),
    showExpiredInAdmin: settings.showExpiredRequestsInAdmin ?? true,
    showExpiredToCustomer: settings.showExpiredRequestsToCustomer ?? true,
    autoDelete: settings.autoDeleteExpiredRequests ?? true,
    retentionHours: Math.max(1, settings.expiredRequestRetentionHours ?? 24)
  }
}

export function isTradeExpired(
  trade: { createdAt: string | Date },
  expiryMinutes: number,
  now?: number
): boolean {
  const createdAtMs = new Date(trade.createdAt).getTime()
  return (now ?? Date.now()) - createdAtMs > expiryMinutes * 60000
}

export function getTradeExpiresAt(
  trade: { createdAt: string | Date },
  expiryMinutes: number
): string | null {
  const createdAtMs = new Date(trade.createdAt).getTime()
  return new Date(createdAtMs + expiryMinutes * 60000).toISOString()
}
