import { fileURLToPath } from 'url'
import { dirname } from 'path'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // ✅ Use a separate build directory in development to avoid conflicts
  // when running `next build` (which clears `.next`) while `next dev` is running.
  distDir: process.env.NODE_ENV === 'development' ? '.next-dev' : '.next',
  typescript: {
    ignoreBuildErrors: true
  },
  eslint: {
    ignoreDuringBuilds: true
  },
  experimental: {
    // ✅ FIXED: Add all Radix UI packages used in the project for better tree-shaking
    optimizePackageImports: [
      'lucide-react',
      '@radix-ui/react-dialog',
      '@radix-ui/react-dropdown-menu',
      '@radix-ui/react-select',
      '@radix-ui/react-tabs',
      '@radix-ui/react-toast',
      '@radix-ui/react-slot',
      '@radix-ui/react-label',
      '@radix-ui/react-switch',
      'recharts' // Heavy chart library - optimize imports
    ],
    serverMinification: true,
    memoryBasedWorkersCount: true,
    // ✅ FIXED: اضافه کردن بهینه‌سازی‌های بیشتر برای سرعت
    optimizeCss: true
  },
  // ✅ FIXED: انتقال turbo config به turbopack (deprecated warning fix)
  turbopack: {
    resolveAlias: {
      // بهینه‌سازی alias ها
    }
  },
  compiler: {
    // ✅ FIXED: غیرفعال کردن styledComponents چون باعث مشکل webpack می‌شود
    removeConsole: process.env.NODE_ENV === 'production'
  },
  // Output configuration for Docker
  output: 'standalone',
  // Performance optimizations
  compress: true,
  poweredByHeader: false,
  generateEtags: true, // ✅ FIXED: فعال کردن ETags برای cache بهتر
  // Enable static optimization
  trailingSlash: false,
  // ✅ FIXED: اضافه کردن image optimization
  images: {
    formats: ['image/webp', 'image/avif'],
    minimumCacheTTL: 60,
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384]
  },
  // Webpack configuration - minimal customization for stability
  webpack: (config, { isServer, dev }) => {
    // ✅ فقط در production بهینه‌سازی می‌کنیم - در dev از پیش‌فرض Next.js استفاده می‌کنیم
    if (!dev && !isServer) {
      // Production client-side optimization
      config.optimization = {
        ...config.optimization,
        moduleIds: 'deterministic',
        chunkIds: 'deterministic'
      }
    }

    return config
  },
  // Security headers + Cache headers
  // Security headers + Cache headers
  async headers() {
    return [
      {
        // Only apply no-store to app/document-like routes (avoid impacting static assets/files).
        // Excludes common static routes and anything that looks like a file by extension.
        source: '/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)',
        headers: [
          // ✅ CRITICAL: Prevent caching the HTML/app-shell across deploys.
          // Stale HTML can reference old /_next chunk IDs and crash the webpack runtime
          // with: "Cannot read properties of undefined (reading 'call')".
          {
            key: 'Cache-Control',
            value: 'private, no-store, no-cache, max-age=0, must-revalidate'
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff'
          },
          {
            key: 'X-Frame-Options',
            value: 'DENY'
          },
          {
            key: 'X-XSS-Protection',
            value: '1; mode=block'
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=31536000; includeSubDomains; preload'
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin'
          },
          {
            key: 'Content-Security-Policy',
            value:
              "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self' https:; frame-ancestors 'none'; base-uri 'self'; form-action 'self';"
          },
          {
            key: 'Permissions-Policy',
            value:
              'camera=(), microphone=(), geolocation=(), interest-cohort=()'
          }
        ]
      },
      // ✅ Ensure the Service Worker itself is always revalidated.
      {
        source: '/sw.js',
        headers: [
          {
            key: 'Cache-Control',
            value: 'no-store, max-age=0'
          }
        ]
      },
      {
        source: '/manifest.webmanifest',
        headers: [
          {
            key: 'Cache-Control',
            value: 'no-store, max-age=0'
          }
        ]
      },
      {
        source: '/manifest.json',
        headers: [
          {
            key: 'Cache-Control',
            value: 'no-store, max-age=0'
          }
        ]
      },
      // ✅ FIXED: اضافه کردن cache headers برای static assets
      {
        source: '/_next/static/(.*)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable'
          }
        ]
      },
      {
        source: '/static/(.*)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable'
          }
        ]
      },
      {
        source: '/images/(.*)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=86400, stale-while-revalidate=604800'
          }
        ]
      }
    ]
  }
}

export default nextConfig
