require('dotenv').config();
const express = require('express');
const path = require('path');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const DatabaseService = require('./services/DatabaseService');
const BitgetApiService = require('./services/BitgetApiService');
const ValidationMiddleware = require('./middleware/validation');
const LoggingMiddleware = require('./middleware/logging');
const Logger = require('./utils/logger');
const { RATE_LIMITS, REQUEST_LIMITS, DEFAULTS, ERROR_MESSAGES, SUCCESS_MESSAGES } = require('./config/constants');
const ErrorHandler = require('./utils/errorHandler');
const ApiResponse = require('./utils/apiResponse');

const app = express();
const PORT = process.env.PORT || 3000;

// 강화된 보안 미들웨어 설정
if (process.env.NODE_ENV === 'production') {
    app.use(helmet({
        contentSecurityPolicy: {
            directives: {
                defaultSrc: ["'self'"],
                scriptSrc: ["'self'", "https://unpkg.com", "https://cdnjs.cloudflare.com"],
                styleSrc: ["'self'", "'unsafe-inline'", "https://cdnjs.cloudflare.com"],
                imgSrc: ["'self'", "data:", "https:", "blob:"],
                connectSrc: ["'self'", "https://api.bitget.com"],
                fontSrc: ["'self'", "https://cdnjs.cloudflare.com"],
                objectSrc: ["'none'"],
                mediaSrc: ["'self'"],
                frameSrc: ["'none'"],
                formAction: ["'self'"],
                upgradeInsecureRequests: [],
            },
        },
        crossOriginEmbedderPolicy: false,
        hsts: {
            maxAge: 31536000,
            includeSubDomains: true,
            preload: true
        },
        noSniff: true,
        xssFilter: true,
        referrerPolicy: { policy: "strict-origin-when-cross-origin" },
        frameguard: { action: 'deny' },
        dnsPrefetchControl: { allow: false },
        ieNoOpen: true,
        hidePoweredBy: true
    }));
} else {
    // 개발 환경에서도 기본적인 보안 헤더 적용
    app.use(helmet({
        contentSecurityPolicy: false, // 개발 중에는 CSP 비활성화
        crossOriginEmbedderPolicy: false,
        noSniff: true,
        xssFilter: true,
        frameguard: { action: 'deny' },
        hidePoweredBy: true
    }));
}

// CORS 설정
app.use(cors({
    origin: process.env.NODE_ENV === 'production' 
        ? ['https://your-domain.com'] 
        : true, // 개발 환경에서는 모든 origin 허용
    credentials: true
}));

// 속도 제한 설정
const limiter = rateLimit({
    windowMs: RATE_LIMITS.GENERAL.WINDOW_MS,
    max: process.env.NODE_ENV === 'production' ? RATE_LIMITS.GENERAL.MAX_REQUESTS : RATE_LIMITS.DEVELOPMENT.MAX_REQUESTS,
    message: {
        success: false,
        message: RATE_LIMITS.GENERAL.MESSAGE
    },
    standardHeaders: true,
    legacyHeaders: false,
});

// API 경로에만 속도 제한 적용
app.use('/api/', limiter);

// 엄격한 속도 제한 (API 키 설정 등)
const strictLimiter = rateLimit({
    windowMs: RATE_LIMITS.STRICT.WINDOW_MS,
    max: RATE_LIMITS.STRICT.MAX_REQUESTS,
    message: {
        success: false,
        message: RATE_LIMITS.STRICT.MESSAGE
    }
});

// JSON 및 정적 파일 미들웨어
app.use(express.json({ limit: REQUEST_LIMITS.JSON_SIZE })); // 요청 크기 제한
app.use(express.urlencoded({ extended: true, limit: REQUEST_LIMITS.URL_ENCODED_SIZE }));

// 로깅 미들웨어 적용 (가장 먼저)
app.use(LoggingMiddleware.apiLogger);
app.use(LoggingMiddleware.securityLogger);

// 보안 검증 미들웨어 적용
app.use('/api/', ValidationMiddleware.validateRequestSize);
app.use('/api/', ValidationMiddleware.preventSqlInjection);

app.use(express.static(path.join(__dirname, '../public')));
// node_modules 정적 파일 서빙
app.use('/node_modules', express.static(path.join(__dirname, '../node_modules')));

// 서비스 인스턴스 생성
const dbService = new DatabaseService();
let bitgetService = null; // API 키 설정 시 초기화

// 현재 사용자 ID (인증 시스템 없이 기본값 사용)
const TEMP_DEFAULT_USER_ID = DEFAULTS.USER_ID;

// 데이터베이스 초기화 및 서버 시작
async function startServer() {
    try {
        await dbService.initialize();
        Logger.system('데이터베이스 초기화 완료');

        // Bitget 서비스는 API 키 설정 시 초기화됩니다
        Logger.warn('Bitget API 키가 설정되지 않았습니다', { endpoint: '/api/set-api-key' });

        // 자동 동기화는 비활성화
        Logger.info('자동 동기화 비활성화 - 수동 동기화 필요');

        app.listen(PORT, () => {
            Logger.system('서버 시작', { port: PORT, environment: process.env.NODE_ENV });
            Logger.info('대시보드 접속 가능', { url: `http://localhost:${PORT}/analysis.html` });
        });
    } catch (error) {
        Logger.error('서버 시작 실패', error);
        process.exit(1);
    }
}

// === 기본 API 엔드포인트 ===

// 클라이언트 설정 제공
app.get('/api/config', ErrorHandler.asyncHandler(async (req, res) => {
    const config = {
        environment: process.env.NODE_ENV || 'development',
        appVersion: require('../package.json').version,
        apiBaseUrl: '/api'
    };
    
    ApiResponse.config(res, config);
}));

// API 키 설정
app.post('/api/set-api-key', 
    strictLimiter, 
    ValidationMiddleware.validateApiKeySetup, 
    async (req, res) => {
    try {
        const { apiKey, secretKey, passphrase, isTestnet } = req.body;
        
        // 검증은 이미 미들웨어에서 완료됨

        // BitgetApiService 인스턴스 생성
        bitgetService = new BitgetApiService(apiKey, secretKey, passphrase, isTestnet);
        
        // 연결 테스트
        Logger.info('Bitget API 연결 테스트 시작');
        const connectionResult = await bitgetService.testConnection();
        
        if (!connectionResult.success) {
            return res.status(400).json({
                success: false,
                message: 'API 키 인증에 실패했습니다: ' + connectionResult.message
            });
        }
        
        // 연결 성공 시 데이터베이스에 저장
        await dbService.saveApiKeys(TEMP_DEFAULT_USER_ID, apiKey, secretKey, passphrase);
        Logger.system('Bitget API 연결 성공');
        
        res.json({
            success: true,
            message: 'API 키가 성공적으로 설정되었습니다'
        });
    } catch (error) {
        Logger.error('API 키 설정 실패', error);
        res.status(500).json({
            success: false,
            message: 'API 키 설정 중 오류가 발생했습니다: ' + error.message
        });
    }
});

// 동기화 상태 확인 (연결 상태와 동일)
app.get('/api/sync-status', async (req, res) => {
    try {
        if (!bitgetService) {
            return res.json({
                success: true,
                connected: false,
                message: 'API 키가 설정되지 않음'
            });
        }
        
        const connectionResult = await bitgetService.testConnection();
        res.json({
            success: true,
            connected: connectionResult.success,
            message: connectionResult.success ? '연결됨' : '연결 안됨'
        });
    } catch (error) {
        res.json({
            success: false,
            connected: false,
            message: '연결 확인 실패'
        });
    }
});

// 연결 상태 확인
app.get('/api/connection-status', async (req, res) => {
    try {
        if (!bitgetService) {
            return res.json({
                success: true,
                connected: false,
                message: 'API 키가 설정되지 않음'
            });
        }
        
        const connectionResult = await bitgetService.testConnection();
        res.json({
            success: true,
            connected: connectionResult.success,
            message: connectionResult.success ? '연결됨' : '연결 안됨'
        });
    } catch (error) {
        res.json({
            success: false,
            connected: false,
            message: '연결 확인 실패'
        });
    }
});

// 수동 동기화
app.post('/api/sync', ErrorHandler.asyncHandler(async (req, res) => {
    if (!bitgetService) {
        return ApiResponse.error(res, ERROR_MESSAGES.API_KEY_NOT_SET, 400);
    }
    
    const result = await bitgetService.syncAllData(TEMP_DEFAULT_USER_ID, dbService);
    ApiResponse.success(res, result, SUCCESS_MESSAGES.SYNC_COMPLETED);
}));

// === 대시보드 핵심 API 엔드포인트 ===

// 마감 PnL 통계
app.get('/api/closed-pnl-stats', 
    ValidationMiddleware.validateQueryParams, 
    ErrorHandler.asyncHandler(async (req, res) => {
        const days = parseInt(req.query.days) || DEFAULTS.QUERY_DAYS;
        const data = await dbService.getClosedPnLStats(TEMP_DEFAULT_USER_ID, days);
        
        if (!data || data.length === 0) {
            return ApiResponse.noData(res, '마감 PnL 데이터가 없습니다');
        }
        
        ApiResponse.success(res, data, '마감 PnL 통계 조회 성공');
    })
);

// 일별 PnL 데이터
app.get('/api/closed-pnl-daily', ValidationMiddleware.validateQueryParams, async (req, res) => {
    try {
        const days = parseInt(req.query.days) || 7;
        const data = await dbService.getClosedPnLDailyStats(TEMP_DEFAULT_USER_ID, days);
        res.json({
            success: true,
            data: data
        });
    } catch (error) {
        console.error('일별 PnL 데이터 조회 오류:', error);
        res.status(500).json({
            success: false,
            message: '데이터 조회 중 오류가 발생했습니다'
        });
    }
});

// 심볼별 통계
app.get('/api/symbol-stats', ValidationMiddleware.validateQueryParams, async (req, res) => {
    try {
        const days = parseInt(req.query.days) || 30;
        const data = await dbService.getClosedPnLSymbolStats(TEMP_DEFAULT_USER_ID, days);
        res.json({
            success: true,
            data: data
        });
    } catch (error) {
        console.error('심볼별 통계 조회 오류:', error);
        res.status(500).json({
            success: false,
            message: '데이터 조회 중 오류가 발생했습니다'
        });
    }
});

// 계좌 잔고
app.get('/api/account-balance', ErrorHandler.asyncHandler(async (req, res) => {
    // 임시로 더미 데이터 반환
    const data = {
        totalBalance: 0,
        balances: []
    };
    
    ApiResponse.success(res, data, '계좌 잔고 조회 성공');
}));

// === 고급 분석 API 엔드포인트 ===

// 고급 분석 (임시로 기본 PnL 데이터 반환)
app.get('/api/monthly-performance', ValidationMiddleware.validateQueryParams, async (req, res) => {
    try {
        const days = parseInt(req.query.months) * 30 || 180; // 개월을 일수로 변환
        const data = await dbService.getClosedPnLStats(TEMP_DEFAULT_USER_ID, days);
        res.json({
            success: true,
            data: data
        });
    } catch (error) {
        console.error('월별 성과 분석 오류:', error);
        res.status(500).json({
            success: false,
            message: '데이터를 불러오는 중 오류가 발생했습니다'
        });
    }
});

// 시간대별 분석 (기본 PnL 데이터 반환)
app.get('/api/hourly-analysis', ValidationMiddleware.validateQueryParams, async (req, res) => {
    try {
        const days = parseInt(req.query.days) || 30;
        const data = await dbService.getClosedPnLStats(TEMP_DEFAULT_USER_ID, days);
        res.json({
            success: true,
            data: data
        });
    } catch (error) {
        console.error('시간대별 분석 오류:', error);
        res.status(500).json({
            success: false,
            message: '데이터를 불러오는 중 오류가 발생했습니다'
        });
    }
});

// 심볼별 상세 성과 분석
app.get('/api/symbol-performance-detailed', ValidationMiddleware.validateQueryParams, async (req, res) => {
    try {
        const days = parseInt(req.query.days) || 30;
        const data = await dbService.getSymbolPerformanceDetailed(TEMP_DEFAULT_USER_ID, days);
        res.json({
            success: true,
            data: data
        });
    } catch (error) {
        console.error('심볼별 상세 성과 분석 오류:', error);
        res.status(500).json({
            success: false,
            message: '데이터를 불러오는 중 오류가 발생했습니다'
        });
    }
});

// 위험 관리 분석 (기본 통계 반환)
app.get('/api/risk-analysis', ValidationMiddleware.validateQueryParams, async (req, res) => {
    try {
        const days = parseInt(req.query.days) || 30;
        const data = await dbService.getClosedPnLStats(TEMP_DEFAULT_USER_ID, days);
        res.json({
            success: true,
            data: data
        });
    } catch (error) {
        console.error('위험 관리 분석 오류:', error);
        res.status(500).json({
            success: false,
            message: '데이터를 불러오는 중 오류가 발생했습니다'
        });
    }
});

// 누적 PnL 데이터 (일별 데이터 반환)
app.get('/api/cumulative-pnl', ValidationMiddleware.validateQueryParams, async (req, res) => {
    try {
        const days = parseInt(req.query.days) || 30;
        const data = await dbService.getClosedPnLDailyStats(TEMP_DEFAULT_USER_ID, days);
        res.json({
            success: true,
            data: data
        });
    } catch (error) {
        console.error('누적 PnL 데이터 조회 오류:', error);
        res.status(500).json({
            success: false,
            message: '데이터를 불러오는 중 오류가 발생했습니다'
        });
    }
});

// 연속 손익 분석
app.get('/api/streak-analysis', ValidationMiddleware.validateQueryParams, async (req, res) => {
    try {
        const days = parseInt(req.query.days) || 30;
        const data = await dbService.getStreakAnalysis(TEMP_DEFAULT_USER_ID, days);
        res.json({
            success: true,
            data: data
        });
    } catch (error) {
        console.error('연속 손익 분석 오류:', error);
        res.status(500).json({
            success: false,
            message: '연속 손익 분석 중 오류가 발생했습니다'
        });
    }
});

// 위험 지표 분석 (누락된 엔드포인트 추가)
app.get('/api/risk-metrics', ValidationMiddleware.validateQueryParams, async (req, res) => {
    try {
        const days = parseInt(req.query.days) || 30;
        const data = await dbService.getClosedPnLStats(TEMP_DEFAULT_USER_ID, days);
        res.json({
            success: true,
            data: data
        });
    } catch (error) {
        console.error('위험 지표 분석 오류:', error);
        res.status(500).json({
            success: false,
            message: '위험 지표 분석 중 오류가 발생했습니다'
        });
    }
});

// 최근 PnL 거래 내역
app.get('/api/recent-pnl-trades', ValidationMiddleware.validateQueryParams, async (req, res) => {
    try {
        const days = parseInt(req.query.days) || 90;
        const limit = parseInt(req.query.limit) || 50;
        const data = await dbService.getRecentPnLTrades(TEMP_DEFAULT_USER_ID, days, limit);
        res.json({
            success: true,
            data: data
        });
    } catch (error) {
        console.error('최근 PnL 거래 조회 오류:', error);
        res.status(500).json({
            success: false,
            message: '데이터 조회 중 오류가 발생했습니다'
        });
    }
});

// 고급 PnL 분석 (기본 통계로 대체)
app.get('/api/advanced-pnl-analytics', ValidationMiddleware.validateQueryParams, async (req, res) => {
    try {
        const days = parseInt(req.query.days) || 30;
        const data = await dbService.getClosedPnLStats(TEMP_DEFAULT_USER_ID, days);
        res.json({
            success: true,
            data: data
        });
    } catch (error) {
        console.error('고급 PnL 분석 오류:', error);
        res.status(500).json({
            success: false,
            message: '데이터 조회 중 오류가 발생했습니다'
        });
    }
});

// 일별 거래 내역 (일별 통계로 대체)
app.get('/api/daily-trades/:date', async (req, res) => {
    try {
        const days = 1; // 하루 데이터
        const data = await dbService.getClosedPnLDailyStats(TEMP_DEFAULT_USER_ID, days);
        res.json({
            success: true,
            data: data
        });
    } catch (error) {
        console.error('일별 거래 내역 조회 오류:', error);
        res.status(500).json({
            success: false,
            message: '데이터 조회 중 오류가 발생했습니다'
        });
    }
});

// === 캘린더 및 매매일지 API 엔드포인트 ===

// 월별 일일 PnL 데이터 (캘린더용)
app.get('/api/calendar/monthly-pnl/:year/:month', async (req, res) => {
    try {
        const { year, month } = req.params;
        const data = await dbService.getDailyPnLSummary(TEMP_DEFAULT_USER_ID, year, month);
        res.json({
            success: true,
            data: data
        });
    } catch (error) {
        console.error('월별 일일 PnL 조회 오류:', error);
        res.status(500).json({
            success: false,
            message: '데이터 조회 중 오류가 발생했습니다'
        });
    }
});

// 매매일지 작성/수정
app.post('/api/diary', ValidationMiddleware.validateTradingDiary, async (req, res) => {
    try {
        const { tradeDate, title, content, mood, tags } = req.body;
        
        const diaryId = await dbService.saveTradingDiary(
            TEMP_DEFAULT_USER_ID, 
            tradeDate, 
            title, 
            content, 
            mood, 
            tags
        );
        
        res.json({
            success: true,
            message: '매매일지가 저장되었습니다',
            data: { id: diaryId }
        });
    } catch (error) {
        console.error('매매일지 저장 오류:', error);
        res.status(500).json({
            success: false,
            message: '매매일지 저장 중 오류가 발생했습니다'
        });
    }
});

// 매매일지 조회
app.get('/api/diary/:date', async (req, res) => {
    try {
        const { date } = req.params;
        const data = await dbService.getTradingDiary(TEMP_DEFAULT_USER_ID, date);
        
        res.json({
            success: true,
            data: data
        });
    } catch (error) {
        console.error('매매일지 조회 오류:', error);
        res.status(500).json({
            success: false,
            message: '매매일지 조회 중 오류가 발생했습니다'
        });
    }
});

// 매매일지 삭제
app.delete('/api/diary/:date', async (req, res) => {
    try {
        const { date } = req.params;
        await dbService.deleteTradingDiary(TEMP_DEFAULT_USER_ID, date);
        
        res.json({
            success: true,
            message: '매매일지가 삭제되었습니다'
        });
    } catch (error) {
        console.error('매매일지 삭제 오류:', error);
        res.status(500).json({
            success: false,
            message: '매매일지 삭제 중 오류가 발생했습니다'
        });
    }
});

// 월별 매매일지 목록 조회
app.get('/api/diary/list/:year/:month', async (req, res) => {
    try {
        const { year, month } = req.params;
        const data = await dbService.getTradingDiariesByMonth(TEMP_DEFAULT_USER_ID, year, month);
        
        res.json({
            success: true,
            data: data
        });
    } catch (error) {
        Logger.error('매매일지 목록 조회 실패', error);
        res.status(500).json({
            success: false,
            message: '매매일지 목록 조회 중 오류가 발생했습니다'
        });
    }
});

// 기본 라우트
app.get('/', (req, res) => {
    res.redirect('/analysis.html');
});

// 404 핸들러 (로깅 추가)
app.use((req, res) => {
    Logger.warn('404 엔드포인트 요청', { method: req.method, url: req.url });
    Logger.debug('404 요청 헤더', { headers: req.headers });
    
    ApiResponse.notFound(res, `API 엔드포인트를 찾을 수 없습니다: ${req.method} ${req.url}`);
});

// 에러 핸들러
app.use(LoggingMiddleware.errorLogger);
app.use((err, req, res, next) => {
    // 에러 로깅은 이미 LoggingMiddleware에서 처리됨
    ApiResponse.error(res, '서버 내부 오류가 발생했습니다', 500, err);
});

// 서버 시작
startServer();

// 프로세스 종료 처리
process.on('SIGINT', async () => {
    Logger.system('서버 종료 시작 (SIGINT)');
    
    try {
        await dbService.close();
        Logger.system('데이터베이스 연결 정상 종료');
    } catch (error) {
        Logger.error('데이터베이스 종료 오류', error);
    }
    
    process.exit(0);
});

process.on('SIGTERM', async () => {
    Logger.system('서버 종료 시작 (SIGTERM)');
    
    try {
        await dbService.close();
        Logger.system('데이터베이스 연결 정상 종료');
    } catch (error) {
        Logger.error('데이터베이스 종료 오류', error);
    }
    
    process.exit(0);
});