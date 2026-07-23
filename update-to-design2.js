// Script to update to design2 with segmented buttons
const { PrismaClient } = require('@prisma/client')

const prisma = new PrismaClient()

async function updateToDesign2() {
  console.log('🎨 Updating to design2 with segmented buttons...\n')

  try {
    // Update default
    await prisma.$executeRawUnsafe(`
      ALTER TABLE site_settings 
      ALTER COLUMN "buyFormDesign" SET DEFAULT 'design2';
    `)
    console.log('✅ Default updated to design2\n')

    // Update existing records
    await prisma.$executeRawUnsafe(`
      UPDATE site_settings 
      SET "buyFormDesign" = 'design2';
    `)
    console.log('✅ Existing records updated to design2\n')

    console.log('✅ Design2 with Segmented Buttons is now active!')
    console.log('\n📋 Features:')
    console.log('  • Segmented Buttons (like the HTML example)')
    console.log('  • Full-width option cards')
    console.log('  • Price display below selection')
    console.log('  • All fields shown after selection')
    console.log('\nNext steps:')
    console.log('1. Clear cache: Remove-Item -Recurse -Force .next')
    console.log('2. Restart: npm run dev')
    console.log('3. Refresh: Ctrl+Shift+R')
  } catch (error) {
    console.error('❌ Error:', error.message)
  } finally {
    await prisma.$disconnect()
  }
}

updateToDesign2()
