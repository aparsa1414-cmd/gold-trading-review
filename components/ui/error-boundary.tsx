'use client'

import React, { Component, ReactNode } from 'react'
import { Button } from './button'
import { Card } from './card'

interface Props {
  children: ReactNode
  fallback?: ReactNode
}

interface State {
  hasError: boolean
  error: Error | null
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo)
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback
      }

      return (
        <Card className="p-8 text-center">
          <div className="mb-4">
            <svg
              className="mx-auto h-16 w-16 text-red-500"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
          </div>
          <h2 className="mb-2 text-xl font-bold text-gray-900 dark:text-white">
            خطایی رخ داد
          </h2>
          <p className="mb-6 text-gray-600 dark:text-gray-400">
            متأسفانه مشکلی پیش آمد. لطفاً صفحه را رفرش کنید.
          </p>
          <div className="flex justify-center gap-3">
            <Button
              onClick={() => {
                this.setState({ hasError: false, error: null })
                window.location.reload()
              }}
            >
              رفرش صفحه
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                this.setState({ hasError: false, error: null })
                window.history.back()
              }}
            >
              بازگشت
            </Button>
          </div>
          {process.env.NODE_ENV === 'development' && this.state.error && (
            <details className="mt-6 text-right">
              <summary className="cursor-pointer text-sm text-gray-500">
                جزئیات خطا (فقط در حالت توسعه)
              </summary>
              <pre className="mt-2 overflow-auto text-xs text-red-600">
                {this.state.error.toString()}
                {this.state.error.stack}
              </pre>
            </details>
          )}
        </Card>
      )
    }

    return this.props.children
  }
}
