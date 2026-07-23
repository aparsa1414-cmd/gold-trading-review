const { execSync } = require('child_process')
const path = require('path')

console.log('🔧 Generating Prisma client...')

try {
  // Change to the project directory
  process.chdir(path.join(__dirname, '..'))

  // Run prisma generate
  execSync('npx prisma generate', {
    stdio: 'inherit',
    cwd: path.join(__dirname, '..')
  })

  console.log('✅ Prisma client generated successfully!')
} catch (error) {
  console.error('❌ Error generating Prisma client:', error.message)

  // Try alternative approach
  try {
    console.log('🔄 Trying alternative approach...')
    execSync('node node_modules/prisma/build/index.js generate', {
      stdio: 'inherit',
      cwd: path.join(__dirname, '..')
    })
    console.log(
      '✅ Prisma client generated successfully with alternative method!'
    )
  } catch (altError) {
    console.error('❌ Alternative method also failed:', altError.message)
    process.exit(1)
  }
}
