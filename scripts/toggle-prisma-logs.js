#!/usr/bin/env node

// Script to toggle Prisma query logging
const fs = require('fs')
const path = require('path')

const envPath = path.join(process.cwd(), '.env.local')

function togglePrismaLogs() {
  let envContent = ''

  // Read existing .env.local if it exists
  if (fs.existsSync(envPath)) {
    envContent = fs.readFileSync(envPath, 'utf8')
  }

  // Check current state
  const hasLogging = envContent.includes('PRISMA_LOG_QUERIES=true')

  if (hasLogging) {
    // Disable logging
    envContent = envContent.replace(
      'PRISMA_LOG_QUERIES=true',
      'PRISMA_LOG_QUERIES=false'
    )
    console.log('🔇 Prisma query logging disabled')
  } else {
    // Enable logging
    if (envContent.includes('PRISMA_LOG_QUERIES=false')) {
      envContent = envContent.replace(
        'PRISMA_LOG_QUERIES=false',
        'PRISMA_LOG_QUERIES=true'
      )
    } else {
      envContent += '\n# Prisma Logging\nPRISMA_LOG_QUERIES=true\n'
    }
    console.log('🔊 Prisma query logging enabled')
  }

  // Write back to file
  fs.writeFileSync(envPath, envContent)
  console.log('✅ Updated .env.local file')
  console.log(
    '🔄 Please restart your development server for changes to take effect'
  )
}

togglePrismaLogs()
