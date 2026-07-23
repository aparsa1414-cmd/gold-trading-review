import { test, expect } from '@playwright/test'

test.describe('Trading Flow', () => {
  test.beforeEach(async ({ page }) => {
    // Mock authentication
    await page.addInitScript(() => {
      window.localStorage.setItem('auth-token', 'mock-jwt-token')
    })

    // Mock API responses
    await page.route('**/api/dashboard', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          balances: [
            { currency: 'IRR', amount: 10000000, locked: 0 },
            { currency: 'USD', amount: 100, locked: 0 }
          ],
          products: [
            {
              id: 'gold-coin',
              symbol: 'GOLD',
              name: 'سکه طلا',
              currentPrice: 1000000,
              change: 0.02,
              isActive: true
            }
          ]
        })
      })
    })

    await page.goto('/trade')
  })

  test('should display trading interface', async ({ page }) => {
    await expect(page.getByRole('heading', { name: /معاملات/i })).toBeVisible()
    await expect(page.getByText(/خرید/i)).toBeVisible()
    await expect(page.getByText(/فروش/i)).toBeVisible()
    await expect(page.getByPlaceholder(/مقدار/i)).toBeVisible()
    await expect(page.getByRole('button', { name: /ثبت سفارش/i })).toBeVisible()
  })

  test('should show product information', async ({ page }) => {
    await expect(page.getByText(/سکه طلا/i)).toBeVisible()
    await expect(page.getByText(/1,000,000 ریال/i)).toBeVisible()
    await expect(page.getByText(/+2%/i)).toBeVisible()
  })

  test('should calculate trade amount correctly', async ({ page }) => {
    // Select buy side
    await page.getByText(/خرید/i).click()

    // Enter quantity
    await page.getByPlaceholder(/مقدار/i).fill('1')

    // Check if total amount is calculated
    await expect(page.getByText(/1,000,000 ریال/i)).toBeVisible()
  })

  test('should validate minimum order quantity', async ({ page }) => {
    await page.getByPlaceholder(/مقدار/i).fill('0.05')
    await page.getByRole('button', { name: /ثبت سفارش/i }).click()

    await expect(page.getByText(/حداقل مقدار سفارش/i)).toBeVisible()
  })

  test('should validate insufficient balance for buy orders', async ({
    page
  }) => {
    // Mock insufficient balance
    await page.route('**/api/dashboard', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          balances: [{ currency: 'IRR', amount: 100000, locked: 0 }],
          products: [
            {
              id: 'gold-coin',
              symbol: 'GOLD',
              name: 'سکه طلا',
              currentPrice: 1000000,
              change: 0.02,
              isActive: true
            }
          ]
        })
      })
    })

    await page.reload()
    await page.getByText(/خرید/i).click()
    await page.getByPlaceholder(/مقدار/i).fill('1')
    await page.getByRole('button', { name: /ثبت سفارش/i }).click()

    await expect(page.getByText(/موجودی کافی نیست/i)).toBeVisible()
  })

  test('should validate insufficient product balance for sell orders', async ({
    page
  }) => {
    // Mock no product balance
    await page.route('**/api/dashboard', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          balances: [{ currency: 'IRR', amount: 10000000, locked: 0 }],
          productBalances: [],
          products: [
            {
              id: 'gold-coin',
              symbol: 'GOLD',
              name: 'سکه طلا',
              currentPrice: 1000000,
              change: 0.02,
              isActive: true
            }
          ]
        })
      })
    })

    await page.reload()
    await page.getByText(/فروش/i).click()
    await page.getByPlaceholder(/مقدار/i).fill('1')
    await page.getByRole('button', { name: /ثبت سفارش/i }).click()

    await expect(page.getByText(/موجودی محصول کافی نیست/i)).toBeVisible()
  })

  test('should create buy order successfully', async ({ page }) => {
    // Mock successful trade creation
    await page.route('**/api/trade', async (route) => {
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          trade: {
            id: 'trade-123',
            side: 'BUY',
            quantity: 1,
            price: 1000000,
            status: 'PENDING'
          }
        })
      })
    })

    await page.getByText(/خرید/i).click()
    await page.getByPlaceholder(/مقدار/i).fill('1')
    await page.getByRole('button', { name: /ثبت سفارش/i }).click()

    await expect(page.getByText(/سفارش با موفقیت ثبت شد/i)).toBeVisible()
  })

  test('should create sell order successfully', async ({ page }) => {
    // Mock product balance
    await page.route('**/api/dashboard', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          balances: [{ currency: 'IRR', amount: 10000000, locked: 0 }],
          productBalances: [{ productId: 'gold-coin', quantity: 5 }],
          products: [
            {
              id: 'gold-coin',
              symbol: 'GOLD',
              name: 'سکه طلا',
              currentPrice: 1000000,
              change: 0.02,
              isActive: true
            }
          ]
        })
      })
    })

    // Mock successful trade creation
    await page.route('**/api/trade', async (route) => {
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          trade: {
            id: 'trade-124',
            side: 'SELL',
            quantity: 1,
            price: 1000000,
            status: 'PENDING'
          }
        })
      })
    })

    await page.reload()
    await page.getByText(/فروش/i).click()
    await page.getByPlaceholder(/مقدار/i).fill('1')
    await page.getByRole('button', { name: /ثبت سفارش/i }).click()

    await expect(page.getByText(/سفارش با موفقیت ثبت شد/i)).toBeVisible()
  })

  test('should display order history', async ({ page }) => {
    // Mock order history
    await page.route('**/api/trades', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          trades: [
            {
              id: 'trade-1',
              side: 'BUY',
              quantity: 1,
              price: 1000000,
              status: 'EXECUTED',
              createdAt: new Date().toISOString(),
              product: {
                symbol: 'GOLD',
                name: 'سکه طلا'
              }
            },
            {
              id: 'trade-2',
              side: 'SELL',
              quantity: 0.5,
              price: 1050000,
              status: 'PENDING',
              createdAt: new Date().toISOString(),
              product: {
                symbol: 'GOLD',
                name: 'سکه طلا'
              }
            }
          ]
        })
      })
    })

    await page.getByText(/تاریخچه سفارشات/i).click()

    await expect(page.getByText(/خرید/i)).toBeVisible()
    await expect(page.getByText(/فروش/i)).toBeVisible()
    await expect(page.getByText(/1,000,000 ریال/i)).toBeVisible()
    await expect(page.getByText(/1,050,000 ریال/i)).toBeVisible()
  })

  test('should filter orders by status', async ({ page }) => {
    await page.getByText(/تاریخچه سفارشات/i).click()
    await page.getByText(/در انتظار/i).click()

    // Should only show pending orders
    await expect(page.getByText(/در انتظار/i)).toBeVisible()
  })

  test('should cancel pending order', async ({ page }) => {
    // Mock order cancellation
    await page.route('**/api/trade/*/cancel', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          message: 'سفارش لغو شد'
        })
      })
    })

    await page.getByText(/تاریخچه سفارشات/i).click()
    await page.getByRole('button', { name: /لغو/i }).first().click()

    await expect(page.getByText(/سفارش لغو شد/i)).toBeVisible()
  })
})
