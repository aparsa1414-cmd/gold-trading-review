'use client'
import * as React from 'react'
import type { PlatformSettings } from '@/lib/settings'

const SettingsContext = React.createContext<PlatformSettings | null>(null)

export function useSettings() {
  return React.useContext(SettingsContext)
}

/**
 * Provider that makes settings available to layout components (like Header)
 * to eliminate redundant API calls. Settings are fetched once at the root layout
 * level and provided via context.
 */
export function SettingsProvider({
  children,
  initialSettings
}: {
  children: React.ReactNode
  initialSettings: PlatformSettings
}) {
  return (
    <SettingsContext.Provider value={initialSettings}>
      {children}
    </SettingsContext.Provider>
  )
}
