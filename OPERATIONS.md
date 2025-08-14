# 🚀 Bitget Trading Analysis - 24시간 자동 운영 가이드

## 📋 개요

이 문서는 Bitget Trading Analysis 시스템을 24시간 자동으로 운영하기 위한 설정 및 관리 방법을 설명합니다.

## 🌐 배포 옵션

### 로컬 운영 (현재)
- **환경**: macOS/Linux 로컬 서버
- **접속**: http://localhost:3001
- **장점**: 완전한 제어권, 무료
- **단점**: 인터넷 접속 불가, 개인 컴퓨터 의존

### Railway 클라우드 배포 ⭐ **추천**
- **환경**: Railway App Platform
- **접속**: https://yourapp.railway.app
- **장점**: 인터넷 접속 가능, 자동 HTTPS, 간편 배포
- **비용**: 무료 tier → 월 $5
- **설정**: [Railway 배포 가이드](#railway-배포-가이드) 참조

## 🔧 시스템 구성

- **Node.js 서버**: Express 기반 API 서버
- **프로세스 관리**: PM2
- **자동 동기화**: 4시간마다 실행
- **로그 관리**: 자동 로테이션
- **헬스체크**: 5분마다 상태 확인

## 🚀 서버 시작/중지

### 시작
```bash
./start.sh
```

### 중지
```bash
./stop.sh
```

### 재시작
```bash
pm2 restart bitget-trading-analysis
```

## 📊 모니터링

### 서버 상태 확인
```bash
pm2 status
```

### 실시간 로그 확인
```bash
pm2 logs bitget-trading-analysis
```

### 실시간 모니터링
```bash
pm2 monit
```

### CPU/메모리 사용량 확인
```bash
pm2 show bitget-trading-analysis
```

## 📝 로그 관리

### 로그 파일 위치
- **서버 로그**: `./logs/combined.log`
- **오류 로그**: `./logs/err.log`
- **출력 로그**: `./logs/out.log`
- **헬스체크 로그**: `./logs/health-check.log`

### 로그 로테이션 (수동 실행)
```bash
./log-rotate.sh
```

### 로그 실시간 확인
```bash
tail -f logs/combined.log
```

## 🏥 헬스체크

### 수동 헬스체크 실행
```bash
./health-check.sh
```

### API 상태 확인
```bash
curl http://localhost:3001/api/sync-status
```

## ⚙️ 자동화 설정

### 1. PM2 자동 시작 (시스템 재부팅 시)

**macOS의 경우:**
```bash
# 1. PM2 시작 스크립트 생성
pm2 startup

# 2. 현재 프로세스 저장
pm2 save

# 3. 또는 launchd 사용 (com.bitget.trading.plist 파일 활용)
cp com.bitget.trading.plist ~/Library/LaunchAgents/
launchctl load ~/Library/LaunchAgents/com.bitget.trading.plist
```

### 2. 정기 작업 설정 (Cron)

```bash
# crontab 편집
crontab -e

# 다음 내용 추가:
# 5분마다 헬스체크
*/5 * * * * /Users/gimdaeseong/bitget/health-check.sh

# 매일 새벽 3시에 로그 로테이션
0 3 * * * /Users/gimdaeseong/bitget/log-rotate.sh

# 매일 새벽 4시에 서버 재시작 (메모리 정리)
0 4 * * * /usr/local/bin/pm2 restart bitget-trading-analysis
```

## 🔍 문제 해결

### 1. 서버가 시작되지 않는 경우
```bash
# 프로세스 확인
pm2 status

# 로그 확인
pm2 logs bitget-trading-analysis --lines 50

# 포트 충돌 확인
lsof -i :3001

# 강제 재시작
pm2 delete bitget-trading-analysis
pm2 start ecosystem.config.js
```

### 2. API 키 문제
```bash
# 데이터베이스 확인
sqlite3 data/trading.db "SELECT * FROM users;"

# API 키 재설정이 필요한 경우 웹페이지에서 다시 입력
```

### 3. 메모리 부족
```bash
# 메모리 사용량 확인
pm2 show bitget-trading-analysis

# 메모리 제한 설정 (ecosystem.config.js에서 max_memory_restart 조정)
```

### 4. 로그 파일 너무 큰 경우
```bash
# 로그 로테이션 실행
./log-rotate.sh

# 또는 수동으로 로그 파일 초기화
> logs/combined.log
```

## 📈 성능 최적화

### 1. 메모리 사용량 모니터링
- PM2가 1GB 이상 사용 시 자동 재시작 설정됨
- 필요시 `ecosystem.config.js`에서 `max_memory_restart` 값 조정

### 2. API 요청 최적화
- 4시간마다 자동 동기화 실행
- API 요청 간격 제한으로 Rate Limit 방지

### 3. 데이터베이스 최적화
- SQLite 자동 정리 작업 포함
- 인덱스 설정으로 쿼리 성능 향상

## 🔔 알림 설정 (선택사항)

헬스체크 실패 시 알림을 받으려면 `health-check.sh` 파일에서 다음을 추가:

```bash
# 슬랙 웹훅 또는 이메일 알림
# curl -X POST -H 'Content-type: application/json' \
#   --data '{"text":"Bitget 서버 다운!"}' \
#   YOUR_SLACK_WEBHOOK_URL
```

## 📞 지원

문제 발생 시:
1. 로그 파일 확인
2. PM2 상태 확인  
3. 헬스체크 실행
4. 필요시 서버 재시작

---

## 🎯 주요 명령어 요약

| 작업 | 명령어 |
|------|--------|
| 서버 시작 | `./start.sh` |
| 서버 중지 | `./stop.sh` |
| 상태 확인 | `pm2 status` |
| 로그 확인 | `pm2 logs` |
| 재시작 | `pm2 restart bitget-trading-analysis` |
| 모니터링 | `pm2 monit` |
| 헬스체크 | `./health-check.sh` |

**🌐 접속 주소**
- **로컬**: http://localhost:3001
- **Railway**: https://yourapp.railway.app

---

## 🚀 Railway 배포 가이드

### 1. 준비 사항
```bash
# 1. Railway CLI 설치
npm install -g @railway/cli

# 2. Railway 회원가입
railway login
```

### 2. 프로젝트 설정
```bash
# 프로젝트 초기화
railway init

# 환경변수 설정
railway variables set NODE_ENV=production
railway variables set PORT=3001
```

### 3. 배포 파일 생성

**railway.json** (프로젝트 루트에 생성):
```json
{
  "$schema": "https://railway.app/railway.schema.json",
  "build": {
    "builder": "NIXPACKS"
  },
  "deploy": {
    "startCommand": "npm start",
    "healthcheckPath": "/api/sync-status",
    "healthcheckTimeout": 100,
    "restartPolicyType": "ON_FAILURE",
    "restartPolicyMaxRetries": 10
  }
}
```

### 4. 배포 실행
```bash
# 배포
railway up

# 도메인 확인
railway domain

# 로그 확인
railway logs
```

### 5. 데이터베이스 지속성
- Railway는 `/app/data` 디렉토리를 자동으로 지속 저장
- SQLite 파일 경로: `/app/data/trading.db`

### 6. 환경변수 관리
```bash
# Railway 대시보드에서 설정하거나 CLI 사용
railway variables set API_SECRET=your-secret
railway variables set DB_PATH=/app/data/trading.db
```

### 7. 도메인 연결 (선택사항)
- Railway 대시보드에서 커스텀 도메인 연결
- 자동 SSL 인증서 적용

### 8. 배포 후 확인
- https://yourapp.railway.app 접속
- API 테스트: https://yourapp.railway.app/api/sync-status
- 4시간 자동 동기화 작동 확인

### 9. 모니터링
```bash
# 실시간 로그
railway logs --follow

# 앱 상태 확인
railway status

# 메트릭 확인
railway metrics
```

### 10. 비용 관리
- **무료 tier**: 월 $5 크레딧
- **사용량 모니터링**: Railway 대시보드
- **예상 비용**: 24시간 운영 시 월 $5-10

### 🔧 Railway 배포 시 주의사항
1. **환경변수**: 로컬 .env 파일은 업로드되지 않음
2. **포트**: Railway가 자동으로 PORT 환경변수 설정
3. **파일 권한**: logs 디렉토리 자동 생성 설정 필요
4. **헬스체크**: `/api/sync-status` 엔드포인트 필수

### 🚨 Railway 배포 문제 해결
```bash
# 배포 실패 시
railway logs --deployment

# 재배포
railway up --detach

# 롤백
railway rollback
```