#!/usr/bin/env node

/**
 * Script to remove DEV_BYPASS_AUTH from production environment
 * This ensures authentication is properly enforced in production
 */

const fs = require('fs')
const path = require('path')

console.log('🔧 Removing DEV_BYPASS_AUTH from production...')

// Files to check and update
const filesToCheck = [
  'lib/authz.ts',
  'app/api/dashboard/route.ts',
  'app/api/deposits/route.ts',
  'app/api/realtime/user/route.ts'
]

let totalChanges = 0

filesToCheck.forEach((filePath) => {
  const fullPath = path.join(__dirname, '..', filePath)

  if (!fs.existsSync(fullPath)) {
    console.log(`⚠️  File not found: ${filePath}`)
    return
  }

  let content = fs.readFileSync(fullPath, 'utf8')
  let changes = 0

  // Replace the problematic condition
  const oldPattern =
    /process\.env\.NODE_ENV === 'development' \|\| process\.env\.DEV_BYPASS_AUTH === 'true'/g
  const newPattern =
    "process.env.NODE_ENV === 'development' && process.env.DEV_BYPASS_AUTH === 'true'"

  if (
    content.includes(
      "process.env.NODE_ENV === 'development' || process.env.DEV_BYPASS_AUTH === 'true'"
    )
  ) {
    content = content.replace(oldPattern, newPattern)
    changes++
  }

  if (changes > 0) {
    fs.writeFileSync(fullPath, content)
    console.log(`✅ Updated ${filePath} (${changes} changes)`)
    totalChanges += changes
  } else {
    console.log(`✅ ${filePath} already correct`)
  }
})

console.log(`\n🎉 Completed! Total changes: ${totalChanges}`)

if (totalChanges > 0) {
  console.log('\n📝 Next steps:')
  console.log('1. Set NODE_ENV=production in your environment')
  console.log('2. Remove or set DEV_BYPASS_AUTH=false')
  console.log('3. Restart your application')
  console.log('4. Test authentication is working properly')
} else {
  console.log('\n✅ All files are already properly configured for production!')
}
