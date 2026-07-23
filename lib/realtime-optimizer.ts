// Real-time features optimization for Gold Trading Platform

import { Server as SocketIOServer } from 'socket.io'
import { Server as HTTPServer } from 'http'
import { getRedis } from './redis'
import { measureAsync } from './performance'

export interface RealtimeConfig {
  maxConnections: number
  connectionTimeout: number
  heartbeatInterval: number
  maxReconnectAttempts: number
  compression: boolean
  cors: {
    origin: string[]
    credentials: boolean
  }
}

export interface ConnectionInfo {
  id: string
  userId?: string
  ip: string
  userAgent: string
  connectedAt: Date
  lastActivity: Date
  subscriptions: Set<string>
  isAlive: boolean
}

export class RealtimeOptimizer {
  private static instance: RealtimeOptimizer
  private io: SocketIOServer | null = null
  private connections: Map<string, ConnectionInfo> = new Map()
  private redis: any
  private config: RealtimeConfig
  private heartbeatInterval: NodeJS.Timeout | null = null
  private stats = {
    totalConnections: 0,
    activeConnections: 0,
    messagesSent: 0,
    messagesReceived: 0,
    errors: 0
  }

  static getInstance(): RealtimeOptimizer {
    if (!RealtimeOptimizer.instance) {
      RealtimeOptimizer.instance = new RealtimeOptimizer()
    }
    return RealtimeOptimizer.instance
  }

  constructor() {
    this.redis = getRedis()
    this.config = {
      maxConnections: 10000,
      connectionTimeout: 30000,
      heartbeatInterval: 30000,
      maxReconnectAttempts: 5,
      compression: true,
      cors: {
        origin: process.env.ALLOWED_ORIGINS?.split(',') || [
          'http://localhost:3000'
        ],
        credentials: true
      }
    }
  }

  // Initialize Socket.IO server with optimizations
  initialize(server: HTTPServer): SocketIOServer {
    if (this.io) {
      return this.io
    }

    this.io = new SocketIOServer(server, {
      cors: this.config.cors,
      // Note: compression option not available in this Socket.IO version
      // compression: this.config.compression,
      pingTimeout: this.config.connectionTimeout,
      pingInterval: this.config.heartbeatInterval,
      transports: ['websocket', 'polling'],
      allowEIO3: true,
      // Performance optimizations
      maxHttpBufferSize: 1e6, // 1MB
      serveClient: false,
      // Connection management
      connectionStateRecovery: {
        maxDisconnectionDuration: 2 * 60 * 1000, // 2 minutes
        skipMiddlewares: true
      }
    })

    this.setupEventHandlers()
    this.startHeartbeat()
    this.setupRedisAdapter()

    return this.io
  }

  private setupEventHandlers() {
    if (!this.io) return

    this.io.on('connection', (socket) => {
      this.handleConnection(socket)
    })

    // Handle server events
    this.io.engine.on('connection_error', (err) => {
      console.error('Socket.IO connection error:', err)
      this.stats.errors++
    })
  }

  private handleConnection(socket: any) {
    const connectionInfo: ConnectionInfo = {
      id: socket.id,
      ip: socket.handshake.address,
      userAgent: socket.handshake.headers['user-agent'] || 'unknown',
      connectedAt: new Date(),
      lastActivity: new Date(),
      subscriptions: new Set(),
      isAlive: true
    }

    this.connections.set(socket.id, connectionInfo)
    this.stats.totalConnections++
    this.stats.activeConnections++

    console.log(
      `Client connected: ${socket.id} (Total: ${this.stats.activeConnections})`
    )

    // Handle authentication
    socket.on('authenticate', async (data: { token: string }) => {
      try {
        const userId = await this.authenticateUser(data.token)
        if (userId) {
          connectionInfo.userId = userId
          socket.join(`user:${userId}`)
          socket.emit('authenticated', { userId })
        }
      } catch (error) {
        socket.emit('auth_error', { message: 'Authentication failed' })
      }
    })

    // Handle subscriptions
    socket.on('subscribe', (channels: string[]) => {
      this.handleSubscription(socket, channels)
    })

    socket.on('unsubscribe', (channels: string[]) => {
      this.handleUnsubscription(socket, channels)
    })

    // Handle custom events
    socket.on('price_update', (data: any) => {
      this.handlePriceUpdate(socket, data)
    })

    socket.on('trade_executed', (data: any) => {
      this.handleTradeExecuted(socket, data)
    })

    // Handle disconnection
    socket.on('disconnect', (reason: any) => {
      this.handleDisconnection(socket, reason)
    })

    // Handle ping/pong for connection health
    socket.on('ping', () => {
      connectionInfo.lastActivity = new Date()
      socket.emit('pong')
    })

    // Send initial data
    this.sendInitialData(socket)
  }

  private async handleSubscription(socket: any, channels: string[]) {
    const connectionInfo = this.connections.get(socket.id)
    if (!connectionInfo) return

    for (const channel of channels) {
      if (this.isValidChannel(channel)) {
        socket.join(channel)
        connectionInfo.subscriptions.add(channel)
        console.log(`Client ${socket.id} subscribed to ${channel}`)
      }
    }
  }

  private handleUnsubscription(socket: any, channels: string[]) {
    const connectionInfo = this.connections.get(socket.id)
    if (!connectionInfo) return

    for (const channel of channels) {
      socket.leave(channel)
      connectionInfo.subscriptions.delete(channel)
      console.log(`Client ${socket.id} unsubscribed from ${channel}`)
    }
  }

  private async handlePriceUpdate(socket: any, data: any) {
    try {
      // Broadcast price update to all clients subscribed to price channels
      this.io?.to('prices').emit('price_update', data)

      // Store in Redis for persistence
      await this.redis.setex(`price:${data.symbol}`, 60, JSON.stringify(data))

      this.stats.messagesSent++
    } catch (error) {
      console.error('Price update error:', error)
      this.stats.errors++
    }
  }

  private async handleTradeExecuted(socket: any, data: any) {
    try {
      // Broadcast trade execution to relevant users
      this.io?.to(`user:${data.userId}`).emit('trade_executed', data)
      this.io?.to('trades').emit('trade_executed', data)

      this.stats.messagesSent++
    } catch (error) {
      console.error('Trade execution error:', error)
      this.stats.errors++
    }
  }

  private handleDisconnection(socket: any, reason: string) {
    const connectionInfo = this.connections.get(socket.id)
    if (connectionInfo) {
      this.connections.delete(socket.id)
      this.stats.activeConnections--
      console.log(
        `Client disconnected: ${socket.id} (Reason: ${reason}) (Active: ${this.stats.activeConnections})`
      )
    }
  }

  private async sendInitialData(socket: any) {
    try {
      // Send current prices
      const prices = await this.getCurrentPrices()
      socket.emit('initial_prices', prices)

      // Send user-specific data if authenticated
      const connectionInfo = this.connections.get(socket.id)
      if (connectionInfo?.userId) {
        const userData = await this.getUserData(connectionInfo.userId)
        socket.emit('user_data', userData)
      }
    } catch (error) {
      console.error('Error sending initial data:', error)
    }
  }

  // Broadcast methods
  async broadcastToChannel(channel: string, event: string, data: any) {
    if (!this.io) return

    try {
      await measureAsync(`broadcast:${channel}:${event}`, async () => {
        this.io!.to(channel).emit(event, data)
      })
      this.stats.messagesSent++
    } catch (error) {
      console.error(`Broadcast error to ${channel}:`, error)
      this.stats.errors++
    }
  }

  async broadcastToUser(userId: string, event: string, data: any) {
    await this.broadcastToChannel(`user:${userId}`, event, data)
  }

  async broadcastToAll(event: string, data: any) {
    await this.broadcastToChannel('all', event, data)
  }

  // Price updates
  async updatePrice(symbol: string, price: number, change: number) {
    const data = {
      symbol,
      price,
      change,
      timestamp: Date.now()
    }

    await this.broadcastToChannel('prices', 'price_update', data)

    // Store in Redis
    await this.redis.setex(`price:${symbol}`, 60, JSON.stringify(data))
  }

  // Trade notifications
  async notifyTradeExecuted(trade: any) {
    await this.broadcastToUser(trade.userId, 'trade_executed', trade)
    await this.broadcastToChannel('trades', 'trade_executed', trade)
  }

  // System notifications
  async notifySystem(
    message: string,
    type: 'info' | 'warning' | 'error' = 'info'
  ) {
    await this.broadcastToAll('system_notification', {
      message,
      type,
      timestamp: Date.now()
    })
  }

  // Connection management
  private startHeartbeat() {
    this.heartbeatInterval = setInterval(() => {
      this.checkConnections()
    }, this.config.heartbeatInterval)
  }

  private checkConnections() {
    const now = new Date()
    const timeout = this.config.connectionTimeout

    for (const [socketId, connection] of this.connections) {
      const timeSinceActivity =
        now.getTime() - connection.lastActivity.getTime()

      if (timeSinceActivity > timeout) {
        console.log(`Connection ${socketId} timed out`)
        this.connections.delete(socketId)
        this.stats.activeConnections--

        // Disconnect the socket
        const socket = this.io?.sockets.sockets.get(socketId)
        if (socket) {
          socket.disconnect(true)
        }
      }
    }
  }

  // Redis adapter for scaling
  private setupRedisAdapter() {
    if (!this.io) return

    // Only setup Redis adapter if queue is enabled and Redis URL is provided
    const queueEnabled = process.env.QUEUE_ENABLED === 'true'
    const redisUrl = process.env.REDIS_URL

    if (!queueEnabled || !redisUrl) {
      console.log(
        'ℹ️ Redis adapter disabled (QUEUE_ENABLED=false or no REDIS_URL)'
      )
      return
    }

    try {
      // Use Redis adapter for horizontal scaling
      const [{ createAdapter }, { createClient }] = await Promise.all([
        import('@socket.io/redis-adapter'),
        import('redis')
      ])

      const pubClient = createClient({ url: redisUrl })
      const subClient = pubClient.duplicate()

      this.io.adapter(createAdapter(pubClient, subClient))
      console.log('✅ Redis adapter enabled for Socket.IO')
    } catch (error: any) {
      console.warn('⚠️ Failed to setup Redis adapter:', error.message)
    }
  }

  // Utility methods
  private isValidChannel(channel: string): boolean {
    const validChannels = ['prices', 'trades', 'notifications', 'system', 'all']

    return validChannels.includes(channel) || channel.startsWith('user:')
  }

  private async authenticateUser(token: string): Promise<string | null> {
    // Implement JWT token validation
    try {
      // This would typically validate JWT and return user ID
      return 'user_id_from_token'
    } catch {
      return null
    }
  }

  private async getCurrentPrices(): Promise<any> {
    try {
      const keys = await this.redis.keys('price:*')
      const prices = await this.redis.mget(...keys)

      return prices.map((price: string, index: number) => {
        const symbol = keys[index].replace('price:', '')
        return { symbol, ...JSON.parse(price) }
      })
    } catch {
      return []
    }
  }

  private async getUserData(userId: string): Promise<any> {
    // Implement user data fetching
    return { userId, balance: 0, trades: [] }
  }

  // Statistics and monitoring
  getStats() {
    return {
      ...this.stats,
      connections: Array.from(this.connections.values()),
      config: this.config
    }
  }

  getConnectionInfo(socketId: string): ConnectionInfo | undefined {
    return this.connections.get(socketId)
  }

  // Cleanup
  destroy() {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval)
    }

    if (this.io) {
      this.io.close()
    }

    this.connections.clear()
  }
}

// Global realtime optimizer instance
export const realtimeOptimizer = RealtimeOptimizer.getInstance()

// Event-driven architecture utilities
export class EventBus {
  private static instance: EventBus
  private listeners: Map<string, Set<Function>> = new Map()
  private redis: any

  static getInstance(): EventBus {
    if (!EventBus.instance) {
      EventBus.instance = new EventBus()
    }
    return EventBus.instance
  }

  constructor() {
    this.redis = getRedis()
    this.setupRedisSubscriber()
  }

  // Subscribe to events
  on(event: string, callback: Function) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set())
    }
    this.listeners.get(event)!.add(callback)
  }

  // Unsubscribe from events
  off(event: string, callback: Function) {
    const eventListeners = this.listeners.get(event)
    if (eventListeners) {
      eventListeners.delete(callback)
    }
  }

  // Emit events
  async emit(event: string, data: any) {
    // Local listeners
    const eventListeners = this.listeners.get(event)
    if (eventListeners) {
      for (const callback of eventListeners) {
        try {
          await callback(data)
        } catch (error) {
          console.error(`Event listener error for ${event}:`, error)
        }
      }
    }

    // Redis pub/sub for distributed events
    await this.redis.publish(`events:${event}`, JSON.stringify(data))
  }

  // Setup Redis subscriber
  private setupRedisSubscriber() {
    this.redis.subscribe('events:*', (err: any) => {
      if (err) {
        console.error('Redis subscription error:', err)
      }
    })

    this.redis.on('message', (channel: string, message: string) => {
      const event = channel.replace('events:', '')
      const data = JSON.parse(message)

      const eventListeners = this.listeners.get(event)
      if (eventListeners) {
        for (const callback of eventListeners) {
          try {
            callback(data)
          } catch (error) {
            console.error(`Redis event listener error for ${event}:`, error)
          }
        }
      }
    })
  }
}

// Global event bus instance
export const eventBus = EventBus.getInstance()
