'use client'
import * as React from 'react'

type Props = {
  accept?: string
  maxSizeMb?: number
  multiple?: boolean
  onFiles?: (files: File[]) => void
}

export function FileUpload({
  accept,
  maxSizeMb = 5,
  multiple,
  onFiles
}: Props) {
  const [dragOver, setDragOver] = React.useState(false)
  const inputRef = React.useRef<HTMLInputElement | null>(null)

  const handleFiles = (list: FileList | null) => {
    if (!list) return
    const maxBytes = maxSizeMb * 1024 * 1024
    const selected = Array.from(list).filter((f) => f.size <= maxBytes)
    onFiles?.(selected)
  }

  return (
    <div
      className={`rounded-lg border-2 border-dashed p-6 text-center transition-all ${dragOver ? 'border-amber-500 bg-amber-500/10 dark:bg-amber-500/20' : 'border-gray-300 dark:border-slate-600 dark:bg-slate-900/50'}`}
      onDragOver={(e) => {
        e.preventDefault()
        setDragOver(true)
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setDragOver(false)
        handleFiles(e.dataTransfer.files)
      }}
    >
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        accept={accept}
        multiple={multiple}
        onChange={(e) => handleFiles(e.target.files)}
      />
      <div className="space-y-2">
        <div className="text-sm dark:text-slate-300">
          فایل‌ها را اینجا رها کنید یا
        </div>
        <button
          type="button"
          className="rounded-lg border-2 border-amber-600/40 px-3 py-1.5 text-sm text-amber-600 shadow-sm transition hover:-translate-y-0.5 hover:bg-amber-600/10 hover:shadow-md dark:text-amber-400"
          onClick={() => inputRef.current?.click()}
        >
          انتخاب فایل
        </button>
        <div className="text-xs text-muted-foreground">
          حداکثر {maxSizeMb} مگابایت
        </div>
      </div>
    </div>
  )
}
