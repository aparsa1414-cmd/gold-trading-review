// این فایل فقط برای server-side استفاده می‌شود
// برای client-side از تابع محلی در کامپوننت استفاده کنید

import { enqueueText } from './sms-service'
import { generateSmsMessage, validateTemplateVariables } from './sms-templates'

interface RequestNotificationData {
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
  transactionId?: string
  reason?: string
}

export async function sendRequestNotification(data: RequestNotificationData) {
  try {
    const {
      requestType,
      action,
      userName,
      amount,
      currency,
      productName,
      productAmount,
      side,
      transactionId,
      reason
    } = data

    let templateId: string
    let variables: Record<string, string | number> = {
      name: userName,
      amount: amount.toLocaleString('fa-IR')
    }

    // تعیین پترن بر اساس نوع درخواست و عمل
    switch (requestType) {
      case 'DEPOSIT':
        if (action === 'approve') {
          templateId = 'DEPOSIT_APPROVED'
          variables.transaction_id = transactionId || 'نامشخص'
        } else {
          templateId = 'DEPOSIT_REJECTED'
          variables.reason = reason || 'نامشخص'
        }
        break

      case 'WITHDRAWAL':
        if (action === 'approve') {
          templateId = 'WITHDRAWAL_APPROVED'
          variables.transaction_id = transactionId || 'نامشخص'
        } else {
          templateId = 'WITHDRAWAL_REJECTED'
          variables.reason = reason || 'نامشخص'
        }
        break

      case 'TRANSFER':
        templateId = 'TRANSFER_APPROVED'
        variables.transaction_id = transactionId || 'نامشخص'
        variables.recipient = 'کاربر دیگر'
        break

      case 'TRADE':
        if (action === 'approve') {
          templateId =
            side === 'BUY' ? 'TRADE_BUY_EXECUTED' : 'TRADE_SELL_EXECUTED'
          variables.quantity = productAmount || amount
          variables.price = '0' // باید از API قیمت دریافت شود
          variables.total_amount = '0' // باید محاسبه شود
          variables.trade_id = transactionId || 'نامشخص'
        } else {
          templateId = 'TRADE_REJECTED'
          variables.trade_type = side === 'BUY' ? 'خرید' : 'فروش'
          variables.quantity = productAmount || amount
          variables.reason = reason || 'نامشخص'
        }
        break

      default:
        throw new Error(`Unknown request type: ${requestType}`)
    }

    // بررسی وجود متغیرهای لازم
    if (!validateTemplateVariables(templateId, variables)) {
      console.error(`Missing required variables for template ${templateId}`)
      return
    }

    // تولید پیام از پترن
    const message = generateSmsMessage(templateId, variables)

    // ارسال پیامک
    await enqueueText(data.userPhone, message)
    console.log(`SMS sent to ${data.userPhone}: ${message}`)
  } catch (error) {
    console.error('Error sending request notification SMS:', error)
    // در صورت خطا، لاگ می‌کنیم ولی عملیات اصلی متوقف نمی‌شود
  }
}

// تابع کمکی برای تولید پیام‌های مختلف
export function generateRequestMessage(data: RequestNotificationData): string {
  try {
    const {
      requestType,
      action,
      userName,
      amount,
      currency,
      productName,
      productAmount,
      side,
      transactionId,
      reason
    } = data

    let templateId: string
    let variables: Record<string, string | number> = {
      name: userName,
      amount: amount.toLocaleString('fa-IR')
    }

    // تعیین پترن بر اساس نوع درخواست و عمل
    switch (requestType) {
      case 'DEPOSIT':
        if (action === 'approve') {
          templateId = 'DEPOSIT_APPROVED'
          variables.transaction_id = transactionId || 'نامشخص'
        } else {
          templateId = 'DEPOSIT_REJECTED'
          variables.reason = reason || 'نامشخص'
        }
        break

      case 'WITHDRAWAL':
        if (action === 'approve') {
          templateId = 'WITHDRAWAL_APPROVED'
          variables.transaction_id = transactionId || 'نامشخص'
        } else {
          templateId = 'WITHDRAWAL_REJECTED'
          variables.reason = reason || 'نامشخص'
        }
        break

      case 'TRANSFER':
        templateId = 'TRANSFER_APPROVED'
        variables.transaction_id = transactionId || 'نامشخص'
        variables.recipient = 'کاربر دیگر'
        break

      case 'TRADE':
        if (action === 'approve') {
          templateId =
            side === 'BUY' ? 'TRADE_BUY_EXECUTED' : 'TRADE_SELL_EXECUTED'
          variables.quantity = productAmount || amount
          variables.price = '0' // باید از API قیمت دریافت شود
          variables.total_amount = '0' // باید محاسبه شود
          variables.trade_id = transactionId || 'نامشخص'
        } else {
          templateId = 'TRADE_REJECTED'
          variables.trade_type = side === 'BUY' ? 'خرید' : 'فروش'
          variables.quantity = productAmount || amount
          variables.reason = reason || 'نامشخص'
        }
        break

      default:
        throw new Error(`Unknown request type: ${requestType}`)
    }

    // بررسی وجود متغیرهای لازم
    if (!validateTemplateVariables(templateId, variables)) {
      throw new Error(`Missing required variables for template ${templateId}`)
    }

    // تولید پیام از پترن
    return generateSmsMessage(templateId, variables)
  } catch (error) {
    console.error('Error generating request message:', error)
    // بازگشت به پیام قدیمی در صورت خطا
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
}
