# 🔒 Bitget Trading Analysis - 보안 가이드

## 긴급 보안 수정 사항이 적용되었습니다!

이 문서는 애플리케이션에 적용된 보안 개선사항과 추가 설정 방법을 안내합니다.

## 🚨 필수 설정 (즉시 수행 필요)

### 1. 암호화 키 설정
```bash
# 새로운 암호화 키 생성
export ENCRYPTION_KEY="$(openssl rand -hex 32)"

# 또는 .env 파일에 추가
echo "ENCRYPTION_KEY=$(openssl rand -hex 32)" > .env
```

**⚠️ 주의**: 이 키 없이는 애플리케이션이 시작되지 않습니다!

### 2. 환경변수 확인
```bash
# .env.example 파일을 복사하여 .env 생성
cp .env.example .env

# .env 파일 편집하여 실제 값 설정
nano .env
```

## 🛡️ 적용된 보안 개선사항

### ✅ 1. 하드코딩된 비밀키 제거
- ❌ **이전**: 소스코드에 기본 비밀키 하드코딩
- ✅ **현재**: 환경변수 강제 사용, 키 검증 로직 추가

### ✅ 2. 강화된 입력 검증
- API 키 형식 및 길이 검증
- SQL 인젝션 방지
- XSS 공격 방지
- 쿼리 매개변수 검증

### ✅ 3. 속도 제한 구현
- 일반 API: 15분당 100회 (프로덕션)
- 민감한 API: 15분당 5회
- 요청 크기 제한: 1MB

### ✅ 4. 강화된 보안 헤더
- Content Security Policy (CSP)
- HSTS (HTTP Strict Transport Security)
- X-Frame-Options: DENY
- X-Content-Type-Options: nosniff

### ✅ 5. 암호화 보안 강화
- 암호화 실패 시 예외 발생 (평문 반환 제거)
- 안전하지 않은 레거시 복호화 제거
- 상세한 오류 로깅

## 🔧 새로운 보안 미들웨어

### 입력 검증 미들웨어
모든 API 엔드포인트에 적용된 검증:
- API 키 설정: 형식, 길이, XSS 방지
- 쿼리 매개변수: 범위 검증
- 매매일지: 내용 길이, XSS 방지
- SQL 인젝션 방지

### 속도 제한
```javascript
// 일반 API (15분당 100회)
/api/* 

// 엄격한 제한 (15분당 5회)
/api/set-api-key
```

## 🚀 애플리케이션 시작 방법

### 1. 환경 설정
```bash
# 1. 환경변수 파일 생성
cp .env.example .env

# 2. 암호화 키 생성 및 설정
echo "ENCRYPTION_KEY=$(openssl rand -hex 32)" >> .env

# 3. 환경변수 로드
source .env
```

### 2. 애플리케이션 실행
```bash
# 개발 환경
npm start

# 프로덕션 환경
NODE_ENV=production npm start
```

## ⚠️ 중요한 보안 주의사항

### 1. 환경변수 관리
- `.env` 파일은 절대 Git에 커밋하지 마세요
- 프로덕션에서는 환경변수를 직접 설정하세요
- `ENCRYPTION_KEY`는 최소 32자 이상이어야 합니다

### 2. API 키 보안
- API 키는 암호화되어 데이터베이스에 저장됩니다
- 환경변수가 없으면 암호화/복호화가 실패합니다
- 기존 API 키는 새로운 형식으로 다시 설정해야 할 수 있습니다

### 3. 배포 시 주의사항
```bash
# Railway 배포 시
railway run --environment production npm start

# PM2 사용 시
pm2 start ecosystem.config.js --env production
```

## 🔍 보안 검증 방법

### 1. 암호화 키 확인
```bash
# 환경변수 확인
echo $ENCRYPTION_KEY

# 키 길이 확인 (64자 이상이어야 함)
echo $ENCRYPTION_KEY | wc -c
```

### 2. API 테스트
```bash
# 속도 제한 테스트
curl -X POST http://localhost:3000/api/set-api-key \
  -H "Content-Type: application/json" \
  -d '{"test": "data"}'

# 입력 검증 테스트
curl -X GET "http://localhost:3000/api/closed-pnl-stats?days=invalid"
```

## 📞 문제 해결

### Q: "ENCRYPTION_KEY 환경변수가 설정되지 않았습니다" 오류
```bash
# A: 암호화 키 생성 및 설정
export ENCRYPTION_KEY="$(openssl rand -hex 32)"
```

### Q: "지원되지 않는 암호화 형식입니다" 오류
```bash
# A: 기존 API 키를 새로운 형식으로 다시 설정
# 웹 인터페이스에서 API 키를 다시 입력하세요
```

### Q: "너무 많은 요청입니다" 오류
```bash
# A: 15분 후 다시 시도하거나 개발 환경에서 테스트하세요
NODE_ENV=development npm start
```

## 🎯 다음 권장 보안 개선사항

1. **데이터베이스 암호화**: SQLite 파일 자체 암호화
2. **로그 모니터링**: Winston 로깅 프레임워크 도입
3. **API 인증**: JWT 토큰 기반 인증 시스템
4. **감사 로깅**: 모든 중요 작업 로그 기록
5. **정기 보안 검토**: 종속성 취약점 검사

---

**📝 수정 일자**: 2025년 8월 14일  
**🔧 수정 사항**: 긴급 보안 취약점 수정 완료  
**📋 상태**: 프로덕션 배포 준비 완료 (환경변수 설정 후)