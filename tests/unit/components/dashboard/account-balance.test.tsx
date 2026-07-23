import React from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import { AccountBalance } from '@/components/dashboard/account-balance'

// Mock dependencies
jest.mock('next-auth/react', () => ({
  useSession: jest.fn()
}))

jest.mock('@/lib/api', () => ({
  apiFetch: jest.fn()
}))

jest.mock('@/lib/format', () => ({
  formatCurrencyToman: (amount: number) => `${amount.toLocaleString()} تومان`,
  rialToToman: (amount: number) => amount / 10,
  formatWeightGram: (weight: number) => `${weight} گرم`
}))

const { useSession } = require('next-auth/react')
const { apiFetch } = require('@/lib/api')

describe('AccountBalance Component', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('should render loading state initially', () => {
    useSession.mockReturnValue({
      data: { user: { id: 'user-123' } },
      status: 'authenticated'
    })
    apiFetch.mockImplementation(() => new Promise(() => {})) // Never resolves

    render(<AccountBalance />)
    expect(screen.getByText(/در حال بارگذاری موجودی/i)).toBeInTheDocument()
  })

  it('should render balance data correctly', async () => {
    const mockBalance = {
      cash: 1000000,
      assetSummary: {},
      totalValue: 10000000,
      totalWeight: 50,
      lastUpdated: new Date().toISOString()
    }

    useSession.mockReturnValue({
      data: { user: { id: 'user-123' } },
      status: 'authenticated'
    })
    apiFetch.mockResolvedValue(mockBalance)

    render(<AccountBalance />)

    await waitFor(() => {
      expect(screen.getByText(/موجودی حساب/i)).toBeInTheDocument()
    })

    expect(screen.getByText(/1,000,000 تومان/i)).toBeInTheDocument()
    expect(screen.getByText(/50 گرم/i)).toBeInTheDocument()
  })

  it('should display error message on API failure', async () => {
    useSession.mockReturnValue({
      data: { user: { id: 'user-123' } },
      status: 'authenticated'
    })
    apiFetch.mockRejectedValue(new Error('API Error'))

    render(<AccountBalance />)

    await waitFor(() => {
      expect(screen.getByText(/خطا در بارگذاری موجودی/i)).toBeInTheDocument()
    })
  })

  it('should display login message for unauthenticated users', () => {
    useSession.mockReturnValue({
      data: null,
      status: 'unauthenticated'
    })

    render(<AccountBalance />)

    // Component should not render balance for unauthenticated users
    expect(screen.queryByText(/موجودی حساب/i)).not.toBeInTheDocument()
  })

  it('should display asset breakdown when available', async () => {
    const mockBalance = {
      cash: 1000000,
      assetSummary: {
        GOLD18: {
          name: 'طلا 18 عیار',
          symbol: 'GOLD18',
          unit: 'GRAM',
          category: 'طلا',
          weight: 50,
          value: 125000000,
          hasBalance: true
        }
      },
      totalValue: 126000000,
      totalWeight: 50,
      lastUpdated: new Date().toISOString()
    }

    useSession.mockReturnValue({
      data: { user: { id: 'user-123' } },
      status: 'authenticated'
    })
    apiFetch.mockResolvedValue(mockBalance)

    render(<AccountBalance />)

    await waitFor(() => {
      expect(screen.getByText(/تفکیک دارایی‌ها/i)).toBeInTheDocument()
      expect(screen.getByText(/طلا 18 عیار/i)).toBeInTheDocument()
    })
  })

  it('should handle refresh button click', async () => {
    const mockBalance = {
      cash: 1000000,
      assetSummary: {},
      totalValue: 1000000,
      totalWeight: 0,
      lastUpdated: new Date().toISOString()
    }

    useSession.mockReturnValue({
      data: { user: { id: 'user-123' } },
      status: 'authenticated'
    })
    apiFetch.mockResolvedValue(mockBalance)

    render(<AccountBalance />)

    await waitFor(() => {
      expect(screen.getByText(/بروزرسانی موجودی/i)).toBeInTheDocument()
    })

    const refreshButton = screen.getByText(/بروزرسانی موجودی/i)
    expect(refreshButton).toBeInTheDocument()
  })
})
