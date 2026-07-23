import {
  calculateBalance,
  validateTransaction,
  calculatePortfolioValue,
  calculateRiskScore,
  validateTradeAmount
} from '@/lib/finance'

describe('Finance Functions', () => {
  describe('calculateBalance', () => {
    it('should calculate balance correctly after deposit', () => {
      const initialBalance = 1000000
      const transactionAmount = 500000

      expect(
        calculateBalance(initialBalance, transactionAmount, 'DEPOSIT')
      ).toBe(1500000)
    })

    it('should calculate balance correctly after withdrawal', () => {
      const initialBalance = 1000000
      const transactionAmount = 300000

      expect(
        calculateBalance(initialBalance, transactionAmount, 'WITHDRAWAL')
      ).toBe(700000)
    })

    it('should handle insufficient funds', () => {
      const initialBalance = 100000
      const transactionAmount = 200000

      expect(() =>
        calculateBalance(initialBalance, transactionAmount, 'WITHDRAWAL')
      ).toThrow('Insufficient funds')
    })

    it('should handle zero amounts', () => {
      const initialBalance = 1000000

      expect(calculateBalance(initialBalance, 0, 'DEPOSIT')).toBe(1000000)
      expect(calculateBalance(initialBalance, 0, 'WITHDRAWAL')).toBe(1000000)
    })
  })

  describe('validateTransaction', () => {
    it('should validate correct transaction', () => {
      const transaction = {
        type: 'DEPOSIT',
        amount: 1000000,
        currency: 'IRR',
        userId: 'test-user-id'
      }

      expect(validateTransaction(transaction)).toBe(true)
    })

    it('should reject invalid transaction', () => {
      expect(validateTransaction({})).toBe(false)
      expect(validateTransaction({ type: 'INVALID' })).toBe(false)
      expect(
        validateTransaction({
          type: 'DEPOSIT',
          amount: -1000
        })
      ).toBe(false)
    })
  })

  describe('calculatePortfolioValue', () => {
    it('should calculate portfolio value correctly', () => {
      const balances = [
        { currency: 'IRR', amount: 1000000 },
        { currency: 'USD', amount: 100, exchangeRate: 42000 }
      ]

      expect(calculatePortfolioValue(balances, 'IRR')).toBe(5200000)
    })

    it('should handle empty portfolio', () => {
      expect(calculatePortfolioValue([], 'IRR')).toBe(0)
    })

    it('should handle missing exchange rates', () => {
      const balances = [{ currency: 'USD', amount: 100 }]

      expect(() => calculatePortfolioValue(balances, 'IRR')).toThrow(
        'Exchange rate not found for USD'
      )
    })
  })

  describe('calculateRiskScore', () => {
    it('should calculate risk score based on transaction history', () => {
      const transactions = [
        { amount: 1000000, type: 'DEPOSIT' },
        { amount: 500000, type: 'WITHDRAWAL' },
        { amount: 2000000, type: 'DEPOSIT' }
      ]

      const riskScore = calculateRiskScore(transactions)
      expect(riskScore).toBeGreaterThanOrEqual(0)
      expect(riskScore).toBeLessThanOrEqual(100)
    })

    it('should handle empty transaction history', () => {
      expect(calculateRiskScore([])).toBe(0)
    })

    it('should penalize large transactions', () => {
      const transactions = [{ amount: 10000000, type: 'DEPOSIT' }]

      const riskScore = calculateRiskScore(transactions)
      expect(riskScore).toBeGreaterThan(50)
    })
  })

  describe('validateTradeAmount', () => {
    it('should validate correct trade amount', () => {
      expect(validateTradeAmount(1000000, 1000000)).toBe(true)
      expect(validateTradeAmount(500000, 1000000)).toBe(true)
    })

    it('should reject insufficient balance', () => {
      expect(validateTradeAmount(2000000, 1000000)).toBe(false)
    })

    it('should reject zero or negative amounts', () => {
      expect(validateTradeAmount(0, 1000000)).toBe(false)
      expect(validateTradeAmount(-1000, 1000000)).toBe(false)
    })
  })
})
