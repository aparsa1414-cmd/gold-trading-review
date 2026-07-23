import prisma from '@/lib/prisma'
import { enqueueText } from '@/lib/sms-service'
import { generateSmsMessage, validateTemplateVariables } from './sms-templates'

type EventType =
  | 'DEPOSIT_REQUESTED'
  | 'DEPOSIT_APPROVED'
  | 'DEPOSIT_REJECTED'
  | 'WITHDRAWAL_REQUESTED'
  | 'WITHDRAWAL_PROCESSED'
  | 'WITHDRAWAL_REJECTED'
  | 'TRANSFER_INITIATED'
  | 'TRANSFER_RECEIVED'
  | 'EMERGENCY'
  | 'SECURITY_ALERT'
  | 'PASSWORD_CHANGED'
  | 'ACCOUNT_LOCKED'
  | 'PROFILE_UPDATED'

// تنظیمات اعلان‌های خودکار - فقط اعلان‌های خاص غیرفعال هستند
const AUTO_NOTIFICATION_SETTINGS: Record<EventType, boolean> = {
  DEPOSIT_REQUESTED: true, // فعال - درخواست واریز
  DEPOSIT_APPROVED: true, // فعال - تایید واریز
  DEPOSIT_REJECTED: true, // فعال - رد واریز
  WITHDRAWAL_REQUESTED: true, // فعال - درخواست برداشت
  WITHDRAWAL_PROCESSED: true, // فعال - تایید برداشت
  WITHDRAWAL_REJECTED: true, // فعال - رد برداشت
  TRANSFER_INITIATED: true, // فعال - حواله ارسال شده
  TRANSFER_RECEIVED: true, // فعال - حواله دریافت شده
  EMERGENCY: true, // فعال - اعلان‌های اضطراری
  SECURITY_ALERT: true, // فعال - هشدارهای امنیتی
  PASSWORD_CHANGED: true, // فعال - تغییر رمز عبور
  ACCOUNT_LOCKED: true, // فعال - قفل شدن حساب
  PROFILE_UPDATED: true // فعال - تغییر اطلاعات
}

function shouldSend(pref: any, type: EventType) {
  // بررسی تنظیمات خودکار
  if (!AUTO_NOTIFICATION_SETTINGS[type]) {
    return false
  }

  if (type === 'EMERGENCY') return pref?.emergencyEnabled !== false
  const map: Record<EventType, keyof typeof pref> = {
    DEPOSIT_REQUESTED: 'depositRequested',
    DEPOSIT_APPROVED: 'depositApproved',
    DEPOSIT_REJECTED: 'depositRejected',
    WITHDRAWAL_REQUESTED: 'withdrawalRequested',
    WITHDRAWAL_PROCESSED: 'withdrawalProcessed',
    WITHDRAWAL_REJECTED: 'withdrawalRejected',
    TRANSFER_INITIATED: 'transferInitiated',
    TRANSFER_RECEIVED: 'transferReceived',
    EMERGENCY: 'emergencyEnabled',
    SECURITY_ALERT: 'securityAlerts',
    PASSWORD_CHANGED: 'passwordChanged',
    ACCOUNT_LOCKED: 'accountLocked',
    PROFILE_UPDATED: 'profileUpdated'
  }
  const key = map[type]
  return pref?.[key] !== false
}

export async function notifyUser(
  userId: string,
  type: EventType,
  message?: string,
  variables?: Record<string, string | number>
) {
  const [user, pref] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId } }),
    prisma.notificationPreference.findUnique({ where: { userId } })
  ])
  if (!user?.phone) return
  if (!shouldSend(pref, type)) return

  // basic min interval
  const minSec = pref?.minIntervalSec ?? 30
  const key = `notify:last:${userId}`
  try {
    const { getRedis } = await import('@/lib/redis')
    const redis = getRedis()
    const last = Number((await redis.get(key)) || 0)
    const now = Math.floor(Date.now() / 1000)
    if (now - last < minSec) return
    await redis.set(key, String(now), 'EX', minSec)
  } catch {
    /* if redis not available, skip rate limit */
  }

  let finalMessage = message

  // اگر پیام ارائه نشده، از پترن استفاده کن
  if (!finalMessage && variables) {
    try {
      const templateId = getTemplateIdForEventType(type)
      if (templateId && validateTemplateVariables(templateId, variables)) {
        finalMessage = generateSmsMessage(templateId, variables)
      }
    } catch (error) {
      console.error('Error generating message from template:', error)
    }
  }

  // اگر هنوز پیامی نداریم، پیام پیش‌فرض استفاده کن
  if (!finalMessage) {
    finalMessage = `همکار گرامی ${user.firstName || 'کاربر'}، ${getDefaultMessageForEventType(type)}`
  }

  await enqueueText(user.phone, finalMessage)
}

// تابع کمکی برای تعیین پترن بر اساس نوع رویداد
function getTemplateIdForEventType(type: EventType): string | null {
  const templateMap: Record<EventType, string | null> = {
    DEPOSIT_REQUESTED: 'DEPOSIT_REQUESTED',
    DEPOSIT_APPROVED: 'DEPOSIT_APPROVED',
    DEPOSIT_REJECTED: 'DEPOSIT_REJECTED',
    WITHDRAWAL_REQUESTED: 'WITHDRAWAL_REQUESTED',
    WITHDRAWAL_PROCESSED: 'WITHDRAWAL_APPROVED',
    WITHDRAWAL_REJECTED: 'WITHDRAWAL_REJECTED',
    TRANSFER_INITIATED: 'TRANSFER_INITIATED',
    TRANSFER_RECEIVED: 'TRANSFER_RECEIVED',
    EMERGENCY: 'GENERAL_ANNOUNCEMENT',
    SECURITY_ALERT: 'SECURITY_ALERT',
    PASSWORD_CHANGED: 'PASSWORD_CHANGED',
    ACCOUNT_LOCKED: 'ACCOUNT_LOCKED',
    PROFILE_UPDATED: 'PROFILE_UPDATED'
  }
  return templateMap[type]
}

// تابع کمکی برای پیام پیش‌فرض
function getDefaultMessageForEventType(type: EventType): string {
  const messageMap: Record<EventType, string> = {
    DEPOSIT_REQUESTED: 'درخواست واریز شما ثبت شد.',
    DEPOSIT_APPROVED: 'درخواست واریز شما تایید شد.',
    DEPOSIT_REJECTED: 'درخواست واریز شما رد شد.',
    WITHDRAWAL_REQUESTED: 'درخواست برداشت شما ثبت شد.',
    WITHDRAWAL_PROCESSED: 'درخواست برداشت شما تایید شد.',
    WITHDRAWAL_REJECTED: 'درخواست برداشت شما رد شد.',
    TRANSFER_INITIATED: 'حواله شما ارسال شد.',
    TRANSFER_RECEIVED: 'حواله دریافت شد.',
    EMERGENCY: 'اعلان اضطراری از سامانه.',
    SECURITY_ALERT: 'هشدار امنیتی شناسایی شد.',
    PASSWORD_CHANGED: 'رمز عبور شما تغییر کرد.',
    ACCOUNT_LOCKED: 'حساب شما قفل شد.',
    PROFILE_UPDATED: 'اطلاعات شما به‌روزرسانی شد.'
  }
  return messageMap[type] || 'اعلان از سامانه.'
}
