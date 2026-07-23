import { NextRequest, NextResponse } from 'next/server'
import { requireRole } from '@/lib/authz'
import prisma from '@/lib/prisma'
import { z } from 'zod'
import { checkAdminRateLimit } from '@/lib/admin-rate-limit'

export const runtime = 'nodejs'

const updateDescriptionSchema = z.object({
  title: z.string().min(1, 'عنوان الزامی است').optional(),
  content: z.string().min(1, 'متن توضیحات الزامی است').optional(),
  isActive: z.boolean().optional()
}).strict()

// Helper function for update logic
async function updateDescription(request: NextRequest, id: string) {
  let admin: any
  try {
    admin = await requireRole(['SUPER_ADMIN', 'ADMIN'])
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Unauthorized' },
      { status: 401 }
    )
  }
  const adminId = (admin as any)?.userId ?? (admin as any)?.id
  await checkAdminRateLimit('CONTENT', request, adminId)

  const body = await request.json()
  const validatedData = updateDescriptionSchema.parse(body)

  const description = await prisma.productDescription.update({
    where: { id },
    data: validatedData
  })

  return NextResponse.json({ ok: true, description })
}

// PUT /api/admin/descriptions/[id] - Update description
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const resolvedParams = await params
  try {
    return await updateDescription(request, resolvedParams.id)
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { ok: false, error: error.errors[0].message },
        { status: 400 }
      )
    }

    if (
      error &&
      typeof error === 'object' &&
      'code' in error &&
      error.code === 'P2025'
    ) {
      return NextResponse.json(
        { ok: false, error: 'Description not found' },
        { status: 404 }
      )
    }

    console.error('Error updating description:', error)
    return NextResponse.json(
      { ok: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// PATCH /api/admin/descriptions/[id] - Partial update (same as PUT)
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const resolvedParams = await params
  try {
    return await updateDescription(request, resolvedParams.id)
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { ok: false, error: error.errors[0].message },
        { status: 400 }
      )
    }

    if (
      error &&
      typeof error === 'object' &&
      'code' in error &&
      error.code === 'P2025'
    ) {
      return NextResponse.json(
        { ok: false, error: 'Description not found' },
        { status: 404 }
      )
    }

    console.error('Error updating description:', error)
    return NextResponse.json(
      { ok: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// DELETE /api/admin/descriptions/[id] - Delete description
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const resolvedParams = await params
  try {
    let admin: any
    try {
      admin = await requireRole(['SUPER_ADMIN', 'ADMIN'])
    } catch {
      return NextResponse.json(
        { ok: false, error: 'Unauthorized' },
        { status: 401 }
      )
    }
    const adminId = (admin as any)?.userId ?? (admin as any)?.id
    await checkAdminRateLimit('CONTENT', request, adminId)

    await prisma.productDescription.delete({
      where: { id: resolvedParams.id }
    })

    return NextResponse.json({
      ok: true,
      message: 'Description deleted successfully'
    })
  } catch (error) {
    if (
      error &&
      typeof error === 'object' &&
      'code' in error &&
      error.code === 'P2025'
    ) {
      return NextResponse.json(
        { ok: false, error: 'Description not found' },
        { status: 404 }
      )
    }

    console.error('Error deleting description:', error)
    return NextResponse.json(
      { ok: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}
