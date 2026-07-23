'use client'

import { create } from 'zustand'
import { devtools } from 'zustand/middleware'

interface DashboardState {
  // Data
  data: any | null
  products: any[]
  quotes: Record<string, any>
  pending: {
    deposits: any[]
    withdrawals: any[]
    transfers: any[]
    trades: any[]
  }
  customerRequests: any[]
  descriptions: any[]
  invoiceData: any | null
  inventoryState: { items: any[]; summary: any } | null

  // ✅ P1 FIX: Track if initial data was provided by server
  hasInitialData: boolean
  hasInitialProducts: boolean
  hasInitialPending: boolean
  hasInitialInvoice: boolean
  hasInitialInventory: boolean
  hasInitialDescriptions: boolean
  hasInitialCustomerRequests: boolean

  // Loading states
  loading: boolean
  productsLoading: boolean
  quotesLoading: boolean
  requestsLoading: boolean

  // Error state
  error: string | null

  // Actions
  setData: (data: any | null) => void
  setProducts: (products: any[]) => void
  setQuotes: (quotes: Record<string, any>) => void
  updateQuotes: (updates: Record<string, any>) => void
  setPending: (pending: {
    deposits: any[]
    withdrawals: any[]
    transfers: any[]
    trades: any[]
  }) => void
  setCustomerRequests: (requests: any[]) => void
  setDescriptions: (descriptions: any[]) => void
  setInvoiceData: (invoice: any | null) => void
  setInventoryState: (inventory: { items: any[]; summary: any } | null) => void
  setLoading: (loading: boolean) => void
  setProductsLoading: (loading: boolean) => void
  setQuotesLoading: (loading: boolean) => void
  setRequestsLoading: (loading: boolean) => void
  setError: (error: string | null) => void
  dismissTrade: (tradeId: string) => void
  initialize: (initial: {
    data: any | null
    products: any[]
    quotes: Record<string, any>
    pending: {
      deposits: any[]
      withdrawals: any[]
      transfers: any[]
      trades: any[]
    }
    customerRequests: any[]
    descriptions: any[]
    invoice: any | null
    inventory: { items: any[]; summary: any } | null
  }) => void
}

export const useDashboardStore = create<DashboardState>()(
  devtools(
    (set) => ({
      // Initial state
      data: null,
      products: [],
      quotes: {},
      pending: { deposits: [], withdrawals: [], transfers: [], trades: [] },
      customerRequests: [],
      descriptions: [],
      invoiceData: null,
      inventoryState: null,
      hasInitialData: false,
      hasInitialProducts: false,
      hasInitialPending: false,
      hasInitialInvoice: false,
      hasInitialInventory: false,
      hasInitialDescriptions: false,
      hasInitialCustomerRequests: false,
      loading: false,
      productsLoading: false,
      quotesLoading: false,
      requestsLoading: false,
      error: null,

      // Actions
      setData: (data) => set({ data }),
      setProducts: (products) => set({ products }),
      setQuotes: (quotes) => set({ quotes }),
      updateQuotes: (updates) =>
        set((state) => ({
          quotes: { ...state.quotes, ...updates }
        })),
      setPending: (pending) => set({ pending }),
      setCustomerRequests: (customerRequests) => set({ customerRequests }),
      setDescriptions: (descriptions) => set({ descriptions }),
      setInvoiceData: (invoiceData) => set({ invoiceData }),
      setInventoryState: (inventoryState) => set({ inventoryState }),
      setLoading: (loading) => set({ loading }),
      setProductsLoading: (productsLoading) => set({ productsLoading }),
      setQuotesLoading: (quotesLoading) => set({ quotesLoading }),
      setRequestsLoading: (requestsLoading) => set({ requestsLoading }),
      setError: (error) => set({ error }),
      dismissTrade: (tradeId) =>
        set((state) => ({
          pending: {
            ...state.pending,
            trades: state.pending.trades.filter((t) => t.id !== tradeId)
          }
        })),
      initialize: (initial) =>
        set({
          data: initial.data,
          products: initial.products,
          quotes: initial.quotes,
          pending: initial.pending,
          customerRequests: initial.customerRequests,
          descriptions: initial.descriptions,
          invoiceData: initial.invoice,
          inventoryState: initial.inventory,
          // ✅ P1 FIX: Track which data was provided by server
          hasInitialData: initial.data !== null && initial.data !== undefined,
          hasInitialProducts:
            Array.isArray(initial.products) && initial.products.length > 0,
          hasInitialPending:
            initial.pending !== null && initial.pending !== undefined,
          hasInitialInvoice:
            initial.invoice !== null && initial.invoice !== undefined,
          hasInitialInventory:
            initial.inventory !== null && initial.inventory !== undefined,
          hasInitialDescriptions:
            Array.isArray(initial.descriptions) && initial.descriptions.length > 0,
          hasInitialCustomerRequests:
            Array.isArray(initial.customerRequests) && initial.customerRequests.length >= 0,
          loading: !initial.data
        })
    }),
    { name: 'DashboardStore' }
  )
)

// Selectors for optimized re-renders
export const useDashboardData = () => useDashboardStore((state) => state.data)
export const useDashboardProducts = () =>
  useDashboardStore((state) => state.products)
export const useDashboardQuotes = () =>
  useDashboardStore((state) => state.quotes)
export const useDashboardPending = () =>
  useDashboardStore((state) => state.pending)
export const useDashboardLoading = () =>
  useDashboardStore((state) => state.loading)
