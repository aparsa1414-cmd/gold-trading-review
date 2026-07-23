import prisma from '@/lib/prisma'
import { NotFoundError, DatabaseError } from '@/lib/error-handler'
import { logger } from '@/lib/logger'
import {
  CreateTradeInput,
  UpdateTradeInput,
  TradeQueryInput
} from '@/lib/validators'
import { getPriceQuote } from '@/lib/pricing'
import { logActivity } from '@/lib/activity'

/**
 * Trade Service
 * Business logic for trade operations
 */
export class TradeService {
  /**
   * Create a new trade
   */
  static async createTrade(userId: string, data: CreateTradeInput) {
    try {
      // Validate product exists and is active
      const product = await prisma.product.findUnique({
        where: { id: data.productId, isActive: true }
      })

      if (!product) {
        throw new NotFoundError('کالا')
      }

      // Get price quote
      let price: number
      try {
        const quote = await getPriceQuote({
          productId: data.productId,
          side: data.side,
          quantity: data.quantity
        })
        price =
          data.clientPrice && data.clientPrice > 0
            ? data.clientPrice
            : quote.price
      } catch (error) {
        logger.error('Error getting price quote', {
          error,
          productId: data.productId,
          side: data.side,
          quantity: data.quantity
        })
        throw new Error('قیمت در حال حاضر در دسترس نیست')
      }

      // Create trade
      const tradeData: any = {
        userId,
        productId: data.productId,
        side: data.side,
        quantity: data.quantity,
        price: price,
        status: 'PENDING'
      }

      if (data.note && data.note.trim()) {
        tradeData.note = data.note.trim()
      }

      const trade = await prisma.trade.create({
        data: tradeData,
        include: {
          product: {
            select: { id: true, name: true, symbol: true }
          },
          user: {
            select: { id: true, firstName: true, lastName: true, phone: true }
          }
        }
      })

      logger.info('Trade created successfully', {
        id: trade.id,
        userId: trade.userId,
        productId: trade.productId,
        side: trade.side,
        quantity: Number(trade.quantity),
        price: Number(trade.price),
        status: trade.status
      })

      // Log activity
      await logActivity({
        action: 'TRADE_CREATE',
        entity: 'Trade',
        entityId: trade.id,
        actorUserId: userId
      })

      return trade
    } catch (error) {
      if (error instanceof NotFoundError || error instanceof Error) {
        throw error
      }
      logger.error('Error creating trade', { error, userId, data })
      throw new DatabaseError('خطا در ایجاد معامله')
    }
  }

  /**
   * Get trade by ID
   */
  static async getTradeById(tradeId: string, userId?: string) {
    try {
      const trade = await prisma.trade.findUnique({
        where: { id: tradeId },
        include: {
          product: {
            select: { id: true, name: true, symbol: true, unit: true }
          },
          user: {
            select: { id: true, firstName: true, lastName: true, phone: true }
          }
        }
      })

      if (!trade) {
        throw new NotFoundError('معامله')
      }

      // Check if user has access to this trade
      if (userId && trade.userId !== userId) {
        throw new NotFoundError('معامله')
      }

      return trade
    } catch (error) {
      if (error instanceof NotFoundError) {
        throw error
      }
      logger.error('Error getting trade', { error, tradeId, userId })
      throw new DatabaseError('خطا در دریافت معامله')
    }
  }

  /**
   * Get trades with filters
   */
  static async getTrades(userId: string, query: TradeQueryInput) {
    try {
      const where: any = {
        userId
      }

      if (query.status) {
        where.status = query.status
      }

      if (query.side) {
        where.side = query.side
      }

      if (query.productId) {
        where.productId = query.productId
      }

      const [trades, total] = await Promise.all([
        prisma.trade.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip: (query.page - 1) * query.limit,
          take: query.limit,
          include: {
            product: {
              select: { id: true, name: true, symbol: true, unit: true }
            }
          }
        }),
        prisma.trade.count({ where })
      ])

      return {
        trades,
        total,
        page: query.page,
        limit: query.limit,
        totalPages: Math.ceil(total / query.limit)
      }
    } catch (error) {
      logger.error('Error getting trades', { error, userId, query })
      throw new DatabaseError('خطا در دریافت معاملات')
    }
  }

  /**
   * Update trade status
   */
  static async updateTrade(
    tradeId: string,
    userId: string,
    data: UpdateTradeInput
  ) {
    try {
      // Check if trade exists and belongs to user
      const trade = await this.getTradeById(tradeId, userId)

      const updatedTrade = await prisma.trade.update({
        where: { id: tradeId },
        data: {
          ...(data.status && { status: data.status }),
          ...(data.note && { note: data.note })
        },
        include: {
          product: {
            select: { id: true, name: true, symbol: true }
          }
        }
      })

      logger.info('Trade updated', {
        id: tradeId,
        userId,
        updates: data
      })

      // Log activity
      await logActivity({
        action: 'TRADE_UPDATE',
        entity: 'Trade',
        entityId: tradeId,
        actorUserId: userId
      })

      return updatedTrade
    } catch (error) {
      if (error instanceof NotFoundError) {
        throw error
      }
      logger.error('Error updating trade', { error, tradeId, userId, data })
      throw new DatabaseError('خطا در به‌روزرسانی معامله')
    }
  }
}
