
# Bitget API 매매기록 분석 사이트 개발 계획서

## 1. 프로젝트 개요
- **목표**: Bitget API를 활용한 매매기록 시각화 및 분석 웹 애플리케이션
- **주요 기능**: 거래 내역 조회, 수익률 분석, 차트 시각화, 통계 대시보드

## 2. Bitget API 분석 결과

### 핵심 API 엔드포인트
- **거래 내역 조회**: `/api/spot/v1/trade/fills` - 최근 거래 세부사항
- **주문 히스토리**: `/api/spot/v1/trade/history` - 과거 주문 정보
- **계정 자산**: `/api/spot/v1/account/assets` - 계정 잔고 조회
- **거래 명세서**: `/api/spot/v1/account/bills` - 거래 내역 및 계정 변동
- **이체 기록**: `/api/spot/v1/account/transferRecords` - 계정 간 이체 내역

### API 인증 방식
- API Key, Signature, Passphrase 필요
- Rate Limit: 10-20 requests/second (엔드포인트별 상이)

## 3. 기술 스택

### 백엔드
- **Runtime**: Node.js + Express 또는 Python + FastAPI
- **데이터베이스**: PostgreSQL (시계열 데이터 저장에 최적화)
- **캐싱**: Redis (API 호출 최적화 및 세션 관리)
- **보안**: JWT 토큰, API 키 암호화

### 프론트엔드
- **프레임워크**: React + TypeScript
- **차트 라이브러리**: Chart.js 또는 Recharts
- **UI 프레임워크**: Material-UI 또는 Ant Design
- **상태관리**: Zustand 또는 React Query
- **스타일링**: Styled-components 또는 Emotion

## 4. 데이터베이스 스키마 설계

### 핵심 테이블 구조

```sql
-- 사용자 계정 테이블
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    api_key_hash VARCHAR(255) NOT NULL,
    api_secret_hash VARCHAR(255) NOT NULL,
    passphrase_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 거래 내역 테이블
CREATE TABLE trades (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    trade_id VARCHAR(50) NOT NULL,
    order_id VARCHAR(50) NOT NULL,
    symbol VARCHAR(20) NOT NULL,
    side VARCHAR(10) NOT NULL, -- 'buy' or 'sell'
    size DECIMAL(20, 8) NOT NULL,
    price DECIMAL(20, 8) NOT NULL,
    fee DECIMAL(20, 8) DEFAULT 0,
    fee_currency VARCHAR(10),
    timestamp TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, trade_id)
);

-- 계정 잔고 스냅샷 테이블
CREATE TABLE account_balances (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    asset VARCHAR(10) NOT NULL,
    available DECIMAL(20, 8) NOT NULL,
    frozen DECIMAL(20, 8) DEFAULT 0,
    timestamp TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 포트폴리오 분석 결과 테이블
CREATE TABLE portfolio_analytics (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    period_start TIMESTAMP NOT NULL,
    period_end TIMESTAMP NOT NULL,
    total_pnl DECIMAL(20, 8),
    win_rate DECIMAL(5, 2),
    total_trades INTEGER,
    winning_trades INTEGER,
    losing_trades INTEGER,
    avg_win DECIMAL(20, 8),
    avg_loss DECIMAL(20, 8),
    sharpe_ratio DECIMAL(10, 4),
    max_drawdown DECIMAL(10, 4),
    calculated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 인덱스 생성
CREATE INDEX idx_trades_user_timestamp ON trades(user_id, timestamp DESC);
CREATE INDEX idx_balances_user_timestamp ON account_balances(user_id, timestamp DESC);
CREATE INDEX idx_trades_symbol ON trades(symbol);
```

## 5. 백엔드 API 서버 구조

### REST API 엔드포인트 설계

```
/api/v1/auth
  POST /login          - 사용자 로그인 (API 키 검증)
  POST /logout         - 로그아웃
  POST /register       - 사용자 등록
  GET  /me            - 현재 사용자 정보

/api/v1/trades
  GET  /history       - 거래 내역 조회 (페이징, 필터링)
  GET  /analytics     - 매매 분석 데이터
  POST /sync          - Bitget API와 데이터 동기화
  GET  /summary       - 거래 요약 통계

/api/v1/portfolio
  GET  /overview      - 포트폴리오 개요
  GET  /performance   - 수익률 분석 (기간별)
  GET  /assets        - 현재 자산 현황
  GET  /pnl          - 손익 계산 결과

/api/v1/charts
  GET  /pnl-timeline  - 시간별 손익 차트 데이터
  GET  /asset-allocation - 자산 배분 차트 데이터
  GET  /trading-volume   - 거래량 차트 데이터
  GET  /performance-metrics - 성과 지표 차트

/api/v1/settings
  PUT  /api-keys      - API 키 업데이트
  GET  /preferences   - 사용자 설정 조회
  PUT  /preferences   - 사용자 설정 업데이트
```

### 핵심 서비스 클래스 구조

```typescript
// Bitget API 호출 관리
class BitgetApiService {
  constructor(apiKey: string, secretKey: string, passphrase: string)
  async getTradeHistory(symbol?: string, limit?: number): Promise<Trade[]>
  async getAccountAssets(): Promise<Asset[]>
  async getOrderHistory(): Promise<Order[]>
  async getBills(): Promise<Bill[]>
}

// 매매 분석 로직
class TradeAnalyzer {
  calculatePnL(trades: Trade[]): PnLResult
  calculateWinRate(trades: Trade[]): number
  calculateSharpeRatio(returns: number[]): number
  calculateMaxDrawdown(pnlHistory: number[]): number
  analyzeTradingPattern(trades: Trade[]): TradingPattern
}

// 차트 데이터 생성
class ChartDataService {
  generatePnLChart(trades: Trade[], period: string): ChartData
  generateAssetAllocationChart(assets: Asset[]): ChartData
  generateVolumeChart(trades: Trade[], timeframe: string): ChartData
}

// 데이터 동기화 서비스
class SyncService {
  async syncTradeHistory(userId: number): Promise<void>
  async syncAccountBalances(userId: number): Promise<void>
  schedulePeriodicSync(userId: number, interval: number): void
}
```

## 6. 프론트엔드 UI/UX 설계

### 페이지 구조 및 라우팅

```
/                    - 랜딩 페이지
/login              - 로그인 페이지
/dashboard          - 메인 대시보드
/trades             - 거래 내역 페이지
/analytics          - 분석 차트 페이지
/portfolio          - 포트폴리오 페이지
/settings           - 설정 페이지
```

### 주요 컴포넌트 설계

```typescript
// 거래 내역 테이블
interface TradingTableProps {
  trades: Trade[];
  onFilter: (filters: TradeFilter) => void;
  onSort: (column: string, direction: 'asc' | 'desc') => void;
  pagination: PaginationProps;
}

// P&L 차트
interface PnLChartProps {
  data: PnLDataPoint[];
  timeframe: '1D' | '1W' | '1M' | '3M' | '1Y';
  onTimeframeChange: (timeframe: string) => void;
}

// 자산 배분 파이 차트
interface AssetPieChartProps {
  assets: AssetAllocation[];
  totalValue: number;
  currency: string;
}

// 통계 지표 카드
interface MetricsCardProps {
  title: string;
  value: string | number;
  change?: number;
  changeType?: 'positive' | 'negative' | 'neutral';
  icon?: React.ReactNode;
}

// 날짜 범위 선택기
interface DateRangePickerProps {
  startDate: Date;
  endDate: Date;
  onDateChange: (start: Date, end: Date) => void;
  presets?: DatePreset[];
}
```

### 대시보드 레이아웃

```
┌─────────────────────────────────────────────────────┐
│ Header (로고, 사용자 메뉴, 알림)                        │
├─────────────────────────────────────────────────────┤
│ ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐     │
│ │총 자산   │ │총 수익  │ │승률     │ │거래 수   │     │
│ └─────────┘ └─────────┘ └─────────┘ └─────────┘     │
├─────────────────────────────────────────────────────┤
│ ┌───────────────────────┐ ┌─────────────────────┐   │
│ │                       │ │                     │   │
│ │    P&L 시계열 차트      │ │   자산 배분 파이차트  │   │
│ │                       │ │                     │   │
│ └───────────────────────┘ └─────────────────────┘   │
├─────────────────────────────────────────────────────┤
│ ┌─────────────────────────────────────────────────┐ │
│ │              최근 거래 내역 테이블                 │ │
│ │                                                 │ │
│ └─────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────┘
```

## 7. 개발 일정 및 마일스톤

### Phase 1: 기반 구축 (2주)
**Week 1-2**
- [ ] 프로젝트 초기 설정 (React + Node.js)
- [ ] 데이터베이스 스키마 구축 및 마이그레이션
- [ ] Bitget API 연동 테스트 및 래퍼 클래스 구현
- [ ] 기본 인증 시스템 (JWT) 구현
- [ ] 기본 라우팅 및 레이아웃 컴포넌트

### Phase 2: 핵심 기능 개발 (3주)
**Week 3-4**
- [ ] 거래 내역 동기화 API 구현
- [ ] 사용자 등록/로그인 화면 구현
- [ ] 기본 대시보드 레이아웃 및 메트릭 카드
- [ ] 거래 내역 테이블 컴포넌트 (페이징, 정렬)

**Week 5**
- [ ] P&L 계산 로직 구현
- [ ] 기본 라인 차트 구현 (Chart.js)
- [ ] 자산 현황 API 및 UI 구현
- [ ] 데이터 동기화 스케줄러 구현

### Phase 3: 분석 기능 구현 (2주)
**Week 6**
- [ ] 고급 통계 지표 계산 (승률, 샤프비율, 최대손실)
- [ ] 자산 배분 파이차트 구현
- [ ] 거래량 차트 구현
- [ ] 필터링 및 검색 기능 추가

**Week 7**
- [ ] 성과 분석 페이지 구현
- [ ] 기간별 수익률 분석 기능
- [ ] 거래 패턴 분석 알고리즘
- [ ] 차트 상호작용 기능 (줌, 드래그)

### Phase 4: 완성도 향상 및 최적화 (1주)
**Week 8**
- [ ] UI/UX 개선 및 반응형 디자인
- [ ] 성능 최적화 (캐싱, 지연 로딩)
- [ ] 에러 처리 및 로딩 상태 개선
- [ ] 단위 테스트 작성
- [ ] 배포 준비 (Docker, CI/CD)

## 8. 보안 고려사항

### API 보안
- **API 키 암호화**: AES-256 암호화로 데이터베이스 저장
- **HTTPS 통신**: 모든 API 통신 SSL/TLS 암호화
- **Rate Limiting**: 사용자별, IP별 요청 제한
- **입력 검증**: SQL Injection, XSS 방지를 위한 입력값 검증

### 인증 및 권한
- **JWT 토큰**: 액세스 토큰 + 리프레시 토큰 구조
- **토큰 만료**: 액세스 토큰 1시간, 리프레시 토큰 30일
- **CORS 설정**: 허용된 도메인에서만 접근 가능
- **CSP 헤더**: Content Security Policy 적용

### 데이터 보호
- **개인정보 암호화**: 민감한 사용자 정보 암호화 저장
- **로그 마스킹**: API 키, 비밀번호 등 민감정보 로그 마스킹
- **백업 암호화**: 데이터베이스 백업 파일 암호화

## 9. 성능 최적화 방안

### 백엔드 최적화
- **Redis 캐싱**: API 응답 결과 캐싱 (TTL: 5분)
- **데이터베이스 인덱싱**: 자주 조회되는 컬럼에 인덱스 생성
- **연결 풀링**: 데이터베이스 연결 풀 사용
- **비동기 처리**: 대용량 데이터 동기화 시 큐 시스템 활용

### 프론트엔드 최적화
- **코드 분할**: React.lazy()로 라우트별 코드 분할
- **이미지 최적화**: WebP 포맷 사용, 지연 로딩
- **메모이제이션**: React.memo, useMemo 활용
- **가상화**: 대용량 테이블에 react-window 적용

## 10. 예상 리스크 및 대응방안

### 기술적 리스크
| 리스크 | 확률 | 영향도 | 대응방안 |
|--------|------|--------|----------|
| Bitget API 변경 | 중간 | 높음 | API 버전 관리, 래퍼 클래스로 추상화 |
| 대용량 데이터 처리 | 높음 | 중간 | 페이징, 캐싱, 데이터 아카이빙 |
| API Rate Limit | 높음 | 중간 | 요청 큐잉, 지수 백오프 재시도 |
| 실시간 동기화 복잡성 | 중간 | 중간 | WebSocket 대신 폴링, 배치 처리 |

### 비즈니스 리스크
| 리스크 | 확률 | 영향도 | 대응방안 |
|--------|------|--------|----------|
| Bitget 서비스 중단 | 낮음 | 높음 | 다중 거래소 지원 확장 가능한 구조 |
| 보안 취약점 | 중간 | 높음 | 정기 보안 감사, 암호화 강화 |
| 성능 병목 | 높음 | 중간 | 모니터링 시스템, 스케일링 전략 |

## 11. 추후 확장 계획

### 단기 확장 (3개월 이내)
- [ ] 다중 거래소 지원 (바이낸스, 업비트 등)
- [ ] 모바일 앱 개발 (React Native)
- [ ] 알림 기능 (이메일, 푸시)
- [ ] 거래 자동화 봇 연동

### 중장기 확장 (6개월-1년)
- [ ] 머신러닝 기반 거래 패턴 분석
- [ ] 소셜 트레이딩 기능
- [ ] API 서비스 제공 (B2B)
- [ ] 클라우드 배포 및 SaaS 전환

## 12. 개발 리소스 및 예산

### 인력 구성 (1인 개발 기준)
- **풀스택 개발자**: 1명 (8주)
- **총 개발 시간**: 약 320시간 (주당 40시간)

### 기술 스택 라이선스 비용
- **무료 오픈소스**: React, Node.js, PostgreSQL, Redis
- **유료 서비스**: AWS/GCP 호스팅 (월 $50-100 예상)
- **도메인 및 SSL**: 연간 $20-50

### 예상 총 개발 비용
- **개발 인건비**: 개발자 시급에 따라 상이
- **인프라 비용**: 월 $50-100 (초기 사용자 기준)
- **기타 비용**: $100 이하

---

**개발 완료 예상일**: 프로젝트 시작일로부터 **8주 후**  
**최소 기능 제품(MVP) 출시**: **6주 후**