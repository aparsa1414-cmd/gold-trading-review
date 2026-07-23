import { GET as listBackups } from '@/app/api/admin/backups/route'
import { GET as getBackupStatus } from '@/app/api/admin/backups/status/route'
import { GET as downloadBackup } from '@/app/api/admin/backups/[filename]/download/route'

jest.mock('@/lib/authz', () => ({ requireRole: jest.fn() }))
jest.mock('@/lib/admin-rate-limit', () => ({ checkAdminRateLimit: jest.fn() }))
jest.mock('@/lib/backup-center', () => ({
  getBackupInventory: jest.fn(),
  getBackupStatus: jest.fn(),
  resolveBackupFile: jest.fn()
}))
jest.mock('@/lib/activity-logger', () => ({ logActivity: jest.fn() }))

const mockRequireRole = jest.requireMock('@/lib/authz').requireRole
const mockCheckAdminRateLimit = jest.requireMock(
  '@/lib/admin-rate-limit'
).checkAdminRateLimit
const mockGetBackupInventory = jest.requireMock(
  '@/lib/backup-center'
).getBackupInventory
const mockBuildBackupStatus = jest.requireMock(
  '@/lib/backup-center'
).getBackupStatus
const mockResolveBackupFile = jest.requireMock(
  '@/lib/backup-center'
).resolveBackupFile
const mockLogActivity = jest.requireMock('@/lib/activity-logger').logActivity

const backup = {
  filename: 'gold_trading_20260619-020000.sql.gz',
  type: 'database' as const,
  createdAt: '2026-06-19T02:00:00.000Z',
  sizeBytes: 1024,
  sizeHuman: '1 KB',
  encrypted: false,
  storage: 'local' as const
}

const inventory = {
  backups: [backup],
  configured: true,
  warnings: [
    { code: 'LOCAL_ONLY', message: 'بک‌آپ‌ها فقط روی سرور هستند.' }
  ]
}

const status = {
  latestBackupAt: backup.createdAt,
  latestDatabaseBackupAt: backup.createdAt,
  latestOlderThan24h: false,
  totalCount: 1,
  totalSizeBytes: 1024,
  totalSizeHuman: '1 KB',
  encrypted: false,
  offsiteCopy: false,
  automaticBackupConfigured: 'unknown' as const,
  storage: 'local' as const,
  warnings: inventory.warnings
}

beforeEach(() => {
  mockRequireRole.mockResolvedValue({
    userId: 'admin-1',
    role: 'ADMIN',
    isActive: true
  })
  mockCheckAdminRateLimit.mockResolvedValue(undefined)
  mockGetBackupInventory.mockResolvedValue(inventory)
  mockBuildBackupStatus.mockReturnValue(status)
})

describe('Backup Center Phase 1A.1 APIs', () => {
  it.each([
    ['list', listBackups, 'http://localhost/api/admin/backups'],
    ['status', getBackupStatus, 'http://localhost/api/admin/backups/status']
  ])('rejects a non-admin from the %s endpoint', async (_name, handler, url) => {
    mockRequireRole.mockRejectedValueOnce(new Error('FORBIDDEN'))

    const response = await handler(new Request(url))
    const body = await response.json()

    expect(response.status).toBe(403)
    expect(body).toEqual({ ok: false, error: 'forbidden' })
    expect(mockGetBackupInventory).not.toHaveBeenCalled()
  })

  it('allows ADMIN to list safe backup metadata', async () => {
    const request = new Request('http://localhost/api/admin/backups')

    const response = await listBackups(request)
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body).toEqual({ ok: true, ...inventory })
    expect(mockRequireRole).toHaveBeenCalledWith(['SUPER_ADMIN', 'ADMIN'])
    expect(mockCheckAdminRateLimit).toHaveBeenCalledWith(
      'ADMINISTRATIVE',
      request,
      'admin-1'
    )
    expect(JSON.stringify(body)).not.toContain('/home/backups')
  })

  it('allows SUPER_ADMIN to read backup status', async () => {
    mockRequireRole.mockResolvedValueOnce({
      userId: 'super-1',
      role: 'SUPER_ADMIN',
      isActive: true
    })
    const request = new Request('http://localhost/api/admin/backups/status')

    const response = await getBackupStatus(request)
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body).toEqual({ ok: true, status })
    expect(mockCheckAdminRateLimit).toHaveBeenCalledWith(
      'ADMINISTRATIVE',
      request,
      'super-1'
    )
    expect(JSON.stringify(body)).not.toContain('/home/backups')
  })

  it('allows ADMIN to read backup status', async () => {
    const response = await getBackupStatus(
      new Request('http://localhost/api/admin/backups/status')
    )

    expect(response.status).toBe(200)
    expect((await response.json()).status).toEqual(status)
  })

  it('returns safe automation details from a valid manifest result', async () => {
    const automationStatus = {
      ...status,
      automaticBackupConfigured: 'configured',
      backupAutomation: {
        configured: true,
        lastRunAt: '2026-06-20T02:00:00.000Z',
        lastRunOk: true,
        source: 'manifest'
      }
    }
    mockBuildBackupStatus.mockReturnValueOnce(automationStatus)

    const response = await getBackupStatus(
      new Request('http://localhost/api/admin/backups/status')
    )
    const body = await response.json()

    expect(body.status.backupAutomation).toEqual(
      automationStatus.backupAutomation
    )
    expect(JSON.stringify(body)).not.toContain('/home/backups')
    expect(JSON.stringify(body)).not.toContain('DATABASE_URL')
  })

  it('returns a safe status warning for an invalid manifest result', async () => {
    mockBuildBackupStatus.mockReturnValueOnce({
      ...status,
      warnings: [
        {
          code: 'BACKUP_STATUS_INVALID',
          message: 'فایل وضعیت اجرای بک‌آپ معتبر یا قابل خواندن نیست.'
        }
      ],
      backupAutomation: {
        configured: false,
        lastRunAt: null,
        lastRunOk: null,
        source: 'unknown'
      }
    })

    const response = await getBackupStatus(
      new Request('http://localhost/api/admin/backups/status')
    )
    const serialized = JSON.stringify(await response.json())

    expect(response.status).toBe(200)
    expect(serialized).toContain('BACKUP_STATUS_INVALID')
    expect(serialized).not.toContain('SyntaxError')
    expect(serialized).not.toContain('/home/backups')
  })

  it('allows SUPER_ADMIN to list backup metadata', async () => {
    mockRequireRole.mockResolvedValueOnce({
      userId: 'super-1',
      role: 'SUPER_ADMIN',
      isActive: true
    })

    const response = await listBackups(
      new Request('http://localhost/api/admin/backups')
    )

    expect(response.status).toBe(200)
    expect((await response.json()).backups).toEqual(inventory.backups)
  })

  it('returns a safe successful response when the directory is missing', async () => {
    mockGetBackupInventory.mockResolvedValueOnce({
      backups: [],
      configured: false,
      warnings: [
        {
          code: 'BACKUP_DIR_MISSING',
          message: 'پوشه بک‌آپ در دسترس نیست یا وجود ندارد.'
        }
      ]
    })

    const response = await listBackups(
      new Request('http://localhost/api/admin/backups')
    )
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body.ok).toBe(true)
    expect(body.configured).toBe(false)
    expect(body.backups).toEqual([])
    expect(body.warnings[0].code).toBe('BACKUP_DIR_MISSING')
    expect(JSON.stringify(body)).not.toContain('/home/backups')
    expect(JSON.stringify(body)).not.toContain('ENOENT')
  })

  it('returns safe status when the directory is missing', async () => {
    const missingInventory = {
      backups: [],
      configured: false,
      warnings: [
        {
          code: 'BACKUP_DIR_MISSING',
          message: 'پوشه بک‌آپ در دسترس نیست یا وجود ندارد.'
        }
      ]
    }
    const missingStatus = {
      ...status,
      latestBackupAt: null,
      latestDatabaseBackupAt: null,
      totalCount: 0,
      totalSizeBytes: 0,
      totalSizeHuman: '0 B',
      warnings: missingInventory.warnings
    }
    mockGetBackupInventory.mockResolvedValueOnce(missingInventory)
    mockBuildBackupStatus.mockReturnValueOnce(missingStatus)

    const response = await getBackupStatus(
      new Request('http://localhost/api/admin/backups/status')
    )
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body.status.warnings[0].code).toBe('BACKUP_DIR_MISSING')
    expect(JSON.stringify(body)).not.toContain('/home/backups')
    expect(JSON.stringify(body)).not.toContain('ENOENT')
  })

  describe('Backup Center Phase 1A.3 download', () => {
    const filename = 'gold_trading_20260619-020000.sql.gz'
    const downloadUrl = `http://localhost/api/admin/backups/${filename}/download`

    beforeEach(() => {
      mockResolveBackupFile.mockReset()
      mockLogActivity.mockReset()
    })

    it('rejects a non-admin with 401', async () => {
      mockRequireRole.mockRejectedValueOnce(new Error('UNAUTHORIZED'))

      const response = await downloadBackup(
        new Request(downloadUrl),
        { params: Promise.resolve({ filename }) }
      )

      expect(response.status).toBe(401)
      expect(mockResolveBackupFile).not.toHaveBeenCalled()
    })

    it('rejects ADMIN with 403', async () => {
      mockRequireRole.mockRejectedValueOnce(new Error('FORBIDDEN'))

      const response = await downloadBackup(
        new Request(downloadUrl),
        { params: Promise.resolve({ filename }) }
      )

      expect(response.status).toBe(403)
      const body = await response.json()
      expect(body.error).toBe('forbidden')
      expect(mockResolveBackupFile).not.toHaveBeenCalled()
    })

    it('returns 400 for an invalid filename via resolveBackupFile', async () => {
      mockResolveBackupFile.mockRejectedValueOnce(
        Object.assign(new Error('invalid_filename'), { statusCode: 400 })
      )

      const response = await downloadBackup(
        new Request(downloadUrl),
        { params: Promise.resolve({ filename: '../malicious.sql.gz' }) }
      )

      expect(response.status).toBe(400)
      const body = await response.json()
      expect(body).toEqual({ ok: false, error: 'invalid_filename' })
      expect(mockLogActivity).not.toHaveBeenCalled()
    })

    it('returns 404 when the backup file does not exist', async () => {
      mockResolveBackupFile.mockRejectedValueOnce(
        Object.assign(new Error('backup_not_found'), { statusCode: 404 })
      )

      const response = await downloadBackup(
        new Request(downloadUrl),
        { params: Promise.resolve({ filename }) }
      )

      expect(response.status).toBe(404)
      const body = await response.json()
      expect(body).toEqual({ ok: false, error: 'backup_not_found' })
      expect(mockLogActivity).not.toHaveBeenCalled()
    })

    it('returns 503 when backup storage is unavailable', async () => {
      mockResolveBackupFile.mockRejectedValueOnce(
        Object.assign(new Error('backup_storage_unavailable'), { statusCode: 503 })
      )

      const response = await downloadBackup(
        new Request(downloadUrl),
        { params: Promise.resolve({ filename }) }
      )

      expect(response.status).toBe(503)
      const body = await response.json()
      expect(body).toEqual({ ok: false, error: 'backup_storage_unavailable' })
      expect(mockLogActivity).not.toHaveBeenCalled()
    })

    it('allows SUPER_ADMIN to download a file', async () => {
      const tmpDir = jest.requireActual('fs').mkdtempSync(
        require('path').join(require('os').tmpdir(), 'dl-test-')
      )
      const safePath = require('path').join(tmpDir, filename)
      jest.requireActual('fs').writeFileSync(safePath, Buffer.alloc(1024))

      mockResolveBackupFile.mockResolvedValueOnce({
        safePath,
        sizeBytes: 1024,
        type: 'database',
        filename
      })

      const response = await downloadBackup(
        new Request(downloadUrl),
        { params: Promise.resolve({ filename }) }
      )

      expect(response.status).toBe(200)
      expect(response.headers.get('Content-Type')).toBe('application/gzip')
      expect(response.headers.get('Content-Disposition')).toBe(
        `attachment; filename="${filename}"`
      )
      expect(response.headers.get('Content-Length')).toBe('1024')
      expect(response.headers.get('Cache-Control')).toBe('private, no-store')
      expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff')

      const buffer = await response.arrayBuffer()
      expect(buffer.byteLength).toBe(1024)

      expect(mockLogActivity).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'BACKUP_DOWNLOAD',
          entity: 'Backup',
          entityId: filename,
          meta: expect.objectContaining({
            filename,
            fileType: 'database',
            sizeBytes: 1024
          })
        }),
        expect.any(Request)
      )

      jest.requireActual('fs').rmSync(tmpDir, { recursive: true, force: true })
    })

    it('checks rate limit with FINANCIAL_CRITICAL', async () => {
      mockResolveBackupFile.mockRejectedValueOnce(
        Object.assign(new Error('backup_not_found'), { statusCode: 404 })
      )

      await downloadBackup(
        new Request(downloadUrl),
        { params: Promise.resolve({ filename }) }
      )

      expect(mockCheckAdminRateLimit).toHaveBeenCalledWith(
        'FINANCIAL_CRITICAL',
        expect.any(Request),
        'admin-1'
      )
    })
  })
})
