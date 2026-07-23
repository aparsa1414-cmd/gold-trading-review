/**
 * Skeleton loader components for better loading states
 * Provides skeleton placeholders for common UI patterns
 */

'use client'

import { Skeleton } from './skeleton'
import { Card } from './card'
import { cn } from '@/lib/utils'

/**
 * Enhanced skeleton with shimmer animation
 */
export function ShimmerSkeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'animate-shimmer animate-pulse rounded-xl bg-gradient-to-r from-slate-200 via-slate-100 to-slate-200 bg-[length:200%_100%] dark:from-slate-700 dark:via-slate-600 dark:to-slate-700',
        className
      )}
    />
  )
}

/**
 * Skeleton for dashboard cards
 */
export function SkeletonCard({ className }: { className?: string }) {
  return (
    <Card className={cn('space-y-3 p-5', className)}>
      <Skeleton className="h-4 w-24 rounded-lg" />
      <Skeleton className="h-9 w-36 rounded-lg" />
      <Skeleton className="h-3 w-20 rounded-lg opacity-60" />
    </Card>
  )
}

/**
 * Skeleton for request cards (admin panel)
 */
export function SkeletonRequestCard() {
  return (
    <Card className="space-y-4 p-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Skeleton className="h-14 w-14 rounded-xl" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-28 rounded-lg" />
            <Skeleton className="h-3 w-36 rounded-lg opacity-70" />
          </div>
        </div>
        <Skeleton className="h-7 w-20 rounded-full" />
      </div>
      <Skeleton className="h-20 w-full rounded-xl" />
      <div className="flex gap-3">
        <Skeleton className="h-11 flex-1 rounded-xl" />
        <Skeleton className="h-11 flex-1 rounded-xl" />
      </div>
    </Card>
  )
}

/**
 * Skeleton for request list (admin panel)
 */
export function SkeletonRequestList({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonRequestCard key={i} />
      ))}
    </div>
  )
}

/**
 * Skeleton for dashboard stats
 */
export function SkeletonStats({ count = 5 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonCard key={i} />
      ))}
    </div>
  )
}

/**
 * Skeleton for table rows
 */
export function SkeletonTableRow({ columns = 4 }: { columns?: number }) {
  return (
    <tr>
      {Array.from({ length: columns }).map((_, i) => (
        <td key={i} className="p-4">
          <Skeleton className="h-4 w-full" />
        </td>
      ))}
    </tr>
  )
}

/**
 * Skeleton for table
 */
export function SkeletonTable({
  rows = 5,
  columns = 4
}: {
  rows?: number
  columns?: number
}) {
  return (
    <div className="overflow-hidden rounded-lg border">
      <table className="w-full">
        <thead>
          <tr>
            {Array.from({ length: columns }).map((_, i) => (
              <th key={i} className="border-b p-4">
                <Skeleton className="h-4 w-20" />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rows }).map((_, i) => (
            <SkeletonTableRow key={i} columns={columns} />
          ))}
        </tbody>
      </table>
    </div>
  )
}

/**
 * Skeleton for form fields
 */
export function SkeletonFormField() {
  return (
    <div className="space-y-2">
      <Skeleton className="h-4 w-24" />
      <Skeleton className="h-10 w-full" />
    </div>
  )
}

/**
 * Skeleton for form
 */
export function SkeletonForm({ fields = 3 }: { fields?: number }) {
  return (
    <div className="space-y-4">
      {Array.from({ length: fields }).map((_, i) => (
        <SkeletonFormField key={i} />
      ))}
      <Skeleton className="h-10 w-full" />
    </div>
  )
}

/**
 * Skeleton for dashboard layout
 */
export function SkeletonDashboard() {
  return (
    <div className="space-y-6">
      {/* Stats */}
      <SkeletonStats />

      {/* Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>

      {/* Table */}
      <SkeletonTable rows={5} columns={4} />
    </div>
  )
}
