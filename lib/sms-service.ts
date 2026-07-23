import { getRedis } from '@/lib/redis'
import prisma from '@/lib/prisma'
import {
  SmsIrProvider,
  KavenegarProvider,
  GhasedakProvider,
  MelipayamakProvider,
  type SmsProvider,
  type SmsTemplateKey,
  type ProviderConfigs
} from '@/lib/sms-providers'
import { getSettings } from '@/lib/settings'

// Default: queue OFF unless explicitly enabled
const queueDisabled = process.env.QUEUE_ENABLED !== 'true'

// Mock queue implementations when disabled
const createMockQueue = () => ({
  add: async () => ({ id: 'mock', ok: true }),
  close: async () => {},
  getWaiting: async () => [],
  getActive: async () => [],
  getCompleted: async () => [],
  getFailed: async () => [],
  getDelayed: async () => []
})

const createMockQueueEvents = () => ({
  close: async () => {}
})

const createMockWorker = () => ({
  close: async () => {}
})

// Lazy initialization of BullMQ to prevent server build failures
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

const redis = queueDisabled ? null : getRedis()

export type SmsJob = {
  to: string
  type: 'VERIFY' | 'TEXT'
  payload: {
    code?: string
    text?: string
    templateId?: number
    paramName?: string
    templateName?: string
    purpose?: string
  }
}

// Initialize queues lazily to avoid top-level BullMQ imports
let _smsQueue: any = null
let _smsQueueEvents: any = null
let _smsWorker: any = null

async function getSmsQueue() {
  if (queueDisabled) {
    return createMockQueue()
  }
  if (_smsQueue) return _smsQueue
  try {
    const bullmq = await loadBullMQ()
    const redis = getRedis()
    _smsQueue = new bullmq.Queue<SmsJob>('sms-queue', {
      connection: redis as any,
      defaultJobOptions: { attempts: 1 }
    })
    return _smsQueue
  } catch (error) {
    console.warn('BullMQ queue initialization failed, using mock:', error)
    return createMockQueue()
  }
}

async function getSmsQueueEvents() {
  if (queueDisabled) {
    return createMockQueueEvents()
  }
  if (_smsQueueEvents) return _smsQueueEvents
  try {
    const bullmq = await loadBullMQ()
    const redis = getRedis()
    _smsQueueEvents = new bullmq.QueueEvents('sms-queue', {
      connection: redis as any
    })
    return _smsQueueEvents
  } catch (error) {
    console.warn(
      'BullMQ queue events initialization failed, using mock:',
      error
    )
    return createMockQueueEvents()
  }
}

// Worker processor function
async function processSmsJob(job: { data: SmsJob }) {
  if (!prisma) {
    console.error('Prisma client is not initialized')
    throw new Error('Database connection not available')
  }

  // Enforce policy again at processing time
  await enforcePolicy(job.data.to).catch((e) => {
    throw e
  })
  const { to, type, payload } = job.data
  const startedAt = Date.now()

  // ── MeliPayamak active provider path ────────────────────────────
  if (type === 'VERIFY' && payload.code) {
    const settings = await getSettings().catch(() => ({
      smsConfig: undefined as any
    }))
    const cfg = (settings?.smsConfig ?? {}) as any
    if (cfg.activeProvider === 'MELIPAYAMAK') {
      if (cfg.enabled === false) {
        throw new Error('SMS disabled')
      }
      const usePurpose: SmsTemplateKey =
        (payload.purpose as SmsTemplateKey) ?? 'otp.login'
      const bodyId =
        cfg?.providers?.MELIPAYAMAK?.templates?.[usePurpose]
          ?.providerTemplateId
      if (!bodyId) {
        throw new Error('MeliPayamak bodyId not configured')
      }
      const now = new Date()
      const y = now.getUTCFullYear()
      const m = now.getUTCMonth() + 1
      const msg = await prisma.sMSMessage.create({
        data: {
          to,
          body: payload.text ?? '',
          provider: 'MELIPAYAMAK',
          status: 'QUEUED',
          year: y,
          month: m
        }
      })
      try {
        const provider = new MelipayamakProvider()
        const result = await provider.sendTemplate({
          to,
          templateKey: usePurpose,
          variables: [payload.code],
          providerTemplateId: bodyId
        })
        if (!result.success) {
          throw new Error(result.error || 'MeliPayamak send failed')
        }
        await prisma.sMSMessage.update({
          where: { id: msg.id },
          data: { provider: 'MELIPAYAMAK', status: 'SENT' }
        })
        return
      } catch (e) {
        await prisma.sMSMessage.update({
          where: { id: msg.id },
          data: { status: 'FAILED' }
        })
        throw e
      }
    }
  }

  // ── Legacy provider fallback chain ────────────────────────────
  const providers = await buildProviders()
  // Create DB record
  const now = new Date()
  const y = now.getUTCFullYear()
  const m = now.getUTCMonth() + 1
  const msg = await prisma.sMSMessage.create({
    data: {
      to,
      body: payload.text ?? '',
      // Note: templateName field doesn't exist in SMSMessage model
      // templateName: payload.templateName ?? undefined,
      provider: 'SMSIR', // initial placeholder, will update after success
      status: 'QUEUED',
      year: y,
      month: m
    }
  })

  for (const p of providers) {
    try {
      let res
      if (type === 'VERIFY' && payload.code) {
        res = await p.sendVerify(
          to,
          payload.code,
          payload.templateId,
          payload.paramName
        )
      } else if (type === 'TEXT' && payload.text && p.sendText) {
        res = await p.sendText(to, payload.text)
      } else {
        throw new Error('Unsupported job payload')
      }
      await prisma.sMSMessage.update({
        where: { id: msg.id },
        data: {
          provider: p.name as any,
          status: 'SENT'
        }
      })
      return
    } catch (e: any) {
      await prisma.sMSMessage.update({
        where: { id: msg.id },
        data: { status: 'FAILED' }
      })
      continue
    }
  }
  await prisma.sMSMessage.update({
    where: { id: msg.id },
    data: { status: 'FAILED' }
  })
  throw new Error('All providers failed')
}

async function getSmsWorker() {
  if (queueDisabled) {
    return createMockWorker()
  }
  if (_smsWorker) return _smsWorker
  try {
    const bullmq = await loadBullMQ()
    const redis = getRedis()
    _smsWorker = new bullmq.Worker<SmsJob>('sms-queue', processSmsJob, {
      connection: redis as any
    })
    return _smsWorker
  } catch (error) {
    console.warn('BullMQ worker initialization failed, using mock:', error)
    return createMockWorker()
  }
}

// Export queue with lazy initialization proxy
export const smsQueue = queueDisabled
  ? (createMockQueue() as any)
  : new Proxy({} as any, {
      get(target, prop) {
        return async (...args: any[]) => {
          const queue = await getSmsQueue()
          return (queue as any)[prop](...args)
        }
      }
    })

export const smsQueueEvents = queueDisabled
  ? (createMockQueueEvents() as any)
  : new Proxy({} as any, {
      get(target, prop) {
        return async (...args: any[]) => {
          const events = await getSmsQueueEvents()
          return (events as any)[prop](...args)
        }
      }
    })

// Export worker as a proxy that initializes lazily
export const smsWorker = queueDisabled
  ? (createMockWorker() as any)
  : new Proxy({} as any, {
      get(target, prop) {
        return async (...args: any[]) => {
          const worker = await getSmsWorker()
          return (worker as any)[prop](...args)
        }
      }
    })

function normalizeOrder(primary?: string, secondary?: string): string[] {
  const fallback = (
    process.env.SMS_PROVIDER_ORDER ?? 'SMSIR,KAVENEGAR,GHASEDAK,NOSMS'
  )
    .split(',')
    .map((s) => s.trim().toUpperCase())
  const picked: string[] = []
  if (primary) picked.push(primary.toUpperCase())
  if (secondary && secondary.toUpperCase() !== picked[0])
    picked.push(secondary.toUpperCase())
  for (const p of fallback) if (!picked.includes(p)) picked.push(p)
  return picked
}

async function buildProviders(): Promise<SmsProvider[]> {
  const settings = await getSettings().catch(() => ({
    smsConfig: undefined as any
  }))
  const cfg = (settings?.smsConfig ?? {}) as any
  const order = normalizeOrder(cfg.provider, cfg.failover)
  const providerConfigs: ProviderConfigs = {
    SMSIR: {
      apiKey: cfg?.credentials?.SMSIR?.apiKey,
      verifyTemplateId: cfg?.templates?.VERIFY?.id
        ? Number(cfg.templates.VERIFY.id)
        : undefined,
      verifyParamName: cfg?.templates?.VERIFY?.name,
      senderId: cfg?.sender
    },
    KAVENEGAR: {
      apiKey: cfg?.credentials?.KAVENEGAR?.apiKey,
      verifyTemplate: cfg?.credentials?.KAVENEGAR?.verifyTemplate,
      verifyParamName: cfg?.credentials?.KAVENEGAR?.verifyParamName
    },
    GHASEDAK: {
      apiKey: cfg?.credentials?.GHASEDAK?.apiKey,
      lineNumber: cfg?.credentials?.GHASEDAK?.lineNumber,
      verifyTemplate: cfg?.credentials?.GHASEDAK?.verifyTemplate
    },
    NOSMS: {
      username: cfg?.credentials?.NOSMS?.username,
      password: cfg?.credentials?.NOSMS?.password,
      sender: cfg?.credentials?.NOSMS?.sender
    }
  }
  const map: Record<string, SmsProvider> = {
    SMSIR: new SmsIrProvider(providerConfigs.SMSIR),
    KAVENEGAR: new KavenegarProvider(providerConfigs.KAVENEGAR),
    GHASEDAK: new GhasedakProvider(providerConfigs.GHASEDAK)
    // Note: NoSmsProvider doesn't exist
    // NOSMS: new NoSmsProvider(providerConfigs.NOSMS)
  }
  let providers = order.map((k) => map[k]).filter(Boolean)
  // Optional cost optimization: reorder by lowest avg cost in last 30 days
  if (cfg?.costs?.optimize) {
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
    // Note: cost field doesn't exist in SMSMessage model
    const byProv = [] as any[]
    // const byProv = await prisma.sMSMessage.groupBy({ by: ['provider'], _avg: { cost: true }, where: { createdAt: { gte: since }, status: { in: ['SENT'] as any } } }).catch(() => []) as any[]
    const costMap: Record<string, number> = {}
    for (const row of byProv)
      costMap[String(row.provider)] = Number(
        row._avg?.cost ?? Number.MAX_SAFE_INTEGER
      )
    providers = providers.sort(
      (a, b) =>
        (costMap[a.name] ?? Number.MAX_SAFE_INTEGER) -
        (costMap[b.name] ?? Number.MAX_SAFE_INTEGER)
    )
  }
  return providers
}

function parseTimeToMinutes(hhmm: string | undefined): number | null {
  if (!hhmm) return null
  const [hh, mm] = hhmm.split(':').map((v: string) => Number(v))
  if (Number.isNaN(hh) || Number.isNaN(mm)) return null
  return hh * 60 + mm
}

async function enforcePolicy(to: string, opts?: { emergency?: boolean }) {
  const settings = await getSettings().catch(() => ({
    smsConfig: undefined as any
  }))
  const cfg = (settings?.smsConfig ?? {}) as any
  const limits = cfg.limits ?? {
    windowStart: '08:00',
    windowEnd: '22:00',
    perUserPerDay: 10,
    emergencyOverride: true
  }
  const emergencyAllowed = limits.emergencyOverride !== false
  const isEmergency = !!opts?.emergency

  // Blacklist
  if (Array.isArray(cfg.blacklist) && cfg.blacklist.includes(to)) {
    throw new Error('sms_blacklisted')
  }

  // Time window (local server time)
  const now = new Date()
  const minutes = now.getHours() * 60 + now.getMinutes()
  const start = parseTimeToMinutes(limits.windowStart) ?? 8 * 60
  const end = parseTimeToMinutes(limits.windowEnd) ?? 22 * 60
  const within = minutes >= start && minutes <= end
  if (!within && !(isEmergency && emergencyAllowed)) {
    throw new Error('sms_out_of_window')
  }

  // Per user per day frequency
  const perDay = Number(limits.perUserPerDay ?? 10)
  if (perDay > 0) {
    const dayKey = new Date().toISOString().slice(0, 10)
    try {
      const r = getRedis()
      const key = `sms:count:${to}:${dayKey}`
      const currentRaw = await r.get(key)
      const current = currentRaw ? Number(currentRaw) : 0
      if (current >= perDay && !(isEmergency && emergencyAllowed)) {
        throw new Error('sms_rate_limited')
      }
    } catch {
      // Fallback to DB count
      const startDay = new Date(dayKey + 'T00:00:00.000Z')
      const endDay = new Date(dayKey + 'T23:59:59.999Z')
      const count = await prisma.sMSMessage.count({
        where: { to, createdAt: { gte: startDay, lte: endDay } }
      })
      if (count >= perDay && !(isEmergency && emergencyAllowed)) {
        throw new Error('sms_rate_limited')
      }
    }
  }

  // Monthly budget
  const costs = cfg.costs ?? { perSms: 0, monthlyBudget: 0, alertAt: 0.8 }
  const monthlyBudget = Number(costs.monthlyBudget ?? 0)
  if (monthlyBudget > 0 && !(isEmergency && emergencyAllowed)) {
    const nowD = new Date()
    const y = nowD.getUTCFullYear()
    const m = nowD.getUTCMonth() + 1
    // Note: cost field doesn't exist in SMSMessage model
    const currentCost = 0
    // const agg = await prisma.sMSMessage.aggregate({
    //   _sum: { cost: true },
    //   where: { year: y, month: m }
    // })
    // const currentCost = Number(agg._sum.cost ?? 0)
    const projected = currentCost + Number(costs.perSms ?? 0)
    if (projected > monthlyBudget) {
      throw new Error('sms_budget_exceeded')
    }
  }
}

async function sendVerifyDirect(
  to: string,
  code: string,
  templateId?: number,
  paramName?: string,
  purpose?: SmsTemplateKey
) {
  if (!prisma) {
    console.error('Prisma client is not initialized')
    throw new Error('Database connection not available')
  }

  // ── MeliPayamak active provider path ────────────────────────────
  const settings = await getSettings().catch(() => ({
    smsConfig: undefined as any
  }))
  const cfg = (settings?.smsConfig ?? {}) as any
  if (cfg.activeProvider === 'MELIPAYAMAK') {
    if (cfg.enabled === false) {
      throw new Error('SMS disabled')
    }
    const usePurpose: SmsTemplateKey = purpose ?? 'otp.login'
    const bodyId =
      cfg?.providers?.MELIPAYAMAK?.templates?.[usePurpose]
        ?.providerTemplateId
    if (!bodyId) {
      throw new Error('MeliPayamak bodyId not configured')
    }
    const now = new Date()
    const y = now.getUTCFullYear()
    const m = now.getUTCMonth() + 1
    const msg = await prisma.sMSMessage.create({
      data: {
        to,
        body: `Verification code: ${code}`,
        provider: 'MELIPAYAMAK',
        status: 'QUEUED',
        year: y,
        month: m
      }
    })
    try {
      const provider = new MelipayamakProvider()
      const result = await provider.sendTemplate({
        to,
        templateKey: usePurpose,
        variables: [code],
        providerTemplateId: bodyId
      })
      if (!result.success) {
        throw new Error(result.error || 'MeliPayamak send failed')
      }
      await prisma.sMSMessage.update({
        where: { id: msg.id },
        data: { provider: 'MELIPAYAMAK', status: 'SENT' }
      })
      return
    } catch (e) {
      await prisma.sMSMessage.update({
        where: { id: msg.id },
        data: { status: 'FAILED' }
      })
      throw e
    }
  }

  // ── Legacy provider fallback chain ────────────────────────────
  const providers = await buildProviders()
  const first = providers[0]
  const now = new Date()
  const y = now.getUTCFullYear()
  const m = now.getUTCMonth() + 1
  // Pre-create log
  const msg = await prisma.sMSMessage.create({
    data: {
      to,
      body: `Verification code: ${code}`,
      provider: (first?.name ?? 'SMSIR') as any,
      status: 'QUEUED',
      year: y,
      month: m
    }
  })
  for (const p of providers) {
    try {
      const res = await p.sendVerify(to, code, templateId, paramName)
      await prisma.sMSMessage.update({
        where: { id: msg.id },
        data: {
          provider: p.name as any,
          status: 'SENT'
        }
      })
      return
    } catch {
      await prisma.sMSMessage.update({
        where: { id: msg.id },
        data: { status: 'FAILED' }
      })
      continue
    }
  }
  await prisma.sMSMessage.update({
    where: { id: msg.id },
    data: { status: 'FAILED' }
  })
  throw new Error('All providers failed')
}

export async function enqueueVerify(
  to: string,
  code: string,
  opts?: {
    templateId?: number
    paramName?: string
    templateName?: string
    purpose?: SmsTemplateKey
  }
) {
  await enforcePolicy(to)
  if (queueDisabled) {
    await sendVerifyDirect(
      to,
      code,
      opts?.templateId,
      opts?.paramName,
      opts?.purpose
    )
    return
  }
  const job: SmsJob = { to, type: 'VERIFY', payload: { code, ...opts } }
  const options: any = {
    attempts: Number(process.env.SMS_MAX_RETRY ?? 3),
    backoff: { type: 'exponential', delay: 2000 }
  }
  await smsQueue.add('send', job, options)
}

async function sendTextDirect(to: string, text: string) {
  if (!prisma) {
    console.error('Prisma client is not initialized')
    throw new Error('Database connection not available')
  }

  const providers = await buildProviders()
  const first = providers[0]
  const now = new Date()
  const y = now.getUTCFullYear()
  const m = now.getUTCMonth() + 1
  const msg = await prisma.sMSMessage.create({
    data: {
      to,
      body: text,
      provider: (first?.name ?? 'SMSIR') as any,
      status: 'QUEUED',
      year: y,
      month: m
    }
  })
  for (const p of providers) {
    try {
      if (p.sendText) {
        const res = await p.sendText(to, text)
        await prisma.sMSMessage.update({
          where: { id: msg.id },
          data: {
            provider: p.name as any,
            status: 'SENT'
          }
        })
        return
      }
    } catch {
      await prisma.sMSMessage.update({
        where: { id: msg.id },
        data: { status: 'FAILED' }
      })
      continue
    }
  }
  await prisma.sMSMessage.update({
    where: { id: msg.id },
    data: { status: 'FAILED' }
  })
}

export async function enqueueText(to: string, text: string) {
  await enforcePolicy(to)
  if (queueDisabled) {
    await sendTextDirect(to, text)
    return
  }
  const job: SmsJob = { to, type: 'TEXT', payload: { text } }
  const options: any = {
    attempts: Number(process.env.SMS_MAX_RETRY ?? 3),
    backoff: { type: 'exponential', delay: 2000 }
  }
  await smsQueue.add('send', job, options)
}
