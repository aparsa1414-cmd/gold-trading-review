import { fileURLToPath } from 'url'
import { dirname } from 'path'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    optimizePackageImports: ['lucide-react']
  },
  compiler: {
    styledComponents: true
  },
  // Performance optimizations
  compress: true,
  poweredByHeader: false,
  generateEtags: true,
  // Enable static optimization
  trailingSlash: false,
  // Image optimization with advanced features
  images: {
    formats: ['image/webp', 'image/avif'],
    minimumCacheTTL: 60,
    dangerouslyAllowSVG: true,
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    // Enable responsive images
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**'
      }
    ]
  },
  // Bundle optimization
  swcMinify: true,
  // Enable static generation for better performance
  output: 'standalone',
  // Headers for better caching
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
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
  // Webpack optimizations for maximum performance
  webpack: (config, { isServer, dev, webpack }) => {
    // Optimize webpack cache for large strings
    if (config.cache && config.cache.type === 'filesystem') {
      config.cache.maxMemoryGenerations = 1
      config.cache.maxAge = 1000 * 60 * 60 * 24 // 24 hours
      config.cache.buildDependencies = {
        config: [__filename]
      }
    }

    // Advanced code splitting for better performance
    config.optimization = {
      ...config.optimization,
      splitChunks: {
        chunks: 'all',
        minSize: 20000,
        maxSize: 244000,
        cacheGroups: {
          ...config.optimization.splitChunks?.cacheGroups,
          // Framework chunks
          framework: {
            chunks: 'all',
            name: 'framework',
            test: /(?<!node_modules.*)[\\/]node_modules[\\/](react|react-dom|scheduler|prop-types)[\\/]/,
            priority: 40,
            enforce: true
          },
          // UI library chunks
          ui: {
            chunks: 'all',
            name: 'ui',
            test: /[\\/]node_modules[\\/](@radix-ui|lucide-react|class-variance-authority|clsx|tailwind-merge)[\\/]/,
            priority: 30,
            enforce: true
          },
          // Chart and visualization chunks
          charts: {
            chunks: 'all',
            name: 'charts',
            test: /[\\/]node_modules[\\/](recharts|d3)[\\/]/,
            priority: 25,
            enforce: true
          },
          // Form and validation chunks
          forms: {
            chunks: 'all',
            name: 'forms',
            test: /[\\/]node_modules[\\/](react-hook-form|@hookform|zod)[\\/]/,
            priority: 25,
            enforce: true
          },
          // Large data chunks
          largeData: {
            chunks: 'all',
            name: 'large-data',
            test: /[\\/]node_modules[\\/](redis|ioredis|zlib|pdfkit)[\\/]/,
            priority: 20,
            enforce: true
          },
          // Common vendor chunks
          vendor: {
            chunks: 'all',
            name: 'vendor',
            test: /[\\/]node_modules[\\/]/,
            priority: 10,
            enforce: true
          }
        }
      },
      // Enable module concatenation for better tree shaking
      concatenateModules: true,
      // Enable side effects optimization
      sideEffects: false
    }

    // Optimize module resolution
    config.resolve = {
      ...config.resolve,
      alias: {
        ...config.resolve?.alias,
        redis: 'ioredis',
        // Optimize React imports
        react: 'react',
        'react-dom': 'react-dom'
      },
      // Enable symlinks for better development experience
      symlinks: false
    }

    // Add performance plugins
    if (!isServer && !dev) {
      config.plugins.push(
        new webpack.DefinePlugin({
          'process.env.NODE_ENV': JSON.stringify('production')
        })
      )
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
        /impacts deserialization performance/,
        /Critical dependency/,
        /Module not found/
      ]
    }

    return config
  }
}

export default nextConfig
