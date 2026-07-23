// Test configuration for the gold trading platform
export const testConfig = {
  // Database configuration
  database: {
    url:
      process.env.DATABASE_URL ||
      'postgresql://test:test@localhost:5432/gold_trading_test',
    resetBetweenTests: true,
    seedData: true
  },

  // Redis configuration
  redis: {
    url: process.env.REDIS_URL || 'redis://localhost:6379',
    db: 1, // Use test database
    resetBetweenTests: true
  },

  // API configuration
  api: {
    baseUrl: process.env.API_BASE_URL || 'http://localhost:3000',
    timeout: 10000,
    retries: 3
  },

  // Test data
  testData: {
    users: {
      valid: {
        email: 'test@example.com',
        phone: 'PHONE_PLACEHOLDER',
        password: 'password123',
        firstName: 'John',
        lastName: 'Doe'
      },
      admin: {
        email: 'admin@example.com',
        phone: 'PHONE_PLACEHOLDER',
        password: 'admin123',
        firstName: 'Admin',
        lastName: 'User',
        role: 'ADMIN'
      }
    },
    products: {
      goldCoin: {
        symbol: 'GOLD',
        name: 'Ø³Ú©Ù‡ Ø·Ù„Ø§',
        description: 'Pure gold coin',
        minOrderQty: 0.1,
        pricePrecision: 2,
        pricingMode: 'SPOT',
        productType: 'COIN',
        unit: 'GRAM',
        stockQty: 1000
      }
    },
    trades: {
      buy: {
        productId: 'gold-coin',
        side: 'BUY',
        quantity: 1,
        price: 1000000
      },
      sell: {
        productId: 'gold-coin',
        side: 'SELL',
        quantity: 0.5,
        price: 1050000
      }
    }
  },

  // Performance test configuration
  performance: {
    loadTest: {
      stages: [
        { duration: '2m', target: 100 },
        { duration: '5m', target: 100 },
        { duration: '2m', target: 200 },
        { duration: '5m', target: 200 },
        { duration: '2m', target: 0 }
      ],
      thresholds: {
        http_req_duration: ['p(95)<500'],
        http_req_failed: ['rate<0.1']
      }
    },
    stressTest: {
      stages: [
        { duration: '1m', target: 500 },
        { duration: '3m', target: 500 },
        { duration: '1m', target: 0 }
      ],
      thresholds: {
        http_req_duration: ['p(95)<1000'],
        http_req_failed: ['rate<0.2']
      }
    }
  },

  // Security test configuration
  security: {
    sqlInjection: {
      payloads: [
        "'; DROP TABLE users; --",
        "' OR '1'='1",
        "'; INSERT INTO users VALUES ('hacker', 'password'); --"
      ]
    },
    xss: {
      payloads: [
        '<script>alert("xss")</script>',
        '<img src="x" onerror="alert(1)">',
        'javascript:alert("xss")'
      ]
    },
    csrf: {
      invalidTokens: ['invalid-token', 'expired-token', 'malformed-token']
    }
  },

  // Accessibility test configuration
  accessibility: {
    wcagLevel: 'AA',
    rules: {
      'color-contrast': { enabled: true },
      'keyboard-navigation': { enabled: true },
      'focus-visible': { enabled: true },
      'aria-required-attr': { enabled: true },
      'aria-valid-attr': { enabled: true }
    },
    languages: ['fa', 'en'],
    rtl: true
  },

  // E2E test configuration
  e2e: {
    baseURL: 'http://localhost:3000',
    timeout: 30000,
    retries: 2,
    browsers: ['chromium', 'firefox', 'webkit'],
    viewport: {
      width: 1280,
      height: 720
    },
    mobile: {
      width: 375,
      height: 667
    }
  },

  // Coverage configuration
  coverage: {
    thresholds: {
      global: {
        branches: 80,
        functions: 80,
        lines: 80,
        statements: 80
      },
      components: {
        branches: 85,
        functions: 85,
        lines: 85,
        statements: 85
      },
      lib: {
        branches: 90,
        functions: 90,
        lines: 90,
        statements: 90
      }
    },
    exclude: [
      '**/*.d.ts',
      '**/*.test.*',
      '**/*.spec.*',
      '**/node_modules/**',
      '**/.next/**',
      '**/coverage/**'
    ]
  },

  // Mock configuration
  mocks: {
    externalAPIs: true,
    database: false, // Use real database for integration tests
    redis: false, // Use real Redis for integration tests
    sms: true,
    email: true,
    payment: true
  },

  // Test environment setup
  environment: {
    NODE_ENV: 'test',
    LOG_LEVEL: 'error',
    ENABLE_QUERY_LOGGING: false,
    RATE_LIMIT_ENABLED: true,
    CORS_ENABLED: true
  }
}

export default testConfig


