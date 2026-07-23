jest.unmock('fs/promises')
jest.unmock('fs')

import {
  classifyBackupFilename,
  getBackupInventory,
  getBackupStatus,
  resolveBackupFile
} from '@/lib/backup-center'
import { mkdir, mkdtemp, rm, symlink, utimes, writeFile } from 'fs/promises'
import { lstatSync } from 'fs'
import os from 'os'
import path from 'path'

describe('backup-center metadata service', () => {
  let backupDir: string

  beforeEach(async () => {
    backupDir = await mkdtemp(path.join(os.tmpdir(), 'backup-center-test-'))
  })

  afterEach(async () => {
    await rm(backupDir, { recursive: true, force: true })
  })

  it.each([
    ['gold_trading_20260619-020000.sql.gz', 'database'],
    ['gold_trading_20260619-020000.sql.gz.age', 'database'],
    ['uploads_20260619-020000.tar.gz', 'uploads'],
    ['gold_trading_uploads_20260619_020000.tar.gz', 'uploads'],
    ['uploads_20260619-020000.tar.gz.age', 'uploads'],
    ['gold_trading_uploads_20260619_020000.tar.gz.age', 'uploads']
  ] as const)('recognizes allowlisted filename %s', (filename, type) => {
    expect(classifyBackupFilename(filename)).toBe(type)
  })

  it.each([
    'env_20260619-020000.backup',
    'database.backup',
    'backup_info_20260619.txt',
    'gold_trading_redis_20260619.rdb',
    'gold_trading_db_20260619_020000.sql',
    'gold_trading_20260619-020000.SQL.GZ',
    'uploads_20260619-020000.TAR.GZ',
    '../gold_trading_20260619-020000.sql.gz',
    'folder/gold_trading_20260619-020000.sql.gz',
    'folder\\gold_trading_20260619-020000.sql.gz',
    'gold_trading_.._20260619-020000.sql.gz',
    'gold_trading_%2e%2e_20260619-020000.sql.gz',
    'gold_trading_20260619-020000.sql.gz\0'
  ])('rejects forbidden filename %s', (filename) => {
    expect(classifyBackupFilename(filename)).toBeNull()
  })

  it('lists only regular allowlisted files and returns no server paths', async () => {
    const databaseFile = 'gold_trading_20260619-020000.sql.gz'
    const uploadsFile = 'uploads_20260619-020000.tar.gz'
    await writeFile(path.join(backupDir, databaseFile), Buffer.alloc(1024))
    await writeFile(path.join(backupDir, uploadsFile), Buffer.alloc(2048))
    await writeFile(
      path.join(backupDir, 'env_20260619-020000.backup'),
      'SECRET=value'
    )
    await writeFile(path.join(backupDir, 'backup_info_20260619.txt'), 'info')

    const inventory = await getBackupInventory({ backupDir })

    expect(inventory.configured).toBe(true)
    expect(inventory.backups).toHaveLength(2)
    expect(inventory.backups.map((item) => item.filename).sort()).toEqual(
      [databaseFile, uploadsFile].sort()
    )
    expect(inventory.backups.reduce((sum, item) => sum + item.sizeBytes, 0)).toBe(
      3072
    )
    expect(JSON.stringify(inventory)).not.toContain(backupDir)
    expect(JSON.stringify(inventory)).not.toContain('SECRET=value')
  })

  it('excludes directories with allowlisted names', async () => {
    await mkdir(path.join(backupDir, 'uploads_20260619-020000.tar.gz'))

    const inventory = await getBackupInventory({ backupDir })

    expect(inventory.backups).toEqual([])
  })

  const symlinkTest = process.platform === 'win32' ? it.skip : it
  symlinkTest('excludes symlinks with allowlisted names', async () => {
    const target = path.join(backupDir, 'target.bin')
    await writeFile(target, 'not a backup')
    await symlink(
      target,
      path.join(backupDir, 'gold_trading_20260619-020000.sql.gz')
    )

    const inventory = await getBackupInventory({ backupDir })

    expect(inventory.backups).toEqual([])
  })

  it('returns a safe missing-directory warning', async () => {
    const missingDir = path.join(backupDir, 'missing')

    const inventory = await getBackupInventory({ backupDir: missingDir })

    expect(inventory.configured).toBe(false)
    expect(inventory.backups).toEqual([])
    expect(inventory.warnings.map((item) => item.code)).toContain(
      'BACKUP_DIR_MISSING'
    )
    expect(JSON.stringify(inventory)).not.toContain(missingDir)
    expect(JSON.stringify(inventory)).not.toContain('ENOENT')
  })

  it('returns a safe unreadable-directory warning', async () => {
    const accessError = Object.assign(new Error('sensitive filesystem details'), {
      code: 'EACCES'
    })
    const inventory = await getBackupInventory({
      backupDir,
      fileSystem: {
        realpath: async () => backupDir,
        readdir: async () => Promise.reject(accessError),
        lstat: async () => Promise.reject(accessError)
      }
    })

    expect(inventory.configured).toBe(false)
    expect(inventory.backups).toEqual([])
    expect(inventory.warnings.map((item) => item.code)).toContain(
      'BACKUP_DIR_UNREADABLE'
    )
    expect(JSON.stringify(inventory)).not.toContain(backupDir)
    expect(JSON.stringify(inventory)).not.toContain('EACCES')
    expect(JSON.stringify(inventory)).not.toContain('sensitive filesystem details')
  })

  it('reports NO_BACKUPS and NO_DATABASE_BACKUP for an empty directory', async () => {
    const inventory = await getBackupInventory({ backupDir })
    const status = getBackupStatus(inventory)
    const warningCodes = status.warnings.map((item) => item.code)

    expect(status.latestBackupAt).toBeNull()
    expect(status.latestDatabaseBackupAt).toBeNull()
    expect(status.latestOlderThan24h).toBe(false)
    expect(status.totalCount).toBe(0)
    expect(warningCodes).toEqual(
      expect.arrayContaining(['NO_BACKUPS', 'NO_DATABASE_BACKUP'])
    )
  })

  it('reports BACKUP_STALE for a database backup older than 24 hours', async () => {
    const filename = 'gold_trading_20260617-020000.sql.gz'
    const filePath = path.join(backupDir, filename)
    const now = new Date('2026-06-19T12:00:00.000Z')
    const oldMtime = new Date('2026-06-17T02:00:00.000Z')
    await writeFile(filePath, Buffer.alloc(10))
    await utimes(filePath, oldMtime, oldMtime)

    const inventory = await getBackupInventory({ backupDir, now })
    const status = getBackupStatus(inventory)

    expect(inventory.warnings.map((item) => item.code)).toContain('BACKUP_STALE')
    expect(inventory.backups[0].createdAt).toBe(oldMtime.toISOString())
    expect(status.latestOlderThan24h).toBe(true)
  })

  it('calculates total size from allowlisted files only', async () => {
    await writeFile(
      path.join(backupDir, 'gold_trading_20260619-020000.sql.gz'),
      Buffer.alloc(100)
    )
    await writeFile(
      path.join(backupDir, 'uploads_20260619-020000.tar.gz'),
      Buffer.alloc(200)
    )
    await writeFile(
      path.join(backupDir, 'gold_trading_db_20260619_020000.sql'),
      Buffer.alloc(500)
    )

    const inventory = await getBackupInventory({ backupDir })
    const status = getBackupStatus(inventory)

    expect(status.totalCount).toBe(2)
    expect(status.totalSizeBytes).toBe(300)
    expect(status.encrypted).toBe(false)
    expect(status.offsiteCopy).toBe(false)
    expect(status.automaticBackupConfigured).toBe('unknown')
    expect(status.storage).toBe('local')
  })

  it('classifies .age files as encrypted', async () => {
    const dbAge = 'gold_trading_20260619-020000.sql.gz.age'
    const upAge = 'uploads_20260619-020000.tar.gz.age'
    await writeFile(path.join(backupDir, dbAge), Buffer.alloc(10))
    await writeFile(path.join(backupDir, upAge), Buffer.alloc(20))
    await writeFile(path.join(backupDir, 'gold_trading_20260619-020000.sql.gz'), Buffer.alloc(30))

    const inventory = await getBackupInventory({ backupDir })
    const status = getBackupStatus(inventory)

    expect(inventory.backups).toHaveLength(3)
    const ageBackups = inventory.backups.filter((b) => b.encrypted)
    expect(ageBackups).toHaveLength(2)
    expect(ageBackups.map((b) => b.filename).sort()).toEqual([dbAge, upAge])

    const plainDb = inventory.backups.find((b) => b.filename.endsWith('.sql.gz') && !b.filename.endsWith('.age'))
    expect(plainDb?.encrypted).toBe(false)
    expect(status.encrypted).toBe(true)
  })

  it('keeps automation unknown when backup_status.json is missing', async () => {
    const inventory = await getBackupInventory({ backupDir })
    const status = getBackupStatus(inventory)

    expect(status.automaticBackupConfigured).toBe('unknown')
    expect(status.backupAutomation).toEqual({
      configured: false,
      lastRunAt: null,
      lastRunOk: null,
      source: 'unknown'
    })
    expect(status.warnings.map((item) => item.code)).toContain(
      'AUTOMATION_UNKNOWN'
    )
  })

  it('uses a valid safe manifest as automation proof without listing it', async () => {
    const manifest = {
      ok: true,
      lastRunAt: '2026-06-20T02:00:00.000Z',
      backupDirConfigured: true,
      databaseBackup: {
        filename: 'gold_trading_20260620-020000.sql.gz',
        sizeBytes: 123
      },
      retentionDays: 30,
      retentionApplied: true,
      script: 'backup-database.sh',
      databaseUrl: 'postgresql://DB_USER:DB_PASSWORD@DB_HOST:5432/DB_NAME',
      backupPath: backupDir
    }
    await writeFile(
      path.join(backupDir, 'backup_status.json'),
      JSON.stringify(manifest)
    )

    const inventory = await getBackupInventory({ backupDir })
    const status = getBackupStatus(inventory)

    expect(inventory.backups).toEqual([])
    expect(status.automaticBackupConfigured).toBe('configured')
    expect(status.backupAutomation).toEqual({
      configured: true,
      lastRunAt: '2026-06-20T02:00:00.000Z',
      lastRunOk: true,
      source: 'manifest'
    })
    expect(status.warnings.map((item) => item.code)).not.toContain(
      'AUTOMATION_UNKNOWN'
    )
    expect(JSON.stringify(status)).not.toContain(backupDir)
    expect(JSON.stringify(status)).not.toContain('postgresql://')
    expect(classifyBackupFilename('backup_status.json')).toBeNull()
  })

  it('parses manifest encryption fields and exposes NONE when absent', async () => {
    const manifest = {
      ok: true,
      lastRunAt: '2026-06-20T02:00:00.000Z',
      backupDirConfigured: true,
      databaseBackup: { filename: 'gold_trading_20260620-020000.sql.gz', sizeBytes: 123 },
      retentionDays: 30,
      retentionApplied: true,
      script: 'backup-database.sh',
      encryption: {
        enabled: true,
        algorithm: 'age1',
        recipientConfigured: true,
        databaseEncrypted: true,
        uploadsEncrypted: false
      }
    }
    await writeFile(path.join(backupDir, 'backup_status.json'), JSON.stringify(manifest))

    const inventory = await getBackupInventory({ backupDir })
    const status = getBackupStatus(inventory)

    expect((inventory as any).encryption).toEqual(manifest.encryption)
    expect(status.encryption).toEqual(manifest.encryption)
  })

  it('emits ENCRYPTION_FAILED when manifest reports encryption failure', async () => {
    const manifest = {
      ok: true,
      lastRunAt: '2026-06-20T02:00:00.000Z',
      backupDirConfigured: true,
      databaseBackup: { filename: 'gold_trading_20260620-020000.sql.gz', sizeBytes: 123 },
      retentionDays: 30,
      retentionApplied: true,
      script: 'backup-database.sh',
      encryption: {
        enabled: true,
        algorithm: 'age1',
        recipientConfigured: true,
        databaseEncrypted: false,
        uploadsEncrypted: false
      }
    }
    await writeFile(path.join(backupDir, 'backup_status.json'), JSON.stringify(manifest))

    const inventory = await getBackupInventory({ backupDir })
    const warningCodes = inventory.warnings.map((w) => w.code)

    expect(warningCodes).toContain('ENCRYPTION_FAILED')
    expect(JSON.stringify(inventory)).not.toContain(backupDir)
  })

  it('returns a safe warning for an invalid manifest without crashing', async () => {
    await writeFile(
      path.join(backupDir, 'backup_status.json'),
      '{"databaseUrl":"postgresql://DB_USER:DB_PASSWORD@DB_HOST:5432/DB_NAME", invalid'
    )

    const inventory = await getBackupInventory({ backupDir })
    const status = getBackupStatus(inventory)

    expect(status.automaticBackupConfigured).toBe('unknown')
    expect(status.backupAutomation?.source).toBe('unknown')
    expect(status.warnings.map((item) => item.code)).toContain(
      'BACKUP_STATUS_INVALID'
    )
    expect(JSON.stringify(status)).not.toContain('password')
    expect(JSON.stringify(status)).not.toContain('SyntaxError')
  })

  it('handles a failed manifest (ok: false) safely without crash', async () => {
    const manifest = {
      ok: false,
      lastRunAt: '2026-06-20T02:00:00.000Z',
      backupDirConfigured: true,
      databaseBackup: {
        filename: 'gold_trading_20260620-020000.sql.gz',
        sizeBytes: 123
      },
      retentionDays: 30,
      retentionApplied: true,
      script: 'backup-database.sh'
    }
    await writeFile(
      path.join(backupDir, 'backup_status.json'),
      JSON.stringify(manifest)
    )

    const inventory = await getBackupInventory({ backupDir })
    const status = getBackupStatus(inventory)

    expect(status.automaticBackupConfigured).toBe('configured')
    expect(status.backupAutomation).toEqual({
      configured: true,
      lastRunAt: '2026-06-20T02:00:00.000Z',
      lastRunOk: false,
      source: 'manifest'
    })
    expect(status.warnings.map((item) => item.code)).not.toContain(
      'AUTOMATION_UNKNOWN'
    )
    expect(JSON.stringify(status)).not.toContain(backupDir)
    expect(JSON.stringify(status)).not.toContain('DATABASE_URL')
  })

  it('rejects backup_status.json as a downloadable backup', async () => {
    await writeFile(path.join(backupDir, 'backup_status.json'), '{}')

    await expect(
      resolveBackupFile('backup_status.json', { backupDir })
    ).rejects.toMatchObject({
      message: 'invalid_filename',
      statusCode: 400
    })
  })

  describe('resolveBackupFile', () => {
    let resolveDir: string

    beforeEach(async () => {
      resolveDir = await mkdtemp(path.join(os.tmpdir(), 'resolve-backup-'))
    })

    afterEach(async () => {
      await rm(resolveDir, { recursive: true, force: true })
    })

    it('resolves a valid database .sql.gz file', async () => {
      const filename = 'gold_trading_20260619-020000.sql.gz'
      await writeFile(path.join(resolveDir, filename), Buffer.alloc(512))

      const info = await resolveBackupFile(filename, { backupDir: resolveDir })

      expect(info.filename).toBe(filename)
      expect(info.type).toBe('database')
      expect(info.sizeBytes).toBe(512)
      expect(info.safePath).toBe(path.resolve(resolveDir, filename))
    })

    it('resolves a valid uploads .tar.gz file', async () => {
      const filename = 'uploads_20260619-020000.tar.gz'
      await writeFile(path.join(resolveDir, filename), Buffer.alloc(2048))

      const info = await resolveBackupFile(filename, { backupDir: resolveDir })

      expect(info.filename).toBe(filename)
      expect(info.type).toBe('uploads')
      expect(info.sizeBytes).toBe(2048)
    })

    it('resolves a valid .sql.gz.age file as database type', async () => {
      const filename = 'gold_trading_20260619-020000.sql.gz.age'
      await writeFile(path.join(resolveDir, filename), Buffer.alloc(256))

      const info = await resolveBackupFile(filename, { backupDir: resolveDir })

      expect(info.filename).toBe(filename)
      expect(info.type).toBe('database')
      expect(info.sizeBytes).toBe(256)
      expect(info.safePath).toBe(path.resolve(resolveDir, filename))
    })

    it('resolves a valid uploads .tar.gz.age file as uploads type', async () => {
      const filename = 'uploads_20260619-020000.tar.gz.age'
      await writeFile(path.join(resolveDir, filename), Buffer.alloc(512))

      const info = await resolveBackupFile(filename, { backupDir: resolveDir })

      expect(info.filename).toBe(filename)
      expect(info.type).toBe('uploads')
      expect(info.sizeBytes).toBe(512)
    })

    it.each([
      '../gold_trading_20260619-020000.sql.gz',
      'folder/gold_trading_20260619-020000.sql.gz',
      'folder\\gold_trading_20260619-020000.sql.gz',
      'gold_trading_.._20260619-020000.sql.gz',
      'gold_trading_%2e%2e_20260619-020000.sql.gz',
      'gold_trading_20260619-020000.sql.gz\0',
      'env_20260619-020000.backup',
      'database.backup',
      'backup_info_20260619.txt',
      'gold_trading_redis_20260619.rdb',
      'gold_trading_db_20260619_020000.sql',
      'gold_trading_20260619-020000.SQL.GZ'
    ])('rejects filename %s with invalid_filename', async (filename) => {
      await expect(
        resolveBackupFile(filename, { backupDir: resolveDir })
      ).rejects.toMatchObject({
        message: 'invalid_filename',
        statusCode: 400
      })
    })

    it('rejects an empty filename', async () => {
      await expect(
        resolveBackupFile('', { backupDir: resolveDir })
      ).rejects.toMatchObject({
        message: 'invalid_filename',
        statusCode: 400
      })
    })

    it('rejects a non-string filename', async () => {
      await expect(
        resolveBackupFile(null as unknown as string, { backupDir: resolveDir })
      ).rejects.toMatchObject({
        message: 'invalid_filename',
        statusCode: 400
      })
    })

    it('returns backup_not_found for a missing valid-named file', async () => {
      await expect(
        resolveBackupFile('gold_trading_20260619-020000.sql.gz', {
          backupDir: resolveDir
        })
      ).rejects.toMatchObject({
        message: 'backup_not_found',
        statusCode: 404
      })
    })

    it('returns backup_storage_unavailable for a non-existent directory', async () => {
      await expect(
        resolveBackupFile('gold_trading_20260619-020000.sql.gz', {
          backupDir: path.join(resolveDir, 'nonexistent')
        })
      ).rejects.toMatchObject({
        message: 'backup_storage_unavailable',
        statusCode: 503
      })
    })

    const symlinkTest = process.platform === 'win32' ? it.skip : it
    symlinkTest('rejects a symlink with a valid name', async () => {
      const target = path.join(resolveDir, 'target.bin')
      await writeFile(target, 'not a backup')
      const linkPath = path.join(resolveDir, 'gold_trading_20260619-020000.sql.gz')
      await symlink(target, linkPath)

      await expect(
        resolveBackupFile('gold_trading_20260619-020000.sql.gz', {
          backupDir: resolveDir
        })
      ).rejects.toMatchObject({
        message: 'invalid_filename',
        statusCode: 400
      })
    })

    it('rejects a directory with a valid name', async () => {
      await mkdir(
        path.join(resolveDir, 'uploads_20260619-020000.tar.gz')
      )

      await expect(
        resolveBackupFile('uploads_20260619-020000.tar.gz', {
          backupDir: resolveDir
        })
      ).rejects.toMatchObject({
        message: 'invalid_filename',
        statusCode: 400
      })
    })
  })
})

