#!/usr/bin/env node

const fs = require('fs')
const path = require('path')

const cacheDir = path.join(__dirname, '..', '.next', 'cache')

console.log('🧹 Clearing webpack cache...')

if (fs.existsSync(cacheDir)) {
  try {
    fs.rmSync(cacheDir, { recursive: true, force: true })
    console.log('✅ Webpack cache cleared successfully')
  } catch (error) {
    console.error('❌ Error clearing cache:', error.message)
    process.exit(1)
  }
} else {
  console.log('ℹ️  No cache directory found')
}

console.log('🚀 You can now restart the development server')
