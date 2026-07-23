'use client'

import * as React from 'react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Calendar, Clock } from 'lucide-react'
import { cn } from '@/lib/utils'

interface PersianDatePickerProps {
  value?: string
  onChange?: (value: string) => void
  placeholder?: string
  className?: string
  showTime?: boolean
}

// Simple Persian date conversion utilities
const toPersianDate = (date: Date) => {
  const persianMonths = [
    'فروردین',
    'اردیبهشت',
    'خرداد',
    'تیر',
    'مرداد',
    'شهریور',
    'مهر',
    'آبان',
    'آذر',
    'دی',
    'بهمن',
    'اسفند'
  ]

  const persianWeekdays = [
    'یکشنبه',
    'دوشنبه',
    'سه‌شنبه',
    'چهارشنبه',
    'پنج‌شنبه',
    'جمعه',
    'شنبه'
  ]

  // Simple conversion (this is a basic implementation)
  const year = date.getFullYear() - 621
  const month = date.getMonth() + 1
  const day = date.getDate()

  return {
    year,
    month,
    day,
    monthName: persianMonths[month - 1],
    weekday: persianWeekdays[date.getDay()]
  }
}

const toGregorianDate = (
  persianYear: number,
  persianMonth: number,
  persianDay: number
) => {
  // Simple conversion (this is a basic implementation)
  const gregorianYear = persianYear + 621
  const gregorianMonth = persianMonth - 1
  const gregorianDay = persianDay

  return new Date(gregorianYear, gregorianMonth, gregorianDay)
}

export function PersianDatePicker({
  value,
  onChange,
  placeholder = 'تاریخ را انتخاب کنید',
  className,
  showTime = false
}: PersianDatePickerProps) {
  const [isOpen, setIsOpen] = React.useState(false)
  const [selectedDate, setSelectedDate] = React.useState<Date | null>(() => {
    if (value) {
      const date = new Date(value)
      return !isNaN(date.getTime()) ? date : null
    }
    return null
  })

  const inputRef = React.useRef<HTMLInputElement>(null)

  React.useEffect(() => {
    if (value) {
      const date = new Date(value)
      if (!isNaN(date.getTime())) {
        setSelectedDate(date)
      } else {
        setSelectedDate(null)
      }
    } else {
      setSelectedDate(null)
    }
  }, [value])

  const formatPersianDate = (date: Date) => {
    const persian = toPersianDate(date)
    const timeStr = showTime
      ? ` ${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`
      : ''
    return `${persian.year}/${persian.month.toString().padStart(2, '0')}/${persian.day.toString().padStart(2, '0')}${timeStr}`
  }

  const handleDateChange = (date: Date) => {
    setSelectedDate(date)
    // Ensure the date is valid
    if (isNaN(date.getTime())) {
      console.error('Invalid date:', date)
      return
    }

    const isoString = showTime
      ? date.toISOString().slice(0, 16) // YYYY-MM-DDTHH:MM
      : date.toISOString().slice(0, 10) // YYYY-MM-DD
    onChange?.(isoString)
    setIsOpen(false)
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputValue = e.target.value
    if (inputValue) {
      try {
        const date = new Date(inputValue)
        if (!isNaN(date.getTime())) {
          setSelectedDate(date)
          const isoString = showTime
            ? date.toISOString().slice(0, 16) // YYYY-MM-DDTHH:MM
            : date.toISOString().slice(0, 10) // YYYY-MM-DD
          onChange?.(isoString)
        }
      } catch (error) {
        // Invalid date, ignore
      }
    } else {
      setSelectedDate(null)
      onChange?.('')
    }
  }

  return (
    <div className={cn('relative', className)}>
      <div className="relative">
        <Input
          ref={inputRef}
          value={selectedDate ? formatPersianDate(selectedDate) : ''}
          onChange={handleInputChange}
          placeholder={placeholder}
          className="pr-10"
          readOnly
        />
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="absolute left-0 top-0 h-full px-3 hover:bg-transparent"
          onClick={() => setIsOpen(!isOpen)}
        >
          <Calendar className="h-4 w-4" />
        </Button>
      </div>

      {isOpen && (
        <div className="absolute left-0 top-full z-50 mt-1 w-full rounded-md border bg-background p-3 shadow-lg">
          <div className="space-y-2">
            <div className="text-center text-sm font-medium">
              {selectedDate
                ? formatPersianDate(selectedDate)
                : 'تاریخ انتخاب نشده'}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Input
                type="date"
                value={
                  selectedDate ? selectedDate.toISOString().slice(0, 10) : ''
                }
                onChange={(e) => {
                  if (e.target.value) {
                    const date = new Date(e.target.value)
                    if (!isNaN(date.getTime())) {
                      handleDateChange(date)
                    }
                  }
                }}
                className="text-sm"
              />
              {showTime && (
                <Input
                  type="time"
                  value={
                    selectedDate ? selectedDate.toTimeString().slice(0, 5) : ''
                  }
                  onChange={(e) => {
                    if (selectedDate && e.target.value) {
                      const [hours, minutes] = e.target.value.split(':')
                      const newDate = new Date(selectedDate)
                      newDate.setHours(parseInt(hours), parseInt(minutes))
                      if (!isNaN(newDate.getTime())) {
                        handleDateChange(newDate)
                      }
                    }
                  }}
                  className="text-sm"
                />
              )}
            </div>

            <div className="flex justify-end gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setIsOpen(false)}
              >
                انصراف
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  if (selectedDate && !isNaN(selectedDate.getTime())) {
                    handleDateChange(selectedDate)
                  }
                }}
              >
                تایید
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
