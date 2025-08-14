#!/bin/bash

# Bitget Trading Analysis 서버 중지 스크립트

echo "⏹️ Bitget Trading Analysis 서버 중지 중..."

# PM2 프로세스 중지
pm2 stop bitget-trading-analysis

# 상태 확인
pm2 status

echo "✅ 서버가 중지되었습니다."