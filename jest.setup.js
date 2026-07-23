require('@testing-library/jest-dom')
const { TextEncoder, TextDecoder } = require('util')

// Mock Next.js router
jest.mock('next/router', () => ({
  useRouter() {
    return {
      route: '/',
      pathname: '/',
      query: {},
      asPath: '/',
      push: jest.fn(),
      pop: jest.fn(),
      reload: jest.fn(),
      back: jest.fn(),
      prefetch: jest.fn().mockResolvedValue(undefined),
      beforePopState: jest.fn(),
      events: {
        on: jest.fn(),
        off: jest.fn(),
        emit: jest.fn()
      },
      isFallback: false
    }
  }
}))

// Mock Next.js navigation
jest.mock('next/navigation', () => ({
  useRouter() {
    return {
      push: jest.fn(),
      replace: jest.fn(),
      prefetch: jest.fn(),
      back: jest.fn(),
      forward: jest.fn(),
      refresh: jest.fn()
    }
  },
  useSearchParams() {
    return new URLSearchParams()
  },
  usePathname() {
    return '/'
  }
}))

// Mock Next.js image
jest.mock('next/image', () => ({
  __esModule: true,
  default: (props) => {
    // eslint-disable-next-line @next/next/no-img-element
    const React = require('react')
    return React.createElement('img', props)
  }
}))

// Mock environment variables
process.env.NODE_ENV = 'test'
// Always use dedicated test database — never the dev/production database
process.env.DATABASE_URL = 'postgresql://postgres:postgres@localhost:5432/gold_trading_test?schema=public'
process.env.NEXTAUTH_SECRET = process.env.NEXTAUTH_SECRET || 'test-secret'
process.env.NEXTAUTH_URL = process.env.NEXTAUTH_URL || 'http://localhost:3000'
process.env.REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379'

// Mock Prisma
jest.mock('./lib/prisma', () => {
  // In-memory store for unit tests that expect DB-like behavior.
  // This avoids requiring a real Postgres during unit tests.
  const resolutionNotificationStore = []
  let resolutionNotificationSeq = 1

  function findResolutionByCompoundKey(entityType, entityId) {
    return resolutionNotificationStore.find(
      (r) => r.entityType === entityType && r.entityId === entityId
    )
  }

  const prismaClient = {
    user: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn()
    },
    product: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn()
    },
    productPriceSet: {
      findFirst: jest.fn()
    },
    sMSMessage: {
      create: jest.fn().mockResolvedValue({ id: 'mock-msg-1' }),
      update: jest.fn().mockResolvedValue({ id: 'mock-msg-1' }),
      count: jest.fn().mockResolvedValue(0),
      findMany: jest.fn().mockResolvedValue([]),
      aggregate: jest.fn().mockResolvedValue({ _sum: { cost: 0 } }),
      groupBy: jest.fn().mockResolvedValue([])
    },
    liveMarketPrice: {
      findFirst: jest.fn(),
      upsert: jest.fn()
    },
    transaction: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn()
    },
    trade: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn()
    },
    balance: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn()
    },
    resolutionNotification: {
      findMany: jest.fn(async ({ where } = {}) => {
        // Minimal filtering support used in code/tests.
        if (!where) return [...resolutionNotificationStore]
        return resolutionNotificationStore.filter((r) => {
          if (where.userId && r.userId !== where.userId) return false
          if (where.seenAt === null && r.seenAt !== null) return false
          if (where.entityType && r.entityType !== where.entityType) return false
          if (where.entityId?.in && !where.entityId.in.includes(r.entityId))
            return false
          return true
        })
      }),
      findUnique: jest.fn(async ({ where } = {}) => {
        if (!where) return null
        if (where.id) {
          return resolutionNotificationStore.find((r) => r.id === where.id) ?? null
        }
        if (where.entityType_entityId) {
          const { entityType, entityId } = where.entityType_entityId
          return findResolutionByCompoundKey(entityType, entityId) ?? null
        }
        return null
      }),
      upsert: jest.fn(async ({ where, create, update } = {}) => {
        const key = where?.entityType_entityId
        if (!key) throw new Error('Mock upsert requires entityType_entityId')
        const existing = findResolutionByCompoundKey(key.entityType, key.entityId)
        if (existing) {
          // Preserve createdAt & seenAt unless explicitly overwritten.
          if (update && typeof update === 'object') {
            Object.assign(existing, update)
          }
          return existing
        }
        const now = new Date()
        const row = {
          id: `mock-rn-${resolutionNotificationSeq++}`,
          createdAt: now,
          updatedAt: now,
          seenAt: null,
          ...create
        }
        resolutionNotificationStore.push(row)
        return row
      }),
      update: jest.fn(async ({ where, data } = {}) => {
        const id = where?.id
        if (!id) throw new Error('Mock update requires id')
        const existing = resolutionNotificationStore.find((r) => r.id === id)
        if (!existing) throw new Error('Mock update: record not found')
        Object.assign(existing, data)
        existing.updatedAt = new Date()
        return existing
      }),
      count: jest.fn(async ({ where } = {}) => {
        if (!where) return resolutionNotificationStore.length
        return resolutionNotificationStore.filter((r) => {
          if (where.entityType && r.entityType !== where.entityType) return false
          if (where.entityId && r.entityId !== where.entityId) return false
          if (where.userId && r.userId !== where.userId) return false
          return true
        }).length
      }),
      deleteMany: jest.fn(async ({ where } = {}) => {
        if (!where?.entityId?.startsWith) return { count: 0 }
        const prefix = where.entityId.startsWith
        const before = resolutionNotificationStore.length
        for (let i = resolutionNotificationStore.length - 1; i >= 0; i--) {
          if (
            typeof resolutionNotificationStore[i].entityId === 'string' &&
            resolutionNotificationStore[i].entityId.startsWith(prefix)
          ) {
            resolutionNotificationStore.splice(i, 1)
          }
        }
        return { count: before - resolutionNotificationStore.length }
      })
    },
    $transaction: jest.fn(async (fn) => fn(prismaClient)),
    $disconnect: jest.fn()
  }

  return {
    __esModule: true,
    prisma: prismaClient,
    default: prismaClient
  }
})

// Mock Redis
jest.mock('./lib/redis', () => ({
  getRedis: jest.fn(() => ({
    get: jest.fn().mockResolvedValue(null),
    set: jest.fn().mockResolvedValue('OK'),
    setex: jest.fn().mockResolvedValue('OK'),
    del: jest.fn().mockResolvedValue(1),
    exists: jest.fn().mockResolvedValue(0),
    expire: jest.fn().mockResolvedValue(1),
    hget: jest.fn().mockResolvedValue(null),
    hset: jest.fn().mockResolvedValue(1),
    hdel: jest.fn().mockResolvedValue(1),
    hgetall: jest.fn().mockResolvedValue({}),
    sadd: jest.fn().mockResolvedValue(1),
    srem: jest.fn().mockResolvedValue(1),
    smembers: jest.fn().mockResolvedValue([]),
    sismember: jest.fn().mockResolvedValue(0),
    zadd: jest.fn().mockResolvedValue(1),
    zrem: jest.fn().mockResolvedValue(1),
    zrange: jest.fn().mockResolvedValue([]),
    zscore: jest.fn().mockResolvedValue(null),
    publish: jest.fn().mockResolvedValue(0),
    subscribe: jest.fn().mockResolvedValue(undefined),
    unsubscribe: jest.fn().mockResolvedValue(undefined),
    pipeline: jest.fn().mockReturnValue({
      incr: jest.fn().mockReturnThis(),
      setex: jest.fn().mockReturnThis(),
      expire: jest.fn().mockReturnThis(),
      set: jest.fn().mockReturnThis(),
      get: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue([[null, 'OK']])
    }),
    quit: jest.fn().mockResolvedValue('OK'),
    ping: jest.fn().mockResolvedValue('PONG')
  })),
  cacheGet: jest.fn().mockResolvedValue(null),
  cacheSet: jest.fn().mockResolvedValue(true),
  cacheDel: jest.fn().mockResolvedValue(true),
  cacheGetJSON: jest.fn().mockResolvedValue(null),
  cacheSetJSON: jest.fn().mockResolvedValue(true),
  cacheManager: {
    get: jest.fn().mockResolvedValue(null),
    set: jest.fn().mockResolvedValue(undefined),
    del: jest.fn().mockResolvedValue(undefined),
    getStats: jest.fn().mockReturnValue({ hits: 0, misses: 0, localHits: 0, redisHits: 0 })
  },
  redis: {
    get: jest.fn(),
    set: jest.fn(),
    del: jest.fn(),
    exists: jest.fn(),
    expire: jest.fn(),
    hget: jest.fn(),
    hset: jest.fn(),
    hdel: jest.fn(),
    hgetall: jest.fn(),
    sadd: jest.fn(),
    srem: jest.fn(),
    smembers: jest.fn(),
    sismember: jest.fn(),
    zadd: jest.fn(),
    zrem: jest.fn(),
    zrange: jest.fn(),
    zscore: jest.fn(),
    publish: jest.fn(),
    subscribe: jest.fn(),
    unsubscribe: jest.fn(),
    quit: jest.fn()
  }
}))

// Mock SMS service
jest.mock('./lib/sms-service', () => ({
  sendSMS: jest.fn(),
  sendOTP: jest.fn(),
  verifyOTP: jest.fn()
}))

// Mock notification service
jest.mock('./lib/notify', () => ({
  sendNotification: jest.fn(),
  sendPushNotification: jest.fn()
}))

// Mock file system operations
jest.mock('fs/promises', () => ({
  readFile: jest.fn(),
  writeFile: jest.fn(),
  mkdir: jest.fn(),
  rmdir: jest.fn(),
  unlink: jest.fn()
}))

// Mock crypto for OTP generation
jest.mock('crypto', () => ({
  randomBytes: jest.fn(() => Buffer.from('1234567890123456')),
  randomInt: jest.fn(() => 123456)
}))

// Mock bcrypt
jest.mock('bcryptjs', () => ({
  hash: jest.fn((password) => Promise.resolve(`hashed_${password}`)),
  compare: jest.fn((password, hash) =>
    Promise.resolve(hash === `hashed_${password}`)
  )
}))

// Mock JWT
jest.mock('jose', () => ({
  SignJWT: jest.fn().mockImplementation(() => ({
    setProtectedHeader: jest.fn().mockReturnThis(),
    setIssuedAt: jest.fn().mockReturnThis(),
    setExpirationTime: jest.fn().mockReturnThis(),
    sign: jest.fn().mockResolvedValue('mock-jwt-token')
  })),
  jwtVerify: jest.fn().mockResolvedValue({
    payload: { sub: 'test-user-id', role: 'USER' }
  })
}))

// Mock BullMQ
jest.mock('bullmq', () => ({
  Queue: jest.fn().mockImplementation(() => ({
    add: jest.fn(),
    process: jest.fn(),
    close: jest.fn()
  })),
  Worker: jest.fn().mockImplementation(() => ({
    on: jest.fn(),
    close: jest.fn()
  }))
}))

// Mock PDF generation
jest.mock('pdfkit', () => {
  return jest.fn().mockImplementation(() => ({
    text: jest.fn(),
    end: jest.fn(),
    pipe: jest.fn()
  }))
})

// Mock Excel operations
jest.mock('xlsx', () => ({
  readFile: jest.fn(),
  writeFile: jest.fn(),
  utils: {
    json_to_sheet: jest.fn(),
    book_new: jest.fn(),
    book_append_sheet: jest.fn()
  }
}))

// Mock Persian utilities
jest.mock('./lib/persian', () => ({
  toPersianNumbers: jest.fn((str) => str),
  toEnglishNumbers: jest.fn((str) => str),
  formatCurrency: jest.fn((amount) => `${amount} ریال`),
  formatNumber: jest.fn((num) => num.toString())
}))

// Mock Jalali date utilities
jest.mock('jalaali-js', () => ({
  toJalaali: jest.fn(() => ({ jy: 1403, jm: 1, jd: 1 })),
  toGregorian: jest.fn(() => ({ gy: 2024, gm: 3, gd: 21 })),
  isValidJalaaliDate: jest.fn(() => true),
  jalaaliToDate: jest.fn(() => new Date()),
  dateToJalaali: jest.fn(() => ({ jy: 1403, jm: 1, jd: 1 }))
}))

// Mock UA parser
jest.mock('ua-parser-js', () => ({
  UAParser: jest.fn(() => ({
    getResult: jest.fn(() => ({
      browser: { name: 'Chrome', version: '91.0.4472.124' },
      os: { name: 'Windows', version: '10' },
      device: { type: 'desktop' }
    }))
  }))
}))

// Mock iconv-lite
jest.mock('iconv-lite', () => ({
  encode: jest.fn((str) => Buffer.from(str)),
  decode: jest.fn((buf) => buf.toString())
}))

// Global test utilities
global.TextEncoder = TextEncoder
global.TextDecoder = TextDecoder

// Mock IntersectionObserver
global.IntersectionObserver = jest.fn().mockImplementation(() => ({
  observe: jest.fn(),
  unobserve: jest.fn(),
  disconnect: jest.fn()
}))

// Mock ResizeObserver
global.ResizeObserver = jest.fn().mockImplementation(() => ({
  observe: jest.fn(),
  unobserve: jest.fn(),
  disconnect: jest.fn()
}))

// Mock matchMedia (only in jsdom environment)
if (typeof window !== 'undefined') {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: jest.fn().mockImplementation((query) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: jest.fn(), // deprecated
      removeListener: jest.fn(), // deprecated
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      dispatchEvent: jest.fn()
    }))
  })
}

// Mock localStorage (only in jsdom environment)
if (typeof window !== 'undefined') {
  const localStorageMock = {
    getItem: jest.fn(),
    setItem: jest.fn(),
    removeItem: jest.fn(),
    clear: jest.fn()
  }
  global.localStorage = localStorageMock
  window.localStorage = localStorageMock

  // Mock sessionStorage
  const sessionStorageMock = {
    getItem: jest.fn(),
    setItem: jest.fn(),
    removeItem: jest.fn(),
    clear: jest.fn()
  }
  global.sessionStorage = sessionStorageMock
  window.sessionStorage = sessionStorageMock
}

// Mock fetch
global.fetch = jest.fn()

// Mock WebSocket
global.WebSocket = jest.fn().mockImplementation(() => ({
  close: jest.fn(),
  send: jest.fn(),
  addEventListener: jest.fn(),
  removeEventListener: jest.fn()
}))

// Mock Notification API
global.Notification = jest.fn().mockImplementation(() => ({
  close: jest.fn()
}))

// Mock Service Worker
global.navigator.serviceWorker = {
  register: jest.fn(),
  ready: Promise.resolve({
    active: { postMessage: jest.fn() }
  })
}

// Suppress console warnings in tests
const originalWarn = console.warn
const originalError = console.error

beforeAll(() => {
  console.warn = (...args) => {
    if (
      typeof args[0] === 'string' &&
      args[0].includes('Warning: ReactDOM.render is no longer supported')
    ) {
      return
    }
    originalWarn.call(console, ...args)
  }

  console.error = (...args) => {
    if (
      typeof args[0] === 'string' &&
      (args[0].includes('Warning:') ||
        args[0].includes('Error: Could not parse'))
    ) {
      return
    }
    originalError.call(console, ...args)
  }
})

afterAll(() => {
  console.warn = originalWarn
  console.error = originalError
})

// Clean up after each test
afterEach(() => {
  jest.clearAllMocks()
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.clear()
  }
  if (typeof window !== 'undefined' && window.sessionStorage) {
    window.sessionStorage.clear()
  }
})
