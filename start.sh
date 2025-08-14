#!/bin/bash

# Bitget Trading Analysis 24시간 자동 운영 스크립트

echo "🚀 Bitget Trading Analysis 서버 시작 중..."

# 기존 프로세스 종료
echo "⏹️ 기존 프로세스 종료 중..."
pm2 delete bitget-trading-analysis 2>/dev/null || true

# 로그 디렉토리 확인
mkdir -p logs

# PM2로 서버 시작
echo "▶️ PM2로 서버 시작 중..."
pm2 start ecosystem.config.js

# PM2 상태 확인
echo "📊 서버 상태 확인..."
pm2 status

# PM2 모니터링 정보
echo "📋 PM2 명령어:"
echo "  pm2 status          - 서버 상태 확인"
echo "  pm2 logs            - 로그 확인"
echo "  pm2 restart all     - 서버 재시작"
echo "  pm2 stop all        - 서버 중지"
echo "  pm2 monit           - 실시간 모니터링"

echo "✅ 서버가 성공적으로 시작되었습니다!"
echo "🌐 접속 주소: http://localhost:3001"