'use client'

import type { ReactNode } from 'react'

interface AdminClientWrapperProps {
  children: ReactNode
}

/**
 * Client-side wrapper for admin layout.
 * This component:
 * Provides a client boundary for admin layout.
 */
export function AdminClientWrapper({ children }: AdminClientWrapperProps) {
  return children
}
