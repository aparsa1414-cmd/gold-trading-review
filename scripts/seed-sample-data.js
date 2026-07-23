const { PrismaClient } = require('@prisma/client')

const prisma = new PrismaClient()

async function seedSampleData() {
  console.log('🌱 Seeding sample data...')

  try {
    // Create sample products
    const products = [
      {
        symbol: 'GOLD18',
        name: 'طلای ۱۸ عیار',
        productType: 'GOLD18',
        unit: 'GRAM',
        isActive: true,
        pricingMode: 'FORMULA'
      },
      {
        symbol: 'COIN',
        name: 'سکه طلا',
        productType: 'COIN',
        unit: 'PIECE',
        isActive: true,
        pricingMode: 'FORMULA'
      },
      {
        symbol: 'MELTED',
        name: 'طلا آب‌شده',
        productType: 'MELTED',
        unit: 'GRAM',
        isActive: true,
        pricingMode: 'FORMULA'
      }
    ]

    for (const productData of products) {
      const existing = await prisma.product.findFirst({
        where: { symbol: productData.symbol }
      })

      if (!existing) {
        const product = await prisma.product.create({
          data: productData
        })
        console.log(`✅ Created product: ${product.name}`)

        // Create pricing configs for both BUY and SELL
        const pricingConfigs = [
          {
            productId: product.id,
            side: 'BUY',
            mode: 'FORMULA',
            available: true,
            active: true,
            rates: {
              BASE: 2500,
              MARGIN_PCT: 2,
              LABOR: 50,
              COMMISSION: 25,
              TAX: 0,
              DISCOUNT: 0
            },
            formula:
              'BASE + LABOR + COMMISSION + TAX - DISCOUNT + (BASE * MARGIN_PCT / 100)'
          },
          {
            productId: product.id,
            side: 'SELL',
            mode: 'FORMULA',
            available: true,
            active: true,
            rates: {
              BASE: 2500,
              MARGIN_PCT: 3,
              LABOR: 30,
              COMMISSION: 20,
              TAX: 0,
              DISCOUNT: 0
            },
            formula:
              'BASE + LABOR + COMMISSION + TAX - DISCOUNT + (BASE * MARGIN_PCT / 100)'
          }
        ]

        for (const configData of pricingConfigs) {
          await prisma.priceConfig.create({
            data: configData
          })
          console.log(
            `✅ Created pricing config for ${product.name} - ${configData.side}`
          )
        }
      } else {
        console.log(`ℹ️  Product already exists: ${existing.name}`)
      }
    }

    console.log('🎉 Sample data seeded successfully!')
  } catch (error) {
    console.error('❌ Error seeding data:', error)
  } finally {
    await prisma.$disconnect()
  }
}

seedSampleData()
