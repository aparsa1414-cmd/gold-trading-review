export type ColorScheme = {
  primary: string
  primaryForeground: string
  background: string
  foreground: string
  border: string
  muted: string
  accent: string
}

export type Typography = {
  fontFamily: string
  headingFamily: string
  baseSize: number
}

export type ComponentSizes = 'sm' | 'md' | 'lg'

export type DesignTokens = {
  dir: 'rtl' | 'ltr'
  colors: ColorScheme
  typography: Typography
  radius: { sm: string; md: string; lg: string }
  size: ComponentSizes
  darkMode: boolean
}

export const defaultTokens: DesignTokens = {
  dir: 'rtl',
  colors: {
    primary: '#C5A552',
    primaryForeground: '#0F0F0F',
    background: '#ffffff',
    foreground: '#0f172a',
    border: '#e5e7eb',
    muted: '#f5f5f5',
    accent: '#E8C766'
  },
  typography: {
    fontFamily:
      'Vazirmatn, IRANSansX, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial',
    headingFamily:
      'Vazirmatn, IRANSansX, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial',
    baseSize: 16
  },
  radius: { sm: '6px', md: '8px', lg: '12px' },
  size: 'md',
  darkMode: false
}

export function tokensToCssVars(tokens: DesignTokens): Record<string, string> {
  return {
    '--ds-primary': tokens.colors.primary,
    '--ds-primary-foreground': tokens.colors.primaryForeground,
    '--ds-bg': tokens.colors.background,
    '--ds-fg': tokens.colors.foreground,
    '--ds-border': tokens.colors.border,
    '--ds-muted': tokens.colors.muted,
    '--ds-accent': tokens.colors.accent,
    '--ds-font': tokens.typography.fontFamily,
    '--ds-font-heading': tokens.typography.headingFamily,
    '--ds-radius-sm': tokens.radius.sm,
    '--ds-radius-md': tokens.radius.md,
    '--ds-radius-lg': tokens.radius.lg,
    '--ds-size': tokens.size
  }
}
