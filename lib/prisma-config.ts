// Prisma configuration and logging utilities

export const prismaConfig = {
  // Control query logging
  enableQueryLogging: process.env.PRISMA_LOG_QUERIES === 'true',

  // Log slow queries only
  logSlowQueries: true,
  slowQueryThreshold: 1000, // 1 second

  // Development vs Production settings
  isDevelopment: process.env.NODE_ENV === 'development',
  isProduction: process.env.NODE_ENV === 'production'
}

// Custom query logger
export function logQuery(query: string, duration: number) {
  if (
    prismaConfig.logSlowQueries &&
    duration > prismaConfig.slowQueryThreshold
  ) {
    console.warn(`🐌 Slow Prisma query (${duration}ms):`, {
      query: query.substring(0, 100) + (query.length > 100 ? '...' : ''),
      duration: `${duration}ms`
    })
  }
}

// Format query for better readability
export function formatQuery(query: string): string {
  return query
    .replace(/\s+/g, ' ')
    .replace(/SELECT\s+/gi, '\nSELECT ')
    .replace(/FROM\s+/gi, '\nFROM ')
    .replace(/WHERE\s+/gi, '\nWHERE ')
    .replace(/ORDER BY\s+/gi, '\nORDER BY ')
    .replace(/LIMIT\s+/gi, '\nLIMIT ')
    .replace(/OFFSET\s+/gi, '\nOFFSET ')
    .trim()
}
