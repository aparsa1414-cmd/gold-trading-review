// Enhanced font loading utility with better error handling and fallbacks
export const loadFonts = () => {
  if (typeof window === 'undefined') return

  // Check if Vazirmatn is already loaded
  const checkFontLoaded = (fontFamily: string): Promise<boolean> => {
    return new Promise((resolve) => {
      if (document.fonts) {
        document.fonts.ready.then(() => {
          const isLoaded = document.fonts.check(`16px ${fontFamily}`)
          resolve(isLoaded)
        })
      } else {
        // Fallback for older browsers
        const testElement = document.createElement('span')
        testElement.style.fontFamily = fontFamily
        testElement.style.fontSize = '16px'
        testElement.style.visibility = 'hidden'
        testElement.style.position = 'absolute'
        testElement.textContent = 'Test'
        document.body.appendChild(testElement)

        const computedStyle = window.getComputedStyle(testElement)
        const isLoaded = computedStyle.fontFamily.includes(fontFamily)
        document.body.removeChild(testElement)
        resolve(isLoaded)
      }
    })
  }

  // Enhanced Vazirmatn loading with multiple fallback strategies
  const loadVazirmatn = async () => {
    try {
      // First check if font is already loaded
      const isLoaded = await checkFontLoaded('Vazirmatn')
      if (isLoaded) {
        console.log('Vazirmatn font already loaded')
        return
      }

      // Try to load from Google Fonts with timeout
      const loadWithTimeout = (url: string, timeout = 5000) => {
        return new Promise((resolve, reject) => {
          const link = document.createElement('link')
          link.href = url
          link.rel = 'stylesheet'

          const timer = setTimeout(() => {
            reject(new Error('Font loading timeout'))
          }, timeout)

          link.onload = () => {
            clearTimeout(timer)
            resolve(true)
          }

          link.onerror = () => {
            clearTimeout(timer)
            reject(new Error('Font loading failed'))
          }

          document.head.appendChild(link)
        })
      }

      // Try multiple Google Fonts URLs
      const fontUrls = [
        'https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;700&display=swap',
        'https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;700&display=swap&subset=arabic,latin',
        'https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;700&display=swap&text=ابجدهوزحطیکلمنسعفصقرشتثخذضظغ'
      ]

      let loaded = false
      for (const url of fontUrls) {
        try {
          await loadWithTimeout(url, 3000)
          console.log('Vazirmatn font loaded successfully from:', url)
          loaded = true
          break
        } catch (error: any) {
          console.warn('Failed to load from:', url, error?.message || error)
        }
      }

      if (!loaded) {
        console.warn('All Google Fonts attempts failed, using system fallback')
        document.body.classList.add('font-fallback')

        // Try to load from self-hosted fallback CSS
        try {
          await loadWithTimeout('/fonts/vazirmatn-fallback.css', 2000)
          console.log('Vazirmatn loaded from self-hosted fallback')
        } catch (selfHostedError: any) {
          console.warn(
            'Self-hosted fallback failed:',
            selfHostedError?.message || selfHostedError
          )

          // Try CDN as absolute last resort
          try {
            await loadWithTimeout(
              'https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/Vazirmatn-font-face.css',
              2000
            )
            console.log('Vazirmatn loaded from CDN fallback')
          } catch (cdnError: any) {
            console.warn(
              'CDN fallback also failed:',
              cdnError?.message || cdnError
            )
          }
        }
      }
    } catch (error) {
      console.warn('Font loading error:', error)
      document.body.classList.add('font-fallback')
    }
  }

  // Load fonts after DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', loadVazirmatn)
  } else {
    loadVazirmatn()
  }
}

// Enhanced CSS for fallback fonts with better Persian support
export const fallbackFontCSS = `
  .font-fallback {
    font-family: 'Tahoma', 'Arial', 'Helvetica', 'system-ui', '-apple-system', 
                 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'Noto Sans Arabic', 
                 'Noto Sans', 'sans-serif' !important;
  }
  
  .font-fallback * {
    font-family: inherit !important;
  }
  
  /* Ensure proper font rendering for Persian text */
  .font-fallback {
    font-display: swap;
    text-rendering: optimizeLegibility;
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
    font-feature-settings: 'liga' 1, 'kern' 1;
  }
  
  /* Specific Persian text optimizations */
  .font-fallback [dir="rtl"] {
    font-family: 'Tahoma', 'Arial', 'Helvetica', 'system-ui', '-apple-system', 
                 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'Noto Sans Arabic', 
                 'Noto Sans', 'sans-serif' !important;
  }
  
  /* Improve readability for Persian numbers */
  .font-fallback .persian-numbers {
    font-variant-numeric: tabular-nums;
    font-feature-settings: 'tnum' 1;
  }
`
