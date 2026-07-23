import prisma from '@/lib/prisma'
import { NextResponse } from 'next/server'
import * as XLSX from 'xlsx'
import { auth } from '@/auth'
import { formatDateJalali, formatTxTypeFa, rialToToman } from '@/lib/format'
import { rateLimiter } from '@/lib/rate-limit'
import { withErrorHandler, handleError } from '@/lib/error-handler'

export const runtime = 'nodejs'

export const GET = withErrorHandler(async (req: Request) => {
  const session = await auth().catch(() => null)
  const userId = (session as any)?.userId || (session as any)?.user?.id
  if (!userId) {
    return NextResponse.json(
      { ok: false, error: 'unauthorized' },
      { status: 401 }
    )
  }

  // Rate limiting for CSV export - 10 requests per minute
  const rateLimitKey = `export:${userId}`
  if (rateLimiter.check(rateLimitKey, 10, 60 * 1000)) {
    return NextResponse.json(
      {
        ok: false,
        error: 'rate_limited',
        message: 'درخواست‌های بیش از حد. لطفاً کمی صبر کنید.'
      },
      { status: 429 }
    )
  }

  try {
    const { searchParams } = new URL(req.url)
    const fmt = (searchParams.get('format') || 'xlsx').toLowerCase()
    // ✅ OPTIMIZED: Stream large datasets instead of loading all into memory
    if (fmt === 'csv') {
      const stream = new ReadableStream({
        async start(controller) {
          const encoder = new TextEncoder()

          // Write header
          controller.enqueue(
            encoder.encode('id,type,amount,currency,createdAt\n')
          )

          // Stream transactions in batches
          const batchSize = 100
          let skip = 0

          while (true) {
            const batch = await prisma.transaction.findMany({
              where: { userId },
              orderBy: { createdAt: 'desc' },
              skip,
              take: batchSize
            })

            if (batch.length === 0) break

            const rows = batch
              .map(
                (i: any) =>
                  `${i.id},${i.type},${i.amount},IRR,${i.createdAt.toISOString()}\n`
              )
              .join('')

            controller.enqueue(encoder.encode(rows))
            skip += batchSize

            // Limit to prevent memory issues
            if (skip >= 10000) break
          }

          controller.close()
        }
      })

      return new NextResponse(stream, {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="transactions.csv"'
        }
      })
    }

    // For XLSX and PDF, still load all data (libraries require it)
    const items = await prisma.transaction.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 1000
    })

    if (fmt === 'xlsx') {
      const data = items.map((i: any) => ({
        تاریخ: formatDateJalali(i.createdAt),
        نوع: formatTxTypeFa(i.type as any),
        کالا: '', // Note: trade relation doesn't exist
        سمت: '', // Note: trade relation doesn't exist
        'مقدار (گرم)': '', // Note: trade relation doesn't exist
        'مبلغ (تومان)': rialToToman(Number(i.amount)),
        ارجاع: '' // Note: reference field doesn't exist in Transaction model
      }))
      const ws = XLSX.utils.json_to_sheet(data)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, 'تراکنش‌ها')
      const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer
      return new NextResponse(buf as any, {
        headers: {
          'Content-Type':
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'Content-Disposition': 'attachment; filename="transactions.xlsx"'
        }
      })
    }

    if (fmt === 'pdf') {
      const { createRequire } = await import('module')
      const require = createRequire(import.meta.url)
      const PDFDocument = require('pdfkit') as any
      const doc = new PDFDocument({ margin: 24 })
      // Try to use a local Persian font if available to render RTL text correctly
      try {
        const pathMod = require('path') as typeof import('path')
        const fs = require('fs') as typeof import('fs')
        const fontPath = pathMod.join(
          process.cwd(),
          'public',
          'fonts',
          'Vazirmatn-Regular.ttf'
        )
        if (fs.existsSync(fontPath)) {
          doc.font(fontPath)
        }
      } catch {}
      const buffers: Uint8Array[] = []
      const done = new Promise<Buffer>((resolve) => {
        doc.on('data', (b: any) => buffers.push(b))
        doc.on('end', () => resolve(Buffer.concat(buffers)))
      })
      doc.fontSize(14).text('گزارش تراکنش‌ها', { align: 'center' })
      doc.moveDown()
      doc.fontSize(10)
      items.slice(0, 500).forEach((i: any) => {
        const date = formatDateJalali(i.createdAt)
        const typeFa = formatTxTypeFa(i.type as any)
        const prod = '' // Note: trade relation doesn't exist
        const sideFa = '' // Note: trade relation doesn't exist
        const qty = '' // Note: trade relation doesn't exist
        const amountToman = rialToToman(Number(i.amount))
        doc.text(
          `${date} | ${typeFa} | ${prod} | ${sideFa} | ${qty} گرم | ${amountToman} تومان`
        )
      })
      doc.end()
      const pdfBuffer = await done
      return new NextResponse(pdfBuffer as any, {
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': 'attachment; filename="transactions.pdf"'
        }
      })
    }

    return NextResponse.json(
      { ok: false, error: 'unknown_format' },
      { status: 400 }
    )
  } catch (error) {
    return handleError(error, req)
  }
})
