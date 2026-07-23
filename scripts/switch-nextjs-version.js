#!/usr/bin/env node

// Script to switch between stable and canary Next.js versions
// Usage: node scripts/switch-nextjs-version.js [stable|canary]

const fs = require('fs')
const path = require('path')
const { execSync } = require('child_process')

const version = process.argv[2] || 'stable'

if (!['stable', 'canary'].includes(version)) {
  console.error('❌ Invalid version. Use "stable" or "canary"')
  process.exit(1)
}

const projectRoot = process.cwd()
const stableConfig = path.join(projectRoot, 'next.config.mjs')
const canaryConfig = path.join(projectRoot, 'next.config.canary.mjs')
const backupConfig = path.join(projectRoot, 'next.config.backup.mjs')

console.log(`🔄 Switching to Next.js ${version} configuration...`)

try {
  // Backup current config
  if (fs.existsSync(stableConfig)) {
    fs.copyFileSync(stableConfig, backupConfig)
    console.log('📁 Current config backed up to next.config.backup.mjs')
  }

  if (version === 'canary') {
    // Switch to canary config
    if (fs.existsSync(canaryConfig)) {
      fs.copyFileSync(canaryConfig, stableConfig)
      console.log('✅ Switched to canary configuration')
      console.log('📦 Installing Next.js canary...')

      try {
        execSync('npm install next@canary', { stdio: 'inherit' })
        console.log('✅ Next.js canary installed successfully')
      } catch (error) {
        console.warn('⚠️ Failed to install Next.js canary:', error.message)
        console.log(
          '💡 You may need to install it manually: npm install next@canary'
        )
      }
    } else {
      console.error('❌ Canary config file not found')
      process.exit(1)
    }
  } else {
    // Switch to stable config (already done by removing experimental features)
    console.log('✅ Using stable configuration')
    console.log('📦 Installing Next.js stable...')

    try {
      execSync('npm install next@latest', { stdio: 'inherit' })
      console.log('✅ Next.js stable installed successfully')
    } catch (error) {
      console.warn('⚠️ Failed to install Next.js stable:', error.message)
    }
  }

  console.log(`\n🎉 Successfully switched to ${version} configuration!`)
  console.log('\n📋 Next steps:')
  console.log('1. Run: npm run dev')
  console.log('2. Check if the application starts without errors')
  console.log('3. Run performance tests: npm run perf:analyze')

  if (version === 'canary') {
    console.log('\n🚀 Canary features enabled:')
    console.log('- Partial Pre-rendering (PPR)')
    console.log('- React Compiler')
    console.log('- Turbo mode')
    console.log('- Advanced optimizations')
  } else {
    console.log('\n⚡ Stable features enabled:')
    console.log('- Code splitting')
    console.log('- Image optimization')
    console.log('- Bundle optimization')
    console.log('- Performance monitoring')
  }
} catch (error) {
  console.error('❌ Error switching configuration:', error.message)
  process.exit(1)
}
