// Critical CSS extraction and optimization utilities

export interface CriticalCSSOptions {
  includeSelectors: string[]
  excludeSelectors: string[]
  minify: boolean
  inline: boolean
}

export class CriticalCSSExtractor {
  private static instance: CriticalCSSExtractor
  private criticalCSS: string = ''
  private isExtracted: boolean = false

  static getInstance(): CriticalCSSExtractor {
    if (!CriticalCSSExtractor.instance) {
      CriticalCSSExtractor.instance = new CriticalCSSExtractor()
    }
    return CriticalCSSExtractor.instance
  }

  // Extract critical CSS for above-the-fold content
  extractCriticalCSS(): string {
    if (this.isExtracted) return this.criticalCSS

    const criticalSelectors = [
      // Layout and structure
      'html',
      'body',
      '*',
      '::before',
      '::after',
      // Typography
      'h1',
      'h2',
      'h3',
      'h4',
      'h5',
      'h6',
      'p',
      'span',
      'div',
      // Navigation
      'nav',
      'header',
      'main',
      'footer',
      'aside',
      // Forms
      'input',
      'button',
      'select',
      'textarea',
      'label',
      // Cards and containers
      '.card',
      '.container',
      '.grid',
      '.flex',
      // Dashboard specific
      '.dashboard',
      '.sidebar',
      '.content',
      '.header',
      // RTL support
      '[dir="rtl"]',
      '[dir="ltr"]',
      // Dark mode
      '.dark',
      '.light',
      // Critical utility classes
      '.hidden',
      '.block',
      '.flex',
      '.grid',
      '.inline',
      '.w-full',
      '.h-full',
      '.min-h-screen',
      '.p-4',
      '.px-4',
      '.py-4',
      '.m-4',
      '.mx-4',
      '.my-4',
      '.text-center',
      '.text-right',
      '.text-left',
      '.font-bold',
      '.font-semibold',
      '.font-medium',
      '.text-lg',
      '.text-xl',
      '.text-2xl',
      '.text-3xl',
      '.bg-white',
      '.bg-gray-50',
      '.bg-gray-100',
      '.dark:bg-gray-900',
      '.dark:bg-gray-800',
      '.text-gray-900',
      '.text-gray-700',
      '.text-gray-500',
      '.dark:text-white',
      '.dark:text-gray-100',
      '.dark:text-gray-300',
      '.border',
      '.border-gray-200',
      '.dark:border-gray-700',
      '.rounded',
      '.rounded-lg',
      '.rounded-xl',
      '.shadow',
      '.shadow-sm',
      '.shadow-md',
      // Loading states
      '.loading',
      '.spinner',
      '.skeleton',
      // Error states
      '.error',
      '.success',
      '.warning',
      // Responsive breakpoints
      '@media (max-width: 640px)',
      '@media (max-width: 768px)',
      '@media (max-width: 1024px)',
      '@media (max-width: 1280px)',
      // Print styles
      '@media print'
    ]

    // Generate critical CSS rules
    this.criticalCSS = this.generateCriticalCSS(criticalSelectors)
    this.isExtracted = true

    return this.criticalCSS
  }

  private generateCriticalCSS(selectors: string[]): string {
    const baseStyles = `
      /* Critical CSS for Gold Trading Platform */
      * { box-sizing: border-box; }
      html { font-family: 'Vazirmatn', system-ui, -apple-system, sans-serif; }
      body { margin: 0; padding: 0; background-color: #ffffff; color: #111827; }
      [dir="rtl"] { direction: rtl; text-align: right; }
      [dir="ltr"] { direction: ltr; text-align: left; }
      
      /* Layout */
      .container { max-width: 1200px; margin: 0 auto; padding: 0 1rem; }
      .grid { display: grid; }
      .flex { display: flex; }
      .hidden { display: none; }
      .block { display: block; }
      
      /* Spacing */
      .p-4 { padding: 1rem; }
      .px-4 { padding-left: 1rem; padding-right: 1rem; }
      .py-4 { padding-top: 1rem; padding-bottom: 1rem; }
      .m-4 { margin: 1rem; }
      .mx-4 { margin-left: 1rem; margin-right: 1rem; }
      .my-4 { margin-top: 1rem; margin-bottom: 1rem; }
      
      /* Typography */
      .text-center { text-align: center; }
      .text-right { text-align: right; }
      .text-left { text-align: left; }
      .font-bold { font-weight: 700; }
      .font-semibold { font-weight: 600; }
      .font-medium { font-weight: 500; }
      .text-lg { font-size: 1.125rem; line-height: 1.75rem; }
      .text-xl { font-size: 1.25rem; line-height: 1.75rem; }
      .text-2xl { font-size: 1.5rem; line-height: 2rem; }
      .text-3xl { font-size: 1.875rem; line-height: 2.25rem; }
      
      /* Colors */
      .bg-white { background-color: #ffffff; }
      .bg-gray-50 { background-color: #f9fafb; }
      .bg-gray-100 { background-color: #f3f4f6; }
      .text-gray-900 { color: #111827; }
      .text-gray-700 { color: #374151; }
      .text-gray-500 { color: #6b7280; }
      
      /* Dark mode */
      .dark { color-scheme: dark; }
      .dark .bg-white { background-color: #111827; }
      .dark .bg-gray-50 { background-color: #1f2937; }
      .dark .bg-gray-100 { background-color: #374151; }
      .dark .text-gray-900 { color: #f9fafb; }
      .dark .text-gray-700 { color: #d1d5db; }
      .dark .text-gray-500 { color: #9ca3af; }
      
      /* Borders and shadows */
      .border { border-width: 1px; border-style: solid; }
      .border-gray-200 { border-color: #e5e7eb; }
      .dark .border-gray-200 { border-color: #374151; }
      .rounded { border-radius: 0.25rem; }
      .rounded-lg { border-radius: 0.5rem; }
      .rounded-xl { border-radius: 0.75rem; }
      .shadow { box-shadow: 0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.06); }
      .shadow-sm { box-shadow: 0 1px 2px 0 rgba(0, 0, 0, 0.05); }
      .shadow-md { box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06); }
      
      /* Loading states */
      .loading { opacity: 0.6; pointer-events: none; }
      .spinner { 
        display: inline-block; 
        width: 20px; 
        height: 20px; 
        border: 2px solid #f3f3f3; 
        border-top: 2px solid #3498db; 
        border-radius: 50%; 
        animation: spin 1s linear infinite; 
      }
      @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
      
      /* Responsive design */
      @media (max-width: 640px) {
        .container { padding: 0 0.5rem; }
        .text-3xl { font-size: 1.5rem; line-height: 2rem; }
        .text-2xl { font-size: 1.25rem; line-height: 1.75rem; }
      }
      
      @media (max-width: 768px) {
        .grid { grid-template-columns: 1fr; }
        .flex { flex-direction: column; }
      }
      
      /* Print styles */
      @media print {
        .no-print { display: none !important; }
        body { background: white !important; color: black !important; }
      }
    `

    return baseStyles.trim()
  }

  // Get inline critical CSS for immediate rendering
  getInlineCriticalCSS(): string {
    return `<style id="critical-css">${this.extractCriticalCSS()}</style>`
  }

  // Preload non-critical CSS
  getNonCriticalCSSPreload(): string {
    return ''
  }

  // Optimize CSS by removing unused rules
  optimizeCSS(css: string, usedSelectors: string[]): string {
    const lines = css.split('\n')
    const optimizedLines = lines.filter((line) => {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('/*') || trimmed.startsWith('*'))
        return true

      // Check if line contains any used selectors
      return usedSelectors.some(
        (selector) =>
          trimmed.includes(selector) ||
          trimmed.includes('@media') ||
          trimmed.includes('@keyframes')
      )
    })

    return optimizedLines.join('\n')
  }

  // Generate CSS for specific components
  generateComponentCSS(componentName: string): string {
    const componentStyles: Record<string, string> = {
      dashboard: `
        .dashboard { min-height: 100vh; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); }
        .dashboard-header { background: rgba(255, 255, 255, 0.95); backdrop-filter: blur(10px); }
        .dashboard-card { background: white; border-radius: 12px; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1); }
        .dark .dashboard-card { background: #1f2937; }
      `,
      sidebar: `
        .sidebar { width: 250px; background: #1f2937; color: white; }
        .sidebar-item { padding: 12px 16px; border-radius: 8px; transition: background-color 0.2s; }
        .sidebar-item:hover { background: #374151; }
        .sidebar-item.active { background: #3b82f6; }
      `,
      forms: `
        .form-input { width: 100%; padding: 12px; border: 1px solid #d1d5db; border-radius: 8px; }
        .form-input:focus { outline: none; border-color: #3b82f6; box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1); }
        .form-button { background: #3b82f6; color: white; padding: 12px 24px; border: none; border-radius: 8px; cursor: pointer; }
        .form-button:hover { background: #2563eb; }
        .form-button:disabled { background: #9ca3af; cursor: not-allowed; }
      `,
      charts: `
        .chart-container { position: relative; width: 100%; height: 300px; }
        .chart-loading { display: flex; align-items: center; justify-content: center; height: 100%; }
        .chart-tooltip { background: rgba(0, 0, 0, 0.8); color: white; padding: 8px 12px; border-radius: 4px; font-size: 14px; }
      `
    }

    return componentStyles[componentName] || ''
  }
}

// Utility function to inject critical CSS into document head
export function injectCriticalCSS(): void {
  if (typeof document === 'undefined') return

  const extractor = CriticalCSSExtractor.getInstance()
  const criticalCSS = extractor.getInlineCriticalCSS()

  // Remove existing critical CSS
  const existing = document.getElementById('critical-css')
  if (existing) {
    existing.remove()
  }

  // Inject critical CSS
  document.head.insertAdjacentHTML('afterbegin', criticalCSS)
}

// Utility function to preload non-critical CSS
export function preloadNonCriticalCSS(): void {
  if (typeof document === 'undefined') return

  const extractor = CriticalCSSExtractor.getInstance()
  const preloadHTML = extractor.getNonCriticalCSSPreload()

  document.head.insertAdjacentHTML('beforeend', preloadHTML)
}
