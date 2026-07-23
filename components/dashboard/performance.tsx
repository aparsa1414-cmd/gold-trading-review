'use client'
import * as React from 'react'
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip
} from 'recharts'
import { formatDateJalali } from '@/lib/format'

type Point = { t: string; v: number }

export function Performance({ data }: { data: Point[] }) {
  return (
    <div className="space-y-3">
      <h2 className="heading-gold text-lg font-semibold">عملکرد پرتفوی</h2>
      <div className="w-full rounded-lg border p-3 dark:border-slate-700 dark:bg-[#0e203f]">
        <ResponsiveContainer width="100%" height={240}>
          <LineChart
            data={data}
            margin={{ top: 10, right: 20, left: 0, bottom: 0 }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="rgba(148,163,184,0.3)"
            />
            <XAxis
              dataKey="t"
              tickFormatter={(v) => formatDateJalali(v)}
              tickMargin={8}
              stroke="rgba(148,163,184,0.8)"
            />
            <YAxis domain={['auto', 'auto']} stroke="rgba(148,163,184,0.8)" />
            <Tooltip
              labelFormatter={(v) => formatDateJalali(v)}
              contentStyle={{
                background: '#0e203f',
                border: '1px solid #143166',
                color: '#e5e7eb'
              }}
              wrapperStyle={{ zIndex: 40 }}
            />
            <Line
              type="monotone"
              dataKey="v"
              stroke="#16a34a"
              strokeWidth={2}
              dot={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
