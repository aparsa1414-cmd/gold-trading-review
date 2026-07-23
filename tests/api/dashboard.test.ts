import { createMocks } from 'node-mocks-http'
import { GET } from '@/app/api/dashboard/route'
import { auth } from '@/auth'
import { getDashboardOverview } from '@/lib/dashboard-data'

// Mock dependencies
jest.mock('@/auth', () => ({
  auth: jest.fn()
}))

jest.mock('@/lib/dashboard-data', () => ({
  getDashboardOverview: jest.fn()
}))

const mockAuth = auth as jest.MockedFunction<typeof auth>
const mockGetDashboardOverview = getDashboardOverview as jest.MockedFunction<
  typeof getDashboardOverview
>

describe('/api/dashboard', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('GET /api/dashboard', () => {
    it('should return dashboard data for authenticated user', async () => {
      const mockSession = {
        user: { id: 'user-123' }
      }

      const mockDashboardData = {
        ok: true,
        cash: 1000000,
        assetSummary: {
          gold: { weight: 50, value: 125000000 }
        },
        totalValue: 126000000,
        totalWeight: 50,
        recent: [],
        performance: [],
        lastUpdated: new Date().toISOString()
      }

      mockAuth.mockResolvedValue(mockSession as any)
      mockGetDashboardOverview.mockResolvedValue(mockDashboardData as any)

      const { req } = createMocks({
        method: 'GET',
        url: 'http://localhost:3000/api/dashboard'
      })

      const response = await GET(req)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.ok).toBe(true)
      expect(data.cash).toBe(1000000)
      expect(data.totalValue).toBe(126000000)
      expect(mockGetDashboardOverview).toHaveBeenCalledWith('user-123')
      expect(response.headers.get('Cache-Control')).toBe('private, max-age=30')
    })

    it('should return empty data for unauthenticated user', async () => {
      mockAuth.mockResolvedValue(null)

      const { req } = createMocks({
        method: 'GET',
        url: 'http://localhost:3000/api/dashboard'
      })

      const response = await GET(req)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.ok).toBe(true)
      expect(data.cash).toBe(0)
      expect(data.totalValue).toBe(0)
      expect(data.message).toBeDefined()
    })

    it('should handle errors gracefully', async () => {
      const mockSession = {
        user: { id: 'user-123' }
      }

      mockAuth.mockResolvedValue(mockSession as any)
      mockGetDashboardOverview.mockRejectedValue(new Error('Database error'))

      const { req } = createMocks({
        method: 'GET',
        url: 'http://localhost:3000/api/dashboard'
      })

      const response = await GET(req)
      const data = await response.json()

      expect(response.status).toBe(500)
      expect(data.ok).toBe(false)
      expect(data.error).toBe('server_error')
    })

    it('should handle session with userId property', async () => {
      const mockSession = {
        userId: 'user-456'
      }

      const mockDashboardData = {
        ok: true,
        cash: 2000000,
        assetSummary: {},
        totalValue: 2000000,
        totalWeight: 0,
        recent: [],
        performance: [],
        lastUpdated: new Date().toISOString()
      }

      mockAuth.mockResolvedValue(mockSession as any)
      mockGetDashboardOverview.mockResolvedValue(mockDashboardData as any)

      const { req } = createMocks({
        method: 'GET',
        url: 'http://localhost:3000/api/dashboard'
      })

      const response = await GET(req)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(mockGetDashboardOverview).toHaveBeenCalledWith('user-456')
    })
  })
})
