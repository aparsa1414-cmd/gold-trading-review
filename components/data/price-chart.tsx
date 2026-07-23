'use client'
import * as React from 'react'
import {
  LineChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid
} from 'recharts'
import { formatDateJalali } from '@/lib/format'

type Point = { t: string; p: number }

export const PriceChart = React.memo(function PriceChart({
  data
}: {
  data: Point[]
}) {
  return (
    <div className="w-full rounded-lg border p-3">
      <ResponsiveContainer width="100%" height={240}>
        <LineChart
          data={data}
          margin={{ top: 10, right: 20, left: 0, bottom: 0 }}
        >
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis
            dataKey="t"
            tickMargin={8}
            tickFormatter={(v) => {
              // Try to format v as date; if not parsable, return as-is
              const d = new Date(v)
              return isNaN(d.getTime()) ? String(v) : formatDateJalali(d)
            }}
          />
          <YAxis domain={['auto', 'auto']} />
          <Tooltip />
          <Line
            type="monotone"
            dataKey="p"
            stroke="#C5A552"
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
})
