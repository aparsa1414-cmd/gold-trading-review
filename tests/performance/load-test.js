import http from 'k6/http'
import { check, sleep } from 'k6'
import { Rate } from 'k6/metrics'

// Custom metrics
const errorRate = new Rate('errors')

export const options = {
  stages: [
    { duration: '2m', target: 100 }, // Ramp up to 100 users
    { duration: '5m', target: 100 }, // Stay at 100 users
    { duration: '2m', target: 200 }, // Ramp up to 200 users
    { duration: '5m', target: 200 }, // Stay at 200 users
    { duration: '2m', target: 0 } // Ramp down to 0 users
  ],
  thresholds: {
    http_req_duration: ['p(95)<500'], // 95% of requests must complete below 500ms
    http_req_failed: ['rate<0.1'], // Error rate must be below 10%
    errors: ['rate<0.1'] // Custom error rate must be below 10%
  }
}

const BASE_URL = 'http://localhost:3000'

export default function () {
  // Test authentication endpoint
  const authPayload = JSON.stringify({
    email: `user${__VU}@example.com`,
    password: 'password123'
  })

  const authParams = {
    headers: {
      'Content-Type': 'application/json'
    }
  }

  const authResponse = http.post(
    `${BASE_URL}/api/auth/signin`,
    authPayload,
    authParams
  )

  check(authResponse, {
    'auth status is 200 or 401': (r) => r.status === 200 || r.status === 401,
    'auth response time < 500ms': (r) => r.timings.duration < 500
  }) || errorRate.add(1)

  // If authentication successful, test protected endpoints
  if (authResponse.status === 200) {
    const authData = JSON.parse(authResponse.body)
    const token = authData.token

    const protectedParams = {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    }

    // Test dashboard endpoint
    const dashboardResponse = http.get(
      `${BASE_URL}/api/dashboard`,
      protectedParams
    )

    check(dashboardResponse, {
      'dashboard status is 200': (r) => r.status === 200,
      'dashboard response time < 1000ms': (r) => r.timings.duration < 1000
    }) || errorRate.add(1)

    // Test trades endpoint
    const tradesResponse = http.get(`${BASE_URL}/api/trades`, protectedParams)

    check(tradesResponse, {
      'trades status is 200': (r) => r.status === 200,
      'trades response time < 800ms': (r) => r.timings.duration < 800
    }) || errorRate.add(1)

    // Test price endpoint
    const priceResponse = http.get(`${BASE_URL}/api/price`, protectedParams)

    check(priceResponse, {
      'price status is 200': (r) => r.status === 200,
      'price response time < 300ms': (r) => r.timings.duration < 300
    }) || errorRate.add(1)

    // Test trade creation (occasionally)
    if (Math.random() < 0.1) {
      // 10% chance
      const tradePayload = JSON.stringify({
        productId: 'gold-coin',
        side: 'BUY',
        quantity: 0.1,
        price: 1000000
      })

      const tradeResponse = http.post(
        `${BASE_URL}/api/trade`,
        tradePayload,
        protectedParams
      )

      check(tradeResponse, {
        'trade creation status is 201 or 400': (r) =>
          r.status === 201 || r.status === 400,
        'trade creation response time < 2000ms': (r) =>
          r.timings.duration < 2000
      }) || errorRate.add(1)
    }
  }

  // Test public endpoints
  const healthResponse = http.get(`${BASE_URL}/api/health`)

  check(healthResponse, {
    'health status is 200': (r) => r.status === 200,
    'health response time < 100ms': (r) => r.timings.duration < 100
  }) || errorRate.add(1)

  sleep(1) // Wait 1 second between requests
}

export function handleSummary(data) {
  return {
    'performance-report.json': JSON.stringify(data, null, 2),
    'performance-report.html': htmlReport(data)
  }
}

function htmlReport(data) {
  return `
    <!DOCTYPE html>
    <html>
      <head>
        <title>Performance Test Report</title>
        <style>
          body { font-family: Arial, sans-serif; margin: 20px; }
          .metric { margin: 10px 0; padding: 10px; background: #f5f5f5; border-radius: 5px; }
          .pass { color: green; }
          .fail { color: red; }
        </style>
      </head>
      <body>
        <h1>Performance Test Report</h1>
        <div class="metric">
          <h3>Test Duration: ${data.state.testRunDurationMs / 1000}s</h3>
        </div>
        <div class="metric">
          <h3>Total Requests: ${data.metrics.http_reqs.values.count}</h3>
        </div>
        <div class="metric">
          <h3>Average Response Time: ${data.metrics.http_req_duration.values.avg.toFixed(2)}ms</h3>
        </div>
        <div class="metric">
          <h3>95th Percentile: ${data.metrics.http_req_duration.values['p(95)'].toFixed(2)}ms</h3>
        </div>
        <div class="metric">
          <h3>Error Rate: ${(data.metrics.http_req_failed.values.rate * 100).toFixed(2)}%</h3>
        </div>
        <div class="metric">
          <h3>Requests per Second: ${data.metrics.http_reqs.values.rate.toFixed(2)}</h3>
        </div>
      </body>
    </html>
  `
}
