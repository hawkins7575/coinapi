const Logger = require('./logger');

/**
 * Centralized error handling utility
 */
class ErrorHandler {
    /**
     * Handle API errors with consistent logging and response
     * @param {Error} error - The error object
     * @param {Object} req - Express request object
     * @param {Object} res - Express response object
     * @param {string} operation - Description of the operation that failed
     * @param {Object} context - Additional context for logging
     */
    static handleApiError(error, req, res, operation, context = {}) {
        // Log the error with context
        Logger.error(`${operation} 실패`, error, {
            method: req.method,
            url: req.url,
            userAgent: req.get('User-Agent'),
            ip: req.ip,
            ...context
        });

        // Determine error type and status code
        let statusCode = 500;
        let message = '서버 내부 오류가 발생했습니다';

        if (error.response) {
            // API response error (Axios)
            statusCode = error.response.status || 500;
            if (error.response.data && error.response.data.msg) {
                message = `외부 API 오류: ${error.response.data.msg}`;
            }
        } else if (error.code) {
            // Network or connection error
            switch (error.code) {
                case 'ECONNREFUSED':
                case 'ENOTFOUND':
                    statusCode = 503;
                    message = '외부 서비스에 연결할 수 없습니다';
                    break;
                case 'ECONNABORTED':
                case 'TIMEOUT':
                    statusCode = 408;
                    message = '요청 시간이 초과되었습니다';
                    break;
                default:
                    message = `연결 오류: ${error.code}`;
            }
        } else if (error.name === 'ValidationError') {
            statusCode = 400;
            message = '입력 데이터가 올바르지 않습니다';
        }

        // Send error response
        res.status(statusCode).json({
            success: false,
            message: message,
            error: process.env.NODE_ENV === 'development' ? error.message : undefined,
            timestamp: new Date().toISOString(),
            operation: operation
        });
    }

    /**
     * Handle database errors
     * @param {Error} error - Database error
     * @param {string} operation - Database operation description
     * @param {Object} context - Additional context
     */
    static handleDatabaseError(error, operation, context = {}) {
        Logger.error(`데이터베이스 ${operation} 실패`, error, context);
        
        // Check for common SQLite errors
        if (error.code) {
            switch (error.code) {
                case 'SQLITE_BUSY':
                    Logger.warn('데이터베이스 잠금 감지', { operation });
                    break;
                case 'SQLITE_CORRUPT':
                    Logger.error('데이터베이스 손상 감지', { operation });
                    break;
                case 'SQLITE_FULL':
                    Logger.error('데이터베이스 저장 공간 부족', { operation });
                    break;
                default:
                    Logger.error('알 수 없는 데이터베이스 오류', { code: error.code, operation });
            }
        }

        throw error; // Re-throw for caller to handle
    }

    /**
     * Create async error handler wrapper for routes
     * @param {Function} fn - Async route handler function
     * @returns {Function} Wrapped function with error handling
     */
    static asyncHandler(fn) {
        return (req, res, next) => {
            Promise.resolve(fn(req, res, next)).catch(next);
        };
    }

    /**
     * Validate required fields in request body
     * @param {Object} body - Request body
     * @param {Array} requiredFields - Array of required field names
     * @throws {Error} Validation error if fields are missing
     */
    static validateRequiredFields(body, requiredFields) {
        const missingFields = requiredFields.filter(field => 
            body[field] === undefined || body[field] === null || body[field] === ''
        );

        if (missingFields.length > 0) {
            const error = new Error(`필수 필드가 누락되었습니다: ${missingFields.join(', ')}`);
            error.name = 'ValidationError';
            error.missingFields = missingFields;
            throw error;
        }
    }

    /**
     * Sanitize error message for client response
     * @param {string} message - Original error message
     * @returns {string} Sanitized message
     */
    static sanitizeErrorMessage(message) {
        // Remove sensitive information from error messages
        return message
            .replace(/api[_-]?key/gi, '[API_KEY]')
            .replace(/secret[_-]?key/gi, '[SECRET_KEY]')
            .replace(/passphrase/gi, '[PASSPHRASE]')
            .replace(/password/gi, '[PASSWORD]')
            .replace(/token/gi, '[TOKEN]');
    }

    /**
     * Handle API rate limiting errors
     * @param {Object} res - Express response object
     * @param {string} message - Custom rate limit message
     */
    static handleRateLimit(res, message = '요청 한도를 초과했습니다. 잠시 후 다시 시도하세요.') {
        Logger.warn('Rate limit exceeded', { ip: res.req?.ip, userAgent: res.req?.get('User-Agent') });
        
        res.status(429).json({
            success: false,
            message: message,
            retryAfter: '15분 후',
            timestamp: new Date().toISOString()
        });
    }

    /**
     * Handle validation errors with detailed field information
     * @param {Object} res - Express response object
     * @param {Array|Object} validationErrors - Validation error details
     */
    static handleValidationError(res, validationErrors) {
        Logger.warn('입력 검증 실패', { errors: validationErrors });

        res.status(400).json({
            success: false,
            message: '입력 데이터가 올바르지 않습니다',
            errors: validationErrors,
            timestamp: new Date().toISOString()
        });
    }

    /**
     * Log performance metrics for slow operations
     * @param {string} operation - Operation name
     * @param {number} duration - Duration in milliseconds
     * @param {Object} context - Additional context
     */
    static logPerformance(operation, duration, context = {}) {
        if (duration > 5000) { // Log operations taking more than 5 seconds
            Logger.warn('느린 작업 감지', {
                operation,
                duration: `${duration}ms`,
                ...context
            });
        }
    }
}

module.exports = ErrorHandler;