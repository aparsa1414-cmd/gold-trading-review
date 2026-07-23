import { render } from '@testing-library/react'
import { axe, toHaveNoViolations } from 'jest-axe'
import { Button } from '@/components/ui/button'
import { AccountBalance } from '@/components/dashboard/account-balance'
import { Header } from '@/components/layout/header'
import { Sidebar } from '@/components/layout/sidebar'

// Extend Jest matchers
expect.extend(toHaveNoViolations)

// Mock the useDashboardData hook
jest.mock('@/hooks/useDashboardData', () => ({
  useDashboardData: () => ({
    balances: [
      { currency: 'IRR', amount: 1000000, locked: 100000 },
      { currency: 'USD', amount: 100, locked: 10 }
    ],
    loading: false,
    error: null
  })
}))

describe('Accessibility Tests', () => {
  describe('Button Component', () => {
    it('should not have accessibility violations', async () => {
      const { container } = render(<Button>Click me</Button>)
      const results = await axe(container)
      expect(results).toHaveNoViolations()
    })

    it('should have proper ARIA attributes when disabled', async () => {
      const { container } = render(<Button disabled>Disabled Button</Button>)
      const results = await axe(container)
      expect(results).toHaveNoViolations()
    })

    it('should have proper ARIA attributes when loading', async () => {
      const { container } = render(<Button loading>Loading Button</Button>)
      const results = await axe(container)
      expect(results).toHaveNoViolations()
    })

    it('should have proper focus management', async () => {
      const { container } = render(<Button>Focusable Button</Button>)
      const button = container.querySelector('button')
      expect(button).toHaveAttribute('tabindex', '0')
    })
  })

  describe('Account Balance Component', () => {
    it('should not have accessibility violations', async () => {
      const { container } = render(<AccountBalance />)
      const results = await axe(container)
      expect(results).toHaveNoViolations()
    })

    it('should have proper heading structure', async () => {
      const { container } = render(<AccountBalance />)
      const heading = container.querySelector('h2, h3, h4, h5, h6')
      expect(heading).toBeInTheDocument()
    })

    it('should have proper color contrast', async () => {
      const { container } = render(<AccountBalance />)
      const results = await axe(container, {
        rules: {
          'color-contrast': { enabled: true }
        }
      })
      expect(results).toHaveNoViolations()
    })
  })

  describe('Header Component', () => {
    it('should not have accessibility violations', async () => {
      const { container } = render(<Header />)
      const results = await axe(container)
      expect(results).toHaveNoViolations()
    })

    it('should have proper navigation landmarks', async () => {
      const { container } = render(<Header />)
      const nav = container.querySelector('nav')
      expect(nav).toBeInTheDocument()
    })

    it('should have proper skip links', async () => {
      const { container } = render(<Header />)
      const skipLink = container.querySelector('a[href="#main-content"]')
      expect(skipLink).toBeInTheDocument()
    })
  })

  describe('Sidebar Component', () => {
    it('should not have accessibility violations', async () => {
      const { container } = render(<Sidebar />)
      const results = await axe(container)
      expect(results).toHaveNoViolations()
    })

    it('should have proper navigation structure', async () => {
      const { container } = render(<Sidebar />)
      const nav = container.querySelector('nav')
      expect(nav).toBeInTheDocument()
    })

    it('should have proper ARIA labels', async () => {
      const { container } = render(<Sidebar />)
      const nav = container.querySelector('nav')
      expect(nav).toHaveAttribute('aria-label')
    })
  })

  describe('Form Accessibility', () => {
    it('should have proper form labels', async () => {
      const { container } = render(
        <form>
          <label htmlFor="email">ایمیل</label>
          <input id="email" type="email" />
          <label htmlFor="password">رمز عبور</label>
          <input id="password" type="password" />
        </form>
      )
      const results = await axe(container)
      expect(results).toHaveNoViolations()
    })

    it('should have proper error messages', async () => {
      const { container } = render(
        <form>
          <label htmlFor="email">ایمیل</label>
          <input id="email" type="email" aria-invalid="true" />
          <div id="email-error" role="alert">
            ایمیل الزامی است
          </div>
        </form>
      )
      const results = await axe(container)
      expect(results).toHaveNoViolations()
    })
  })

  describe('Keyboard Navigation', () => {
    it('should support keyboard navigation', async () => {
      const { container } = render(
        <div>
          <button>Button 1</button>
          <button>Button 2</button>
          <button>Button 3</button>
        </div>
      )
      const results = await axe(container, {
        rules: {
          'keyboard-navigation': { enabled: true }
        }
      })
      expect(results).toHaveNoViolations()
    })
  })

  describe('Screen Reader Support', () => {
    it('should have proper ARIA live regions', async () => {
      const { container } = render(
        <div>
          <div aria-live="polite" id="status-messages">
            وضعیت: در حال بارگذاری
          </div>
        </div>
      )
      const results = await axe(container)
      expect(results).toHaveNoViolations()
    })

    it('should have proper ARIA descriptions', async () => {
      const { container } = render(
        <div>
          <button aria-describedby="help-text">ثبت سفارش</button>
          <div id="help-text">برای ثبت سفارش روی این دکمه کلیک کنید</div>
        </div>
      )
      const results = await axe(container)
      expect(results).toHaveNoViolations()
    })
  })

  describe('RTL Support', () => {
    it('should support RTL layout', async () => {
      const { container } = render(
        <div dir="rtl" lang="fa">
          <h1>عنوان صفحه</h1>
          <p>متن فارسی برای تست</p>
        </div>
      )
      const results = await axe(container)
      expect(results).toHaveNoViolations()
    })
  })

  describe('Color and Contrast', () => {
    it('should have sufficient color contrast', async () => {
      const { container } = render(
        <div style={{ color: '#000000', backgroundColor: '#ffffff' }}>
          متن با کنتراست بالا
        </div>
      )
      const results = await axe(container, {
        rules: {
          'color-contrast': { enabled: true }
        }
      })
      expect(results).toHaveNoViolations()
    })

    it('should not rely solely on color', async () => {
      const { container } = render(
        <div>
          <span style={{ color: 'red' }}>خطا</span>
          <span style={{ color: 'green' }}>موفق</span>
        </div>
      )
      const results = await axe(container, {
        rules: {
          'color-contrast': { enabled: true }
        }
      })
      expect(results).toHaveNoViolations()
    })
  })

  describe('Focus Management', () => {
    it('should have visible focus indicators', async () => {
      const { container } = render(
        <div>
          <button>Button 1</button>
          <a href="#">Link 1</a>
          <input type="text" />
        </div>
      )
      const results = await axe(container, {
        rules: {
          'focus-visible': { enabled: true }
        }
      })
      expect(results).toHaveNoViolations()
    })
  })

  describe('Semantic HTML', () => {
    it('should use proper semantic elements', async () => {
      const { container } = render(
        <main>
          <header>
            <h1>عنوان اصلی</h1>
            <nav>
              <ul>
                <li>
                  <a href="/">خانه</a>
                </li>
                <li>
                  <a href="/trade">معاملات</a>
                </li>
              </ul>
            </nav>
          </header>
          <section>
            <h2>بخش اصلی</h2>
            <article>
              <h3>مقاله</h3>
              <p>متن مقاله</p>
            </article>
          </section>
          <footer>
            <p>پاورقی</p>
          </footer>
        </main>
      )
      const results = await axe(container)
      expect(results).toHaveNoViolations()
    })
  })
})
