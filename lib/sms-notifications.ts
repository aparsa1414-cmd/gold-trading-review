// مدیریت پیامک‌های سیستم طلافروشی با استفاده از پترن‌ها

import { enqueueText } from './sms-service'
import {
  generateSmsMessage,
  validateTemplateVariables,
  formatUnit,
  formatProductName
} from './sms-templates'

// تابع برای ارسال پیامک ثبت درخواست واریز
export async function sendDepositRequestSms(
  userPhone: string,
  userName: string,
  amount: number,
  requestId: string
) {
  try {
    const templateId = 'DEPOSIT_REQUESTED'
    const variables = {
      name: userName,
      amount: amount.toLocaleString('fa-IR'),
      request_id: requestId
    }

    if (!validateTemplateVariables(templateId, variables)) {
      console.error(`Missing required variables for template ${templateId}`)
      return
    }

    const message = generateSmsMessage(templateId, variables)
    await enqueueText(userPhone, message)
    console.log(`Deposit request SMS sent to ${userPhone}`)
  } catch (error) {
    console.error('Error sending deposit request SMS:', error)
  }
}

// تابع برای ارسال پیامک تایید واریز
export async function sendDepositApprovedSms(
  userPhone: string,
  userName: string,
  amount: number,
  transactionId: string
) {
  try {
    const templateId = 'DEPOSIT_APPROVED'
    const variables = {
      name: userName,
      amount: amount.toLocaleString('fa-IR'),
      transaction_id: transactionId
    }

    if (!validateTemplateVariables(templateId, variables)) {
      console.error(`Missing required variables for template ${templateId}`)
      return
    }

    const message = generateSmsMessage(templateId, variables)
    await enqueueText(userPhone, message)
    console.log(`Deposit approved SMS sent to ${userPhone}`)
  } catch (error) {
    console.error('Error sending deposit approved SMS:', error)
  }
}

// تابع برای ارسال پیامک رد واریز
export async function sendDepositRejectedSms(
  userPhone: string,
  userName: string,
  amount: number,
  reason: string
) {
  try {
    const templateId = 'DEPOSIT_REJECTED'
    const variables = {
      name: userName,
      amount: amount.toLocaleString('fa-IR'),
      reason: reason
    }

    if (!validateTemplateVariables(templateId, variables)) {
      console.error(`Missing required variables for template ${templateId}`)
      return
    }

    const message = generateSmsMessage(templateId, variables)
    await enqueueText(userPhone, message)
    console.log(`Deposit rejected SMS sent to ${userPhone}`)
  } catch (error) {
    console.error('Error sending deposit rejected SMS:', error)
  }
}

// تابع برای ارسال پیامک ثبت درخواست برداشت
export async function sendWithdrawalRequestSms(
  userPhone: string,
  userName: string,
  amount: number,
  requestId: string
) {
  try {
    const templateId = 'WITHDRAWAL_REQUESTED'
    const variables = {
      name: userName,
      amount: amount.toLocaleString('fa-IR'),
      request_id: requestId
    }

    if (!validateTemplateVariables(templateId, variables)) {
      console.error(`Missing required variables for template ${templateId}`)
      return
    }

    const message = generateSmsMessage(templateId, variables)
    await enqueueText(userPhone, message)
    console.log(`Withdrawal request SMS sent to ${userPhone}`)
  } catch (error) {
    console.error('Error sending withdrawal request SMS:', error)
  }
}

// تابع برای ارسال پیامک تایید برداشت
export async function sendWithdrawalApprovedSms(
  userPhone: string,
  userName: string,
  amount: number,
  transactionId: string
) {
  try {
    const templateId = 'WITHDRAWAL_APPROVED'
    const variables = {
      name: userName,
      amount: amount.toLocaleString('fa-IR'),
      transaction_id: transactionId
    }

    if (!validateTemplateVariables(templateId, variables)) {
      console.error(`Missing required variables for template ${templateId}`)
      return
    }

    const message = generateSmsMessage(templateId, variables)
    await enqueueText(userPhone, message)
    console.log(`Withdrawal approved SMS sent to ${userPhone}`)
  } catch (error) {
    console.error('Error sending withdrawal approved SMS:', error)
  }
}

// تابع برای ارسال پیامک رد برداشت
export async function sendWithdrawalRejectedSms(
  userPhone: string,
  userName: string,
  amount: number,
  reason: string
) {
  try {
    const templateId = 'WITHDRAWAL_REJECTED'
    const variables = {
      name: userName,
      amount: amount.toLocaleString('fa-IR'),
      reason: reason
    }

    if (!validateTemplateVariables(templateId, variables)) {
      console.error(`Missing required variables for template ${templateId}`)
      return
    }

    const message = generateSmsMessage(templateId, variables)
    await enqueueText(userPhone, message)
    console.log(`Withdrawal rejected SMS sent to ${userPhone}`)
  } catch (error) {
    console.error('Error sending withdrawal rejected SMS:', error)
  }
}

// تابع برای ارسال پیامک حواله
export async function sendTransferSms(
  userPhone: string,
  userName: string,
  amount: number,
  recipient: string,
  transferId: string
) {
  try {
    const templateId = 'TRANSFER_INITIATED'
    const variables = {
      name: userName,
      amount: amount.toLocaleString('fa-IR'),
      recipient: recipient,
      transfer_id: transferId
    }

    if (!validateTemplateVariables(templateId, variables)) {
      console.error(`Missing required variables for template ${templateId}`)
      return
    }

    const message = generateSmsMessage(templateId, variables)
    await enqueueText(userPhone, message)
    console.log(`Transfer SMS sent to ${userPhone}`)
  } catch (error) {
    console.error('Error sending transfer SMS:', error)
  }
}

// تابع برای ارسال پیامک دریافت حواله
export async function sendTransferReceivedSms(
  userPhone: string,
  userName: string,
  amount: number,
  sender: string,
  transferId: string
) {
  try {
    const templateId = 'TRANSFER_RECEIVED'
    const variables = {
      name: userName,
      amount: amount.toLocaleString('fa-IR'),
      sender: sender,
      transfer_id: transferId
    }

    if (!validateTemplateVariables(templateId, variables)) {
      console.error(`Missing required variables for template ${templateId}`)
      return
    }

    const message = generateSmsMessage(templateId, variables)
    await enqueueText(userPhone, message)
    console.log(`Transfer received SMS sent to ${userPhone}`)
  } catch (error) {
    console.error('Error sending transfer received SMS:', error)
  }
}

// تابع برای ارسال پیامک ثبت درخواست خرید
export async function sendTradeBuyRequestSms(
  userPhone: string,
  quantity: number,
  unit: string,
  productName: string,
  price: number,
  totalAmount: number
) {
  try {
    const templateId = 'TRADE_BUY_REQUEST'
    const variables = {
      quantity: quantity,
      unit: formatUnit(unit),
      product_name: formatProductName(productName),
      price: price.toLocaleString('fa-IR'),
      total_amount: totalAmount.toLocaleString('fa-IR')
    }

    if (!validateTemplateVariables(templateId, variables)) {
      console.error(`Missing required variables for template ${templateId}`)
      return
    }

    const message = generateSmsMessage(templateId, variables)
    await enqueueText(userPhone, message)
    console.log(`Trade buy request SMS sent to ${userPhone}`)
  } catch (error) {
    console.error('Error sending trade buy request SMS:', error)
  }
}

// تابع برای ارسال پیامک ثبت درخواست فروش
export async function sendTradeSellRequestSms(
  userPhone: string,
  quantity: number,
  unit: string,
  productName: string,
  price: number,
  totalAmount: number
) {
  try {
    const templateId = 'TRADE_SELL_REQUEST'
    const variables = {
      quantity: quantity,
      unit: formatUnit(unit),
      product_name: formatProductName(productName),
      price: price.toLocaleString('fa-IR'),
      total_amount: totalAmount.toLocaleString('fa-IR')
    }

    if (!validateTemplateVariables(templateId, variables)) {
      console.error(`Missing required variables for template ${templateId}`)
      return
    }

    const message = generateSmsMessage(templateId, variables)
    await enqueueText(userPhone, message)
    console.log(`Trade sell request SMS sent to ${userPhone}`)
  } catch (error) {
    console.error('Error sending trade sell request SMS:', error)
  }
}

// تابع برای ارسال پیامک اجرای معامله خرید
export async function sendTradeBuyExecutedSms(
  userPhone: string,
  userName: string,
  quantity: number,
  unit: string,
  productName: string,
  price: number,
  totalAmount: number,
  tradeId: string
) {
  try {
    const templateId = 'TRADE_BUY_EXECUTED'
    const variables = {
      name: userName,
      quantity: quantity,
      unit: formatUnit(unit),
      product_name: formatProductName(productName),
      price: price.toLocaleString('fa-IR'),
      total_amount: totalAmount.toLocaleString('fa-IR'),
      trade_id: tradeId
    }

    if (!validateTemplateVariables(templateId, variables)) {
      console.error(`Missing required variables for template ${templateId}`)
      return
    }

    const message = generateSmsMessage(templateId, variables)
    await enqueueText(userPhone, message)
    console.log(`Trade buy executed SMS sent to ${userPhone}`)
  } catch (error) {
    console.error('Error sending trade buy executed SMS:', error)
  }
}

// تابع برای ارسال پیامک اجرای معامله فروش
export async function sendTradeSellExecutedSms(
  userPhone: string,
  userName: string,
  quantity: number,
  unit: string,
  productName: string,
  price: number,
  totalAmount: number,
  tradeId: string
) {
  try {
    const templateId = 'TRADE_SELL_EXECUTED'
    const variables = {
      name: userName,
      quantity: quantity,
      unit: formatUnit(unit),
      product_name: formatProductName(productName),
      price: price.toLocaleString('fa-IR'),
      total_amount: totalAmount.toLocaleString('fa-IR'),
      trade_id: tradeId
    }

    if (!validateTemplateVariables(templateId, variables)) {
      console.error(`Missing required variables for template ${templateId}`)
      return
    }

    const message = generateSmsMessage(templateId, variables)
    await enqueueText(userPhone, message)
    console.log(`Trade sell executed SMS sent to ${userPhone}`)
  } catch (error) {
    console.error('Error sending trade sell executed SMS:', error)
  }
}

// تابع برای ارسال پیامک رد معامله
export async function sendTradeRejectedSms(
  userPhone: string,
  userName: string,
  tradeType: string,
  quantity: number,
  unit: string,
  productName: string,
  reason: string
) {
  try {
    const templateId = 'TRADE_REJECTED'
    const variables = {
      name: userName,
      trade_type: tradeType,
      quantity: quantity,
      unit: formatUnit(unit),
      product_name: formatProductName(productName),
      reason: reason
    }

    if (!validateTemplateVariables(templateId, variables)) {
      console.error(`Missing required variables for template ${templateId}`)
      return
    }

    const message = generateSmsMessage(templateId, variables)
    await enqueueText(userPhone, message)
    console.log(`Trade rejected SMS sent to ${userPhone}`)
  } catch (error) {
    console.error('Error sending trade rejected SMS:', error)
  }
}

// تابع برای ارسال پیامک امنیتی
export async function sendSecurityAlertSms(
  userPhone: string,
  userName: string,
  ip: string,
  date: string,
  time: string
) {
  try {
    const templateId = 'SECURITY_ALERT'
    const variables = {
      name: userName,
      ip: ip,
      date: date,
      time: time
    }

    if (!validateTemplateVariables(templateId, variables)) {
      console.error(`Missing required variables for template ${templateId}`)
      return
    }

    const message = generateSmsMessage(templateId, variables)
    await enqueueText(userPhone, message)
    console.log(`Security alert SMS sent to ${userPhone}`)
  } catch (error) {
    console.error('Error sending security alert SMS:', error)
  }
}

// تابع برای ارسال پیامک تغییر رمز عبور
export async function sendPasswordChangedSms(
  userPhone: string,
  userName: string,
  date: string,
  time: string
) {
  try {
    const templateId = 'PASSWORD_CHANGED'
    const variables = {
      name: userName,
      date: date,
      time: time
    }

    if (!validateTemplateVariables(templateId, variables)) {
      console.error(`Missing required variables for template ${templateId}`)
      return
    }

    const message = generateSmsMessage(templateId, variables)
    await enqueueText(userPhone, message)
    console.log(`Password changed SMS sent to ${userPhone}`)
  } catch (error) {
    console.error('Error sending password changed SMS:', error)
  }
}

// تابع برای ارسال پیامک قفل شدن حساب
export async function sendAccountLockedSms(
  userPhone: string,
  userName: string,
  reason: string
) {
  try {
    const templateId = 'ACCOUNT_LOCKED'
    const variables = {
      name: userName,
      reason: reason
    }

    if (!validateTemplateVariables(templateId, variables)) {
      console.error(`Missing required variables for template ${templateId}`)
      return
    }

    const message = generateSmsMessage(templateId, variables)
    await enqueueText(userPhone, message)
    console.log(`Account locked SMS sent to ${userPhone}`)
  } catch (error) {
    console.error('Error sending account locked SMS:', error)
  }
}

// تابع برای ارسال پیامک تغییر قیمت
export async function sendPriceChangeSms(
  userPhone: string,
  userName: string,
  productName: string,
  newPrice: number,
  time: string
) {
  try {
    const templateId = 'PRICE_CHANGE'
    const variables = {
      name: userName,
      product_name: formatProductName(productName),
      new_price: newPrice.toLocaleString('fa-IR'),
      time: time
    }

    if (!validateTemplateVariables(templateId, variables)) {
      console.error(`Missing required variables for template ${templateId}`)
      return
    }

    const smsMessage = generateSmsMessage(templateId, variables)
    await enqueueText(userPhone, smsMessage)
    console.log(`Price change SMS sent to ${userPhone}`)
  } catch (error) {
    console.error('Error sending price change SMS:', error)
  }
}

// تابع برای ارسال پیامک عمومی
export async function sendGeneralAnnouncementSms(
  userPhone: string,
  userName: string,
  message: string
) {
  try {
    const templateId = 'GENERAL_ANNOUNCEMENT'
    const variables = {
      name: userName,
      message: message
    }

    if (!validateTemplateVariables(templateId, variables)) {
      console.error(`Missing required variables for template ${templateId}`)
      return
    }

    const smsMessage = generateSmsMessage(templateId, variables)
    await enqueueText(userPhone, smsMessage)
    console.log(`General announcement SMS sent to ${userPhone}`)
  } catch (error) {
    console.error('Error sending general announcement SMS:', error)
  }
}
