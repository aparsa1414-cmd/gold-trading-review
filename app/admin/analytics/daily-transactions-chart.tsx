'use client'

// ✅ FIXED: Wrapper component for lazy-loading Recharts (reduces initial bundle size)
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip
} from 'recharts'
import { formatCurrencyIRR, formatDateJalali } from '@/lib/format'

interface DailyTransactionsChartProps {
  data: Array<{ date: string; amount: number; count: number }>
}

export function DailyTransactionsChart({ data }: DailyTransactionsChartProps) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={data}
          margin={{ top: 10, right: 20, left: 0, bottom: 0 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.3)" />
          <XAxis
            dataKey="date"
            tickFormatter={(v) => {
              const d = new Date(v)
              return d.toLocaleDateString('fa-IR', {
                month: 'short',
                day: 'numeric'
              })
            }}
            tickMargin={8}
            stroke="rgba(148,163,184,0.8)"
          />
          <YAxis
            tickFormatter={(v) =>
              formatCurrencyIRR(v).replace('ریال', '').trim()
            }
            stroke="rgba(148,163,184,0.8)"
          />
          <Tooltip
            labelFormatter={(v) => formatDateJalali(v)}
            formatter={(value: number) => formatCurrencyIRR(value)}
            contentStyle={{
              background: '#0e203f',
              border: '1px solid #143166',
              color: '#e5e7eb'
            }}
          />
          <Line
            type="monotone"
            dataKey="amount"
            stroke="#C5A552"
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
