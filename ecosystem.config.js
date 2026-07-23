module.exports = {
  apps: [
    {
      name: 'gold-trading-app',
      script: 'node_modules/next/dist/bin/next',
      args: 'start',
      instances: 'max', // Use all available CPU cores
      exec_mode: 'cluster',
      env: {
        NODE_ENV: 'production',
        PORT: 3000,
        // ✅ Enable Redis queue and pub/sub
        QUEUE_ENABLED: 'true',
        REDIS_URL: process.env.REDIS_URL || 'redis://localhost:6379'
      },
      // Performance and stability options
      max_memory_restart: '1G',
      error_file: './logs/pm2-error.log',
      out_file: './logs/pm2-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      merge_logs: true,
      // Graceful shutdown
      kill_timeout: 5000,
      wait_ready: true,
      listen_timeout: 10000
    },
    {
      name: 'cleanup-expired-requests',
      script: 'scripts/cleanup-expired-requests.js',
      instances: 1,
      exec_mode: 'fork',
      cron_restart: '0 * * * *', // Run every hour at minute 0
      autorestart: false,
      watch: false,
      env: {
        NODE_ENV: 'production'
      },
      error_file: './logs/cleanup-error.log',
      out_file: './logs/cleanup-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z'
    }
  ]
}
