#!/usr/bin/env node

// Database optimization script for Gold Trading Platform
// Analyzes and optimizes database performance, indexes, and queries

const { PrismaClient } = require('@prisma/client')
const fs = require('fs')
const path = require('path')

class DatabaseOptimizer {
  constructor() {
    this.prisma = new PrismaClient({
      log: ['query', 'info', 'warn', 'error']
    })
    this.optimizationReport = {
      timestamp: new Date().toISOString(),
      indexes: [],
      queries: [],
      recommendations: [],
      performance: {
        before: {},
        after: {}
      }
    }
  }

  async optimize() {
    console.log('🔧 Starting database optimization...')

    try {
      // Analyze current performance
      await this.analyzeCurrentPerformance()

      // Create optimized indexes
      await this.createOptimizedIndexes()

      // Analyze slow queries
      await this.analyzeSlowQueries()

      // Optimize table structures
      await this.optimizeTableStructures()

      // Generate recommendations
      this.generateRecommendations()

      // Generate report
      await this.generateReport()

      console.log('✅ Database optimization complete!')
    } catch (error) {
      console.error('❌ Database optimization failed:', error.message)
      process.exit(1)
    } finally {
      await this.prisma.$disconnect()
    }
  }

  async analyzeCurrentPerformance() {
    console.log('📊 Analyzing current database performance...')

    // Get database statistics
    const stats = await this.prisma.$queryRaw`
      SELECT 
        schemaname,
        tablename,
        attname,
        n_distinct,
        correlation,
        most_common_vals,
        most_common_freqs
      FROM pg_stats 
      WHERE schemaname = 'public'
      ORDER BY tablename, attname
    `

    this.optimizationReport.performance.before = {
      tableStats: stats,
      timestamp: new Date().toISOString()
    }
  }

  async createOptimizedIndexes() {
    console.log('🔍 Creating optimized indexes...')

    const indexes = [
      // User table indexes
      {
        name: 'idx_users_email_active',
        query:
          'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_email_active ON users(email) WHERE is_active = true',
        description: 'Optimize user lookup by email for active users'
      },
      {
        name: 'idx_users_phone_active',
        query:
          'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_phone_active ON users(phone) WHERE is_active = true',
        description: 'Optimize user lookup by phone for active users'
      },
      {
        name: 'idx_users_created_at',
        query:
          'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_created_at ON users(created_at DESC)',
        description: 'Optimize user queries by creation date'
      },
      {
        name: 'idx_users_kyc_status',
        query:
          'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_kyc_status ON users(kyc_status, created_at DESC)',
        description: 'Optimize KYC status queries'
      },

      // Transaction table indexes
      {
        name: 'idx_transactions_user_created',
        query:
          'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_transactions_user_created ON transactions(user_id, created_at DESC)',
        description: 'Optimize user transaction history queries'
      },
      {
        name: 'idx_transactions_type_created',
        query:
          'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_transactions_type_created ON transactions(type, created_at DESC)',
        description: 'Optimize transaction type filtering'
      },
      {
        name: 'idx_transactions_amount_range',
        query:
          'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_transactions_amount_range ON transactions(amount) WHERE amount > 0',
        description: 'Optimize amount-based queries'
      },

      // Product table indexes
      {
        name: 'idx_products_active_category',
        query:
          'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_products_active_category ON products(is_active, category, created_at DESC)',
        description: 'Optimize product listing by category'
      },
      {
        name: 'idx_products_type_unit',
        query:
          'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_products_type_unit ON products(product_type, unit)',
        description: 'Optimize product filtering by type and unit'
      },
      {
        name: 'idx_products_stock_qty',
        query:
          'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_products_stock_qty ON products(stock_qty) WHERE stock_qty > 0',
        description: 'Optimize stock quantity queries'
      },

      // Trade table indexes
      {
        name: 'idx_trades_user_status',
        query:
          'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_trades_user_status ON trades(user_id, status, created_at DESC)',
        description: 'Optimize user trade queries by status'
      },
      {
        name: 'idx_trades_product_side',
        query:
          'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_trades_product_side ON trades(product_id, side, created_at DESC)',
        description: 'Optimize product trade analysis'
      },
      {
        name: 'idx_trades_executed_at',
        query:
          'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_trades_executed_at ON trades(executed_at DESC) WHERE executed_at IS NOT NULL',
        description: 'Optimize executed trades queries'
      },

      // Balance table indexes
      {
        name: 'idx_balances_user_type',
        query:
          'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_balances_user_type ON balances(user_id, type, currency, asset_symbol)',
        description: 'Optimize balance queries by user and type'
      },
      {
        name: 'idx_balances_amount',
        query:
          'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_balances_amount ON balances(amount) WHERE amount > 0',
        description: 'Optimize amount-based balance queries'
      },

      // Deposit/Withdrawal indexes
      {
        name: 'idx_deposits_user_status',
        query:
          'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_deposits_user_status ON deposits(user_id, status, created_at DESC)',
        description: 'Optimize deposit queries'
      },
      {
        name: 'idx_withdrawals_user_status',
        query:
          'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_withdrawals_user_status ON withdrawals(user_id, status, created_at DESC)',
        description: 'Optimize withdrawal queries'
      },
      {
        name: 'idx_transfers_users_status',
        query:
          'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_transfers_users_status ON transfers(from_user_id, to_user_id, status, created_at DESC)',
        description: 'Optimize transfer queries'
      },

      // Price config indexes
      {
        name: 'idx_price_configs_product_active',
        query:
          'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_price_configs_product_active ON price_configs(product_id, active, starts_at, ends_at)',
        description: 'Optimize price configuration queries'
      },
      {
        name: 'idx_price_configs_side_tier',
        query:
          'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_price_configs_side_tier ON price_configs(side, tier, active)',
        description: 'Optimize pricing by side and tier'
      },

      // Activity log indexes
      {
        name: 'idx_activity_logs_actor_created',
        query:
          'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_activity_logs_actor_created ON activity_logs(actor_user_id, created_at DESC)',
        description: 'Optimize activity log queries by user'
      },
      {
        name: 'idx_activity_logs_action_entity',
        query:
          'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_activity_logs_action_entity ON activity_logs(action, entity, created_at DESC)',
        description: 'Optimize activity log queries by action and entity'
      },

      // OTP codes indexes
      {
        name: 'idx_otp_codes_user_purpose',
        query:
          'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_otp_codes_user_purpose ON otp_codes(user_id, purpose, expires_at)',
        description: 'Optimize OTP code queries'
      },
      {
        name: 'idx_otp_codes_phone_purpose',
        query:
          'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_otp_codes_phone_purpose ON otp_codes(phone, purpose, expires_at)',
        description: 'Optimize OTP code queries by phone'
      },

      // SMS messages indexes
      {
        name: 'idx_sms_messages_to_status',
        query:
          'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_sms_messages_to_status ON sms_messages(to, status, created_at DESC)',
        description: 'Optimize SMS message queries'
      },
      {
        name: 'idx_sms_messages_provider_status',
        query:
          'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_sms_messages_provider_status ON sms_messages(provider, status, created_at DESC)',
        description: 'Optimize SMS queries by provider'
      }
    ]

    for (const index of indexes) {
      try {
        console.log(`Creating index: ${index.name}`)
        await this.prisma.$executeRawUnsafe(index.query)

        this.optimizationReport.indexes.push({
          name: index.name,
          description: index.description,
          status: 'created',
          timestamp: new Date().toISOString()
        })

        console.log(`✅ Index created: ${index.name}`)
      } catch (error) {
        console.warn(`⚠️ Index creation failed: ${index.name}`, error.message)

        this.optimizationReport.indexes.push({
          name: index.name,
          description: index.description,
          status: 'failed',
          error: error.message,
          timestamp: new Date().toISOString()
        })
      }
    }
  }

  async analyzeSlowQueries() {
    console.log('🐌 Analyzing slow queries...')

    try {
      // Enable query logging
      await this.prisma.$executeRaw`SET log_min_duration_statement = 1000`

      // Get slow query statistics
      const slowQueries = await this.prisma.$queryRaw`
        SELECT 
          query,
          calls,
          total_time,
          mean_time,
          rows,
          100.0 * shared_blks_hit / nullif(shared_blks_hit + shared_blks_read, 0) AS hit_percent
        FROM pg_stat_statements 
        WHERE mean_time > 1000
        ORDER BY mean_time DESC
        LIMIT 20
      `

      this.optimizationReport.queries = slowQueries
    } catch (error) {
      console.warn('⚠️ Could not analyze slow queries:', error.message)
    }
  }

  async optimizeTableStructures() {
    console.log('🔧 Optimizing table structures...')

    const optimizations = [
      // Update table statistics
      {
        name: 'update_statistics',
        query: 'ANALYZE',
        description: 'Update table statistics for better query planning'
      },

      // Vacuum tables
      {
        name: 'vacuum_tables',
        query: 'VACUUM ANALYZE',
        description: 'Clean up dead tuples and update statistics'
      },

      // Reindex critical tables
      {
        name: 'reindex_critical',
        query: 'REINDEX TABLE CONCURRENTLY transactions',
        description: 'Rebuild transaction table indexes'
      }
    ]

    for (const optimization of optimizations) {
      try {
        console.log(`Running optimization: ${optimization.name}`)
        await this.prisma.$executeRawUnsafe(optimization.query)
        console.log(`✅ Optimization completed: ${optimization.name}`)
      } catch (error) {
        console.warn(
          `⚠️ Optimization failed: ${optimization.name}`,
          error.message
        )
      }
    }
  }

  generateRecommendations() {
    console.log('💡 Generating optimization recommendations...')

    const recommendations = [
      {
        type: 'performance',
        priority: 'high',
        title: 'Enable connection pooling',
        description:
          'Configure connection pooling to improve database performance',
        solution:
          'Set max_connections to 100 and use connection pooling in Prisma'
      },
      {
        type: 'performance',
        priority: 'high',
        title: 'Enable query caching',
        description: 'Implement query result caching to reduce database load',
        solution: 'Use Redis for caching frequently accessed data'
      },
      {
        type: 'maintenance',
        priority: 'medium',
        title: 'Regular VACUUM and ANALYZE',
        description: 'Schedule regular maintenance tasks',
        solution: 'Set up cron job to run VACUUM ANALYZE daily'
      },
      {
        type: 'monitoring',
        priority: 'medium',
        title: 'Query performance monitoring',
        description: 'Monitor slow queries and optimize them',
        solution: 'Enable pg_stat_statements and set up monitoring'
      },
      {
        type: 'scaling',
        priority: 'low',
        title: 'Consider read replicas',
        description: 'Use read replicas for read-heavy operations',
        solution: 'Set up read replicas for reporting and analytics'
      }
    ]

    this.optimizationReport.recommendations = recommendations
  }

  async generateReport() {
    console.log('📊 Generating optimization report...')

    const reportDir = path.join(process.cwd(), 'database-optimization')
    if (!fs.existsSync(reportDir)) {
      fs.mkdirSync(reportDir, { recursive: true })
    }

    // Generate JSON report
    const jsonReport = JSON.stringify(this.optimizationReport, null, 2)
    fs.writeFileSync(
      path.join(reportDir, 'optimization-report.json'),
      jsonReport
    )

    // Generate HTML report
    const htmlReport = this.generateHTMLReport()
    fs.writeFileSync(
      path.join(reportDir, 'optimization-report.html'),
      htmlReport
    )

    console.log(`📊 Report saved to: ${reportDir}/optimization-report.json`)
  }

  generateHTMLReport() {
    return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Database Optimization Report - Gold Trading Platform</title>
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; padding: 20px; background: #f5f5f5; }
        .container { max-width: 1200px; margin: 0 auto; background: white; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
        .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; border-radius: 8px 8px 0 0; }
        .content { padding: 30px; }
        .metric { display: inline-block; margin: 10px 20px 10px 0; padding: 15px; background: #f8f9fa; border-radius: 6px; }
        .metric-value { font-size: 24px; font-weight: bold; color: #2c3e50; }
        .metric-label { font-size: 14px; color: #6c757d; }
        .index { margin: 10px 0; padding: 15px; border: 1px solid #e9ecef; border-radius: 6px; }
        .index.created { border-left: 4px solid #28a745; }
        .index.failed { border-left: 4px solid #dc3545; }
        .recommendation { margin: 15px 0; padding: 15px; border-left: 4px solid #007bff; background: #f8f9fa; }
        .recommendation.high { border-left-color: #dc3545; }
        .recommendation.medium { border-left-color: #ffc107; }
        .recommendation.low { border-left-color: #28a745; }
        table { width: 100%; border-collapse: collapse; margin: 20px 0; }
        th, td { padding: 12px; text-align: left; border-bottom: 1px solid #e9ecef; }
        th { background: #f8f9fa; font-weight: bold; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>Database Optimization Report</h1>
            <p>Gold Trading Platform - ${this.optimizationReport.timestamp}</p>
        </div>
        <div class="content">
            <h2>Summary</h2>
            <div class="metric">
                <div class="metric-value">${this.optimizationReport.indexes.length}</div>
                <div class="metric-label">Indexes Created</div>
            </div>
            <div class="metric">
                <div class="metric-value">${this.optimizationReport.queries.length}</div>
                <div class="metric-label">Slow Queries Found</div>
            </div>
            <div class="metric">
                <div class="metric-value">${this.optimizationReport.recommendations.length}</div>
                <div class="metric-label">Recommendations</div>
            </div>

            <h2>Indexes Created</h2>
            ${this.optimizationReport.indexes
              .map(
                (index) => `
                <div class="index ${index.status}">
                    <h3>${index.name}</h3>
                    <p>${index.description}</p>
                    <p><strong>Status:</strong> ${index.status}</p>
                    ${index.error ? `<p><strong>Error:</strong> ${index.error}</p>` : ''}
                </div>
            `
              )
              .join('')}

            <h2>Slow Queries</h2>
            ${
              this.optimizationReport.queries.length > 0
                ? `
                <table>
                    <thead>
                        <tr>
                            <th>Query</th>
                            <th>Calls</th>
                            <th>Total Time</th>
                            <th>Mean Time</th>
                            <th>Hit %</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${this.optimizationReport.queries
                          .map(
                            (query) => `
                            <tr>
                                <td>${query.query.substring(0, 100)}...</td>
                                <td>${query.calls}</td>
                                <td>${query.total_time}ms</td>
                                <td>${query.mean_time}ms</td>
                                <td>${query.hit_percent}%</td>
                            </tr>
                        `
                          )
                          .join('')}
                    </tbody>
                </table>
            `
                : '<p>No slow queries found.</p>'
            }

            <h2>Recommendations</h2>
            ${this.optimizationReport.recommendations
              .map(
                (rec) => `
                <div class="recommendation ${rec.priority}">
                    <h3>${rec.title}</h3>
                    <p><strong>Priority:</strong> ${rec.priority}</p>
                    <p><strong>Description:</strong> ${rec.description}</p>
                    <p><strong>Solution:</strong> ${rec.solution}</p>
                </div>
            `
              )
              .join('')}
        </div>
    </div>
</body>
</html>
    `
  }
}

// Run optimization if called directly
if (require.main === module) {
  const optimizer = new DatabaseOptimizer()
  optimizer.optimize()
}

module.exports = DatabaseOptimizer
