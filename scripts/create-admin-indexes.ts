/**
 * اسکریپت ایجاد ایندکس‌های بهینه برای پنل ادمین
 * این ایندکس‌ها سرعت query های ادمین را به طور قابل توجهی بهبود می‌دهند
 */

import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

const indexes = [
  // Index برای deposits با status PENDING
  {
    name: 'idx_deposits_status_user_pending',
    sql: `
      CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_deposits_status_user_pending 
      ON deposits(status, user_id) 
      WHERE status = 'PENDING';
    `,
    description: 'بهبود سرعت query های pending deposits'
  },

  // Index برای withdrawals با status PENDING
  {
    name: 'idx_withdrawals_status_user_pending',
    sql: `
      CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_withdrawals_status_user_pending 
      ON withdrawals(status, user_id) 
      WHERE status = 'PENDING';
    `,
    description: 'بهبود سرعت query های pending withdrawals'
  },

  // Index برای trades با status PENDING
  {
    name: 'idx_trades_status_user_pending',
    sql: `
      CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_trades_status_user_pending 
      ON trades(status, user_id) 
      WHERE status = 'PENDING';
    `,
    description: 'بهبود سرعت query های pending trades'
  },

  // Index برای deposits aggregate queries
  {
    name: 'idx_deposits_status_amount',
    sql: `
      CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_deposits_status_amount 
      ON deposits(status, amount);
    `,
    description: 'بهبود سرعت aggregate queries برای deposits'
  },

  // Index برای withdrawals aggregate queries
  {
    name: 'idx_withdrawals_status_amount',
    sql: `
      CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_withdrawals_status_amount 
      ON withdrawals(status, amount);
    `,
    description: 'بهبود سرعت aggregate queries برای withdrawals'
  },

  // Index برای balances groupBy queries
  {
    name: 'idx_balances_type_symbol',
    sql: `
      CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_balances_type_symbol 
      ON balances(type, symbol);
    `,
    description: 'بهبود سرعت groupBy queries برای inventory'
  },

  // Index برای users phone lookups
  {
    name: 'idx_users_phone_active',
    sql: `
      CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_phone_active 
      ON users(phone, is_active);
    `,
    description: 'بهبود سرعت lookups با phone و active status'
  },

  // Index برای transactions با type و status
  {
    name: 'idx_transactions_type_status',
    sql: `
      CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_transactions_type_status 
      ON transactions(type, status);
    `,
    description: 'بهبود سرعت query های transactions'
  }
]

async function createIndexes() {
  console.log('🚀 شروع ایجاد ایندکس‌های بهینه برای پنل ادمین...\n')

  const results = {
    success: [] as string[],
    failed: [] as Array<{ name: string; error: string }>,
    skipped: [] as string[]
  }

  for (const index of indexes) {
    try {
      console.log(`📊 ایجاد ایندکس: ${index.name}`)
      console.log(`   توضیحات: ${index.description}`)

      await prisma.$executeRawUnsafe(index.sql)

      results.success.push(index.name)
      console.log(`   ✅ موفق\n`)
    } catch (error: any) {
      // اگر ایندکس از قبل وجود داشته باشد، خطا می‌دهد
      if (
        error.message?.includes('already exists') ||
        error.message?.includes('duplicate')
      ) {
        results.skipped.push(index.name)
        console.log(`   ⏭️  از قبل وجود دارد\n`)
      } else {
        results.failed.push({ name: index.name, error: error.message })
        console.log(`   ❌ خطا: ${error.message}\n`)
      }
    }
  }

  console.log('\n📊 خلاصه نتایج:')
  console.log(`   ✅ موفق: ${results.success.length}`)
  console.log(`   ⏭️  رد شده (از قبل وجود دارد): ${results.skipped.length}`)
  console.log(`   ❌ ناموفق: ${results.failed.length}`)

  if (results.failed.length > 0) {
    console.log('\n❌ ایندکس‌های ناموفق:')
    results.failed.forEach(({ name, error }) => {
      console.log(`   - ${name}: ${error}`)
    })
  }

  if (results.success.length > 0 || results.skipped.length > 0) {
    console.log('\n✨ ایندکس‌ها با موفقیت ایجاد شدند!')
    console.log('   انتظار می‌رود که سرعت query های ادمین 30-50% بهبود یابد.')
  }

  await prisma.$disconnect()
}

// اجرای اسکریپت
createIndexes()
  .then(() => {
    console.log('\n✅ اسکریپت با موفقیت اجرا شد')
    process.exit(0)
  })
  .catch((error) => {
    console.error('\n❌ خطا در اجرای اسکریپت:', error)
    process.exit(1)
  })
