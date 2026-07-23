import { createMocks } from 'node-mocks-http'
import { POST as loginHandler } from '@/app/api/auth/signin/route'
import { POST as registerHandler } from '@/app/api/auth/register/route'

// Mock Prisma
const mockPrisma = {
  user: {
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn()
  },
  otpCode: {
    create: jest.fn(),
    findFirst: jest.fn(),
    update: jest.fn()
  }
}

jest.mock('@/lib/prisma', () => ({
  prisma: mockPrisma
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
  }))
}))

describe('/api/auth/signin', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('should sign in user with valid credentials', async () => {
    const mockUser = {
      id: 'user-id',
      email: 'test@example.com',
      hashedPassword: 'hashed_password123',
      isActive: true,
      failedLoginAttempts: 0
    }

    mockPrisma.user.findUnique.mockResolvedValue(mockUser)

    const { req, res } = createMocks({
      method: 'POST',
      body: {
        email: 'test@example.com',
        password: 'password123'
      }
    })

    await loginHandler(req, res)

    expect(res._getStatusCode()).toBe(200)
    expect(JSON.parse(res._getData())).toMatchObject({
      success: true,
      user: {
        id: 'user-id',
        email: 'test@example.com'
      }
    })
  })

  it('should reject invalid credentials', async () => {
    mockPrisma.user.findUnique.mockResolvedValue(null)

    const { req, res } = createMocks({
      method: 'POST',
      body: {
        email: 'nonexistent@example.com',
        password: 'wrongpassword'
      }
    })

    await loginHandler(req, res)

    expect(res._getStatusCode()).toBe(401)
    expect(JSON.parse(res._getData())).toMatchObject({
      success: false,
      error: 'Invalid credentials'
    })
  })

  it('should reject inactive user', async () => {
    const mockUser = {
      id: 'user-id',
      email: 'test@example.com',
      hashedPassword: 'hashed_password123',
      isActive: false
    }

    mockPrisma.user.findUnique.mockResolvedValue(mockUser)

    const { req, res } = createMocks({
      method: 'POST',
      body: {
        email: 'test@example.com',
        password: 'password123'
      }
    })

    await loginHandler(req, res)

    expect(res._getStatusCode()).toBe(403)
    expect(JSON.parse(res._getData())).toMatchObject({
      success: false,
      error: 'Account is inactive'
    })
  })

  it('should handle locked account', async () => {
    const mockUser = {
      id: 'user-id',
      email: 'test@example.com',
      hashedPassword: 'hashed_password123',
      isActive: true,
      failedLoginAttempts: 5,
      lockedUntil: new Date(Date.now() + 3600000) // 1 hour from now
    }

    mockPrisma.user.findUnique.mockResolvedValue(mockUser)

    const { req, res } = createMocks({
      method: 'POST',
      body: {
        email: 'test@example.com',
        password: 'password123'
      }
    })

    await loginHandler(req, res)

    expect(res._getStatusCode()).toBe(423)
    expect(JSON.parse(res._getData())).toMatchObject({
      success: false,
      error: 'Account is locked'
    })
  })

  it('should validate required fields', async () => {
    const { req, res } = createMocks({
      method: 'POST',
      body: {}
    })

    await loginHandler(req, res)

    expect(res._getStatusCode()).toBe(400)
    expect(JSON.parse(res._getData())).toMatchObject({
      success: false,
      error: 'Email and password are required'
    })
  })
})

describe('/api/auth/register', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('should register new user successfully', async () => {
    const mockUser = {
      id: 'new-user-id',
      email: 'newuser@example.com',
      phone: 'PHONE_PLACEHOLDER',
      firstName: 'John',
      lastName: 'Doe'
    }

    mockPrisma.user.findUnique.mockResolvedValue(null) // User doesn't exist
    mockPrisma.user.create.mockResolvedValue(mockUser)

    const { req, res } = createMocks({
      method: 'POST',
      body: {
        email: 'newuser@example.com',
        phone: 'PHONE_PLACEHOLDER',
        password: 'password123',
        firstName: 'John',
        lastName: 'Doe'
      }
    })

    await registerHandler(req, res)

    expect(res._getStatusCode()).toBe(201)
    expect(JSON.parse(res._getData())).toMatchObject({
      success: true,
      user: {
        id: 'new-user-id',
        email: 'newuser@example.com'
      }
    })
  })

  it('should reject duplicate email', async () => {
    const existingUser = {
      id: 'existing-user-id',
      email: 'existing@example.com'
    }

    mockPrisma.user.findUnique.mockResolvedValue(existingUser)

    const { req, res } = createMocks({
      method: 'POST',
      body: {
        email: 'existing@example.com',
        phone: 'PHONE_PLACEHOLDER',
        password: 'password123',
        firstName: 'John',
        lastName: 'Doe'
      }
    })

    await registerHandler(req, res)

    expect(res._getStatusCode()).toBe(409)
    expect(JSON.parse(res._getData())).toMatchObject({
      success: false,
      error: 'User already exists'
    })
  })

  it('should validate required fields', async () => {
    const { req, res } = createMocks({
      method: 'POST',
      body: {
        email: 'test@example.com'
        // Missing other required fields
      }
    })

    await registerHandler(req, res)

    expect(res._getStatusCode()).toBe(400)
    expect(JSON.parse(res._getData())).toMatchObject({
      success: false,
      error: 'All fields are required'
    })
  })

  it('should validate email format', async () => {
    const { req, res } = createMocks({
      method: 'POST',
      body: {
        email: 'invalid-email',
        phone: 'PHONE_PLACEHOLDER',
        password: 'password123',
        firstName: 'John',
        lastName: 'Doe'
      }
    })

    await registerHandler(req, res)

    expect(res._getStatusCode()).toBe(400)
    expect(JSON.parse(res._getData())).toMatchObject({
      success: false,
      error: 'Invalid email format'
    })
  })

  it('should validate phone format', async () => {
    const { req, res } = createMocks({
      method: 'POST',
      body: {
        email: 'test@example.com',
        phone: '123456789', // Invalid phone format
        password: 'password123',
        firstName: 'John',
        lastName: 'Doe'
      }
    })

    await registerHandler(req, res)

    expect(res._getStatusCode()).toBe(400)
    expect(JSON.parse(res._getData())).toMatchObject({
      success: false,
      error: 'Invalid phone format'
    })
  })
})

