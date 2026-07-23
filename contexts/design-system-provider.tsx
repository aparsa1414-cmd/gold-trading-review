'use client'
import * as React from 'react'
import styled, {
  ThemeProvider as StyledThemeProvider,
  createGlobalStyle
} from 'styled-components'
import {
  defaultTokens,
  type DesignTokens,
  tokensToCssVars
} from '@/lib/design-system/theme'
import { useEffect } from 'react'
import { initZodFa } from '@/lib/zod-fa'

type DSPContext = {
  tokens: DesignTokens
  setTokens: (t: Partial<DesignTokens>) => void
}

const DSContext = React.createContext<DSPContext | undefined>(undefined)

const GlobalVars = createGlobalStyle<{ vars: Record<string, string> }>`
  :root {
    ${({ vars }) =>
      Object.entries(vars)
        .map(([k, v]) => `${k}: ${v};`)
        .join('\n')}
  }
  body {
    font-family: var(--ds-font);
  }
`

export function DesignSystemProvider({
  children
}: {
  children: React.ReactNode
}) {
  const [tokens, updateTokens] = React.useState<DesignTokens>(defaultTokens)
  const vars = React.useMemo(() => tokensToCssVars(tokens), [tokens])
  useEffect(() => {
    initZodFa()
  }, [])
  const ctx: DSPContext = React.useMemo(
    () => ({
      tokens,
      setTokens: (t) =>
        updateTokens((prev) => ({
          ...prev,
          ...t,
          colors: { ...prev.colors, ...(t as any).colors },
          typography: { ...prev.typography, ...(t as any).typography },
          radius: { ...prev.radius, ...(t as any).radius }
        }))
    }),
    [tokens]
  )

  return (
    <DSContext.Provider value={ctx}>
      <StyledThemeProvider theme={tokens as any}>
        <GlobalVars vars={vars} />
        {children}
      </StyledThemeProvider>
    </DSContext.Provider>
  )
}

export function useDesignSystem() {
  const v = React.useContext(DSContext)
  if (!v)
    throw new Error('useDesignSystem must be used within DesignSystemProvider')
  return v
}

export const DSBox = styled.div`
  color: var(--ds-fg);
  background-color: var(--ds-bg);
`
