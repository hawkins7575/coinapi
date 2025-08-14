const winston = require('winston');
const DailyRotateFile = require('winston-daily-rotate-file');
const path = require('path');

/**
 * 구조화된 로깅 시스템
 * 개발/프로덕션 환경별 로그 레벨과 포맷 자동 설정
 */

const logFormat = winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    winston.format.errors({ stack: true }),
    winston.format.colorize({ all: true }),
    winston.format.printf(({ timestamp, level, message, stack, ...meta }) => {
        let logMessage = `${timestamp} [${level}]: ${message}`;
        
        // 메타데이터가 있으면 추가
        if (Object.keys(meta).length > 0) {
            logMessage += ` ${JSON.stringify(meta)}`;
        }
        
        // 스택 트레이스가 있으면 추가
        if (stack) {
            logMessage += `\n${stack}`;
        }
        
        return logMessage;
    })
);

const fileFormat = winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    winston.format.errors({ stack: true }),
    winston.format.json()
);

// 로그 디렉토리 설정
const logDir = path.join(__dirname, '../../logs');

// 운송체(Transport) 설정
const transports = [
    // 콘솔 출력
    new winston.transports.Console({
        format: logFormat,
        level: process.env.NODE_ENV === 'production' ? 'info' : 'debug'
    }),
    
    // 일반 로그 (일별 로테이션)
    new DailyRotateFile({
        filename: path.join(logDir, 'app-%DATE%.log'),
        datePattern: 'YYYY-MM-DD',
        format: fileFormat,
        maxSize: '20m',
        maxFiles: '14d',
        level: 'info'
    }),
    
    // 에러 로그 전용
    new DailyRotateFile({
        filename: path.join(logDir, 'error-%DATE%.log'),
        datePattern: 'YYYY-MM-DD',
        format: fileFormat,
        maxSize: '20m',
        maxFiles: '30d',
        level: 'error'
    }),
    
    // 보안 관련 로그 (별도 관리)
    new DailyRotateFile({
        filename: path.join(logDir, 'security-%DATE%.log'),
        datePattern: 'YYYY-MM-DD',
        format: fileFormat,
        maxSize: '20m',
        maxFiles: '90d',
        level: 'warn' // 보안은 warn 레벨 이상만
    })
];

// 로거 생성
const logger = winston.createLogger({
    level: process.env.LOG_LEVEL || (process.env.NODE_ENV === 'production' ? 'info' : 'debug'),
    format: fileFormat,
    defaultMeta: { 
        service: 'bitget-trading-analysis',
        environment: process.env.NODE_ENV || 'development'
    },
    transports,
    // 예외 처리되지 않은 오류 로깅
    exceptionHandlers: [
        new winston.transports.File({ filename: path.join(logDir, 'exceptions.log') })
    ],
    rejectionHandlers: [
        new winston.transports.File({ filename: path.join(logDir, 'rejections.log') })
    ]
});

/**
 * 구조화된 로깅 메서드들
 */
class Logger {
    
    /**
     * 디버그 로그 (개발 환경에서만)
     */
    static debug(message, meta = {}) {
        logger.debug(message, meta);
    }
    
    /**
     * 일반 정보 로그
     */
    static info(message, meta = {}) {
        logger.info(message, meta);
    }
    
    /**
     * 경고 로그
     */
    static warn(message, meta = {}) {
        logger.warn(message, meta);
    }
    
    /**
     * 에러 로그
     */
    static error(message, error = null, meta = {}) {
        if (error instanceof Error) {
            logger.error(message, { 
                error: error.message, 
                stack: error.stack, 
                ...meta 
            });
        } else if (typeof error === 'object') {
            logger.error(message, { error, ...meta });
        } else {
            logger.error(message, meta);
        }
    }
    
    /**
     * 보안 관련 로그 (보안 파일에도 별도 저장)
     */
    static security(message, meta = {}) {
        logger.warn(`[SECURITY] ${message}`, meta);
    }
    
    /**
     * API 요청 로그
     */
    static apiRequest(req, meta = {}) {
        const logData = {
            method: req.method,
            url: req.originalUrl,
            ip: req.ip,
            userAgent: req.get('User-Agent'),
            ...meta
        };
        logger.info(`API 요청: ${req.method} ${req.originalUrl}`, logData);
    }
    
    /**
     * API 응답 로그
     */
    static apiResponse(req, res, responseTime, meta = {}) {
        const logData = {
            method: req.method,
            url: req.originalUrl,
            statusCode: res.statusCode,
            responseTime: `${responseTime}ms`,
            ...meta
        };
        
        if (res.statusCode >= 400) {
            logger.warn(`API 응답 오류: ${req.method} ${req.originalUrl} - ${res.statusCode}`, logData);
        } else {
            logger.info(`API 응답: ${req.method} ${req.originalUrl} - ${res.statusCode}`, logData);
        }
    }
    
    /**
     * 데이터베이스 작업 로그
     */
    static database(operation, meta = {}) {
        logger.info(`DB 작업: ${operation}`, meta);
    }
    
    /**
     * 비즈니스 로직 로그
     */
    static business(action, meta = {}) {
        logger.info(`비즈니스: ${action}`, meta);
    }
    
    /**
     * 시스템 시작/종료 로그
     */
    static system(event, meta = {}) {
        logger.info(`시스템: ${event}`, meta);
    }
}

// 개발 환경에서 로거 정보 출력
if (process.env.NODE_ENV !== 'production') {
    Logger.system('로깅 시스템 초기화 완료', { 
        logLevel: logger.level,
        logDir: logDir
    });
}

module.exports = Logger;