 /**
  * Cleanup and notification for expired trade requests
  * 
  * هدف: مدیریت کامل چرخه پایان عمر معاملات منقضی
  * - اعلان یک‌باره انقضا به مشتری
  * - حذف خودکار پس از مدت retention
  * 
  * نکته مهم: وضعیت معامله تغییر نمی‌کند و PENDING می‌ماند
  * (منقضی بودن از طریق زمان و isExpired مشخص می‌شود)
  */
 
 import prisma from '@/lib/prisma'
 import { getRequestExpiryConfig } from '@/lib/request-expiry'
 import { broadcastToCustomer } from '@/lib/broadcasters/customer-events'
 
 export interface NotifyExpiredTradesResult {
   notified: number
   errors: number
 }
 
 export interface CleanupExpiredTradesResult {
   deleted: number
   skipped?: boolean
 }
 
 /**
  * اعلان معاملات منقضی که هنوز به مشتری اطلاع داده نشده‌اند
  * 
  * - فقط معاملات PENDING که از tradeExpiryMinutes گذشته‌اند
  * - فقط معاملاتی که expiryNotified !== true
  * - برای هر معامله: ResolutionNotification با status='EXPIRED' ایجاد می‌شود
  * - meta.expiryNotified = true ست می‌شود (بدون تغییر status)
  * - broadcastToCustomer برای رفرش داشبورد مشتری
  */
 export async function notifyExpiredTrades(): Promise<NotifyExpiredTradesResult> {
   const cfg = await getRequestExpiryConfig()
   const expiryThreshold = new Date(Date.now() - cfg.tradeExpiryMinutes * 60000)
 
   // پیدا کردن معاملات منقضی که هنوز اعلان نشده‌اند
   const expiredTrades = await prisma.trade.findMany({
     where: {
       status: 'PENDING',
       createdAt: {
         lt: expiryThreshold
       }
     },
     select: {
       id: true,
       userId: true,
       meta: true,
       createdAt: true
     }
   })
 
   // فیلتر کردن معاملاتی که هنوز اعلان نشده‌اند
   const tradesNeedingNotification = expiredTrades.filter((trade) => {
     const meta = trade.meta as Record<string, unknown> | null
     return meta?.expiryNotified !== true
   })
 
   let notified = 0
   let errors = 0
 
   for (const trade of tradesNeedingNotification) {
     try {
       await prisma.$transaction(async (tx) => {
         // ایجاد ResolutionNotification با status='EXPIRED'
         await tx.resolutionNotification.upsert({
           where: {
             entityType_entityId: {
               entityType: 'TRADE',
               entityId: trade.id
             }
           },
           create: {
             userId: trade.userId,
             entityType: 'TRADE',
             entityId: trade.id,
             status: 'EXPIRED',
             payload: {
               tradeId: trade.id,
               expiredAt: new Date().toISOString(),
               originalCreatedAt: trade.createdAt.toISOString()
             },
             seenAt: null
           },
           update: {
             status: 'EXPIRED',
             payload: {
               tradeId: trade.id,
               expiredAt: new Date().toISOString(),
               originalCreatedAt: trade.createdAt.toISOString()
             },
             seenAt: null
           }
         })
 
         // به‌روزرسانی meta.expiryNotified بدون تغییر status
         const currentMeta = (trade.meta as Record<string, unknown>) || {}
         await tx.trade.update({
           where: { id: trade.id },
           data: {
             meta: {
               ...currentMeta,
               expiryNotified: true,
               expiryNotifiedAt: new Date().toISOString()
             }
           }
         })
       })
 
       // اعلان به مشتری برای رفرش داشبورد
       broadcastToCustomer(trade.userId, {
         type: 'REQUEST_EXPIRED',
         requestId: trade.id,
         requestType: 'TRADE',
         timestamp: Date.now()
       })
 
       notified++
     } catch (error) {
       errors++
       console.error(
         `[notifyExpiredTrades] Error notifying trade ${trade.id}:`,
         error
       )
     }
   }
 
   if (notified > 0 || errors > 0) {
     console.log(
       `[notifyExpiredTrades] Notified ${notified} expired trades, ${errors} errors`
     )
   }
 
   return { notified, errors }
 }
 
 /**
  * حذف خودکار معاملات منقضی پس از مدت retention
  * 
  * - فقط اگر autoDelete === true
  * - retention با حداقل 1 ساعت کلمپ می‌شود (جلوگیری از race condition)
  * - cutoff = expiryMinutes + retentionHours
  * - فقط معاملات PENDING حذف می‌شوند (EXECUTED/REJECTED هرگز حذف نمی‌شوند)
  */
 export async function cleanupExpiredTrades(): Promise<CleanupExpiredTradesResult> {
   const cfg = await getRequestExpiryConfig()
 
   // اگر autoDelete غیرفعال باشد، هیچ کاری انجام نده
   if (!cfg.autoDelete) {
     return { deleted: 0, skipped: true }
   }
 
   // کلمپ کردن retention به حداقل 1 ساعت برای جلوگیری از race condition
   const retentionHours = Math.max(cfg.retentionHours, 1)
 
   // محاسبه cutoff: باید هم منقضی شده باشد و هم retention گذشته باشد
   const totalMinutes = cfg.tradeExpiryMinutes + retentionHours * 60
   const cutoff = new Date(Date.now() - totalMinutes * 60000)
 
   // حذف فقط معاملات PENDING که از cutoff گذشته‌اند
   const result = await prisma.trade.deleteMany({
     where: {
       status: 'PENDING',
       createdAt: {
         lt: cutoff
       }
     }
   })
 
   if (result.count > 0) {
     console.log(
       `[cleanupExpiredTrades] Deleted ${result.count} expired trades (older than ${totalMinutes} minutes)`
     )
   }
 
   return { deleted: result.count }
 }
 
 /**
  * اجرای کامل هر دو مرحله: اعلان + پاکسازی
  */
 export async function runExpiredTradesCleanup() {
   const notifyResult = await notifyExpiredTrades()
   const cleanupResult = await cleanupExpiredTrades()
 
   return {
     notify: notifyResult,
     cleanup: cleanupResult,
     timestamp: new Date().toISOString()
   }
 }
