/**
 * TypeScript types for ResolutionNotification system
 */

export type ResolutionEntityType =
  | 'TRADE'
  | 'DEPOSIT'
  | 'WITHDRAWAL'
  | 'TRANSFER'

export type ResolutionStatus =
  | 'EXECUTED'
  | 'REJECTED'
  | 'CONFIRMED'
  | 'APPROVED'
  | 'COMPLETED'

export interface ResolutionNotificationPayload {
  message?: string
  amount?: number
  currency?: string
  tradeId?: string
  depositId?: string
  withdrawalId?: string
  transferId?: string
  productSymbol?: string
  productName?: string
  side?: 'BUY' | 'SELL'
  quantity?: number
  price?: number
  totalAmount?: number
  fromUserId?: string
  toUserId?: string
  fromUserName?: string
  toUserName?: string
  [key: string]: any // Allow additional fields
}

export interface ResolutionNotification {
  id: string
  userId: string
  entityType: ResolutionEntityType
  entityId: string
  status: ResolutionStatus
  payload: ResolutionNotificationPayload | null
  createdAt: string | Date
  seenAt: string | Date | null
}

export interface ResolutionNotificationsResponse {
  ok: boolean
  items: ResolutionNotification[]
  error?: string
}

export interface AcknowledgeResolutionsRequest {
  ids: string[]
}

export interface AcknowledgeResolutionsResponse {
  ok: boolean
  error?: string
}
