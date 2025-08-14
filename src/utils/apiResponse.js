const Logger = require('./logger');

/**
 * Standardized API response utility
 */
class ApiResponse {
    /**
     * Send successful response
     * @param {Object} res - Express response object
     * @param {*} data - Response data
     * @param {string} message - Success message
     * @param {number} statusCode - HTTP status code (default: 200)
     */
    static success(res, data = null, message = '성공', statusCode = 200) {
        const response = {
            success: true,
            message,
            data,
            timestamp: new Date().toISOString()
        };

        // Log successful operations
        Logger.info('API 요청 성공', {
            method: res.req.method,
            url: res.req.url,
            statusCode,
            dataType: data ? typeof data : 'none'
        });

        res.status(statusCode).json(response);
    }

    /**
     * Send error response
     * @param {Object} res - Express response object
     * @param {string} message - Error message
     * @param {number} statusCode - HTTP status code (default: 500)
     * @param {*} error - Additional error details (for development)
     */
    static error(res, message = '오류가 발생했습니다', statusCode = 500, error = null) {
        const response = {
            success: false,
            message,
            timestamp: new Date().toISOString()
        };

        // Add error details in development mode
        if (process.env.NODE_ENV === 'development' && error) {
            response.error = {
                message: error.message,
                stack: error.stack,
                name: error.name
            };
        }

        res.status(statusCode).json(response);
    }

    /**
     * Send validation error response
     * @param {Object} res - Express response object
     * @param {Array|Object} validationErrors - Validation error details
     * @param {string} message - Custom message
     */
    static validationError(res, validationErrors, message = '입력 데이터가 올바르지 않습니다') {
        const response = {
            success: false,
            message,
            errors: validationErrors,
            timestamp: new Date().toISOString()
        };

        res.status(400).json(response);
    }

    /**
     * Send "not found" response
     * @param {Object} res - Express response object
     * @param {string} message - Custom message
     */
    static notFound(res, message = '요청한 리소스를 찾을 수 없습니다') {
        const response = {
            success: false,
            message,
            timestamp: new Date().toISOString()
        };

        res.status(404).json(response);
    }

    /**
     * Send unauthorized response
     * @param {Object} res - Express response object
     * @param {string} message - Custom message
     */
    static unauthorized(res, message = '인증이 필요합니다') {
        const response = {
            success: false,
            message,
            timestamp: new Date().toISOString()
        };

        res.status(401).json(response);
    }

    /**
     * Send forbidden response
     * @param {Object} res - Express response object
     * @param {string} message - Custom message
     */
    static forbidden(res, message = '접근 권한이 없습니다') {
        const response = {
            success: false,
            message,
            timestamp: new Date().toISOString()
        };

        res.status(403).json(response);
    }

    /**
     * Send rate limit exceeded response
     * @param {Object} res - Express response object
     * @param {string} message - Custom message
     * @param {number} retryAfterSeconds - Seconds to wait before retry
     */
    static rateLimitExceeded(res, message = '요청 한도를 초과했습니다', retryAfterSeconds = 900) {
        const response = {
            success: false,
            message,
            retryAfter: retryAfterSeconds,
            timestamp: new Date().toISOString()
        };

        res.status(429).json(response);
    }

    /**
     * Send paginated response
     * @param {Object} res - Express response object
     * @param {Array} items - Data items
     * @param {Object} pagination - Pagination info
     * @param {string} message - Success message
     */
    static paginated(res, items, pagination, message = '조회 성공') {
        const response = {
            success: true,
            message,
            data: items,
            pagination: {
                page: pagination.page || 1,
                limit: pagination.limit || 10,
                total: pagination.total || items.length,
                totalPages: pagination.totalPages || Math.ceil((pagination.total || items.length) / (pagination.limit || 10))
            },
            timestamp: new Date().toISOString()
        };

        res.status(200).json(response);
    }

    /**
     * Send connection status response
     * @param {Object} res - Express response object
     * @param {boolean} connected - Connection status
     * @param {string} message - Status message
     */
    static connectionStatus(res, connected, message = null) {
        const response = {
            success: true,
            connected,
            message: message || (connected ? '연결됨' : '연결 안됨'),
            timestamp: new Date().toISOString()
        };

        res.status(200).json(response);
    }

    /**
     * Send configuration response
     * @param {Object} res - Express response object
     * @param {Object} config - Configuration data
     */
    static config(res, config) {
        const response = {
            success: true,
            message: '설정 조회 성공',
            data: config,
            timestamp: new Date().toISOString()
        };

        res.status(200).json(response);
    }

    /**
     * Send empty data response (when no data is found but it's not an error)
     * @param {Object} res - Express response object
     * @param {string} message - Custom message
     */
    static noData(res, message = '데이터가 없습니다') {
        const response = {
            success: true,
            message,
            data: [],
            timestamp: new Date().toISOString()
        };

        res.status(200).json(response);
    }

    /**
     * Helper method to determine if response should include debug info
     * @returns {boolean} Whether to include debug information
     */
    static shouldIncludeDebugInfo() {
        return process.env.NODE_ENV === 'development';
    }

    /**
     * Measure and log API response time
     * @param {Object} req - Express request object
     * @param {string} operation - Operation name
     * @returns {Function} Middleware function
     */
    static measureResponseTime(operation) {
        return (req, res, next) => {
            const startTime = Date.now();
            
            // Override res.json to measure response time
            const originalJson = res.json;
            res.json = function(body) {
                const duration = Date.now() - startTime;
                
                // Log slow responses
                if (duration > 2000) {
                    Logger.warn('느린 API 응답', {
                        operation,
                        duration: `${duration}ms`,
                        method: req.method,
                        url: req.url
                    });
                }

                return originalJson.call(this, body);
            };

            next();
        };
    }
}

module.exports = ApiResponse;