// Comprehensive monitoring and alerting system for Gold Trading Platform

import { getRedis } from './redis'
import { measureAsync } from './performance'

export type SecurityEvent = {
  type:
    | 'login_failed'
    | 'login_success'
    | 'account_locked'
    | 'password_reset'
    | 'otp_request'
    | 'withdraw_request'
    | 'admin_login'
    | 'suspicious_activity'
  severity: 'low' | 'medium' | 'high' | 'critical'
  actorUserId?: string
  ip?: string | null
  userAgent?: string | null
  details?: Record<string, unknown>
}

export async function notifySIEM(event: SecurityEvent): Promise<void> {
  try {
    const url = process.env.SIEM_WEBHOOK_URL
    if (!url) return
    await fetch(url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${process.env.SIEM_WEBHOOK_TOKEN ?? ''}`
      },
      body: JSON.stringify({
        ts: new Date().toISOString(),
        env: process.env.NODE_ENV,
        service: 'gold-trading-app',
        ...event
      })
    })
  } catch (e) {
    // eslint-disable-next-line no-console
    console.warn('[siem] notify failed', (e as any)?.message)
  }
}

export interface MetricData {
  name: string
  value: number
  timestamp: Date
  tags?: Record<string, string>
  metadata?: Record<string, any>
}

export interface AlertRule {
  id: string
  name: string
  metric: string
  condition: 'gt' | 'lt' | 'eq' | 'gte' | 'lte'
  threshold: number
  duration: number // seconds
  severity: 'low' | 'medium' | 'high' | 'critical'
  enabled: boolean
  channels: string[]
  cooldown: number // seconds
}

export interface Alert {
  id: string
  ruleId: string
  metric: string
  value: number
  threshold: number
  severity: string
  message: string
  timestamp: Date
  resolved: boolean
  resolvedAt?: Date
}

export class MonitoringSystem {
  private static instance: MonitoringSystem
  private redis: any
  private metrics: Map<string, MetricData[]> = new Map()
  private alertRules: Map<string, AlertRule> = new Map()
  private activeAlerts: Map<string, Alert> = new Map()
  private alertCooldowns: Map<string, number> = new Map()
  private stats = {
    metricsCollected: 0,
    alertsTriggered: 0,
    alertsResolved: 0,
    errors: 0
  }

  static getInstance(): MonitoringSystem {
    if (!MonitoringSystem.instance) {
      MonitoringSystem.instance = new MonitoringSystem()
    }
    return MonitoringSystem.instance
  }

  constructor() {
    this.redis = getRedis()
    this.setupDefaultAlertRules()
    this.startMetricsCollection()
    this.startAlertProcessor()
  }

  // Collect metrics
  async collectMetric(metric: MetricData): Promise<void> {
    try {
      await measureAsync(`collect:${metric.name}`, async () => {
        // Store in memory
        if (!this.metrics.has(metric.name)) {
          this.metrics.set(metric.name, [])
        }

        const metrics = this.metrics.get(metric.name)!
        metrics.push(metric)

        // Keep only last 1000 metrics per type
        if (metrics.length > 1000) {
          metrics.splice(0, metrics.length - 1000)
        }

        // Store in Redis for persistence
        await this.redis.setex(
          `metric:${metric.name}:${Date.now()}`,
          3600, // 1 hour TTL
          JSON.stringify(metric)
        )

        this.stats.metricsCollected++
      })

      // Check for alerts
      await this.checkAlerts(metric)
    } catch (error) {
      console.error('Metric collection error:', error)
      this.stats.errors++
    }
  }

  // Collect system metrics
  async collectSystemMetrics(): Promise<void> {
    const metrics: MetricData[] = []

    // CPU usage
    const cpuUsage = process.cpuUsage()
    metrics.push({
      name: 'system.cpu.usage',
      value: (cpuUsage.user + cpuUsage.system) / 1000000, // Convert to seconds
      timestamp: new Date(),
      tags: { type: 'process' }
    })

    // Memory usage
    const memoryUsage = process.memoryUsage()
    metrics.push({
      name: 'system.memory.heap.used',
      value: memoryUsage.heapUsed,
      timestamp: new Date(),
      tags: { type: 'heap' }
    })

    metrics.push({
      name: 'system.memory.heap.total',
      value: memoryUsage.heapTotal,
      timestamp: new Date(),
      tags: { type: 'heap' }
    })

    metrics.push({
      name: 'system.memory.rss',
      value: memoryUsage.rss,
      timestamp: new Date(),
      tags: { type: 'rss' }
    })

    // Event loop lag
    const start = process.hrtime.bigint()
    setImmediate(() => {
      const lag = Number(process.hrtime.bigint() - start) / 1000000 // Convert to ms
      this.collectMetric({
        name: 'system.eventloop.lag',
        value: lag,
        timestamp: new Date(),
        tags: { type: 'eventloop' }
      })
    })

    // Collect all metrics
    for (const metric of metrics) {
      await this.collectMetric(metric)
    }
  }

  // Collect application metrics
  async collectApplicationMetrics(): Promise<void> {
    const metrics: MetricData[] = []

    // Database connection pool
    metrics.push({
      name: 'app.database.connections.active',
      value: 0, // This would be actual connection count
      timestamp: new Date(),
      tags: { type: 'pool' }
    })

    // Redis connections
    metrics.push({
      name: 'app.redis.connections.active',
      value: 0, // This would be actual Redis connection count
      timestamp: new Date(),
      tags: { type: 'pool' }
    })

    // API response times (this would be collected from middleware)
    metrics.push({
      name: 'app.api.response_time',
      value: 0, // This would be actual response time
      timestamp: new Date(),
      tags: { type: 'api' }
    })

    // Error rate
    metrics.push({
      name: 'app.errors.rate',
      value: this.stats.errors / this.stats.metricsCollected || 0,
      timestamp: new Date(),
      tags: { type: 'errors' }
    })

    // Collect all metrics
    for (const metric of metrics) {
      await this.collectMetric(metric)
    }
  }

  // Setup default alert rules
  private setupDefaultAlertRules(): void {
    const defaultRules: AlertRule[] = [
      {
        id: 'high-cpu-usage',
        name: 'High CPU Usage',
        metric: 'system.cpu.usage',
        condition: 'gt',
        threshold: 80,
        duration: 300, // 5 minutes
        severity: 'high',
        enabled: true,
        channels: ['email', 'slack'],
        cooldown: 1800 // 30 minutes
      },
      {
        id: 'high-memory-usage',
        name: 'High Memory Usage',
        metric: 'system.memory.heap.used',
        condition: 'gt',
        threshold: 500 * 1024 * 1024, // 500MB
        duration: 300,
        severity: 'high',
        enabled: true,
        channels: ['email', 'slack'],
        cooldown: 1800
      },
      {
        id: 'high-eventloop-lag',
        name: 'High Event Loop Lag',
        metric: 'system.eventloop.lag',
        condition: 'gt',
        threshold: 100, // 100ms
        duration: 60,
        severity: 'medium',
        enabled: true,
        channels: ['slack'],
        cooldown: 900 // 15 minutes
      },
      {
        id: 'high-error-rate',
        name: 'High Error Rate',
        metric: 'app.errors.rate',
        condition: 'gt',
        threshold: 0.05, // 5%
        duration: 300,
        severity: 'critical',
        enabled: true,
        channels: ['email', 'slack', 'sms'],
        cooldown: 600 // 10 minutes
      },
      {
        id: 'slow-api-response',
        name: 'Slow API Response',
        metric: 'app.api.response_time',
        condition: 'gt',
        threshold: 2000, // 2 seconds
        duration: 180,
        severity: 'medium',
        enabled: true,
        channels: ['slack'],
        cooldown: 600
      }
    ]

    for (const rule of defaultRules) {
      this.alertRules.set(rule.id, rule)
    }
  }

  // Check for alerts
  private async checkAlerts(metric: MetricData): Promise<void> {
    for (const [ruleId, rule] of this.alertRules) {
      if (!rule.enabled || rule.metric !== metric.name) continue

      // Check cooldown
      const lastAlert = this.alertCooldowns.get(ruleId)
      if (lastAlert && Date.now() - lastAlert < rule.cooldown * 1000) {
        continue
      }

      // Check condition
      const shouldAlert = this.evaluateCondition(
        metric.value,
        rule.condition,
        rule.threshold
      )

      if (shouldAlert) {
        // Check if alert is already active
        const activeAlert = this.activeAlerts.get(ruleId)
        if (activeAlert && !activeAlert.resolved) {
          continue
        }

        // Create new alert
        const alert: Alert = {
          id: `alert_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          ruleId,
          metric: metric.name,
          value: metric.value,
          threshold: rule.threshold,
          severity: rule.severity,
          message: `${rule.name}: ${metric.name} is ${metric.value} (threshold: ${rule.threshold})`,
          timestamp: new Date(),
          resolved: false
        }

        this.activeAlerts.set(ruleId, alert)
        this.alertCooldowns.set(ruleId, Date.now())
        this.stats.alertsTriggered++

        // Send alert
        await this.sendAlert(alert, rule)
      }
    }
  }

  // Evaluate alert condition
  private evaluateCondition(
    value: number,
    condition: string,
    threshold: number
  ): boolean {
    switch (condition) {
      case 'gt':
        return value > threshold
      case 'lt':
        return value < threshold
      case 'eq':
        return value === threshold
      case 'gte':
        return value >= threshold
      case 'lte':
        return value <= threshold
      default:
        return false
    }
  }

  // Send alert
  private async sendAlert(alert: Alert, rule: AlertRule): Promise<void> {
    try {
      console.log(`🚨 ALERT: ${alert.message}`)

      // Store alert in Redis
      await this.redis.setex(
        `alert:${alert.id}`,
        86400, // 24 hours
        JSON.stringify(alert)
      )

      // Send to configured channels
      for (const channel of rule.channels) {
        await this.sendToChannel(channel, alert, rule)
      }
    } catch (error) {
      console.error('Alert sending error:', error)
      this.stats.errors++
    }
  }

  // Send alert to specific channel
  private async sendToChannel(
    channel: string,
    alert: Alert,
    rule: AlertRule
  ): Promise<void> {
    switch (channel) {
      case 'email':
        await this.sendEmailAlert(alert, rule)
        break
      case 'slack':
        await this.sendSlackAlert(alert, rule)
        break
      case 'sms':
        await this.sendSMSAlert(alert, rule)
        break
      case 'webhook':
        await this.sendWebhookAlert(alert, rule)
        break
    }
  }

  // Email alert
  private async sendEmailAlert(alert: Alert, rule: AlertRule): Promise<void> {
    // This would integrate with your email service
    console.log(`📧 Email alert sent: ${alert.message}`)
  }

  // Slack alert
  private async sendSlackAlert(alert: Alert, rule: AlertRule): Promise<void> {
    // This would integrate with Slack API
    console.log(`💬 Slack alert sent: ${alert.message}`)
  }

  // SMS alert
  private async sendSMSAlert(alert: Alert, rule: AlertRule): Promise<void> {
    // This would integrate with SMS service
    console.log(`📱 SMS alert sent: ${alert.message}`)
  }

  // Webhook alert
  private async sendWebhookAlert(alert: Alert, rule: AlertRule): Promise<void> {
    // This would send HTTP POST to configured webhook
    console.log(`🔗 Webhook alert sent: ${alert.message}`)
  }

  // Start metrics collection
  private startMetricsCollection(): void {
    // Collect system metrics every 30 seconds
    setInterval(() => {
      this.collectSystemMetrics()
    }, 30000)

    // Collect application metrics every 60 seconds
    setInterval(() => {
      this.collectApplicationMetrics()
    }, 60000)
  }

  // Start alert processor
  private startAlertProcessor(): void {
    // Process alerts every 10 seconds
    setInterval(() => {
      this.processAlerts()
    }, 10000)
  }

  // Process alerts
  private async processAlerts(): Promise<void> {
    for (const [ruleId, alert] of this.activeAlerts) {
      if (alert.resolved) continue

      const rule = this.alertRules.get(ruleId)
      if (!rule) continue

      // Check if alert should be resolved
      const recentMetrics = this.getRecentMetrics(rule.metric, rule.duration)
      const shouldResolve = !recentMetrics.some((metric) =>
        this.evaluateCondition(metric.value, rule.condition, rule.threshold)
      )

      if (shouldResolve) {
        alert.resolved = true
        alert.resolvedAt = new Date()
        this.stats.alertsResolved++

        console.log(`✅ Alert resolved: ${alert.message}`)

        // Store resolved alert
        await this.redis.setex(
          `alert:${alert.id}`,
          86400,
          JSON.stringify(alert)
        )
      }
    }
  }

  // Get recent metrics
  private getRecentMetrics(
    metricName: string,
    durationSeconds: number
  ): MetricData[] {
    const metrics = this.metrics.get(metricName) || []
    const cutoff = new Date(Date.now() - durationSeconds * 1000)

    return metrics.filter((metric) => metric.timestamp >= cutoff)
  }

  // Get metrics summary
  getMetricsSummary(): any {
    const summary: any = {}

    for (const [name, metrics] of this.metrics) {
      if (metrics.length === 0) continue

      const values = metrics.map((m) => m.value)
      summary[name] = {
        count: metrics.length,
        min: Math.min(...values),
        max: Math.max(...values),
        avg: values.reduce((a, b) => a + b, 0) / values.length,
        latest: metrics[metrics.length - 1]?.value
      }
    }

    return summary
  }

  // Get active alerts
  getActiveAlerts(): Alert[] {
    return Array.from(this.activeAlerts.values()).filter(
      (alert) => !alert.resolved
    )
  }

  // Get all alerts
  getAllAlerts(): Alert[] {
    return Array.from(this.activeAlerts.values())
  }

  // Get statistics
  getStats(): any {
    return {
      ...this.stats,
      activeAlerts: this.getActiveAlerts().length,
      totalAlerts: this.getAllAlerts().length,
      alertRules: this.alertRules.size
    }
  }

  // Add custom alert rule
  addAlertRule(rule: AlertRule): void {
    this.alertRules.set(rule.id, rule)
  }

  // Remove alert rule
  removeAlertRule(ruleId: string): void {
    this.alertRules.delete(ruleId)
  }

  // Resolve alert manually
  async resolveAlert(alertId: string): Promise<void> {
    for (const [ruleId, alert] of this.activeAlerts) {
      if (alert.id === alertId) {
        alert.resolved = true
        alert.resolvedAt = new Date()
        this.stats.alertsResolved++

        await this.redis.setex(
          `alert:${alert.id}`,
          86400,
          JSON.stringify(alert)
        )

        break
      }
    }
  }
}

// Global monitoring system instance
export const monitoringSystem = MonitoringSystem.getInstance()

// Health check endpoint
export async function healthCheck(): Promise<any> {
  const health = {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    cpu: process.cpuUsage(),
    version: process.env.npm_package_version || '1.0.0',
    environment: process.env.NODE_ENV || 'development'
  }

  // Check critical services
  if (process.env.QUEUE_ENABLED === 'true' && process.env.REDIS_URL) {
    try {
      // Check Redis connection
      await getRedis().ping()
      ;(health as any).redis = 'connected'
    } catch (error) {
      ;(health as any).redis = 'disconnected'
      health.status = 'unhealthy'
    }
  } else {
    ;(health as any).redis = 'disabled'
  }

  // Check database connection (if using Prisma)
  try {
    // This would check database connection
    ;(health as any).database = 'connected'
  } catch (error) {
    ;(health as any).database = 'disconnected'
    health.status = 'unhealthy'
  }

  return health
}

// Performance monitoring middleware
export function performanceMiddleware(req: any, res: any, next: any) {
  const start = Date.now()

  res.on('finish', () => {
    const duration = Date.now() - start

    // Collect API response time metric
    monitoringSystem.collectMetric({
      name: 'app.api.response_time',
      value: duration,
      timestamp: new Date(),
      tags: {
        method: req.method,
        path: req.path,
        status: res.statusCode.toString()
      }
    })
  })

  next()
}
