import {
  CreateTradeSchema,
  TradeSideSchema,
  TradeStatusSchema,
  CreateDepositSchema,
  DepositStatusSchema
} from '@/lib/validators/trade.validator'
import { CreateDepositSchema as DepositSchema } from '@/lib/validators/deposit.validator'
import { z } from 'zod'

describe('Validators', () => {
  describe('Trade Validators', () => {
    describe('TradeSideSchema', () => {
      it('should accept valid trade sides', () => {
        expect(TradeSideSchema.parse('BUY')).toBe('BUY')
        expect(TradeSideSchema.parse('SELL')).toBe('SELL')
      })

      it('should reject invalid trade sides', () => {
        expect(() => TradeSideSchema.parse('INVALID')).toThrow()
        expect(() => TradeSideSchema.parse('')).toThrow()
        expect(() => TradeSideSchema.parse(null)).toThrow()
      })
    })

    describe('TradeStatusSchema', () => {
      it('should accept valid trade statuses', () => {
        expect(TradeStatusSchema.parse('PENDING')).toBe('PENDING')
        expect(TradeStatusSchema.parse('EXECUTED')).toBe('EXECUTED')
        expect(TradeStatusSchema.parse('CANCELLED')).toBe('CANCELLED')
        expect(TradeStatusSchema.parse('FAILED')).toBe('FAILED')
        expect(TradeStatusSchema.parse('REJECTED')).toBe('REJECTED')
        expect(TradeStatusSchema.parse('FILLED')).toBe('FILLED')
      })

      it('should reject invalid trade statuses', () => {
        expect(() => TradeStatusSchema.parse('INVALID')).toThrow()
      })
    })

    describe('CreateTradeSchema', () => {
      it('should validate correct trade data', () => {
        const validTrade = {
          side: 'BUY',
          productId: 'clx12345678901234567890123',
          quantity: 10
        }

        expect(CreateTradeSchema.parse(validTrade)).toEqual(validTrade)
      })

      it('should accept optional clientPrice', () => {
        const tradeWithPrice = {
          side: 'BUY',
          productId: 'clx12345678901234567890123',
          quantity: 10,
          clientPrice: 2500000
        }

        expect(CreateTradeSchema.parse(tradeWithPrice)).toEqual(tradeWithPrice)
      })

      it('should accept optional note', () => {
        const tradeWithNote = {
          side: 'BUY',
          productId: 'clx12345678901234567890123',
          quantity: 10,
          note: 'Test note'
        }

        expect(CreateTradeSchema.parse(tradeWithNote)).toEqual(tradeWithNote)
      })

      it('should reject missing required fields', () => {
        expect(() => CreateTradeSchema.parse({})).toThrow()
        expect(() => CreateTradeSchema.parse({ side: 'BUY' })).toThrow()
        expect(() =>
          CreateTradeSchema.parse({ side: 'BUY', productId: 'clx123' })
        ).toThrow()
      })

      it('should reject invalid side', () => {
        const invalidTrade = {
          side: 'INVALID',
          productId: 'clx12345678901234567890123',
          quantity: 10
        }

        expect(() => CreateTradeSchema.parse(invalidTrade)).toThrow()
      })

      it('should reject invalid productId format', () => {
        const invalidTrade = {
          side: 'BUY',
          productId: 'invalid-id',
          quantity: 10
        }

        expect(() => CreateTradeSchema.parse(invalidTrade)).toThrow()
      })

      it('should reject zero or negative quantity', () => {
        expect(() =>
          CreateTradeSchema.parse({
            side: 'BUY',
            productId: 'clx12345678901234567890123',
            quantity: 0
          })
        ).toThrow()

        expect(() =>
          CreateTradeSchema.parse({
            side: 'BUY',
            productId: 'clx12345678901234567890123',
            quantity: -10
          })
        ).toThrow()
      })

      it('should reject quantity exceeding maximum', () => {
        expect(() =>
          CreateTradeSchema.parse({
            side: 'BUY',
            productId: 'clx12345678901234567890123',
            quantity: 10001
          })
        ).toThrow()
      })

      it('should reject negative clientPrice', () => {
        expect(() =>
          CreateTradeSchema.parse({
            side: 'BUY',
            productId: 'clx12345678901234567890123',
            quantity: 10,
            clientPrice: -1000
          })
        ).toThrow()
      })

      it('should reject note exceeding maximum length', () => {
        const longNote = 'a'.repeat(501)

        expect(() =>
          CreateTradeSchema.parse({
            side: 'BUY',
            productId: 'clx12345678901234567890123',
            quantity: 10,
            note: longNote
          })
        ).toThrow()
      })
    })
  })

  describe('Deposit Validators', () => {
    describe('DepositStatusSchema', () => {
      it('should accept valid deposit statuses', () => {
        expect(DepositStatusSchema.parse('PENDING')).toBe('PENDING')
        expect(DepositStatusSchema.parse('CONFIRMED')).toBe('CONFIRMED')
        expect(DepositStatusSchema.parse('REJECTED')).toBe('REJECTED')
      })

      it('should reject invalid deposit statuses', () => {
        expect(() => DepositStatusSchema.parse('INVALID')).toThrow()
      })
    })

    describe('CreateDepositSchema', () => {
      it('should validate correct deposit data', () => {
        const validDeposit = {
          amount: 1000000
        }

        expect(DepositSchema.parse(validDeposit)).toEqual(validDeposit)
      })

      it('should accept optional description', () => {
        const depositWithDescription = {
          amount: 1000000,
          description: 'Test deposit'
        }

        expect(DepositSchema.parse(depositWithDescription)).toEqual(
          depositWithDescription
        )
      })

      it('should accept optional reference', () => {
        const depositWithReference = {
          amount: 1000000,
          reference: 'REF123'
        }

        expect(DepositSchema.parse(depositWithReference)).toEqual(
          depositWithReference
        )
      })

      it('should reject missing amount', () => {
        expect(() => DepositSchema.parse({})).toThrow()
      })

      it('should reject zero or negative amount', () => {
        expect(() => DepositSchema.parse({ amount: 0 })).toThrow()
        expect(() => DepositSchema.parse({ amount: -1000 })).toThrow()
      })

      it('should reject amount exceeding maximum', () => {
        expect(() => DepositSchema.parse({ amount: 1000000001 })).toThrow()
      })

      it('should reject description exceeding maximum length', () => {
        const longDescription = 'a'.repeat(501)

        expect(() =>
          DepositSchema.parse({
            amount: 1000000,
            description: longDescription
          })
        ).toThrow()
      })

      it('should reject reference exceeding maximum length', () => {
        const longReference = 'a'.repeat(101)

        expect(() =>
          DepositSchema.parse({
            amount: 1000000,
            reference: longReference
          })
        ).toThrow()
      })
    })
  })
})
