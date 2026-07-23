'use client'
import * as React from 'react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { generateRequestMessage } from '@/lib/request-notifications-client'

export function SmsPreview() {
  const [preview, setPreview] = React.useState<string>('')

  const testCases = [
    {
      label: 'ØªØ§ÛŒÛŒØ¯ ÙˆØ§Ø±ÛŒØ²',
      data: {
        requestId: 'test-1',
        requestType: 'DEPOSIT' as const,
        action: 'approve' as const,
        userPhone: 'PHONE_PLACEHOLDER',
        userName: 'Ø§Ø­Ù…Ø¯ Ù…Ø­Ù…Ø¯ÛŒ',
        amount: 1000000,
        currency: 'IRR'
      }
    },
    {
      label: 'Ø±Ø¯ Ø¨Ø±Ø¯Ø§Ø´Øª',
      data: {
        requestId: 'test-2',
        requestType: 'WITHDRAWAL' as const,
        action: 'reject' as const,
        userPhone: 'PHONE_PLACEHOLDER',
        userName: 'ÙØ§Ø·Ù…Ù‡ Ø§Ø­Ù…Ø¯ÛŒ',
        amount: 500000,
        currency: 'IRR'
      }
    },
    {
      label: 'ØªØ§ÛŒÛŒØ¯ Ø®Ø±ÛŒØ¯ Ø·Ù„Ø§',
      data: {
        requestId: 'test-3',
        requestType: 'TRADE' as const,
        action: 'approve' as const,
        userPhone: 'PHONE_PLACEHOLDER',
        userName: 'Ø¹Ù„ÛŒ Ø±Ø¶Ø§ÛŒÛŒ',
        amount: 10,
        currency: 'IRR',
        productName: 'Ø·Ù„Ø§ÛŒ Ø¢Ø¨Ø´Ø¯Ù‡',
        productAmount: 10,
        side: 'BUY' as const
      }
    },
    {
      label: 'Ø±Ø¯ ÙØ±ÙˆØ´ Ø·Ù„Ø§',
      data: {
        requestId: 'test-4',
        requestType: 'TRADE' as const,
        action: 'reject' as const,
        userPhone: 'PHONE_PLACEHOLDER',
        userName: 'Ù…Ø±ÛŒÙ… Ú©Ø±ÛŒÙ…ÛŒ',
        amount: 5,
        currency: 'IRR',
        productName: 'Ø·Ù„Ø§ÛŒ 18 Ø¹ÛŒØ§Ø±',
        productAmount: 5,
        side: 'SELL' as const
      }
    },
    {
      label: 'ØªØ§ÛŒÛŒØ¯ Ø­ÙˆØ§Ù„Ù‡',
      data: {
        requestId: 'test-5',
        requestType: 'TRANSFER' as const,
        action: 'approve' as const,
        userPhone: 'PHONE_PLACEHOLDER',
        userName: 'Ø­Ø³Ù† Ù†ÙˆØ±ÛŒ',
        amount: 2000000,
        currency: 'IRR'
      }
    }
  ]

  const generatePreview = (testCase: (typeof testCases)[0]) => {
    const message = generateRequestMessage(testCase.data)
    setPreview(message)
  }

  return (
    <Card className="p-6">
      <h3 className="mb-4 text-lg font-semibold">Ù¾ÛŒØ´â€ŒÙ†Ù…Ø§ÛŒØ´ Ù¾ÛŒØ§Ù…â€ŒÙ‡Ø§ÛŒ Ù¾ÛŒØ§Ù…Ú©</h3>

      <div className="mb-4 space-y-3">
        {testCases.map((testCase, index) => (
          <Button
            key={index}
            variant="outline"
            onClick={() => generatePreview(testCase)}
            className="w-full justify-start"
          >
            {testCase.label}
          </Button>
        ))}
      </div>

      {preview && (
        <div className="mt-4 rounded-lg bg-gray-50 p-4 dark:bg-gray-800">
          <h4 className="mb-2 font-medium">Ù†Ù…ÙˆÙ†Ù‡ Ù¾ÛŒØ§Ù…:</h4>
          <p className="rounded border bg-white p-3 font-mono text-sm dark:bg-gray-900">
            {preview}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            Ø·ÙˆÙ„ Ù¾ÛŒØ§Ù…: {preview.length} Ú©Ø§Ø±Ø§Ú©ØªØ±
          </p>
        </div>
      )}
    </Card>
  )
}

