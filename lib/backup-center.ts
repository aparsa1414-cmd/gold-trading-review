import * as fs from 'fs/promises'
import path from 'path'
import type { Dirent, Stats } from 'fs'

export const DEFAULT_BACKUP_DIR = '/home/backups'
export const LOCAL_SIZE_WARNING_BYTES = 10 * 1024 * 1024 * 1024
export const BACKUP_STALE_AFTER_MS = 24 * 60 * 60 * 1000

const DATABASE_FILENAME = /^gold_trading_\d{8}-\d{6}\.sql\.gz$/
const DATABASE_FILENAME_ENCRYPTED = /^gold_trading_\d{8}-\d{6}\.sql\.gz\.age$/
const UPLOADS_FILENAME =
  /^(uploads_\d{8}-\d{6}|gold_trading_uploads_\d{8}_\d{6})\.tar\.gz$/
const UPLOADS_FILENAME_ENCRYPTED =
  /^(uploads_\d{8}-\d{6}|gold_trading_uploads_\d{8}_\d{6})\.tar\.gz\.age$/

export type BackupType = 'database' | 'uploads'

export type BackupWarning = {
  code: string
  message: string
}

export type BackupMetadata = {
  filename: string
  type: BackupType
  createdAt: string
  sizeBytes: number
  sizeHuman: string
  encrypted: boolean
  storage: 'local'
}

export type BackupInventory = {
  backups: BackupMetadata[]
  configured: boolean
  warnings: BackupWarning[]
  backupAutomation?: BackupAutomationStatus
  encryption?: BackupManifestEncryption
}

export type BackupAutomationStatus = {
  configured: boolean
  lastRunAt: string | null
  lastRunOk: boolean | null
  source: 'manifest' | 'unknown'
}

export type BackupManifestEncryption = {
  enabled: boolean
  algorithm: string
  recipientConfigured: boolean
  databaseEncrypted: boolean
  uploadsEncrypted: boolean
}

export type BackupStatus = {
  latestBackupAt: string | null
  latestDatabaseBackupAt: string | null
  latestOlderThan24h: boolean
  totalCount: number
  totalSizeBytes: number
  totalSizeHuman: string
  encrypted: boolean
  offsiteCopy: false
  automaticBackupConfigured: 'configured' | 'unknown'
  backupAutomation?: BackupAutomationStatus
  encryption?: BackupManifestEncryption
  storage: 'local'
  warnings: BackupWarning[]
}

type BackupFileSystem = {
  realpath(target: string): Promise<string>
  readdir(target: string): Promise<Dirent[]>
  lstat(target: string): Promise<Stats>
  readFile?(target: string, encoding: 'utf8'): Promise<string>
}

type BackupInventoryOptions = {
  backupDir?: string
  now?: Date
  fileSystem?: BackupFileSystem
}

const defaultFileSystem: BackupFileSystem = {
  realpath: (target) => fs.realpath(target),
  readdir: (target) => fs.readdir(target, { withFileTypes: true }),
  lstat: (target) => fs.lstat(target),
  readFile: (target, encoding) => fs.readFile(target, encoding)
}

const WARNING_MESSAGES: Record<string, string> = {
  NO_BACKUPS: 'هیچ فایل بک‌آپ مجاز و قابل مشاهده‌ای یافت نشد.',
  NO_DATABASE_BACKUP: 'هیچ بک‌آپ فشرده‌ای از دیتابیس یافت نشد.',
  BACKUP_STALE: 'آخرین بک‌آپ دیتابیس بیش از ۲۴ ساعت قدمت دارد.',
  LOCAL_ONLY: 'بک‌آپ‌ها فقط روی فضای محلی سرور نگهداری می‌شوند.',
  NOT_ENCRYPTED: 'رمزنگاری بک‌آپ‌ها در این سامانه اثبات نشده است.',
  BACKUP_DIR_MISSING: 'پوشه بک‌آپ در دسترس نیست یا وجود ندارد.',
  BACKUP_DIR_UNREADABLE: 'امکان خواندن پوشه بک‌آپ وجود ندارد.',
  LOCAL_SIZE_LARGE: 'حجم بک‌آپ‌های محلی مجاز بیش از ۱۰ گیگابایت است.',
  AUTOMATION_UNKNOWN: 'وضعیت اجرای خودکار بک‌آپ قابل تأیید نیست.',
  BACKUP_STATUS_INVALID: 'فایل وضعیت اجرای بک‌آپ معتبر یا قابل خواندن نیست.',
  ENCRYPTION_FAILED: 'رمزنگاری بک‌آپ با خطا مواجه شد. وضعیت age و تنظیمات کلید عمومی بک‌آپ را بررسی کنید.'
}

type ManifestReadResult =
  | { kind: 'valid'; automation: BackupAutomationStatus; encryption?: BackupManifestEncryption }
  | { kind: 'missing' }
  | { kind: 'invalid' }

async function readBackupStatusManifest(
  backupDir: string,
  fileSystem: BackupFileSystem
): Promise<ManifestReadResult> {
  if (!fileSystem.readFile) return { kind: 'missing' }

  const manifestPath = path.join(backupDir, 'backup_status.json')
  try {
    const stats = await fileSystem.lstat(manifestPath)
    if (stats.isSymbolicLink() || !stats.isFile()) return { kind: 'invalid' }

    const parsed: unknown = JSON.parse(await fileSystem.readFile(manifestPath, 'utf8'))
    if (!parsed || typeof parsed !== 'object') return { kind: 'invalid' }

    const value = parsed as Record<string, unknown>
    if (
      typeof value.ok !== 'boolean' ||
      typeof value.lastRunAt !== 'string' ||
      Number.isNaN(Date.parse(value.lastRunAt)) ||
      value.script !== 'backup-database.sh'
    ) {
      return { kind: 'invalid' }
    }

    const encRaw = value.encryption as Record<string, unknown> | undefined
    let encryption: BackupManifestEncryption | undefined
    if (encRaw && typeof encRaw === 'object') {
      encryption = {
        enabled: encRaw.enabled === true,
        algorithm: String(encRaw.algorithm ?? ''),
        recipientConfigured: encRaw.recipientConfigured === true,
        databaseEncrypted: encRaw.databaseEncrypted === true,
        uploadsEncrypted: encRaw.uploadsEncrypted === true
      }
    }

    return {
      kind: 'valid',
      automation: {
        configured: true,
        lastRunAt: new Date(value.lastRunAt).toISOString(),
        lastRunOk: value.ok,
        source: 'manifest'
      },
      encryption
    }
  } catch (error) {
    return filesystemErrorCode(error) === 'ENOENT'
      ? { kind: 'missing' }
      : { kind: 'invalid' }
  }
}

function warning(code: keyof typeof WARNING_MESSAGES): BackupWarning {
  return { code, message: WARNING_MESSAGES[code] }
}

function filesystemErrorCode(error: unknown): string | undefined {
  if (!error || typeof error !== 'object' || !('code' in error)) return undefined
  return String((error as { code?: unknown }).code)
}

export function classifyBackupFilename(filename: string): BackupType | null {
  if (
    !filename ||
    filename.includes('/') ||
    filename.includes('\\') ||
    filename.includes('..') ||
    filename.includes('%') ||
    filename.includes('\0') ||
    filename !== path.basename(filename) ||
    filename.startsWith('env_')
  ) {
    return null
  }

  if (DATABASE_FILENAME.test(filename)) return 'database'
  if (DATABASE_FILENAME_ENCRYPTED.test(filename)) return 'database'
  if (UPLOADS_FILENAME.test(filename)) return 'uploads'
  if (UPLOADS_FILENAME_ENCRYPTED.test(filename)) return 'uploads'
  return null
}

export function formatBackupSize(sizeBytes: number): string {
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) return '0 B'

  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  const unitIndex = Math.min(
    Math.floor(Math.log(sizeBytes) / Math.log(1024)),
    units.length - 1
  )
  const value = sizeBytes / 1024 ** unitIndex
  const digits = unitIndex === 0 || value >= 10 ? 0 : 1
  return `${value.toFixed(digits)} ${units[unitIndex]}`
}

function buildWarnings(
  backups: BackupMetadata[],
  directoryWarning: 'BACKUP_DIR_MISSING' | 'BACKUP_DIR_UNREADABLE' | null,
  now: Date,
  manifest: ManifestReadResult = { kind: 'missing' }
): BackupWarning[] {
  const warnings: BackupWarning[] = []
  if (directoryWarning) warnings.push(warning(directoryWarning))

  const databaseBackups = backups.filter((item) => item.type === 'database')
  if (backups.length === 0) warnings.push(warning('NO_BACKUPS'))
  if (databaseBackups.length === 0) {
    warnings.push(warning('NO_DATABASE_BACKUP'))
  } else {
    const latestDatabaseAt = new Date(databaseBackups[0].createdAt).getTime()
    if (now.getTime() - latestDatabaseAt > BACKUP_STALE_AFTER_MS) {
      warnings.push(warning('BACKUP_STALE'))
    }
  }

  const totalSizeBytes = backups.reduce((total, item) => total + item.sizeBytes, 0)
  if (totalSizeBytes > LOCAL_SIZE_WARNING_BYTES) {
    warnings.push(warning('LOCAL_SIZE_LARGE'))
  }

  warnings.push(warning('LOCAL_ONLY'))

  const anyEncrypted = backups.some((item) => item.encrypted)
  if (!anyEncrypted) warnings.push(warning('NOT_ENCRYPTED'))

  if (
    manifest.kind === 'valid' &&
    manifest.encryption?.recipientConfigured &&
    !manifest.encryption.databaseEncrypted
  ) {
    warnings.push(warning('ENCRYPTION_FAILED'))
  }

  if (manifest.kind === 'missing') warnings.push(warning('AUTOMATION_UNKNOWN'))
  if (manifest.kind === 'invalid') warnings.push(warning('BACKUP_STATUS_INVALID'))
  return warnings
}

export async function getBackupInventory(
  options: BackupInventoryOptions = {}
): Promise<BackupInventory> {
  const backupDir = options.backupDir ?? process.env.BACKUP_DIR ?? DEFAULT_BACKUP_DIR
  const now = options.now ?? new Date()
  const fileSystem = options.fileSystem ?? defaultFileSystem

  if (!path.isAbsolute(backupDir)) {
    const backups: BackupMetadata[] = []
    return {
      backups,
      configured: false,
      warnings: buildWarnings(backups, 'BACKUP_DIR_UNREADABLE', now)
    }
  }

  let realBackupDir: string
  try {
    realBackupDir = await fileSystem.realpath(backupDir)
  } catch (error) {
    const code = filesystemErrorCode(error)
    const directoryWarning =
      code === 'ENOENT' || code === 'ENOTDIR'
        ? 'BACKUP_DIR_MISSING'
        : 'BACKUP_DIR_UNREADABLE'
    const backups: BackupMetadata[] = []
    return {
      backups,
      configured: false,
      warnings: buildWarnings(backups, directoryWarning, now)
    }
  }

  let entries: Dirent[]
  try {
    entries = await fileSystem.readdir(realBackupDir)
  } catch {
    const backups: BackupMetadata[] = []
    return {
      backups,
      configured: false,
      warnings: buildWarnings(backups, 'BACKUP_DIR_UNREADABLE', now)
    }
  }

  const backups: BackupMetadata[] = []
  for (const entry of entries) {
    const type = classifyBackupFilename(entry.name)
    if (!type || entry.isSymbolicLink() || !entry.isFile()) continue

    try {
      const fileStats = await fileSystem.lstat(path.join(realBackupDir, entry.name))
      if (fileStats.isSymbolicLink() || !fileStats.isFile()) continue

      backups.push({
        filename: entry.name,
        type,
        createdAt: fileStats.mtime.toISOString(),
        sizeBytes: fileStats.size,
        sizeHuman: formatBackupSize(fileStats.size),
        encrypted: entry.name.endsWith('.age'),
        storage: 'local'
      })
    } catch {
      // The file may have disappeared or become unreadable after readdir.
      // Skip it without exposing filesystem details.
    }
  }

  backups.sort(
    (left, right) =>
      new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime()
  )

  const manifest = await readBackupStatusManifest(realBackupDir, fileSystem)

  return {
    backups,
    configured: true,
    warnings: buildWarnings(backups, null, now, manifest),
    ...(manifest.kind === 'valid'
      ? {
          backupAutomation: manifest.automation,
          ...(manifest.encryption ? { encryption: manifest.encryption } : {})
        }
      : {
          backupAutomation: {
            configured: false,
            lastRunAt: null,
            lastRunOk: null,
            source: 'unknown' as const
          }
        })
  }
}

export function getBackupStatus(inventory: BackupInventory): BackupStatus {
  const latestBackupAt = inventory.backups[0]?.createdAt ?? null
  const latestDatabaseBackupAt =
    inventory.backups.find((item) => item.type === 'database')?.createdAt ?? null
  const totalSizeBytes = inventory.backups.reduce(
    (total, item) => total + item.sizeBytes,
    0
  )
  const latestOlderThan24h = inventory.warnings.some(
    (item) => item.code === 'BACKUP_STALE'
  )

  const anyEncrypted = inventory.backups.some((item) => item.encrypted)

  return {
    latestBackupAt,
    latestDatabaseBackupAt,
    latestOlderThan24h,
    totalCount: inventory.backups.length,
    totalSizeBytes,
    totalSizeHuman: formatBackupSize(totalSizeBytes),
    encrypted: anyEncrypted,
    offsiteCopy: false,
    automaticBackupConfigured: inventory.backupAutomation?.configured
      ? 'configured'
      : 'unknown',
    ...(inventory.backupAutomation
      ? { backupAutomation: inventory.backupAutomation }
      : {}),
    ...(inventory.encryption
      ? { encryption: inventory.encryption }
      : {}),
    storage: 'local',
    warnings: inventory.warnings
  }
}

export interface BackupFileInfo {
  safePath: string
  sizeBytes: number
  type: 'database' | 'uploads'
  filename: string
}

export async function resolveBackupFile(
  filename: string,
  options?: { backupDir?: string }
): Promise<BackupFileInfo> {
  if (!filename || typeof filename !== 'string') {
    throw Object.assign(new Error('invalid_filename'), { statusCode: 400 })
  }

  if (filename.includes('/') || filename.includes('\\') || filename.includes('..') || filename.includes('%') || filename.includes('\0')) {
    throw Object.assign(new Error('invalid_filename'), { statusCode: 400 })
  }

  if (filename !== path.basename(filename)) {
    throw Object.assign(new Error('invalid_filename'), { statusCode: 400 })
  }

  const type = classifyBackupFilename(filename)
  if (!type) {
    throw Object.assign(new Error('invalid_filename'), { statusCode: 400 })
  }

  const backupDir = options?.backupDir ?? process.env.BACKUP_DIR ?? DEFAULT_BACKUP_DIR
  if (!path.isAbsolute(backupDir)) {
    throw Object.assign(new Error('backup_storage_unavailable'), { statusCode: 503 })
  }

  let realDir: string
  try {
    realDir = await fs.realpath(backupDir)
  } catch {
    throw Object.assign(new Error('backup_storage_unavailable'), { statusCode: 503 })
  }

  const candidatePath = path.join(realDir, filename)

  const relative = path.relative(realDir, candidatePath)
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) {
    throw Object.assign(new Error('invalid_filename'), { statusCode: 400 })
  }

  let stats: Stats
  try {
    stats = await fs.lstat(candidatePath)
  } catch (err: unknown) {
    const code = err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code) : ''
    if (code === 'ENOENT' || code === 'ENOTDIR') {
      throw Object.assign(new Error('backup_not_found'), { statusCode: 404 })
    }
    throw Object.assign(new Error('backup_storage_unavailable'), { statusCode: 503 })
  }

  if (stats.isSymbolicLink() || !stats.isFile()) {
    throw Object.assign(new Error('invalid_filename'), { statusCode: 400 })
  }

  let realPath: string
  try {
    realPath = await fs.realpath(candidatePath)
  } catch {
    throw Object.assign(new Error('backup_not_found'), { statusCode: 404 })
  }

  const realRelative = path.relative(realDir, realPath)
  if (!realRelative || realRelative.startsWith('..') || path.isAbsolute(realRelative)) {
    throw Object.assign(new Error('invalid_filename'), { statusCode: 400 })
  }

  let finalStats: Stats
  try {
    finalStats = await fs.stat(realPath)
  } catch {
    throw Object.assign(new Error('backup_not_found'), { statusCode: 404 })
  }

  if (!finalStats.isFile()) {
    throw Object.assign(new Error('invalid_filename'), { statusCode: 400 })
  }

  return {
    safePath: realPath,
    sizeBytes: finalStats.size,
    type,
    filename
  }
}
