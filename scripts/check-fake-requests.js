#!/usr/bin/env node

const { PrismaClient } = require('@prisma/client')

async function checkFakeRequests() {
  console.log('ðŸ” Ø¨Ø±Ø±Ø³ÛŒ Ø¯Ø±Ø®ÙˆØ§Ø³Øªâ€ŒÙ‡Ø§ÛŒ ÙÛŒÚ© Ø¯Ø± Ø¯ÛŒØªØ§Ø¨ÛŒØ³...\n')

  const prisma = new PrismaClient({
    log: ['error', 'warn']
  })

  try {
    await prisma.$connect()
    console.log('âœ… Ø§ØªØµØ§Ù„ Ø¨Ù‡ Ø¯ÛŒØªØ§Ø¨ÛŒØ³ Ø¨Ø±Ù‚Ø±Ø§Ø± Ø´Ø¯\n')

    // Ø¨Ø±Ø±Ø³ÛŒ Ú©Ø§Ø±Ø¨Ø± Admin User
    console.log('1ï¸âƒ£ Ø¨Ø±Ø±Ø³ÛŒ Ú©Ø§Ø±Ø¨Ø± Admin User...')
    const adminUser = await prisma.user.findFirst({
      where: {
        OR: [
          { phone: 'PHONE_PLACEHOLDER' },
          { firstName: 'Admin' },
          { lastName: 'User' }
        ]
      },
      include: {
        trades: true,
        transactions: true,
        admin: true
      }
    })

    if (adminUser) {
      console.log('ðŸ‘¤ Ú©Ø§Ø±Ø¨Ø± Admin User Ù¾ÛŒØ¯Ø§ Ø´Ø¯:')
      console.log(`   ID: ${adminUser.id}`)
      console.log(`   Ù†Ø§Ù…: ${adminUser.firstName} ${adminUser.lastName}`)
      console.log(`   ØªÙ„ÙÙ†: ${adminUser.phone}`)
      console.log(`   Ø§Ø¯Ù…ÛŒÙ†: ${adminUser.admin ? 'Ø¨Ù„Ù‡' : 'Ø®ÛŒØ±'}`)
      console.log(`   ØªØ¹Ø¯Ø§Ø¯ Ù…Ø¹Ø§Ù…Ù„Ø§Øª: ${adminUser.trades.length}`)
      console.log(`   ØªØ¹Ø¯Ø§Ø¯ ØªØ±Ø§Ú©Ù†Ø´â€ŒÙ‡Ø§: ${adminUser.transactions.length}\n`)

      // Ø¨Ø±Ø±Ø³ÛŒ Ù…Ø¹Ø§Ù…Ù„Ø§Øª
      if (adminUser.trades.length > 0) {
        console.log('ðŸ“Š Ù…Ø¹Ø§Ù…Ù„Ø§Øª Ú©Ø§Ø±Ø¨Ø± Admin User:')
        adminUser.trades.forEach((trade, index) => {
          console.log(`   ${index + 1}. ID: ${trade.id}`)
          console.log(`      Ù†ÙˆØ¹: ${trade.side}`)
          console.log(`      Ù…Ù‚Ø¯Ø§Ø±: ${trade.quantity}`)
          console.log(`      Ù‚ÛŒÙ…Øª: ${trade.price}`)
          console.log(`      ÙˆØ¶Ø¹ÛŒØª: ${trade.status}`)
          console.log(`      ØªØ§Ø±ÛŒØ®: ${trade.createdAt}`)
          console.log('')
        })
      }

      // Ø¨Ø±Ø±Ø³ÛŒ ØªØ±Ø§Ú©Ù†Ø´â€ŒÙ‡Ø§
      if (adminUser.transactions.length > 0) {
        console.log('ðŸ’° ØªØ±Ø§Ú©Ù†Ø´â€ŒÙ‡Ø§ÛŒ Ú©Ø§Ø±Ø¨Ø± Admin User:')
        adminUser.transactions.forEach((tx, index) => {
          console.log(`   ${index + 1}. ID: ${tx.id}`)
          console.log(`      Ù†ÙˆØ¹: ${tx.type}`)
          console.log(`      Ù…Ø¨Ù„Øº: ${tx.amount}`)
          console.log(`      ÙˆØ¶Ø¹ÛŒØª: ${tx.status}`)
          console.log(`      ØªØ§Ø±ÛŒØ®: ${tx.createdAt}`)
          console.log('')
        })
      }
    } else {
      console.log('âŒ Ú©Ø§Ø±Ø¨Ø± Admin User Ù¾ÛŒØ¯Ø§ Ù†Ø´Ø¯\n')
    }

    // Ø¨Ø±Ø±Ø³ÛŒ ØªÙ…Ø§Ù… Ù…Ø¹Ø§Ù…Ù„Ø§Øª Ø¯Ø± Ø§Ù†ØªØ¸Ø§Ø±
    console.log('2ï¸âƒ£ Ø¨Ø±Ø±Ø³ÛŒ ØªÙ…Ø§Ù… Ù…Ø¹Ø§Ù…Ù„Ø§Øª Ø¯Ø± Ø§Ù†ØªØ¸Ø§Ø±...')
    const pendingTrades = await prisma.trade.findMany({
      where: { status: 'PENDING' },
      include: {
        user: {
          select: { id: true, firstName: true, lastName: true, phone: true }
        },
        product: {
          select: { id: true, name: true, symbol: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    })

    console.log(`ðŸ“ˆ ØªØ¹Ø¯Ø§Ø¯ Ù…Ø¹Ø§Ù…Ù„Ø§Øª Ø¯Ø± Ø§Ù†ØªØ¸Ø§Ø±: ${pendingTrades.length}\n`)

    if (pendingTrades.length > 0) {
      console.log('ðŸ“‹ Ù„ÛŒØ³Øª Ù…Ø¹Ø§Ù…Ù„Ø§Øª Ø¯Ø± Ø§Ù†ØªØ¸Ø§Ø±:')
      pendingTrades.forEach((trade, index) => {
        console.log(`   ${index + 1}. ID: ${trade.id}`)
        console.log(
          `      Ú©Ø§Ø±Ø¨Ø±: ${trade.user.firstName} ${trade.user.lastName} (${trade.user.phone})`
        )
        console.log(`      Ù…Ø­ØµÙˆÙ„: ${trade.product.name}`)
        console.log(`      Ù†ÙˆØ¹: ${trade.side}`)
        console.log(`      Ù…Ù‚Ø¯Ø§Ø±: ${trade.quantity}`)
        console.log(`      Ù‚ÛŒÙ…Øª: ${trade.price}`)
        console.log(`      ÙˆØ¶Ø¹ÛŒØª: ${trade.status}`)
        console.log(`      ØªØ§Ø±ÛŒØ®: ${trade.createdAt}`)
        console.log('')
      })
    }

    // Ø¨Ø±Ø±Ø³ÛŒ Ù…Ø¹Ø§Ù…Ù„Ø§Øª Ø¨Ø§ Ù…Ù‚Ø¯Ø§Ø± Ø¹Ø¬ÛŒØ¨
    console.log('3ï¸âƒ£ Ø¨Ø±Ø±Ø³ÛŒ Ù…Ø¹Ø§Ù…Ù„Ø§Øª Ø¨Ø§ Ù…Ù‚Ø¯Ø§Ø± Ø¹Ø¬ÛŒØ¨...')
    const suspiciousTrades = await prisma.trade.findMany({
      where: {
        OR: [
          { quantity: { gt: 1000000 } }, // Ø¨ÛŒØ´ØªØ± Ø§Ø² 1 Ù…ÛŒÙ„ÛŒÙˆÙ† Ú¯Ø±Ù…
          { price: { gt: 100000000 } }, // Ø¨ÛŒØ´ØªØ± Ø§Ø² 100 Ù…ÛŒÙ„ÛŒÙˆÙ† ØªÙˆÙ…Ø§Ù†
          { quantity: { lt: 0 } }, // Ù…Ù‚Ø¯Ø§Ø± Ù…Ù†ÙÛŒ
          { price: { lt: 0 } } // Ù‚ÛŒÙ…Øª Ù…Ù†ÙÛŒ
        ]
      },
      include: {
        user: {
          select: { id: true, firstName: true, lastName: true, phone: true }
        }
      }
    })

    if (suspiciousTrades.length > 0) {
      console.log(`âš ï¸  ${suspiciousTrades.length} Ù…Ø¹Ø§Ù…Ù„Ù‡ Ù…Ø´Ú©ÙˆÚ© Ù¾ÛŒØ¯Ø§ Ø´Ø¯:`)
      suspiciousTrades.forEach((trade, index) => {
        console.log(`   ${index + 1}. ID: ${trade.id}`)
        console.log(
          `      Ú©Ø§Ø±Ø¨Ø±: ${trade.user.firstName} ${trade.user.lastName} (${trade.user.phone})`
        )
        console.log(`      Ù…Ù‚Ø¯Ø§Ø±: ${trade.quantity} Ú¯Ø±Ù…`)
        console.log(`      Ù‚ÛŒÙ…Øª: ${trade.price} ØªÙˆÙ…Ø§Ù†`)
        console.log(`      ÙˆØ¶Ø¹ÛŒØª: ${trade.status}`)
        console.log(`      ØªØ§Ø±ÛŒØ®: ${trade.createdAt}`)
        console.log('')
      })
    } else {
      console.log('âœ… Ù…Ø¹Ø§Ù…Ù„Ù‡ Ù…Ø´Ú©ÙˆÚ©ÛŒ Ù¾ÛŒØ¯Ø§ Ù†Ø´Ø¯\n')
    }
  } catch (error) {
    console.error('âŒ Ø®Ø·Ø§ Ø¯Ø± Ø¨Ø±Ø±Ø³ÛŒ Ø¯ÛŒØªØ§Ø¨ÛŒØ³:', error)
  } finally {
    await prisma.$disconnect()
  }
}

checkFakeRequests()

