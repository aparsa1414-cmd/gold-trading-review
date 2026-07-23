export type GoldSymbol = 'XAUUSD' | 'GAH' | 'GOM' // examples

export interface Quote {
  symbol: GoldSymbol
  bid: number
  ask: number
  timestamp: string
}
