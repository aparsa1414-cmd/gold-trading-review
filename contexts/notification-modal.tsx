'use client'
import { useState, useEffect } from 'react'
import { CheckCircle2, AlertCircle, Info } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

type ModalPayload = {
  title: string
  description?: string
  variant?: 'default' | 'success' | 'error'
}

export function GlobalModal({
  payload,
  onCloseAction
}: {
  payload: ModalPayload | null
  onCloseAction?: () => void
}) {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    setOpen(!!payload)
  }, [payload])
  if (!payload) return null

  const variantStyle = (() => {
    switch (payload.variant) {
      case 'success':
        return {
          Icon: CheckCircle2,
          iconClass: 'text-emerald-500',
          borderClass: 'border-s-4 border-s-emerald-500',
          titleClass: 'text-emerald-700 dark:text-emerald-400'
        }
      case 'error':
        return {
          Icon: AlertCircle,
          iconClass: 'text-red-500',
          borderClass: 'border-s-4 border-s-red-500',
          titleClass: 'text-red-700 dark:text-red-400'
        }
      default:
        return {
          Icon: Info,
          iconClass: 'text-blue-500',
          borderClass: '',
          titleClass: ''
        }
    }
  })()

  const { Icon, iconClass, borderClass, titleClass } = variantStyle
  return (
    <Dialog
      open={open}
      onOpenChange={(o: boolean) => {
        setOpen(o)
        if (!o) onCloseAction?.()
      }}
    >
      <DialogContent className={borderClass}>
        <DialogHeader>
          <DialogTitle className={cn('flex items-center gap-2', titleClass)}>
            <Icon className={cn('size-5 shrink-0', iconClass)} />
            {payload.title}
          </DialogTitle>
          {payload.description ? (
            <DialogDescription>{payload.description}</DialogDescription>
          ) : null}
        </DialogHeader>
        <div className="mt-4 flex justify-end">
          <Button
            onClick={() => {
              setOpen(false)
              onCloseAction?.()
            }}
          >
            باشه
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
