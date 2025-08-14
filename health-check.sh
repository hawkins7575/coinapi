#!/bin/bash

# 서버 헬스체크 스크립트
# 5분마다 실행하여 서버 상태 확인

SERVER_URL="http://localhost:3001/api/sync-status"
LOG_FILE="/Users/gimdaeseong/bitget/logs/health-check.log"

echo "🏥 헬스체크 시작: $(date)" >> "$LOG_FILE"

# 서버 응답 확인
response=$(curl -s -o /dev/null -w "%{http_code}" "$SERVER_URL" --connect-timeout 10 --max-time 30)

if [[ "$response" == "200" ]]; then
    echo "✅ 서버 정상: HTTP $response" >> "$LOG_FILE"
    
    # API 기능 테스트
    api_test=$(curl -s "$SERVER_URL" | jq -r '.success' 2>/dev/null)
    
    if [[ "$api_test" == "true" ]]; then
        echo "✅ API 정상 작동" >> "$LOG_FILE"
    else
        echo "⚠️ API 응답 이상" >> "$LOG_FILE"
    fi
    
else
    echo "❌ 서버 응답 없음: HTTP $response" >> "$LOG_FILE"
    
    # PM2로 서버 재시작 시도
    echo "🔄 서버 재시작 시도" >> "$LOG_FILE"
    pm2 restart bitget-trading-analysis >> "$LOG_FILE" 2>&1
    
    # 30초 대기 후 재확인
    sleep 30
    recheck=$(curl -s -o /dev/null -w "%{http_code}" "$SERVER_URL" --connect-timeout 10)
    
    if [[ "$recheck" == "200" ]]; then
        echo "✅ 재시작 후 서버 정상" >> "$LOG_FILE"
    else
        echo "❌ 재시작 후에도 서버 문제" >> "$LOG_FILE"
        # 알림 또는 추가 조치를 여기에 추가
    fi
fi

# 로그 파일 크기 제한 (1MB)
if [[ -f "$LOG_FILE" ]]; then
    file_size=$(stat -f%z "$LOG_FILE" 2>/dev/null || echo 0)
    if [[ $file_size -gt 1048576 ]]; then
        tail -n 100 "$LOG_FILE" > "${LOG_FILE}.tmp"
        mv "${LOG_FILE}.tmp" "$LOG_FILE"
    fi
fi

echo "---" >> "$LOG_FILE"