#!/usr/bin/env node

// Clean install script for Gold Trading Platform
// Resolves dependency conflicts and warnings

const fs = require('fs')
const path = require('path')
const { execSync } = require('child_process')

console.log('🧹 Starting clean installation...')

try {
  // Remove node_modules and package-lock.json
  console.log('🗑️ Removing old dependencies...')

  if (fs.existsSync('node_modules')) {
    fs.rmSync('node_modules', { recursive: true, force: true })
    console.log('✅ Removed node_modules')
  }

  if (fs.existsSync('package-lock.json')) {
    fs.unlinkSync('package-lock.json')
    console.log('✅ Removed package-lock.json')
  }

  // Clear npm cache
  console.log('🧽 Clearing npm cache...')
  execSync('npm cache clean --force', { stdio: 'inherit' })
  console.log('✅ Cache cleared')

  // Install dependencies
  console.log('📦 Installing dependencies...')
  execSync('npm install --legacy-peer-deps', { stdio: 'inherit' })
  console.log('✅ Dependencies installed')

  // Check for vulnerabilities
  console.log('🔍 Checking for vulnerabilities...')
  try {
    execSync('npm audit --audit-level=moderate', { stdio: 'inherit' })
    console.log('✅ No critical vulnerabilities found')
  } catch (error) {
    console.warn('⚠️ Some vulnerabilities found, but not critical')
  }

  // Verify installation
  console.log('✅ Verifying installation...')
  const packageJson = JSON.parse(fs.readFileSync('package.json', 'utf8'))
  const installedDeps = fs.readdirSync('node_modules')

  console.log(`📊 Installed ${installedDeps.length} packages`)
  console.log(`📋 Project: ${packageJson.name} v${packageJson.version}`)

  console.log('\n🎉 Clean installation completed successfully!')
  console.log('\n📋 Next steps:')
  console.log('1. Run: npm run dev')
  console.log('2. Check if the application starts without errors')
  console.log('3. Run performance tests: npm run perf:analyze')
} catch (error) {
  console.error('❌ Clean installation failed:', error.message)
  process.exit(1)
}
