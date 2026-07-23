import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireAdmin } from '@/lib/authz'
import * as XLSX from 'xlsx'

export const runtime = 'nodejs'

export async function GET(req: Request) {
  try {
    await requireAdmin()
  } catch {
    return NextResponse.json(
      { ok: false, error: 'unauthorized' },
      { status: 401 }
    )
  }

  try {
    const { searchParams } = new URL(req.url)
    const type = searchParams.get('type') || undefined
    const status = searchParams.get('status') || undefined
    const userId = searchParams.get('userId') || undefined
    const startDate = searchParams.get('startDate') || undefined
    const endDate = searchParams.get('endDate') || undefined

    // Build where clause
    const where: any = {}

    if (type) where.type = type
    if (status) where.status = status
    if (userId) where.userId = userId

    if (startDate || endDate) {
      where.createdAt = {}
      if (startDate) where.createdAt.gte = new Date(startDate)
      if (endDate) where.createdAt.lte = new Date(endDate)
    }

    // Get all transactions (no pagination for export)
    const transactions = await prisma.transaction.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            phone: true,
            firstName: true,
            lastName: true,
            email: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    })

    // Format data for Excel
    const excelData = transactions.map((tx, index) => ({
      ردیف: index + 1,
      'شناسه تراکنش': tx.id,
      'نوع تراکنش': tx.type,
      مبلغ: Number(tx.amount),
      وضعیت: tx.status,
      توضیحات: tx.description || '',
      مرجع: tx.reference || '',
      'نام مشتری':
        tx.user.firstName && tx.user.lastName
          ? `${tx.user.firstName} ${tx.user.lastName}`.trim()
          : tx.user.phone,
      'شماره موبایل': tx.user.phone,
      ایمیل: tx.user.email || '',
      'تاریخ ایجاد': new Date(tx.createdAt).toLocaleDateString('fa-IR'),
      'ساعت ایجاد': new Date(tx.createdAt).toLocaleTimeString('fa-IR'),
      'تاریخ به‌روزرسانی': new Date(tx.updatedAt).toLocaleDateString('fa-IR'),
      'ساعت به‌روزرسانی': new Date(tx.updatedAt).toLocaleTimeString('fa-IR')
    }))

    // Create workbook
    const workbook = XLSX.utils.book_new()
    const worksheet = XLSX.utils.json_to_sheet(excelData)

    // Set column widths
    const columnWidths = [
      { wch: 8 }, // ردیف
      { wch: 25 }, // شناسه تراکنش
      { wch: 15 }, // نوع تراکنش
      { wch: 15 }, // مبلغ
      { wch: 12 }, // وضعیت
      { wch: 30 }, // توضیحات
      { wch: 20 }, // مرجع
      { wch: 25 }, // نام مشتری
      { wch: 15 }, // شماره موبایل
      { wch: 25 }, // ایمیل
      { wch: 12 }, // تاریخ ایجاد
      { wch: 12 }, // ساعت ایجاد
      { wch: 12 }, // تاریخ به‌روزرسانی
      { wch: 12 } // ساعت به‌روزرسانی
    ]
    worksheet['!cols'] = columnWidths

    XLSX.utils.book_append_sheet(workbook, worksheet, 'تراکنش‌ها')

    // Generate Excel file
    const excelBuffer = XLSX.write(workbook, {
      type: 'buffer',
      bookType: 'xlsx'
    })

    // Create filename with date
    const now = new Date()
    const dateStr = now.toISOString().split('T')[0]
    const filename = `transactions_${dateStr}.xlsx`

    return new NextResponse(excelBuffer, {
      status: 200,
      headers: {
        'Content-Type':
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Length': excelBuffer.length.toString()
      }
    })
  } catch (error) {
    console.error('Error exporting transactions:', error)
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}
