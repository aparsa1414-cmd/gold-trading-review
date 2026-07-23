// lib/prisma.ts

import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient
}

function getFixedDatabaseUrl(): string {
  const raw = process.env.DATABASE_URL
  if (!raw) throw new Error('DATABASE_URL is missing')

  try {
    const url = new URL(raw)

    // حذف schema چون Prisma باید خودش schema را مدیریت کند
    url.searchParams.delete('schema')

    const envLimitRaw = process.env.PRISMA_CONNECTION_LIMIT
    const envLimit = envLimitRaw ? Number(envLimitRaw) : undefined
    const isProd = process.env.NODE_ENV === 'production'
    // ✅ PERFORMANCE: افزایش connection pool برای بهبود عملکرد
    const desiredLimit =
      typeof envLimit === 'number' && Number.isFinite(envLimit) && envLimit > 0
        ? Math.floor(envLimit)
        : isProd
          ? 25  // ✅ افزایش از 20 به 25 برای production
          : 15  // ✅ افزایش از 8 به 15 برای development

    // در dev حتماً pool را کوچک نگه می‌داریم تا به سقف کانکشن DB نخوریم.
    // (به‌خصوص وقتی چند dev-server یا worker هم‌زمان بالا باشد)
    url.searchParams.set('connection_limit', String(desiredLimit))
    
    // ✅ PERFORMANCE: تنظیم pool_timeout برای جلوگیری از timeout طولانی
    url.searchParams.set('pool_timeout', '10')

    return url.toString()
  } catch {
    return raw
  }
}

const fixedUrl = getFixedDatabaseUrl()

function envTrue(value: string | undefined): boolean {
  if (!value) return false
  const normalized = value.trim().toLowerCase()
  return normalized === 'true' || normalized === '1' || normalized === 'yes'
}

function createClient() {
  const isProd = process.env.NODE_ENV === 'production'
  const logQueries = envTrue(process.env.PRISMA_LOG_QUERIES)
  return new PrismaClient({
    datasources: { db: { url: fixedUrl } },
    log: isProd ? ['error'] : logQueries ? ['query', 'error', 'warn'] : ['error', 'warn']
  })
}

export const prisma =
  process.env.NODE_ENV === 'production'
    ? createClient()
    : (globalForPrisma.prisma ??= createClient())

export default prisma
