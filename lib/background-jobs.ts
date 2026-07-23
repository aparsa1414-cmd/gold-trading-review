// Background job processing system for Gold Trading Platform

import { getRedis } from './redis'
import { measureAsync } from './performance'

// Conditional BullMQ imports to prevent server build failures
const queueDisabled = process.env.QUEUE_ENABLED !== 'true'

// Lazy initialization of BullMQ
let bullmqModule: any = null
let bullmqLoadError: Error | null = null

async function loadBullMQ() {
  if (bullmqModule) return bullmqModule
  if (bullmqLoadError) throw bullmqLoadError

  try {
    bullmqModule = await import('bullmq')
    return bullmqModule
  } catch (error) {
    bullmqLoadError = error as Error
    throw error
  }
}

// Type definitions
type Queue<T = any> = any
type Worker<T = any> = any
type Job<T = any> = any
type QueueEvents = any

// Job types and interfaces
export interface JobData {
  type: string
  payload: any
  priority?: number
  delay?: number
  attempts?: number
  backoff?: {
    type: 'exponential' | 'fixed'
    delay: number
  }
}

export interface JobResult {
  success: boolean
  data?: any
  error?: string
  duration: number
}

// Job processor interface
export interface JobProcessor {
  process(job: Job<JobData>): Promise<JobResult>
  onSuccess?(job: Job<JobData>, result: JobResult): Promise<void>
  onFailure?(job: Job<JobData>, error: Error): Promise<void>
}

// Background job manager
export class BackgroundJobManager {
  private static instance: BackgroundJobManager
  private queues: Map<string, Queue> = new Map()
  private workers: Map<string, Worker> = new Map()
  private processors: Map<string, JobProcessor> = new Map()
  private redis: any

  static getInstance(): BackgroundJobManager {
    if (!BackgroundJobManager.instance) {
      BackgroundJobManager.instance = new BackgroundJobManager()
    }
    return BackgroundJobManager.instance
  }

  constructor() {
    this.redis = queueDisabled ? null : getRedis()
    if (!queueDisabled) {
      // Initialize queues asynchronously without blocking constructor
      this.setupDefaultQueues().catch((err) => {
        console.warn('Failed to setup default queues:', err)
      })
    }
  }

  // Setup default queues
  private async setupDefaultQueues() {
    const defaultQueues = [
      'email',
      'sms',
      'data-processing',
      'reports',
      'notifications',
      'cleanup',
      'analytics'
    ]

    for (const queueName of defaultQueues) {
      await this.createQueue(queueName)
    }
  }

  // Create a new queue
  async createQueue(name: string, options: any = {}): Promise<Queue> {
    if (this.queues.has(name)) {
      return this.queues.get(name)!
    }

    if (queueDisabled) {
      const mockQueue = {
        add: async () => ({ id: 'mock', ok: true }),
        close: async () => {},
        getWaiting: async () => [],
        getActive: async () => [],
        getCompleted: async () => [],
        getFailed: async () => [],
        getDelayed: async () => [],
        pause: async () => {},
        resume: async () => {},
        clean: async () => {}
      }
      this.queues.set(name, mockQueue as any)
      return mockQueue as any
    }

    try {
      const bullmq = await loadBullMQ()
      const queue = new bullmq.Queue(name, {
        connection: this.redis,
        defaultJobOptions: {
          removeOnComplete: 100,
          removeOnFail: 50,
          attempts: 3,
          backoff: {
            type: 'exponential',
            delay: 2000
          }
        },
        ...options
      })

      this.queues.set(name, queue)
      return queue
    } catch (error) {
      console.warn('BullMQ queue creation failed, using mock:', error)
      const mockQueue = {
        add: async () => ({ id: 'mock', ok: true }),
        close: async () => {},
        getWaiting: async () => [],
        getActive: async () => [],
        getCompleted: async () => [],
        getFailed: async () => [],
        getDelayed: async () => [],
        pause: async () => {},
        resume: async () => {},
        clean: async () => {}
      }
      this.queues.set(name, mockQueue as any)
      return mockQueue as any
    }
  }

  // Register a job processor
  async registerProcessor(
    queueName: string,
    processor: JobProcessor
  ): Promise<void> {
    this.processors.set(queueName, processor)

    // Create worker if it doesn't exist
    if (!this.workers.has(queueName)) {
      await this.createWorker(queueName)
    }
  }

  // Create a worker for a queue
  private async createWorker(queueName: string): Promise<Worker> {
    if (queueDisabled) {
      const mockWorker = {
        close: async () => {},
        on: () => {}
      }
      this.workers.set(queueName, mockWorker as any)
      return mockWorker as any
    }

    try {
      const bullmq = await loadBullMQ()
      const worker = new bullmq.Worker(
        queueName,
        async (job: Job<JobData>) => {
          const processor = this.processors.get(queueName)
          if (!processor) {
            throw new Error(`No processor registered for queue: ${queueName}`)
          }

          const startTime = Date.now()
          let result: JobResult

          try {
            result = await measureAsync(`job:${queueName}:${job.id}`, () =>
              processor.process(job)
            )
            result.duration = Date.now() - startTime

            if (result.success && processor.onSuccess) {
              await processor.onSuccess(job, result)
            }

            return result
          } catch (error) {
            result = {
              success: false,
              error: error instanceof Error ? error.message : 'Unknown error',
              duration: Date.now() - startTime
            }

            if (processor.onFailure) {
              await processor.onFailure(job, error as Error)
            }

            throw error
          }
        },
        {
          connection: this.redis,
          concurrency: 5,
          limiter: {
            max: 100,
            duration: 60000 // 100 jobs per minute
          }
        }
      )

      // Setup worker event handlers
      worker.on('completed', (job: any) => {
        console.log(`Job ${job.id} completed in queue ${queueName}`)
      })

      worker.on('failed', (job: any, err: any) => {
        console.error(
          `Job ${job?.id} failed in queue ${queueName}:`,
          err.message
        )
      })

      worker.on('error', (err: any) => {
        console.error(`Worker error in queue ${queueName}:`, err)
      })

      this.workers.set(queueName, worker)
      return worker
    } catch (error) {
      console.warn('BullMQ worker creation failed, using mock:', error)
      const mockWorker = {
        close: async () => {},
        on: () => {}
      }
      this.workers.set(queueName, mockWorker as any)
      return mockWorker as any
    }
  }

  // Add a job to a queue
  async addJob(
    queueName: string,
    jobData: JobData,
    options: any = {}
  ): Promise<Job<JobData>> {
    let queue = this.queues.get(queueName)
    if (!queue) {
      queue = await this.createQueue(queueName)
    }

    return measureAsync(`addJob:${queueName}`, async () => {
      if (queueDisabled) {
        return { id: 'mock', ok: true } as any
      }
      return queue.add(jobData.type, jobData, {
        priority: jobData.priority || 0,
        delay: jobData.delay || 0,
        attempts: jobData.attempts || 3,
        backoff: jobData.backoff || {
          type: 'exponential',
          delay: 2000
        },
        ...options
      })
    })
  }

  // Add multiple jobs at once
  async addBulkJobs(
    queueName: string,
    jobs: Array<{ data: JobData; options?: any }>
  ): Promise<Job<JobData>[]> {
    const queue = this.queues.get(queueName)
    if (!queue) {
      throw new Error(`Queue ${queueName} does not exist`)
    }

    return measureAsync(`addBulkJobs:${queueName}:${jobs.length}`, () =>
      queue.addBulk(
        jobs.map((job) => ({
          name: job.data.type,
          data: job.data,
          opts: job.options || {}
        }))
      )
    )
  }

  // Get queue statistics
  async getQueueStats(queueName: string): Promise<any> {
    const queue = this.queues.get(queueName)
    if (!queue) {
      throw new Error(`Queue ${queueName} does not exist`)
    }

    const [waiting, active, completed, failed, delayed] = await Promise.all([
      queue.getWaiting(),
      queue.getActive(),
      queue.getCompleted(),
      queue.getFailed(),
      queue.getDelayed()
    ])

    return {
      name: queueName,
      waiting: waiting.length,
      active: active.length,
      completed: completed.length,
      failed: failed.length,
      delayed: delayed.length,
      total:
        waiting.length +
        active.length +
        completed.length +
        failed.length +
        delayed.length
    }
  }

  // Get all queue statistics
  async getAllQueueStats(): Promise<any[]> {
    const stats = []
    for (const queueName of this.queues.keys()) {
      stats.push(await this.getQueueStats(queueName))
    }
    return stats
  }

  // Pause a queue
  async pauseQueue(queueName: string): Promise<void> {
    const queue = this.queues.get(queueName)
    if (!queue) {
      throw new Error(`Queue ${queueName} does not exist`)
    }

    await queue.pause()
  }

  // Resume a queue
  async resumeQueue(queueName: string): Promise<void> {
    const queue = this.queues.get(queueName)
    if (!queue) {
      throw new Error(`Queue ${queueName} does not exist`)
    }

    await queue.resume()
  }

  // Clean up old jobs
  async cleanQueue(queueName: string, grace: number = 60000): Promise<void> {
    const queue = this.queues.get(queueName)
    if (!queue) {
      throw new Error(`Queue ${queueName} does not exist`)
    }

    await queue.clean(grace, 100, 'completed')
    await queue.clean(grace, 50, 'failed')
  }

  // Close all queues and workers
  async close(): Promise<void> {
    // Close all workers
    for (const [name, worker] of this.workers) {
      await worker.close()
      console.log(`Worker ${name} closed`)
    }

    // Close all queues
    for (const [name, queue] of this.queues) {
      await queue.close()
      console.log(`Queue ${name} closed`)
    }
  }
}

// Specific job processors
export class EmailJobProcessor implements JobProcessor {
  async process(job: Job<JobData>): Promise<JobResult> {
    const { to, subject, template, data } = job.data.payload

    try {
      // Simulate email sending
      await new Promise((resolve) => setTimeout(resolve, 1000))

      console.log(`Email sent to ${to}: ${subject}`)

      return {
        success: true,
        data: { messageId: `email_${Date.now()}` },
        duration: 0
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Email sending failed',
        duration: 0
      }
    }
  }

  async onSuccess(job: Job<JobData>, result: JobResult): Promise<void> {
    console.log(`Email job ${job.id} completed successfully`)
  }

  async onFailure(job: Job<JobData>, error: Error): Promise<void> {
    console.error(`Email job ${job.id} failed:`, error.message)
  }
}

export class SMSJobProcessor implements JobProcessor {
  async process(job: Job<JobData>): Promise<JobResult> {
    const { to, message, template } = job.data.payload

    try {
      // Simulate SMS sending
      await new Promise((resolve) => setTimeout(resolve, 500))

      console.log(`SMS sent to ${to}: ${message}`)

      return {
        success: true,
        data: { messageId: `sms_${Date.now()}` },
        duration: 0
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'SMS sending failed',
        duration: 0
      }
    }
  }
}

export class DataProcessingJobProcessor implements JobProcessor {
  async process(job: Job<JobData>): Promise<JobResult> {
    const { operation, data } = job.data.payload

    try {
      let result: any

      switch (operation) {
        case 'calculate-portfolio':
          result = await this.calculatePortfolio(data)
          break
        case 'generate-report':
          result = await this.generateReport(data)
          break
        case 'process-transactions':
          result = await this.processTransactions(data)
          break
        default:
          throw new Error(`Unknown operation: ${operation}`)
      }

      return {
        success: true,
        data: result,
        duration: 0
      }
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error ? error.message : 'Data processing failed',
        duration: 0
      }
    }
  }

  private async calculatePortfolio(data: any): Promise<any> {
    // Simulate portfolio calculation
    await new Promise((resolve) => setTimeout(resolve, 2000))
    return { totalValue: 100000, assets: [] }
  }

  private async generateReport(data: any): Promise<any> {
    // Simulate report generation
    await new Promise((resolve) => setTimeout(resolve, 3000))
    return { reportId: `report_${Date.now()}` }
  }

  private async processTransactions(data: any): Promise<any> {
    // Simulate transaction processing
    await new Promise((resolve) => setTimeout(resolve, 1500))
    return { processed: data.length }
  }
}

export class CleanupJobProcessor implements JobProcessor {
  async process(job: Job<JobData>): Promise<JobResult> {
    const { type, olderThan } = job.data.payload

    try {
      let cleaned = 0

      switch (type) {
        case 'old-sessions':
          cleaned = await this.cleanOldSessions(olderThan)
          break
        case 'old-logs':
          cleaned = await this.cleanOldLogs(olderThan)
          break
        case 'temp-files':
          cleaned = await this.cleanTempFiles(olderThan)
          break
        default:
          throw new Error(`Unknown cleanup type: ${type}`)
      }

      return {
        success: true,
        data: { cleaned },
        duration: 0
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Cleanup failed',
        duration: 0
      }
    }
  }

  private async cleanOldSessions(olderThan: Date): Promise<number> {
    // Simulate session cleanup
    await new Promise((resolve) => setTimeout(resolve, 1000))
    return 50
  }

  private async cleanOldLogs(olderThan: Date): Promise<number> {
    // Simulate log cleanup
    await new Promise((resolve) => setTimeout(resolve, 2000))
    return 1000
  }

  private async cleanTempFiles(olderThan: Date): Promise<number> {
    // Simulate temp file cleanup
    await new Promise((resolve) => setTimeout(resolve, 500))
    return 25
  }
}

// Global job manager instance
export const jobManager = BackgroundJobManager.getInstance()

// Initialize default processors (lazy initialization to avoid BullMQ import at build time)
if (!queueDisabled) {
  // Only initialize processors if queue is enabled
  // This will be called lazily when needed
  const initProcessors = async () => {
    await jobManager.registerProcessor('email', new EmailJobProcessor())
    await jobManager.registerProcessor('sms', new SMSJobProcessor())
    await jobManager.registerProcessor(
      'data-processing',
      new DataProcessingJobProcessor()
    )
    await jobManager.registerProcessor('cleanup', new CleanupJobProcessor())
  }
  // Initialize in background, but don't block
  initProcessors().catch((err) =>
    console.warn('Failed to initialize job processors:', err)
  )
}

// Utility functions for common job operations
export const jobUtils = {
  // Send email
  async sendEmail(
    to: string,
    subject: string,
    template: string,
    data: any = {}
  ) {
    return jobManager.addJob('email', {
      type: 'send-email',
      payload: { to, subject, template, data }
    })
  },

  // Send SMS
  async sendSMS(to: string, message: string, template?: string) {
    return jobManager.addJob('sms', {
      type: 'send-sms',
      payload: { to, message, template }
    })
  },

  // Process data
  async processData(operation: string, data: any) {
    return jobManager.addJob('data-processing', {
      type: 'process-data',
      payload: { operation, data }
    })
  },

  // Schedule cleanup
  async scheduleCleanup(type: string, olderThan: Date) {
    return jobManager.addJob('cleanup', {
      type: 'cleanup',
      payload: { type, olderThan }
    })
  }
}
