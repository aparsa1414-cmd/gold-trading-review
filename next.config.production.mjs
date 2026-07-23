import { fileURLToPath } from 'url'
import { dirname } from 'path'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Production optimizations
  reactStrictMode: true,
  swcMinify: true,

  // Enable standalone output for Docker
  output: 'standalone',

  experimental: {
    optimizePackageImports: ['lucide-react']
  },

  compiler: {
    styledComponents: true
  },

  // Performance optimizations
  compress: true,
  poweredByHeader: false,
  generateEtags: false,

  // Enable static optimization
  trailingSlash: false,

  // Security headers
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
      // ✅ Ensure the Service Worker and manifest are always revalidated.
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
      // ✅ Static assets should be long-term cacheable.
      {
        source: '/_next/static/(.*)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable'
          }
        ]
      }
    ]
  },

  // Webpack optimizations for production
  webpack: (config, { isServer, dev }) => {
    // Production-only optimizations
    if (!dev) {
      // Optimize webpack cache for large strings
      if (config.cache && config.cache.type === 'filesystem') {
        config.cache.maxMemoryGenerations = 1
        config.cache.maxAge = 1000 * 60 * 60 * 24 // 24 hours
        config.cache.buildDependencies = {
          config: [__filename]
        }
      }

      // Optimize for large data structures
      config.optimization = {
        ...config.optimization,
        splitChunks: {
          ...config.optimization.splitChunks,
          cacheGroups: {
            ...config.optimization.splitChunks?.cacheGroups,
            // Separate large data chunks
            largeData: {
              test: /[\\/]node_modules[\\/](redis|ioredis|zlib)[\\/]/,
              name: 'large-data',
              chunks: 'all',
              priority: 20
            }
          }
        }
      }

      // Suppress webpack cache warnings for large strings
      config.infrastructureLogging = {
        level: 'error',
        debug: false
      }

      // Suppress specific webpack warnings
      config.stats = {
        ...config.stats,
        warningsFilter: [
          /Serializing big strings/,
          /PackFileCacheStrategy/,
          /impacts deserialization performance/
        ]
      }

      // Optimize module resolution for better performance
      config.resolve = {
        ...config.resolve,
        alias: {
          ...config.resolve?.alias,
          // Reduce bundle size by aliasing heavy modules
          redis: 'ioredis'
        }
      }
    }

    return config
  }
}

export default nextConfig
