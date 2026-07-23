// Script to set design2 as default
const { PrismaClient } = require('@prisma/client')

const prisma = new PrismaClient()

async function setDefaultDesign() {
  console.log('🎨 Setting design2 as default...\n')

  try {
    // Update column default
    await prisma.$executeRawUnsafe(`
      ALTER TABLE site_settings 
      ALTER COLUMN "buyFormDesign" SET DEFAULT 'design2';
    `)
    console.log('✅ Default value updated in database\n')

    // Update existing records to design2
    const result = await prisma.$executeRawUnsafe(`
      UPDATE site_settings 
      SET "buyFormDesign" = 'design2'
      WHERE "buyFormDesign" = 'design1' OR "buyFormDesign" IS NULL;
    `)
    console.log('✅ Existing records updated\n')

    // Verify
    const settings = await prisma.$queryRawUnsafe(`
      SELECT "buyFormDesign" FROM site_settings LIMIT 1;
    `)

    if (settings && settings.length > 0) {
      console.log('Current value:', settings[0].buyFormDesign)
    }

    console.log('\n✅ Design2 is now the default!')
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

setDefaultDesign()
