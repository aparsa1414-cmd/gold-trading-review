/**
 * Script to manually run expired trades cleanup
 * 
 * Usage: node scripts/cleanup-expired-requests.js
 * 
 * Can be run manually or via PM2 cron_restart
 */

const { PrismaClient } = require('@prisma/client')

const prisma = new PrismaClient()

async function getRequestExpiryConfig() {
  const settings = await prisma.siteSettings.findFirst()
  
  if (!settings) {
    console.warn('⚠️  No settings found, using defaults')
    return {
      tradeExpiryMinutes: 5,
      autoDelete: true,
      retentionHours: 24
    }
  }
  
  return {
    tradeExpiryMinutes: Math.max(1, settings.tradeRequestExpiryMinutes ?? 5),
    autoDelete: settings.autoDeleteExpiredRequests ?? true,
    retentionHours: Math.max(1, settings.expiredRequestRetentionHours ?? 24)
  }
}

async function notifyExpiredTrades() {
  const cfg = await getRequestExpiryConfig()
  const expiryThreshold = new Date(Date.now() - cfg.tradeExpiryMinutes * 60000)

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

  const tradesNeedingNotification = expiredTrades.filter((trade) => {
    const meta = trade.meta
    return !meta || meta.expiryNotified !== true
  })

  let notified = 0
  let errors = 0

  for (const trade of tradesNeedingNotification) {
    try {
      await prisma.$transaction(async (tx) => {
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

        const currentMeta = trade.meta || {}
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

      notified++
    } catch (error) {
      errors++
      console.error(`Error notifying trade ${trade.id}:`, error.message)
    }
  }

  console.log(`✅ Notified ${notified} expired trades, ${errors} errors`)
  return { notified, errors }
}

async function cleanupExpiredTrades() {
  const cfg = await getRequestExpiryConfig()

  if (!cfg.autoDelete) {
    console.log('⏭️  Auto-delete is disabled, skipping cleanup')
    return { deleted: 0, skipped: true }
  }

  const retentionHours = Math.max(cfg.retentionHours, 1)
  const totalMinutes = cfg.tradeExpiryMinutes + retentionHours * 60
  const cutoff = new Date(Date.now() - totalMinutes * 60000)

  const result = await prisma.trade.deleteMany({
    where: {
      status: 'PENDING',
      createdAt: {
        lt: cutoff
      }
    }
  })

  console.log(`🗑️  Deleted ${result.count} expired trades (older than ${totalMinutes} minutes)`)
  return { deleted: result.count }
}

async function main() {
  console.log('🔄 Starting expired trades cleanup...')
  console.log('⏰', new Date().toISOString())

  try {
    const notifyResult = await notifyExpiredTrades()
    const cleanupResult = await cleanupExpiredTrades()

    console.log('\n📊 Summary:')
    console.log(`  - Notified: ${notifyResult.notified}`)
    console.log(`  - Errors: ${notifyResult.errors}`)
    console.log(`  - Deleted: ${cleanupResult.deleted}`)
    if (cleanupResult.skipped) {
      console.log(`  - Auto-delete: disabled`)
    }
    console.log('\n✅ Cleanup completed successfully')
  } catch (error) {
    console.error('❌ Cleanup failed:', error)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

main()
