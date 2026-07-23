#!/usr/bin/env node

const { PrismaClient } = require('@prisma/client')

async function preventFakeTransactions() {
  console.log('ðŸ›¡ï¸  Ø±Ø§Ù‡â€ŒØ§Ù†Ø¯Ø§Ø²ÛŒ Ù…Ø­Ø§ÙØ¸Øª Ø§Ø² ØªØ±Ø§Ú©Ù†Ø´â€ŒÙ‡Ø§ÛŒ ÙÛŒÚ©...\n')

  const prisma = new PrismaClient({
    log: ['error', 'warn']
  })

  try {
    await prisma.$connect()
    console.log('âœ… Ø§ØªØµØ§Ù„ Ø¨Ù‡ Ø¯ÛŒØªØ§Ø¨ÛŒØ³ Ø¨Ø±Ù‚Ø±Ø§Ø± Ø´Ø¯\n')

    // 1. Ø­Ø°Ù ØªÙ…Ø§Ù… ØªØ±Ø§Ú©Ù†Ø´â€ŒÙ‡Ø§ÛŒ Ù…Ø´Ú©ÙˆÚ©
    console.log('1ï¸âƒ£ Ø­Ø°Ù ØªØ±Ø§Ú©Ù†Ø´â€ŒÙ‡Ø§ÛŒ Ù…Ø´Ú©ÙˆÚ©...')

    const suspiciousTransactions = await prisma.transaction.findMany({
      where: {
        OR: [
          { amount: { lt: -1000000 } }, // Ù…Ø¨Ù„Øº Ù…Ù†ÙÛŒ Ø²ÛŒØ§Ø¯
          { amount: { gt: 100000000 } }, // Ù…Ø¨Ù„Øº Ø®ÛŒÙ„ÛŒ Ø²ÛŒØ§Ø¯
          { amount: 0 } // Ù…Ø¨Ù„Øº ØµÙØ±
        ],
        status: 'PENDING'
      }
    })

    if (suspiciousTransactions.length > 0) {
      console.log(`ðŸ—‘ï¸  ${suspiciousTransactions.length} ØªØ±Ø§Ú©Ù†Ø´ Ù…Ø´Ú©ÙˆÚ© Ù¾ÛŒØ¯Ø§ Ø´Ø¯`)

      for (const tx of suspiciousTransactions) {
        await prisma.transaction.delete({
          where: { id: tx.id }
        })
        console.log(`   âœ… Ø­Ø°Ù Ø´Ø¯: ${tx.id} (Ù…Ø¨Ù„Øº: ${tx.amount})`)
      }
      console.log('âœ… ØªÙ…Ø§Ù… ØªØ±Ø§Ú©Ù†Ø´â€ŒÙ‡Ø§ÛŒ Ù…Ø´Ú©ÙˆÚ© Ø­Ø°Ù Ø´Ø¯Ù†Ø¯\n')
    } else {
      console.log('âœ… ØªØ±Ø§Ú©Ù†Ø´ Ù…Ø´Ú©ÙˆÚ©ÛŒ Ù¾ÛŒØ¯Ø§ Ù†Ø´Ø¯\n')
    }

    // 2. Ø¨Ø±Ø±Ø³ÛŒ Ùˆ Ø­Ø°Ù Ù…Ø¹Ø§Ù…Ù„Ø§Øª Ù…Ø´Ú©ÙˆÚ©
    console.log('2ï¸âƒ£ Ø¨Ø±Ø±Ø³ÛŒ Ù…Ø¹Ø§Ù…Ù„Ø§Øª Ù…Ø´Ú©ÙˆÚ©...')

    const suspiciousTrades = await prisma.trade.findMany({
      where: {
        OR: [
          { quantity: { lt: 0 } }, // Ù…Ù‚Ø¯Ø§Ø± Ù…Ù†ÙÛŒ
          { quantity: { gt: 1000000 } }, // Ù…Ù‚Ø¯Ø§Ø± Ø®ÛŒÙ„ÛŒ Ø²ÛŒØ§Ø¯
          { price: { lt: 0 } }, // Ù‚ÛŒÙ…Øª Ù…Ù†ÙÛŒ
          { price: { gt: 100000000 } } // Ù‚ÛŒÙ…Øª Ø®ÛŒÙ„ÛŒ Ø²ÛŒØ§Ø¯
        ],
        status: 'PENDING'
      }
    })

    if (suspiciousTrades.length > 0) {
      console.log(`ðŸ—‘ï¸  ${suspiciousTrades.length} Ù…Ø¹Ø§Ù…Ù„Ù‡ Ù…Ø´Ú©ÙˆÚ© Ù¾ÛŒØ¯Ø§ Ø´Ø¯`)

      for (const trade of suspiciousTrades) {
        await prisma.trade.delete({
          where: { id: trade.id }
        })
        console.log(
          `   âœ… Ø­Ø°Ù Ø´Ø¯: ${trade.id} (Ù…Ù‚Ø¯Ø§Ø±: ${trade.quantity}, Ù‚ÛŒÙ…Øª: ${trade.price})`
        )
      }
      console.log('âœ… ØªÙ…Ø§Ù… Ù…Ø¹Ø§Ù…Ù„Ø§Øª Ù…Ø´Ú©ÙˆÚ© Ø­Ø°Ù Ø´Ø¯Ù†Ø¯\n')
    } else {
      console.log('âœ… Ù…Ø¹Ø§Ù…Ù„Ù‡ Ù…Ø´Ú©ÙˆÚ©ÛŒ Ù¾ÛŒØ¯Ø§ Ù†Ø´Ø¯\n')
    }

    // 3. Ø¨Ø±Ø±Ø³ÛŒ Ú©Ø§Ø±Ø¨Ø± Admin User
    console.log('3ï¸âƒ£ Ø¨Ø±Ø±Ø³ÛŒ Ú©Ø§Ø±Ø¨Ø± Admin User...')

    const adminUser = await prisma.user.findFirst({
      where: {
        OR: [
          { phone: 'PHONE_PLACEHOLDER' },
          { firstName: 'Admin' },
          { lastName: 'User' }
        ]
      },
      include: {
        trades: { where: { status: 'PENDING' } },
        transactions: { where: { status: 'PENDING' } }
      }
    })

    if (adminUser) {
      console.log(
        `ðŸ‘¤ Ú©Ø§Ø±Ø¨Ø± Admin User: ${adminUser.firstName} ${adminUser.lastName}`
      )
      console.log(`   Ù…Ø¹Ø§Ù…Ù„Ø§Øª Ø¯Ø± Ø§Ù†ØªØ¸Ø§Ø±: ${adminUser.trades.length}`)
      console.log(`   ØªØ±Ø§Ú©Ù†Ø´â€ŒÙ‡Ø§ÛŒ Ø¯Ø± Ø§Ù†ØªØ¸Ø§Ø±: ${adminUser.transactions.length}`)

      // Ø­Ø°Ù Ù…Ø¹Ø§Ù…Ù„Ø§Øª Ùˆ ØªØ±Ø§Ú©Ù†Ø´â€ŒÙ‡Ø§ÛŒ Ø¯Ø± Ø§Ù†ØªØ¸Ø§Ø± Ú©Ø§Ø±Ø¨Ø± Ø§Ø¯Ù…ÛŒÙ†
      if (adminUser.trades.length > 0) {
        console.log('ðŸ—‘ï¸  Ø­Ø°Ù Ù…Ø¹Ø§Ù…Ù„Ø§Øª Ø¯Ø± Ø§Ù†ØªØ¸Ø§Ø± Ú©Ø§Ø±Ø¨Ø± Ø§Ø¯Ù…ÛŒÙ†...')
        for (const trade of adminUser.trades) {
          await prisma.trade.delete({ where: { id: trade.id } })
          console.log(`   âœ… Ù…Ø¹Ø§Ù…Ù„Ù‡ Ø­Ø°Ù Ø´Ø¯: ${trade.id}`)
        }
      }

      if (adminUser.transactions.length > 0) {
        console.log('ðŸ—‘ï¸  Ø­Ø°Ù ØªØ±Ø§Ú©Ù†Ø´â€ŒÙ‡Ø§ÛŒ Ø¯Ø± Ø§Ù†ØªØ¸Ø§Ø± Ú©Ø§Ø±Ø¨Ø± Ø§Ø¯Ù…ÛŒÙ†...')
        for (const tx of adminUser.transactions) {
          await prisma.transaction.delete({ where: { id: tx.id } })
          console.log(`   âœ… ØªØ±Ø§Ú©Ù†Ø´ Ø­Ø°Ù Ø´Ø¯: ${tx.id}`)
        }
      }

      console.log('âœ… ØªÙ…Ø§Ù… Ø¯Ø±Ø®ÙˆØ§Ø³Øªâ€ŒÙ‡Ø§ÛŒ Ø¯Ø± Ø§Ù†ØªØ¸Ø§Ø± Ú©Ø§Ø±Ø¨Ø± Ø§Ø¯Ù…ÛŒÙ† Ø­Ø°Ù Ø´Ø¯Ù†Ø¯\n')
    } else {
      console.log('âŒ Ú©Ø§Ø±Ø¨Ø± Admin User Ù¾ÛŒØ¯Ø§ Ù†Ø´Ø¯\n')
    }

    // 4. Ø¨Ø±Ø±Ø³ÛŒ Ù†Ù‡Ø§ÛŒÛŒ
    console.log('4ï¸âƒ£ Ø¨Ø±Ø±Ø³ÛŒ Ù†Ù‡Ø§ÛŒÛŒ...')

    const finalPendingTrades = await prisma.trade.count({
      where: { status: 'PENDING' }
    })

    const finalPendingTransactions = await prisma.transaction.count({
      where: { status: 'PENDING' }
    })

    console.log(`ðŸ“Š ÙˆØ¶Ø¹ÛŒØª Ù†Ù‡Ø§ÛŒÛŒ:`)
    console.log(`   Ù…Ø¹Ø§Ù…Ù„Ø§Øª Ø¯Ø± Ø§Ù†ØªØ¸Ø§Ø±: ${finalPendingTrades}`)
    console.log(`   ØªØ±Ø§Ú©Ù†Ø´â€ŒÙ‡Ø§ÛŒ Ø¯Ø± Ø§Ù†ØªØ¸Ø§Ø±: ${finalPendingTransactions}`)

    if (finalPendingTrades === 0 && finalPendingTransactions === 0) {
      console.log('âœ… ØªÙ…Ø§Ù… Ø¯Ø±Ø®ÙˆØ§Ø³Øªâ€ŒÙ‡Ø§ÛŒ Ù…Ø´Ú©ÙˆÚ© Ù¾Ø§Ú© Ø´Ø¯Ù†Ø¯\n')
    } else {
      console.log('âš ï¸  Ù‡Ù†ÙˆØ² Ø¯Ø±Ø®ÙˆØ§Ø³Øªâ€ŒÙ‡Ø§ÛŒÛŒ Ø¯Ø± Ø§Ù†ØªØ¸Ø§Ø± ÙˆØ¬ÙˆØ¯ Ø¯Ø§Ø±Ù†Ø¯\n')
    }
  } catch (error) {
    console.error('âŒ Ø®Ø·Ø§ Ø¯Ø± Ù…Ø­Ø§ÙØ¸Øª Ø§Ø² ØªØ±Ø§Ú©Ù†Ø´â€ŒÙ‡Ø§ÛŒ ÙÛŒÚ©:', error)
  } finally {
    await prisma.$disconnect()
  }
}

preventFakeTransactions()

