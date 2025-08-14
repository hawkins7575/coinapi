#!/bin/bash

# 로그 로테이션 스크립트
# 매일 실행하여 로그 파일 크기를 관리

LOG_DIR="/Users/gimdaeseong/bitget/logs"
BACKUP_DIR="$LOG_DIR/backup"
DATE=$(date +"%Y%m%d")

echo "📋 로그 로테이션 시작: $(date)"

# 백업 디렉토리 생성
mkdir -p "$BACKUP_DIR"

# 5MB 이상인 로그 파일들을 백업
for log_file in "$LOG_DIR"/*.log; do
    if [[ -f "$log_file" ]]; then
        file_size=$(stat -f%z "$log_file" 2>/dev/null || echo 0)
        file_name=$(basename "$log_file")
        
        # 5MB (5242880 bytes) 이상인 경우 로테이션
        if [[ $file_size -gt 5242880 ]]; then
            echo "📦 로테이션: $file_name ($(($file_size / 1024 / 1024))MB)"
            
            # 백업
            cp "$log_file" "$BACKUP_DIR/${file_name%.*}_${DATE}.log"
            
            # 원본 파일 초기화
            > "$log_file"
        fi
    fi
done

# 30일 이상 된 백업 파일 삭제
find "$BACKUP_DIR" -name "*.log" -mtime +30 -delete

echo "✅ 로그 로테이션 완료: $(date)"