// Script to set design3 as default
const { PrismaClient } = require('@prisma/client')

const prisma = new PrismaClient()

async function setDesign3Default() {
  console.log('🎨 Setting design3 as default...\n')

  try {
    // Update column default
    await prisma.$executeRawUnsafe(`
      ALTER TABLE site_settings 
      ALTER COLUMN "buyFormDesign" SET DEFAULT 'design3';
    `)
    console.log('✅ Default value updated to design3\n')

    // Update existing records to design3
    const result = await prisma.$executeRawUnsafe(`
      UPDATE site_settings 
      SET "buyFormDesign" = 'design3';
    `)
    console.log('✅ Existing records updated to design3\n')

    // Verify
    const settings = await prisma.$queryRawUnsafe(`
      SELECT "buyFormDesign" FROM site_settings LIMIT 1;
    `)

    if (settings && settings.length > 0) {
      console.log('Current value:', settings[0].buyFormDesign)
    }

    console.log('\n✅ Design3 (Modern UI) is now the default!')
    console.log('\n📋 Features:')
    console.log('  • Segmented Buttons for Buy/Sell')
    console.log('  • Live Price Display Card')
    console.log('  • Product Carousel')
    console.log('  • Price Calculation (Gold + Fee + Total)')
    console.log('\nNext steps:')
    console.log('1. Clear cache: Remove-Item -Recurse -Force .next')
    console.log('2. Restart server: npm run dev')
    console.log('3. Refresh browser with Ctrl+Shift+R')
  } catch (error) {
    console.error('❌ Error:', error.message)
  } finally {
    await prisma.$disconnect()
  }
}

setDesign3Default()
