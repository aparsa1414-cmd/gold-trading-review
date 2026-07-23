// Client-side version of request notifications
// این فایل برای استفاده در کامپوننت‌های client-side است

export interface RequestNotificationData {
  requestId: string
  requestType: 'DEPOSIT' | 'WITHDRAWAL' | 'TRANSFER' | 'TRADE'
  action: 'approve' | 'reject'
  userPhone: string
  userName: string
  amount: number
  currency: string
  productName?: string
  productAmount?: number
  side?: 'BUY' | 'SELL'
}

// تابع کمکی برای تولید پیام‌های مختلف (client-side)
export function generateRequestMessage(data: RequestNotificationData): string {
  const {
    requestType,
    action,
    userName,
    amount,
    currency,
    productName,
    productAmount,
    side
  } = data

  let orderTitle = ''

  switch (requestType) {
    case 'DEPOSIT':
      orderTitle = `واریز ${amount.toLocaleString('fa-IR')} ${currency === 'IRR' ? 'تومان' : 'دلار'}`
      break
    case 'WITHDRAWAL':
      orderTitle = `برداشت ${amount.toLocaleString('fa-IR')} ${currency === 'IRR' ? 'تومان' : 'دلار'}`
      break
    case 'TRANSFER':
      orderTitle = `حواله ${amount.toLocaleString('fa-IR')} ${currency === 'IRR' ? 'تومان' : 'دلار'}`
      break
    case 'TRADE':
      const sideText = side === 'BUY' ? 'خرید' : 'فروش'
      const productText = productName || 'طلا'
      const amountText = productAmount
        ? `${productAmount} گرم`
        : `${amount} گرم`
      orderTitle = `${sideText} ${amountText} ${productText}`
      break
  }

  const actionText = action === 'approve' ? 'تایید شد' : 'رد شد'
  return `همکار گرامی ${userName} سفارش شما برای ${orderTitle} ${actionText}.`
}
