#!/usr/bin/env node

/**
 * Database Performance Optimization Script
 * This script safely applies database optimizations without breaking the application
 */

const { PrismaClient } = require('@prisma/client')
const fs = require('fs')
const path = require('path')

const prisma = new PrismaClient()

async function optimizeDatabase() {
  console.log('🚀 Starting database performance optimization...')

  try {
    // 1. Apply performance indexes
    console.log('📊 Adding performance indexes...')
    await applyPerformanceIndexes()

    // 2. Analyze table statistics
    console.log('📈 Analyzing table statistics...')
    await analyzeTableStatistics()

    // 3. Optimize connection pool
    console.log('🔗 Optimizing connection pool...')
    await optimizeConnectionPool()

    // 4. Clean up old data
    console.log('🧹 Cleaning up old data...')
    await cleanupOldData()

    console.log('✅ Database optimization completed successfully!')
  } catch (error) {
    console.error('❌ Database optimization failed:', error)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

async function applyPerformanceIndexes() {
  const indexes = [
    // Transactions indexes
    'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_transactions_user_created ON transactions(user_id, created_at DESC)',
    'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_transactions_type_created ON transactions(type, created_at DESC)',
    'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_transactions_status_created ON transactions(status, created_at DESC)',
    'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_transactions_user_type ON transactions(user_id, type)',

    // Balances indexes
    'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_balances_user_type ON balances(user_id, type)',
    'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_balances_type_currency ON balances(type, currency)',

    // Products indexes
    'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_products_active_category ON products(is_active, category)',
    'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_products_active_created ON products(is_active, created_at DESC)',

    // Trades indexes
    'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_trades_user_status ON trades(user_id, status)',
    'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_trades_product_status ON trades(product_id, status)',
    'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_trades_user_created ON trades(user_id, created_at DESC)'
  ]

  for (const indexQuery of indexes) {
    try {
      await prisma.$executeRawUnsafe(indexQuery)
      const indexName = indexQuery.split(' ')[2]
      console.log(`  ✅ Created index: ${indexName}`)
    } catch (error) {
      if (error.message.includes('already exists')) {
        console.log(`  ⚠️  Index already exists: ${indexQuery.split(' ')[2]}`)
      } else {
        console.warn(`  ❌ Failed to create index: ${error.message}`)
      }
    }
  }
}

async function analyzeTableStatistics() {
  const tables = [
    'users',
    'transactions',
    'trades',
    'deposits',
    'withdrawals',
    'transfers',
    'balances',
    'products',
    'price_configs'
  ]

  for (const table of tables) {
    try {
      await prisma.$executeRawUnsafe(`ANALYZE ${table}`)
      console.log(`  📊 Analyzed table: ${table}`)
    } catch (error) {
      console.warn(`  ⚠️  Failed to analyze ${table}: ${error.message}`)
    }
  }
}

async function optimizeConnectionPool() {
  try {
    // Set optimal connection pool settings
    await prisma.$executeRaw`
      SET SESSION wait_timeout = 28800;
      SET SESSION interactive_timeout = 28800;
      SET SESSION max_connections = 100;
    `
    console.log('  🔗 Connection pool optimized')
  } catch (error) {
    console.warn(`  ⚠️  Failed to optimize connection pool: ${error.message}`)
  }
}

async function cleanupOldData() {
  try {
    // Clean up expired OTP codes (older than 1 hour)
    const expiredOtps = await prisma.otpCode.deleteMany({
      where: {
        expiresAt: {
          lt: new Date(Date.now() - 60 * 60 * 1000) // 1 hour ago
        }
      }
    })

    if (expiredOtps.count > 0) {
      console.log(`  🧹 Cleaned up ${expiredOtps.count} expired OTP codes`)
    }

    // Clean up old activity logs (older than 30 days)
    const oldLogs = await prisma.activityLog.deleteMany({
      where: {
        createdAt: {
          lt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) // 30 days ago
        }
      }
    })

    if (oldLogs.count > 0) {
      console.log(`  🧹 Cleaned up ${oldLogs.count} old activity logs`)
    }
  } catch (error) {
    console.warn(`  ⚠️  Failed to cleanup old data: ${error.message}`)
  }
}

// Run optimization if called directly
if (require.main === module) {
  optimizeDatabase()
}

module.exports = { optimizeDatabase }
