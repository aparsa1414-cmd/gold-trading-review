import { chromium, FullConfig } from '@playwright/test'

async function globalSetup(config: FullConfig) {
  console.log('Setting up test environment...')

  // Start the application
  const browser = await chromium.launch()
  const page = await browser.newPage()

  try {
    // Wait for the application to be ready
    await page.goto('http://localhost:3000')
    await page.waitForLoadState('networkidle')

    // Check if the application is running
    const title = await page.title()
    console.log(`Application title: ${title}`)

    // You can add additional setup here, such as:
    // - Creating test users
    // - Setting up test data
    // - Configuring test environment
  } catch (error) {
    console.error('Failed to setup test environment:', error)
    throw error
  } finally {
    await browser.close()
  }

  console.log('Test environment setup complete')
}

export default globalSetup
