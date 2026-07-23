'use client'
import * as React from 'react'

type Theme = 'light' | 'dark'

// ✅ OPTIMIZED: Split context into state and actions to prevent unnecessary re-renders
type ThemeStateContextValue = {
  theme: Theme
}

type ThemeActionsContextValue = {
  setTheme: (next: Theme) => void
}

const ThemeStateContext = React.createContext<
  ThemeStateContextValue | undefined
>(undefined)
const ThemeActionsContext = React.createContext<
  ThemeActionsContextValue | undefined
>(undefined)

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = React.useState<Theme>('dark')
  const [mounted, setMounted] = React.useState(false)

  // ✅ OPTIMIZED: Read from localStorage after mount
  React.useEffect(() => {
    setMounted(true)
    try {
      const stored = localStorage.getItem('theme') as Theme | null
      if (stored && (stored === 'dark' || stored === 'light')) {
        setTheme(stored)
      } else {
        setTheme('dark')
        localStorage.setItem('theme', 'dark')
      }
    } catch {
      setTheme('dark')
    }
  }, [])

  // ✅ OPTIMIZED: Apply theme to document
  React.useEffect(() => {
    if (!mounted) return

    const root = document.documentElement
    if (theme === 'dark') {
      root.classList.add('dark')
      root.classList.remove('light')
    } else {
      root.classList.remove('dark')
      root.classList.add('light')
    }

    try {
      localStorage.setItem('theme', theme)
    } catch {}
  }, [theme, mounted])

  // ✅ OPTIMIZED: Memoize state and actions separately
  // Fix: useCallback must be at top level, not inside useMemo
  const setThemeCallback = React.useCallback((next: Theme) => {
    setTheme(next)
  }, [])

  const stateValue = React.useMemo(() => ({ theme }), [theme])
  const actionsValue = React.useMemo(
    () => ({
      setTheme: setThemeCallback
    }),
    [setThemeCallback]
  )

  return (
    <ThemeStateContext.Provider value={stateValue}>
      <ThemeActionsContext.Provider value={actionsValue}>
        {children}
      </ThemeActionsContext.Provider>
    </ThemeStateContext.Provider>
  )
}

// ✅ OPTIMIZED: Separate hooks for state and actions
export function useTheme() {
  const state = React.useContext(ThemeStateContext)
  const actions = React.useContext(ThemeActionsContext)
  if (!state || !actions)
    throw new Error('useTheme must be used within ThemeProvider')
  return { ...state, ...actions }
}

// ✅ OPTIMIZED: Hook for components that only need theme value (no re-render on setTheme change)
export function useThemeValue() {
  const ctx = React.useContext(ThemeStateContext)
  if (!ctx) throw new Error('useThemeValue must be used within ThemeProvider')
  return ctx.theme
}

// ✅ OPTIMIZED: Hook for components that only need setTheme (no re-render on theme change)
export function useThemeActions() {
  const ctx = React.useContext(ThemeActionsContext)
  if (!ctx) throw new Error('useThemeActions must be used within ThemeProvider')
  return ctx
}
