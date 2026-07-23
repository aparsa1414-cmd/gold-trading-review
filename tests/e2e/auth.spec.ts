import { test, expect } from '@playwright/test'

test.describe('Authentication Flow', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/auth/signin')
  })

  test('should display login form', async ({ page }) => {
    await expect(page.getByRole('heading', { name: /ÙˆØ±ÙˆØ¯/i })).toBeVisible()
    await expect(page.getByPlaceholder(/Ø§ÛŒÙ…ÛŒÙ„ ÛŒØ§ Ø´Ù…Ø§Ø±Ù‡ Ù…ÙˆØ¨Ø§ÛŒÙ„/i)).toBeVisible()
    await expect(page.getByPlaceholder(/Ø±Ù…Ø² Ø¹Ø¨ÙˆØ±/i)).toBeVisible()
    await expect(page.getByRole('button', { name: /ÙˆØ±ÙˆØ¯/i })).toBeVisible()
  })

  test('should show validation errors for empty fields', async ({ page }) => {
    await page.getByRole('button', { name: /ÙˆØ±ÙˆØ¯/i }).click()

    await expect(
      page.getByText(/Ø§ÛŒÙ…ÛŒÙ„ ÛŒØ§ Ø´Ù…Ø§Ø±Ù‡ Ù…ÙˆØ¨Ø§ÛŒÙ„ Ø§Ù„Ø²Ø§Ù…ÛŒ Ø§Ø³Øª/i)
    ).toBeVisible()
    await expect(page.getByText(/Ø±Ù…Ø² Ø¹Ø¨ÙˆØ± Ø§Ù„Ø²Ø§Ù…ÛŒ Ø§Ø³Øª/i)).toBeVisible()
  })

  test('should show error for invalid credentials', async ({ page }) => {
    await page
      .getByPlaceholder(/Ø§ÛŒÙ…ÛŒÙ„ ÛŒØ§ Ø´Ù…Ø§Ø±Ù‡ Ù…ÙˆØ¨Ø§ÛŒÙ„/i)
      .fill('invalid@example.com')
    await page.getByPlaceholder(/Ø±Ù…Ø² Ø¹Ø¨ÙˆØ±/i).fill('wrongpassword')
    await page.getByRole('button', { name: /ÙˆØ±ÙˆØ¯/i }).click()

    await expect(page.getByText(/Ø§Ø·Ù„Ø§Ø¹Ø§Øª ÙˆØ§Ø±Ø¯ Ø´Ø¯Ù‡ ØµØ­ÛŒØ­ Ù†ÛŒØ³Øª/i)).toBeVisible()
  })

  test('should login successfully with valid credentials', async ({ page }) => {
    // Mock successful login
    await page.route('**/api/auth/signin', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          user: {
            id: 'test-user-id',
            email: 'test@example.com',
            firstName: 'John',
            lastName: 'Doe'
          }
        })
      })
    })

    await page
      .getByPlaceholder(/Ø§ÛŒÙ…ÛŒÙ„ ÛŒØ§ Ø´Ù…Ø§Ø±Ù‡ Ù…ÙˆØ¨Ø§ÛŒÙ„/i)
      .fill('test@example.com')
    await page.getByPlaceholder(/Ø±Ù…Ø² Ø¹Ø¨ÙˆØ±/i).fill('password123')
    await page.getByRole('button', { name: /ÙˆØ±ÙˆØ¯/i }).click()

    // Should redirect to dashboard
    await expect(page).toHaveURL('/dashboard')
    await expect(page.getByText(/Ø®ÙˆØ´ Ø¢Ù…Ø¯ÛŒØ¯/i)).toBeVisible()
  })

  test('should navigate to registration page', async ({ page }) => {
    await page.getByText(/Ø«Ø¨Øª Ù†Ø§Ù…/i).click()
    await expect(page).toHaveURL('/auth/register')
  })

  test('should navigate to password recovery', async ({ page }) => {
    await page.getByText(/ÙØ±Ø§Ù…ÙˆØ´ÛŒ Ø±Ù…Ø² Ø¹Ø¨ÙˆØ±/i).click()
    await expect(page).toHaveURL('/auth/recover')
  })
})

test.describe('Registration Flow', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/auth/register')
  })

  test('should display registration form', async ({ page }) => {
    await expect(page.getByRole('heading', { name: /Ø«Ø¨Øª Ù†Ø§Ù…/i })).toBeVisible()
    await expect(page.getByPlaceholder(/Ù†Ø§Ù…/i)).toBeVisible()
    await expect(page.getByPlaceholder(/Ù†Ø§Ù… Ø®Ø§Ù†ÙˆØ§Ø¯Ú¯ÛŒ/i)).toBeVisible()
    await expect(page.getByPlaceholder(/Ø§ÛŒÙ…ÛŒÙ„/i)).toBeVisible()
    await expect(page.getByPlaceholder(/Ø´Ù…Ø§Ø±Ù‡ Ù…ÙˆØ¨Ø§ÛŒÙ„/i)).toBeVisible()
    await expect(page.getByPlaceholder(/Ø±Ù…Ø² Ø¹Ø¨ÙˆØ±/i)).toBeVisible()
    await expect(page.getByPlaceholder(/ØªÚ©Ø±Ø§Ø± Ø±Ù…Ø² Ø¹Ø¨ÙˆØ±/i)).toBeVisible()
  })

  test('should validate required fields', async ({ page }) => {
    await page.getByRole('button', { name: /Ø«Ø¨Øª Ù†Ø§Ù…/i }).click()

    await expect(page.getByText(/Ù†Ø§Ù… Ø§Ù„Ø²Ø§Ù…ÛŒ Ø§Ø³Øª/i)).toBeVisible()
    await expect(page.getByText(/Ù†Ø§Ù… Ø®Ø§Ù†ÙˆØ§Ø¯Ú¯ÛŒ Ø§Ù„Ø²Ø§Ù…ÛŒ Ø§Ø³Øª/i)).toBeVisible()
    await expect(page.getByText(/Ø§ÛŒÙ…ÛŒÙ„ Ø§Ù„Ø²Ø§Ù…ÛŒ Ø§Ø³Øª/i)).toBeVisible()
    await expect(page.getByText(/Ø´Ù…Ø§Ø±Ù‡ Ù…ÙˆØ¨Ø§ÛŒÙ„ Ø§Ù„Ø²Ø§Ù…ÛŒ Ø§Ø³Øª/i)).toBeVisible()
    await expect(page.getByText(/Ø±Ù…Ø² Ø¹Ø¨ÙˆØ± Ø§Ù„Ø²Ø§Ù…ÛŒ Ø§Ø³Øª/i)).toBeVisible()
  })

  test('should validate email format', async ({ page }) => {
    await page.getByPlaceholder(/Ø§ÛŒÙ…ÛŒÙ„/i).fill('invalid-email')
    await page.getByRole('button', { name: /Ø«Ø¨Øª Ù†Ø§Ù…/i }).click()

    await expect(page.getByText(/ÙØ±Ù…Øª Ø§ÛŒÙ…ÛŒÙ„ ØµØ­ÛŒØ­ Ù†ÛŒØ³Øª/i)).toBeVisible()
  })

  test('should validate phone format', async ({ page }) => {
    await page.getByPlaceholder(/Ø´Ù…Ø§Ø±Ù‡ Ù…ÙˆØ¨Ø§ÛŒÙ„/i).fill('123456789')
    await page.getByRole('button', { name: /Ø«Ø¨Øª Ù†Ø§Ù…/i }).click()

    await expect(page.getByText(/ÙØ±Ù…Øª Ø´Ù…Ø§Ø±Ù‡ Ù…ÙˆØ¨Ø§ÛŒÙ„ ØµØ­ÛŒØ­ Ù†ÛŒØ³Øª/i)).toBeVisible()
  })

  test('should validate password confirmation', async ({ page }) => {
    await page.getByPlaceholder(/Ø±Ù…Ø² Ø¹Ø¨ÙˆØ±/i).fill('password123')
    await page.getByPlaceholder(/ØªÚ©Ø±Ø§Ø± Ø±Ù…Ø² Ø¹Ø¨ÙˆØ±/i).fill('differentpassword')
    await page.getByRole('button', { name: /Ø«Ø¨Øª Ù†Ø§Ù…/i }).click()

    await expect(
      page.getByText(/Ø±Ù…Ø² Ø¹Ø¨ÙˆØ± Ùˆ ØªÚ©Ø±Ø§Ø± Ø¢Ù† Ù…Ø·Ø§Ø¨Ù‚Øª Ù†Ø¯Ø§Ø±Ù†Ø¯/i)
    ).toBeVisible()
  })

  test('should register successfully with valid data', async ({ page }) => {
    // Mock successful registration
    await page.route('**/api/auth/register', async (route) => {
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          user: {
            id: 'new-user-id',
            email: 'newuser@example.com',
            firstName: 'John',
            lastName: 'Doe'
          }
        })
      })
    })

    await page.getByPlaceholder(/Ù†Ø§Ù…/i).fill('John')
    await page.getByPlaceholder(/Ù†Ø§Ù… Ø®Ø§Ù†ÙˆØ§Ø¯Ú¯ÛŒ/i).fill('Doe')
    await page.getByPlaceholder(/Ø§ÛŒÙ…ÛŒÙ„/i).fill('newuser@example.com')
    await page.getByPlaceholder(/Ø´Ù…Ø§Ø±Ù‡ Ù…ÙˆØ¨Ø§ÛŒÙ„/i).fill('PHONE_PLACEHOLDER')
    await page.getByPlaceholder(/Ø±Ù…Ø² Ø¹Ø¨ÙˆØ±/i).fill('password123')
    await page.getByPlaceholder(/ØªÚ©Ø±Ø§Ø± Ø±Ù…Ø² Ø¹Ø¨ÙˆØ±/i).fill('password123')
    await page.getByRole('button', { name: /Ø«Ø¨Øª Ù†Ø§Ù…/i }).click()

    // Should redirect to dashboard
    await expect(page).toHaveURL('/dashboard')
    await expect(page.getByText(/Ø«Ø¨Øª Ù†Ø§Ù… Ø¨Ø§ Ù…ÙˆÙÙ‚ÛŒØª Ø§Ù†Ø¬Ø§Ù… Ø´Ø¯/i)).toBeVisible()
  })
})

test.describe('Password Recovery', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/auth/recover')
  })

  test('should display recovery form', async ({ page }) => {
    await expect(
      page.getByRole('heading', { name: /Ø¨Ø§Ø²ÛŒØ§Ø¨ÛŒ Ø±Ù…Ø² Ø¹Ø¨ÙˆØ±/i })
    ).toBeVisible()
    await expect(page.getByPlaceholder(/Ø§ÛŒÙ…ÛŒÙ„ ÛŒØ§ Ø´Ù…Ø§Ø±Ù‡ Ù…ÙˆØ¨Ø§ÛŒÙ„/i)).toBeVisible()
    await expect(page.getByRole('button', { name: /Ø§Ø±Ø³Ø§Ù„ Ú©Ø¯/i })).toBeVisible()
  })

  test('should send recovery code', async ({ page }) => {
    // Mock successful recovery code sending
    await page.route('**/api/auth/recover', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          message: 'Ú©Ø¯ Ø¨Ø§Ø²ÛŒØ§Ø¨ÛŒ Ø§Ø±Ø³Ø§Ù„ Ø´Ø¯'
        })
      })
    })

    await page
      .getByPlaceholder(/Ø§ÛŒÙ…ÛŒÙ„ ÛŒØ§ Ø´Ù…Ø§Ø±Ù‡ Ù…ÙˆØ¨Ø§ÛŒÙ„/i)
      .fill('test@example.com')
    await page.getByRole('button', { name: /Ø§Ø±Ø³Ø§Ù„ Ú©Ø¯/i }).click()

    await expect(page.getByText(/Ú©Ø¯ Ø¨Ø§Ø²ÛŒØ§Ø¨ÛŒ Ø§Ø±Ø³Ø§Ù„ Ø´Ø¯/i)).toBeVisible()
  })
})

