import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireRole } from '@/lib/authz'
import { handleAdminApiError } from '@/lib/admin-api-error'
import { z } from 'zod'
import { initZodFa } from '@/lib/zod-fa'
import { checkAdminRateLimit } from '@/lib/admin-rate-limit'
initZodFa()

const CreateDescriptionSchema = z.object({
  title: z.string().min(1).max(500),
  content: z.string().min(1).max(10000),
  isActive: z.boolean().optional(),
}).strict()

export const runtime = 'nodejs'

/**
 * GET /api/admin/descriptions
 * Returns all product descriptions (including inactive) for admin management.
 *
 * Response: ProductDescription[]
 */
export async function GET() {
  try {
    await requireRole(['SUPER_ADMIN', 'ADMIN'])

    const descriptions = await prisma.productDescription.findMany({
      select: {
        id: true,
        title: true,
        content: true,
        isActive: true,
        createdAt: true,
        updatedAt: true
      },
      orderBy: {
        createdAt: 'desc'
      }
    })

    return NextResponse.json(
      descriptions.map((d) => ({
        id: d.id,
        title: d.title,
        content: d.content,
        isActive: d.isActive,
        createdAt: d.createdAt.toISOString(),
        updatedAt: d.updatedAt.toISOString()
      })),
      { status: 200 }
    )
  } catch (error) {
    return handleAdminApiError(error, 'Error fetching admin descriptions:')
  }
}

/**
 * POST /api/admin/descriptions
 * Creates a new product description.
 *
 * Body: { title: string; content: string; isActive?: boolean }
 * Response: created ProductDescription
 */
export async function POST(req: Request) {
  try {
    const admin = await requireRole(['SUPER_ADMIN', 'ADMIN'])
    const adminId = (admin as any)?.userId ?? (admin as any)?.id
    await checkAdminRateLimit('CONTENT', req, adminId)

    const raw = await req.json().catch(() => ({}))
    const parsed = CreateDescriptionSchema.safeParse(raw)
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: 'validation_error', details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      )
    }
    const { title, content, isActive } = parsed.data

    const created = await prisma.productDescription.create({
      data: {
        title,
        content,
        isActive: isActive ?? true
      }
    })

    const result = {
      id: created.id,
      title: created.title,
      content: created.content,
      isActive: created.isActive,
      createdAt: created.createdAt.toISOString(),
      updatedAt: created.updatedAt.toISOString()
    }

    return NextResponse.json(result, { status: 201 })
  } catch (error) {
    console.error('Error creating admin description:', error)
    return NextResponse.json(
      { ok: false, error: 'server_error' },
      { status: 500 }
    )
  }
}
