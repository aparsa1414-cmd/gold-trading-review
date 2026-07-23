import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireRole } from '@/lib/authz'

export const runtime = 'nodejs'

export async function GET(req: Request) {
  await requireRole(['SUPER_ADMIN', 'ADMIN', 'FINANCE'])
  const { searchParams } = new URL(req.url)
  const limit = Number(searchParams.get('limit') ?? 50)

  // Get admin user IDs
  const adminUsers = await prisma.admin.findMany({
    select: { userId: true }
  })
  const adminUserIds = adminUsers.map((a) => a.userId)

  const [deposits, withdrawals, transfers, trades] = await Promise.all([
    prisma.deposit.findMany({
      where: {
        status: 'PENDING' as any,
        userId: {
          notIn: adminUserIds
        },
        user: {
          phone: {
            not: {
              in: ['PHONE_PLACEHOLDER', 'PHONE_PLACEHOLDER_ALT']
            }
          }
        }
      },
      orderBy: [{ createdAt: 'asc' }],
      take: limit,
      include: {
        user: { select: { firstName: true, lastName: true, phone: true } }
      }
    }),
    prisma.withdrawal.findMany({
      where: {
        status: 'PENDING' as any,
        userId: {
          notIn: adminUserIds
        },
        user: {
          phone: {
            not: {
              in: ['PHONE_PLACEHOLDER', 'PHONE_PLACEHOLDER_ALT']
            }
          }
        }
      },
      orderBy: [{ createdAt: 'asc' }],
      take: limit
    }),
    prisma.transfer.findMany({
      where: {
        status: 'PENDING' as any,
        fromUserId: {
          notIn: adminUserIds
        },
        toUserId: {
          notIn: adminUserIds
        },
        AND: [
          {
            fromUser: {
              phone: {
                not: {
                  in: ['PHONE_PLACEHOLDER', 'PHONE_PLACEHOLDER_ALT']
                }
              }
            }
          },
          {
            toUser: {
              phone: {
                not: {
                  in: ['PHONE_PLACEHOLDER', 'PHONE_PLACEHOLDER_ALT']
                }
              }
            }
          }
        ]
      },
      orderBy: [{ createdAt: 'asc' }],
      take: limit
    }),
    prisma.trade.findMany({
      where: {
        status: 'PENDING' as any,
        userId: {
          notIn: adminUserIds
        },
        user: {
          phone: {
            not: {
              in: ['PHONE_PLACEHOLDER', 'PHONE_PLACEHOLDER_ALT']
            }
          }
        }
      },
      orderBy: [{ createdAt: 'asc' }],
      take: limit,
      include: {
        user: { select: { firstName: true, lastName: true, phone: true } },
        product: { select: { name: true, symbol: true } }
      }
    })
  ])

  return NextResponse.json({
    ok: true,
    deposits,
    withdrawals,
    transfers,
    trades
  })
}

