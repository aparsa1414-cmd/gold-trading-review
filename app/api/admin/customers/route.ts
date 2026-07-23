import { randomBytes } from 'crypto'
import { revalidateTag } from 'next/cache'
import { NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import prisma from '@/lib/prisma'
import { requireRole } from '@/lib/authz'
import { handleAdminApiError } from '@/lib/admin-api-error'
import { getCashBalancesBatch } from '@/lib/finance'
import { enqueueText } from '@/lib/sms-service'
import { generateSmsMessage } from '@/lib/sms-templates'
import { CACHE_TAGS } from '@/lib/cache'
import { z } from 'zod'
import { initZodFa } from '@/lib/zod-fa'
import { checkAdminRateLimit } from '@/lib/admin-rate-limit'
initZodFa()

const CreateCustomerSchema = z.object({
  firstName: z.string().min(1).max(100).optional(),
  lastName: z.string().min(1).max(100).optional(),
  phone: z.string().regex(/^09[0-9]{9}$/, 'شماره موبایل نامعتبر'),
  sendWelcome: z.boolean().optional(),
}).strict()

export const runtime = 'nodejs'

const DEFAULT_LIMIT = 50
const MAX_LIMIT = 100

const PHONE_EXISTS_RESPONSE = {
  ok: false,
  error: 'phone_exists',
  message: 'این شماره موبایل قبلاً ثبت شده است.'
} as const

function isPhoneUniqueViolation(error: unknown): boolean {
  if (!error || typeof error !== 'object' || !('code' in error)) return false
  const prismaError = error as { code: string; meta?: { target?: string[] } }
  if (prismaError.code !== 'P2002') return false
  const target = prismaError.meta?.target
  return !target || target.includes('phone')
}

export async function GET(req: Request) {
  try {
    await requireRole(['SUPER_ADMIN', 'ADMIN', 'FINANCE'])

    const { searchParams } = new URL(req.url)
    const search = searchParams.get('search')
    const q = searchParams.get('q')
    const kyc = searchParams.get('kyc')
    const isActive = searchParams.get('isActive')

    // Parse pagination params with explicit finite-integer validation.
    // Number('abc') → NaN, which would propagate into Prisma skip/take.
    const rawPage = searchParams.get('page')
    const rawLimit = searchParams.get('limit')

    const parsedPage = rawPage !== null ? parseInt(rawPage, 10) : 1
    const parsedLimit = rawLimit !== null ? parseInt(rawLimit, 10) : DEFAULT_LIMIT

    if (rawPage !== null && (!Number.isFinite(parsedPage) || String(parsedPage) !== rawPage.trim())) {
      return NextResponse.json(
        { ok: false, error: 'invalid_pagination', message: 'پارامتر page باید عدد صحیح مثبت باشد.' },
        { status: 400 }
      )
    }
    if (rawLimit !== null && (!Number.isFinite(parsedLimit) || String(parsedLimit) !== rawLimit.trim())) {
      return NextResponse.json(
        { ok: false, error: 'invalid_pagination', message: 'پارامتر limit باید عدد صحیح مثبت باشد.' },
        { status: 400 }
      )
    }

    const page = Math.max(1, parsedPage)
    const limit = Math.min(MAX_LIMIT, Math.max(1, parsedLimit))
    const skip = (page - 1) * limit

    const where: any = {}

    const effectiveSearch = q || search

    if (effectiveSearch) {
      where.OR = [
        { firstName: { contains: effectiveSearch, mode: 'insensitive' } },
        { lastName: { contains: effectiveSearch, mode: 'insensitive' } },
        { phone: { contains: effectiveSearch } },
        { email: { contains: effectiveSearch, mode: 'insensitive' } }
      ]
    }

    if (kyc) {
      where.kycStatus = kyc
    }

    if (isActive !== null && isActive !== '') {
      where.isActive = isActive === 'true'
    }

    const [total, customers] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        select: {
          id: true,
          firstName: true,
          lastName: true,
          phone: true,
          email: true,
          isActive: true,
          kycStatus: true,
          createdAt: true
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit
      })
    ])

    const cashBalances = await getCashBalancesBatch(customers.map((c) => c.id))
    const items = customers.map((customer) => ({
      ...customer,
      cash: cashBalances[customer.id] ?? 0
    }))

    return NextResponse.json({
      ok: true,
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit))
      }
    })
  } catch (error) {
    return handleAdminApiError(error, 'Customers API error:')
  }
}

export async function POST(req: Request) {
  try {
    const admin = await requireRole(['SUPER_ADMIN', 'ADMIN'])
    const adminId = (admin as any)?.userId ?? (admin as any)?.id
    await checkAdminRateLimit('ADMINISTRATIVE', req, adminId)

    const raw = await req.json().catch(() => ({}))
    const parsed = CreateCustomerSchema.safeParse(raw)
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: 'validation_error', details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      )
    }
    const { firstName, lastName, phone, sendWelcome } = parsed.data

    const existing = await prisma.user.findFirst({ where: { phone } })
    if (existing) {
      return NextResponse.json(PHONE_EXISTS_RESPONSE, { status: 409 })
    }

    const rawPassword = randomBytes(4).toString('hex')
    const hashed = await bcrypt.hash(rawPassword, 10)

    let user
    try {
      user = await prisma.user.create({
        data: {
          phone,
          firstName: firstName || null,
          lastName: lastName || null,
          hashedPassword: hashed,
          isActive: true,
          kycStatus: 'PENDING'
        }
      })
    } catch (createError) {
      if (isPhoneUniqueViolation(createError)) {
        return NextResponse.json(PHONE_EXISTS_RESPONSE, { status: 409 })
      }
      throw createError
    }

    let welcomeSmsQueued: boolean | undefined
    let welcomeSmsError: string | undefined

    if (sendWelcome === true) {
      try {
        const message = generateSmsMessage('USER_REGISTRATION', {
          name: firstName || phone,
          username: phone,
          password: rawPassword
        })
        await enqueueText(phone, message)
        welcomeSmsQueued = true
      } catch (smsError) {
        welcomeSmsQueued = false
        welcomeSmsError =
          smsError instanceof Error
            ? smsError.message
            : 'ارسال پیامک خوش‌آمد ناموفق بود'
      }
    }

    revalidateTag(CACHE_TAGS.ADMIN_CUSTOMERS)

    return NextResponse.json(
      {
        ok: true,
        user: {
          id: user.id,
          phone: user.phone,
          firstName: user.firstName,
          lastName: user.lastName,
          createdAt: user.createdAt
        },
        ...(sendWelcome === true
          ? {
              welcomeSmsQueued,
              ...(welcomeSmsError ? { welcomeSmsError } : {})
            }
          : {})
      },
      { status: 201 }
    )
  } catch (error) {
    return handleAdminApiError(error, 'Create Customer API error:')
  }
}
