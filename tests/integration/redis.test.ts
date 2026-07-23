import Redis from 'ioredis'

describe('Redis Integration Tests', () => {
  let redis: Redis

  beforeAll(async () => {
    redis = new Redis({
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379'),
      password: process.env.REDIS_PASSWORD,
      db: 1 // Use test database
    })
  })

  afterAll(async () => {
    await redis.quit()
  })

  beforeEach(async () => {
    // Clean up test data
    await redis.flushdb()
  })

  describe('Basic Operations', () => {
    it('should set and get string values', async () => {
      await redis.set('test-key', 'test-value')
      const value = await redis.get('test-key')
      expect(value).toBe('test-value')
    })

    it('should set and get JSON values', async () => {
      const data = { name: 'John', age: 30 }
      await redis.set('user:1', JSON.stringify(data))
      const value = await redis.get('user:1')
      expect(JSON.parse(value!)).toEqual(data)
    })

    it('should handle expiration', async () => {
      await redis.setex('temp-key', 1, 'temp-value')
      let value = await redis.get('temp-key')
      expect(value).toBe('temp-value')

      // Wait for expiration
      await new Promise((resolve) => setTimeout(resolve, 1100))
      value = await redis.get('temp-key')
      expect(value).toBeNull()
    })

    it('should delete keys', async () => {
      await redis.set('delete-key', 'delete-value')
      await redis.del('delete-key')
      const value = await redis.get('delete-key')
      expect(value).toBeNull()
    })
  })

  describe('Hash Operations', () => {
    it('should set and get hash fields', async () => {
      await redis.hset('user:1', 'name', 'John')
      await redis.hset('user:1', 'email', 'john@example.com')

      const name = await redis.hget('user:1', 'name')
      const email = await redis.hget('user:1', 'email')

      expect(name).toBe('John')
      expect(email).toBe('john@example.com')
    })

    it('should get all hash fields', async () => {
      await redis.hset('user:1', 'name', 'John')
      await redis.hset('user:1', 'email', 'john@example.com')

      const user = await redis.hgetall('user:1')
      expect(user).toEqual({
        name: 'John',
        email: 'john@example.com'
      })
    })

    it('should increment hash field', async () => {
      await redis.hset('user:1', 'balance', '1000')
      await redis.hincrby('user:1', 'balance', 500)

      const balance = await redis.hget('user:1', 'balance')
      expect(balance).toBe('1500')
    })
  })

  describe('Set Operations', () => {
    it('should add and check set members', async () => {
      await redis.sadd('active-users', 'user1', 'user2', 'user3')

      const isMember = await redis.sismember('active-users', 'user1')
      expect(isMember).toBe(1)

      const members = await redis.smembers('active-users')
      expect(members).toContain('user1')
      expect(members).toContain('user2')
      expect(members).toContain('user3')
    })

    it('should remove set members', async () => {
      await redis.sadd('active-users', 'user1', 'user2')
      await redis.srem('active-users', 'user1')

      const isMember = await redis.sismember('active-users', 'user1')
      expect(isMember).toBe(0)
    })
  })

  describe('Sorted Set Operations', () => {
    it('should add and get sorted set members', async () => {
      await redis.zadd('leaderboard', 100, 'player1')
      await redis.zadd('leaderboard', 200, 'player2')
      await redis.zadd('leaderboard', 150, 'player3')

      const topPlayers = await redis.zrevrange(
        'leaderboard',
        0,
        -1,
        'WITHSCORES'
      )
      expect(topPlayers).toEqual([
        'player2',
        '200',
        'player3',
        '150',
        'player1',
        '100'
      ])
    })

    it('should get rank of member', async () => {
      await redis.zadd('leaderboard', 100, 'player1')
      await redis.zadd('leaderboard', 200, 'player2')

      const rank = await redis.zrevrank('leaderboard', 'player2')
      expect(rank).toBe(0) // Highest score, rank 0
    })
  })

  describe('Pub/Sub Operations', () => {
    it('should publish and subscribe to channels', async () => {
      const subscriber = redis.duplicate()

      const messages: string[] = []
      await subscriber.subscribe('test-channel')

      subscriber.on('message', (channel, message) => {
        messages.push(message)
      })

      // Wait for subscription to be ready
      await new Promise((resolve) => setTimeout(resolve, 100))

      await redis.publish('test-channel', 'Hello World')
      await redis.publish('test-channel', 'Test Message')

      // Wait for messages to be received
      await new Promise((resolve) => setTimeout(resolve, 100))

      expect(messages).toContain('Hello World')
      expect(messages).toContain('Test Message')

      await subscriber.quit()
    })
  })

  describe('Rate Limiting', () => {
    it('should implement rate limiting with sliding window', async () => {
      const key = 'rate-limit:user:1'
      const window = 60 // 60 seconds
      const limit = 10 // 10 requests per window

      // Simulate multiple requests
      for (let i = 0; i < 5; i++) {
        const now = Date.now()
        const windowStart = now - window * 1000

        // Remove old entries
        await redis.zremrangebyscore(key, 0, windowStart)

        // Count current requests
        const currentCount = await redis.zcard(key)

        if (currentCount < limit) {
          // Add new request
          await redis.zadd(key, now, `${now}-${i}`)
          await redis.expire(key, window)
        }
      }

      const count = await redis.zcard(key)
      expect(count).toBe(5)
    })
  })

  describe('Caching Strategy', () => {
    it('should implement cache-aside pattern', async () => {
      const key = 'cache:user:1'
      const data = { id: 1, name: 'John', email: 'john@example.com' }

      // Check cache first
      let cached = await redis.get(key)
      expect(cached).toBeNull()

      // Simulate cache miss - fetch from database
      const userData = data

      // Store in cache
      await redis.setex(key, 300, JSON.stringify(userData)) // 5 minutes

      // Check cache again
      cached = await redis.get(key)
      expect(JSON.parse(cached!)).toEqual(data)
    })

    it('should implement write-through caching', async () => {
      const key = 'cache:user:1'
      const data = { id: 1, name: 'John', email: 'john@example.com' }

      // Simulate write-through: update database and cache
      // In real implementation, this would update the database first
      await redis.setex(key, 300, JSON.stringify(data))

      const cached = await redis.get(key)
      expect(JSON.parse(cached!)).toEqual(data)
    })
  })

  describe('Session Management', () => {
    it('should store and retrieve user sessions', async () => {
      const sessionId = 'session-123'
      const sessionData = {
        userId: 'user-1',
        role: 'USER',
        loginTime: Date.now(),
        lastActivity: Date.now()
      }

      await redis.setex(
        `session:${sessionId}`,
        3600,
        JSON.stringify(sessionData)
      )

      const stored = await redis.get(`session:${sessionId}`)
      expect(JSON.parse(stored!)).toEqual(sessionData)
    })

    it('should handle session expiration', async () => {
      const sessionId = 'session-456'
      const sessionData = { userId: 'user-1' }

      await redis.setex(`session:${sessionId}`, 1, JSON.stringify(sessionData))

      // Wait for expiration
      await new Promise((resolve) => setTimeout(resolve, 1100))

      const stored = await redis.get(`session:${sessionId}`)
      expect(stored).toBeNull()
    })
  })

  describe('Error Handling', () => {
    it('should handle connection errors gracefully', async () => {
      const badRedis = new Redis({
        host: 'non-existent-host',
        port: 6379,
        retryDelayOnFailover: 100,
        maxRetriesPerRequest: 1
      })

      await expect(badRedis.get('test')).rejects.toThrow()

      await badRedis.quit()
    })

    it('should handle invalid operations', async () => {
      await expect(redis.hget('string-key', 'field')).rejects.toThrow()
    })
  })
})
