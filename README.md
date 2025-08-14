# 🪙 CoinAPI - Bitget Trading Analysis Platform

[![Node.js Version](https://img.shields.io/badge/node.js-v18%2B-green)](https://nodejs.org/)
[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

Bitget API를 활용한 고급 거래 분석 및 대시보드 플랫폼입니다. 실시간 데이터 분석, 포트폴리오 추적, 성과 시각화를 제공합니다.

## 🚀 빠른 시작

### 1. 의존성 설치
```bash
npm install
```

### 2. 환경 변수 설정
```bash
cp .env.example .env
# .env 파일에서 API 키 정보 입력 (선택사항)
```

### 3. 서버 실행
```bash
npm start
```

서버가 http://localhost:3000 에서 실행됩니다.

### 4. 데모 데이터 생성 (테스트용)
```bash
node test-with-demo-data.js
```

### 5. API 테스트
```bash
node test-api.js
```

## 🌐 웹 인터페이스

### 📊 거래 분석 대시보드 (메인)
- **URL**: http://localhost:3000/analysis.html
- **기능**: 포트폴리오 통계, 일별 수익 차트, PnL 분석, 거래 내역

### 📈 고급 분석 페이지
- **URL**: http://localhost:3000/advanced-analysis.html  
- **기능**: 월별 성과, 시간대별 분석, 위험 관리, 심화 통계

### 📅 거래 캘린더
- **URL**: http://localhost:3000/calendar.html
- **기능**: 월별 거래 현황, 매매일지 작성, 성과 추적

### ⚙️ API 설정 페이지
- **URL**: http://localhost:3000/config.html
- **기능**: Bitget API 키 설정, 연결 테스트, 데이터 동기화

## 📡 API 엔드포인트

### 🔑 인증 및 설정
- `POST /api/set-api-key` - Bitget API 키 설정
- `GET /api/connection-status` - API 연결 상태 확인
- `GET /api/config` - 클라이언트 설정 조회

### 📊 거래 분석
- `GET /api/closed-pnl-stats?days=30` - 마감 PnL 통계
- `GET /api/closed-pnl-daily?days=30` - 일별 PnL 데이터
- `GET /api/symbol-stats?days=30` - 심볼별 통계
- `GET /api/recent-pnl-trades?days=90&limit=50` - 최근 PnL 거래 내역

### 📈 고급 분석
- `GET /api/monthly-performance?months=6` - 월별 성과 분석
- `GET /api/hourly-analysis?days=30` - 시간대별 분석
- `GET /api/symbol-performance-detailed?days=30` - 심볼별 상세 성과
- `GET /api/risk-analysis?days=30` - 위험 관리 분석
- `GET /api/cumulative-pnl?days=30` - 누적 PnL 데이터
- `GET /api/streak-analysis?days=30` - 연속 손익 분석

### 📅 캘린더 및 일지
- `GET /api/calendar/monthly-pnl/:year/:month` - 월별 일일 PnL
- `POST /api/diary` - 매매일지 작성/수정
- `GET /api/diary/:date` - 매매일지 조회
- `DELETE /api/diary/:date` - 매매일지 삭제
- `GET /api/diary/list/:year/:month` - 월별 매매일지 목록

### 🔄 데이터 동기화
- `POST /api/sync` - Bitget API 데이터 동기화
- `GET /api/sync-status` - 동기화 상태 확인
- `GET /api/account-balance` - 계좌 잔고 조회

## 🔑 Bitget API 키 생성 방법

1. [Bitget](https://www.bitget.com) 로그인
2. 계정 설정 → API 관리
3. 새 API 키 생성
4. 권한 설정: **읽기 전용** (Read Only) 권한만 부여
5. IP 화이트리스트 설정 (선택사항)

## 📊 주요 기능

### 1. 실시간 데이터 조회
- Bitget API를 통한 실시간 거래 내역, 자산 현황 조회
- API 키 기반 인증 및 보안 통신

### 2. SQLite 데이터베이스 저장
- 거래 내역, 자산 정보를 로컬 SQLite DB에 저장
- 빠른 검색 및 분석을 위한 인덱싱

### 3. 통계 분석
- 기간별 거래 통계 (총 거래 수, 거래량, 매수/매도 비율)
- 심볼별 매매 분석 (수익률, 거래 빈도, 수수료)
- 거래 패턴 분석

### 4. 시각화 대시보드
- **텍스트 기반 통계**: 간결한 텍스트 형태의 주요 지표
- **인터랙티브 차트**: Chart.js 기반 거래 분포, 심볼별 성과 차트
- **필터링 기능**: 기간별, 심볼별 데이터 필터링
- **데이터 내보내기**: JSON 형식으로 전체 데이터 다운로드

## 📋 사용 예제

### 1. API 키 설정
```javascript
const response = await fetch('http://localhost:3001/api/config', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
        apiKey: 'your_api_key',
        secretKey: 'your_secret_key', 
        passphrase: 'your_passphrase',
        isTestnet: false
    })
});
```

### 2. 데이터 동기화
```javascript
const syncResponse = await fetch('http://localhost:3001/api/sync', {
    method: 'POST'
});
const result = await syncResponse.json();
console.log(`동기화 완료: 거래 ${result.results.trades}개, 자산 ${result.results.assets}개`);
```

### 3. 통계 조회
```javascript
const stats = await fetch('http://localhost:3001/api/stats?days=30');
const data = await stats.json();
console.log('30일 거래 통계:', data.data);
```

## 📊 응답 데이터 구조

### 거래 통계 (Stats)
```json
{
  "success": true,
  "data": {
    "total_trades": 25,
    "buy_trades": 15,
    "sell_trades": 10,
    "total_volume": 15000.50,
    "total_fees": 15.25,
    "first_trade": 1753252743145,
    "last_trade": 1753663143145
  }
}
```

### 심볼별 분석 (Analysis)
```json
{
  "success": true,
  "data": [
    {
      "symbol": "BTCUSDT",
      "trade_count": 10,
      "total_bought": 0.5,
      "total_sold": 0.3,
      "avg_price": 45000,
      "total_fees": 22.5
    }
  ]
}
```

## 🗄️ 데이터베이스 구조

### 주요 테이블
- **trades**: 거래 내역 (symbol, side, size, price, fee, timestamp)
- **account_balances**: 계정 잔고 스냅샷
- **orders**: 주문 내역
- **bills**: 계정 변동 내역
- **portfolio_analytics**: 포트폴리오 분석 결과

### 데이터베이스 파일
- 위치: `./data/trading.db`
- 형식: SQLite3
- 자동 백업: 미구현 (수동 파일 복사 필요)

## ⚠️ 주의사항

1. **API 키 보안**: API 키는 절대 코드에 하드코딩하지 마세요
2. **읽기 전용**: 거래 권한이 있는 API 키는 사용하지 마세요
3. **Rate Limit**: Bitget API는 요청 제한이 있으니 적절히 조절하세요
4. **에러 처리**: 네트워크 오류와 API 오류를 적절히 처리하세요
5. **데이터 백업**: 중요한 거래 데이터는 정기적으로 백업하세요

## 🔧 개발 정보

- **Node.js**: v14 이상 필요
- **의존성**: Express, SQLite3, Axios, Chart.js
- **포트**: 3001 (기본값)
- **데이터베이스**: SQLite3 (파일 기반)

## 📈 향후 개발 계획

- [ ] 사용자 인증 시스템
- [ ] 다중 사용자 지원
- [ ] 실시간 알림 기능
- [ ] 모바일 반응형 개선
- [ ] 추가 거래소 지원
- [ ] 머신러닝 기반 거래 패턴 분석
- [ ] CSV/Excel 데이터 내보내기
- [ ] 백업/복원 기능

## 🤝 기여하기

1. 이 저장소를 Fork하세요
2. 새로운 기능 브랜치를 만드세요 (`git checkout -b feature/AmazingFeature`)
3. 변경사항을 커밋하세요 (`git commit -m 'Add some AmazingFeature'`)
4. 브랜치에 푸시하세요 (`git push origin feature/AmazingFeature`)
5. Pull Request를 생성하세요

## 📄 라이선스

이 프로젝트는 MIT 라이선스 하에 있습니다.

## 🙋‍♂️ 지원

문제가 있거나 질문이 있으시면 GitHub Issues를 통해 문의해주세요.