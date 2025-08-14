module.exports = {
  apps: [{
    name: 'bitget-trading-analysis',
    script: 'src/app.js',
    cwd: '/Users/gimdaeseong/bitget',
    instances: 1,
    autorestart: true,
    watch: false,
    max_memory_restart: '1G',
    env: {
      NODE_ENV: 'production',
      PORT: 3001
    },
    error_file: './logs/err.log',
    out_file: './logs/out.log',
    log_file: './logs/combined.log',
    time: true,
    // 자동 재시작 설정
    restart_delay: 4000,
    max_restarts: 10,
    min_uptime: '10s',
    // 메모리 및 CPU 모니터링
    exec_mode: 'fork',
    // 크론 재시작 (매일 새벽 4시에 재시작)
    cron_restart: '0 4 * * *',
    // 로그 로테이션
    log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
    merge_logs: true
  }]
};