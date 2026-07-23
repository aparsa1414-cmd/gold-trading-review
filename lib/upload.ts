export const ALLOWED_UPLOAD_EXTENSIONS = new Set([
  '.jpg', '.jpeg', '.png', '.gif', '.webp', '.pdf', '.svg'
])

export function sanitizeFilename(name: string): string {
  const extIdx = name.lastIndexOf('.')
  const ext = extIdx >= 0 ? name.slice(extIdx).toLowerCase() : ''
  const cleanExt = ALLOWED_UPLOAD_EXTENSIONS.has(ext) ? ext : ''
  const base = extIdx >= 0 ? name.slice(0, extIdx) : name
  const cleanBase = base
    .replace(/[/\\]/g, '_')
    .replace(/\.\./g, '')
    .replace(/[^a-zA-Z0-9_\-\u0600-\u06FF\s]/g, '_')
    .trim()
    .substring(0, 100)
  return cleanBase + cleanExt
}
