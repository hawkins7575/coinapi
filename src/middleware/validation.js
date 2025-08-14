const validator = require('validator');

/**
 * API 입력 검증 미들웨어
 * 모든 사용자 입력에 대한 보안 검증을 수행합니다.
 */
class ValidationMiddleware {
    
    /**
     * API 키 설정 검증
     */
    static validateApiKeySetup(req, res, next) {
        try {
            const { apiKey, secretKey, passphrase, isTestnet } = req.body;
            
            // 필수 필드 검증
            if (!apiKey || !secretKey || !passphrase) {
                return res.status(400).json({
                    success: false,
                    message: 'API 키, 시크릿 키, 패스프레이즈가 모두 필요합니다'
                });
            }
            
            // API 키 형식 검증 (영숫자, 하이픈, 언더스코어만 허용)
            if (!validator.isAlphanumeric(apiKey.replace(/[-_]/g, ''), 'en-US')) {
                return res.status(400).json({
                    success: false,
                    message: '유효하지 않은 API 키 형식입니다'
                });
            }
            
            // 길이 검증
            if (apiKey.length < 10 || apiKey.length > 100) {
                return res.status(400).json({
                    success: false,
                    message: 'API 키 길이가 유효하지 않습니다'
                });
            }
            
            if (secretKey.length < 10 || secretKey.length > 100) {
                return res.status(400).json({
                    success: false,
                    message: '시크릿 키 길이가 유효하지 않습니다'
                });
            }
            
            if (passphrase.length < 1 || passphrase.length > 50) {
                return res.status(400).json({
                    success: false,
                    message: '패스프레이즈 길이가 유효하지 않습니다'
                });
            }
            
            // XSS 공격 방지를 위한 HTML 태그 제거
            req.body.apiKey = validator.escape(apiKey.trim());
            req.body.secretKey = validator.escape(secretKey.trim());
            req.body.passphrase = validator.escape(passphrase.trim());
            req.body.isTestnet = Boolean(isTestnet);
            
            next();
        } catch (error) {
            console.error('🔒 API 키 검증 오류:', error);
            res.status(500).json({
                success: false,
                message: '입력 검증 중 오류가 발생했습니다'
            });
        }
    }
    
    /**
     * 쿼리 매개변수 검증 (days, limit 등)
     */
    static validateQueryParams(req, res, next) {
        try {
            const { days, limit, months } = req.query;
            
            // days 검증
            if (days !== undefined) {
                const daysNum = parseInt(days);
                if (isNaN(daysNum) || daysNum < 1 || daysNum > 365) {
                    return res.status(400).json({
                        success: false,
                        message: '일수는 1-365 사이의 숫자여야 합니다'
                    });
                }
                req.query.days = daysNum;
            }
            
            // limit 검증
            if (limit !== undefined) {
                const limitNum = parseInt(limit);
                if (isNaN(limitNum) || limitNum < 1 || limitNum > 1000) {
                    return res.status(400).json({
                        success: false,
                        message: '제한 수는 1-1000 사이의 숫자여야 합니다'
                    });
                }
                req.query.limit = limitNum;
            }
            
            // months 검증
            if (months !== undefined) {
                const monthsNum = parseInt(months);
                if (isNaN(monthsNum) || monthsNum < 1 || monthsNum > 12) {
                    return res.status(400).json({
                        success: false,
                        message: '월 수는 1-12 사이의 숫자여야 합니다'
                    });
                }
                req.query.months = monthsNum;
            }
            
            next();
        } catch (error) {
            console.error('🔒 쿼리 매개변수 검증 오류:', error);
            res.status(500).json({
                success: false,
                message: '매개변수 검증 중 오류가 발생했습니다'
            });
        }
    }
    
    /**
     * 매매일지 입력 검증
     */
    static validateTradingDiary(req, res, next) {
        try {
            const { tradeDate, title, content, mood, tags } = req.body;
            
            // 날짜 형식 검증
            if (!tradeDate || !validator.isDate(tradeDate)) {
                return res.status(400).json({
                    success: false,
                    message: '유효한 날짜 형식이 아닙니다 (YYYY-MM-DD)'
                });
            }
            
            // 제목 검증
            if (title && (title.length > 200)) {
                return res.status(400).json({
                    success: false,
                    message: '제목은 200자를 초과할 수 없습니다'
                });
            }
            
            // 내용 검증
            if (content && (content.length > 5000)) {
                return res.status(400).json({
                    success: false,
                    message: '내용은 5000자를 초과할 수 없습니다'
                });
            }
            
            // 감정 상태 검증
            if (mood && !['good', 'neutral', 'bad'].includes(mood)) {
                return res.status(400).json({
                    success: false,
                    message: '감정 상태는 good, neutral, bad 중 하나여야 합니다'
                });
            }
            
            // XSS 방지
            if (title) req.body.title = validator.escape(title.trim());
            if (content) req.body.content = validator.escape(content.trim());
            if (tags) req.body.tags = validator.escape(tags.trim());
            
            next();
        } catch (error) {
            console.error('🔒 매매일지 검증 오류:', error);
            res.status(500).json({
                success: false,
                message: '입력 검증 중 오류가 발생했습니다'
            });
        }
    }
    
    /**
     * 사용자 ID 검증
     */
    static validateUserId(req, res, next) {
        try {
            // URL 매개변수에서 사용자 ID 검증
            const userId = req.params.userId || req.body.userId;
            
            if (userId !== undefined) {
                const userIdNum = parseInt(userId);
                if (isNaN(userIdNum) || userIdNum < 1) {
                    return res.status(400).json({
                        success: false,
                        message: '유효하지 않은 사용자 ID입니다'
                    });
                }
            }
            
            next();
        } catch (error) {
            console.error('🔒 사용자 ID 검증 오류:', error);
            res.status(500).json({
                success: false,
                message: '사용자 검증 중 오류가 발생했습니다'
            });
        }
    }
    
    /**
     * 일반적인 요청 크기 제한
     */
    static validateRequestSize(req, res, next) {
        // Express의 body-parser에서 이미 처리되지만 추가 검증
        const contentLength = req.get('Content-Length');
        if (contentLength && parseInt(contentLength) > 1024 * 1024) { // 1MB 제한
            return res.status(413).json({
                success: false,
                message: '요청 크기가 너무 큽니다'
            });
        }
        
        next();
    }
    
    /**
     * SQL 인젝션 방지를 위한 기본 검증
     */
    static preventSqlInjection(req, res, next) {
        try {
            const suspicious = ['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'DROP', 'UNION', '--', ';'];
            
            const checkForSqlInjection = (obj) => {
                for (const key in obj) {
                    if (typeof obj[key] === 'string') {
                        const upperValue = obj[key].toUpperCase();
                        for (const keyword of suspicious) {
                            if (upperValue.includes(keyword)) {
                                throw new Error(`의심스러운 SQL 키워드 감지: ${keyword}`);
                            }
                        }
                    } else if (typeof obj[key] === 'object' && obj[key] !== null) {
                        checkForSqlInjection(obj[key]);
                    }
                }
            };
            
            checkForSqlInjection(req.body);
            checkForSqlInjection(req.query);
            checkForSqlInjection(req.params);
            
            next();
        } catch (error) {
            console.error('🔒 SQL 인젝션 감지:', error.message);
            res.status(400).json({
                success: false,
                message: '유효하지 않은 입력이 감지되었습니다'
            });
        }
    }
}

module.exports = ValidationMiddleware;