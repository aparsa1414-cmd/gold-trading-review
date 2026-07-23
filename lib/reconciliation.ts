import prisma from '@/lib/prisma'

export async function isDateLocked(date: Date): Promise<boolean> {
  const hit = await prisma.reconciliationLog.findFirst({
    where: {
      locked: true,
      start: { lte: date },
      end: { gt: date }
    }
  })
  return !!hit
}
