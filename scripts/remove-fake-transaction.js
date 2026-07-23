#!/usr/bin/env node

const { PrismaClient } = require('@prisma/client')

async function removeFakeTransaction() {
  console.log('🗑️  حذف تراکنش فیک...\n')

  const prisma = new PrismaClient({
    log: ['error', 'warn']
  })

  try {
    await prisma.$connect()
    console.log('✅ اتصال به دیتابیس برقرار شد\n')

    // پیدا کردن تراکنش فیک
    const fakeTransaction = await prisma.transaction.findFirst({
      where: {
        amount: -81360000,
        status: 'PENDING',
        type: 'TRADE'
      },
      include: {
        user: {
          select: { firstName: true, lastName: true, phone: true }
        }
      }
    })

    if (fakeTransaction) {
      console.log('🔍 تراکنش فیک پیدا شد:')
      console.log(`   ID: ${fakeTransaction.id}`)
      console.log(
        `   کاربر: ${fakeTransaction.user.firstName} ${fakeTransaction.user.lastName} (${fakeTransaction.user.phone})`
      )
      console.log(`   مبلغ: ${fakeTransaction.amount}`)
      console.log(`   نوع: ${fakeTransaction.type}`)
      console.log(`   وضعیت: ${fakeTransaction.status}`)
      console.log(`   تاریخ: ${fakeTransaction.createdAt}\n`)

      // حذف تراکنش فیک
      console.log('🗑️  در حال حذف تراکنش فیک...')
      await prisma.transaction.delete({
        where: { id: fakeTransaction.id }
      })
      console.log('✅ تراکنش فیک حذف شد\n')

      // بررسی مجدد
      console.log('🔍 بررسی مجدد...')
      const remainingFakeTransactions = await prisma.transaction.findMany({
        where: {
          amount: -81360000,
          status: 'PENDING'
        }
      })

      if (remainingFakeTransactions.length === 0) {
        console.log('✅ تمام تراکنش‌های فیک حذف شدند\n')
      } else {
        console.log(
          `⚠️  ${remainingFakeTransactions.length} تراکنش فیک باقی مانده\n`
        )
      }
    } else {
      console.log('❌ تراکنش فیک پیدا نشد\n')
    }

    // بررسی تمام تراکنش‌های مشکوک
    console.log('🔍 بررسی سایر تراکنش‌های مشکوک...')
    const suspiciousTransactions = await prisma.transaction.findMany({
      where: {
        OR: [
          { amount: { lt: -10000000 } }, // مبلغ منفی زیاد
          { amount: { gt: 100000000 } } // مبلغ خیلی زیاد
        ],
        status: 'PENDING'
      },
      include: {
        user: {
          select: { firstName: true, lastName: true, phone: true }
        }
      }
    })

    if (suspiciousTransactions.length > 0) {
      console.log(
        `⚠️  ${suspiciousTransactions.length} تراکنش مشکوک دیگر پیدا شد:`
      )
      suspiciousTransactions.forEach((tx, index) => {
        console.log(`   ${index + 1}. ID: ${tx.id}`)
        console.log(
          `      کاربر: ${tx.user.firstName} ${tx.user.lastName} (${tx.user.phone})`
        )
        console.log(`      مبلغ: ${tx.amount}`)
        console.log(`      نوع: ${tx.type}`)
        console.log(`      وضعیت: ${tx.status}`)
        console.log('')
      })
    } else {
      console.log('✅ تراکنش مشکوک دیگری پیدا نشد\n')
    }
  } catch (error) {
    console.error('❌ خطا در حذف تراکنش فیک:', error)
  } finally {
    await prisma.$disconnect()
  }
}

removeFakeTransaction()
