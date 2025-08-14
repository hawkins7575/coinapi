const Logger = require('../utils/logger');

/**
 * API 요청/응답 로깅 미들웨어
 */
class LoggingMiddleware {
    
    /**
     * API 요청/응답 로깅
     */
    static apiLogger(req, res, next) {
        const start = Date.now();
        
        // 요청 로깅
        Logger.apiRequest(req, {
            body: req.method === 'POST' ? req.body : undefined,
            query: req.query
        });
        
        // 응답 로깅을 위한 res.end 후킹
        const originalEnd = res.end;
        res.end = function(...args) {
            const responseTime = Date.now() - start;
            
            Logger.apiResponse(req, res, responseTime);
            
            originalEnd.apply(this, args);
        };
        
        next();
    }
    
    /**
     * 보안 관련 요청 로깅
     */
    static securityLogger(req, res, next) {
        // 민감한 엔드포인트에 대한 추가 로깅
        if (req.originalUrl.includes('/api/set-api-key') || 
            req.originalUrl.includes('/api/sync')) {
            
            Logger.security('민감한 API 호출', {
                endpoint: req.originalUrl,
                method: req.method,
                ip: req.ip,
                userAgent: req.get('User-Agent')
            });
        }
        
        next();
    }
    
    /**
     * 에러 로깅 미들웨어
     */
    static errorLogger(err, req, res, next) {
        Logger.error('서버 에러 발생', err, {
            method: req.method,
            url: req.originalUrl,
            ip: req.ip,
            body: req.body,
            query: req.query
        });
        
        next(err);
    }
}

module.exports = LoggingMiddleware;