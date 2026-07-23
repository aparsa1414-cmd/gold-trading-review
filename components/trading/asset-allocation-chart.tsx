'use client'
import * as React from 'react'
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  Legend
} from 'recharts'

type Slice = { name: string; value: number; color?: string }

export const AssetAllocationChart = React.memo(function AssetAllocationChart({
  data
}: {
  data: Slice[]
}) {
  // پالت رنگ جدید با کنتراست بالاتر برای تشخیص راحت‌تر هر دارایی
  const colors = ['#0ea5e9', '#fbbf24', '#22c55e', '#a855f7', '#ef4444']
  return (
    <div className="w-full rounded-lg border p-3 dark:border-slate-700 dark:bg-[#0e203f]">
      <ResponsiveContainer width="100%" height={260}>
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            outerRadius={100}
            label
            isAnimationActive={false}
          >
            {data.map((d, i) => (
              <Cell key={d.name} fill={d.color ?? colors[i % colors.length]} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{
              background: '#0e203f',
              border: '1px solid #143166',
              color: '#e5e7eb'
            }}
            wrapperStyle={{ zIndex: 40 }}
          />
          <Legend wrapperStyle={{ color: 'inherit' }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  )
})
