'use client'
import * as React from 'react'

interface PerformanceMonitorProps {
  children: React.ReactNode
  name: string
}

export function PerformanceMonitor({
  children,
  name
}: PerformanceMonitorProps) {
  const [renderTime, setRenderTime] = React.useState<number | null>(null)
  const [isVisible, setIsVisible] = React.useState(false)

  React.useEffect(() => {
    const start = performance.now()

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true)
          const end = performance.now()
          setRenderTime(end - start)
        }
      },
      { threshold: 0.1 }
    )

    const element = document.getElementById(`perf-${name}`)
    if (element) {
      observer.observe(element)
    }

    return () => {
      if (element) {
        observer.unobserve(element)
      }
    }
  }, [name])

  return (
    <div id={`perf-${name}`} className="relative">
      {children}
      {process.env.NODE_ENV === 'development' && renderTime && (
        <div className="absolute right-0 top-0 rounded-bl bg-black/80 px-2 py-1 text-xs text-white">
          {name}: {renderTime.toFixed(2)}ms
        </div>
      )}
    </div>
  )
}
