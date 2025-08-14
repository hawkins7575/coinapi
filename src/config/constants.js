/**
 * Application Constants
 */

// API Configuration
const API_LIMITS = {
    TRADE_HISTORY_MAX: 1000,
    ORDER_HISTORY_MAX: 100,
    ACCOUNT_BILLS_MAX: 100,
    TRANSFER_RECORDS_MAX: 100,
    DEPOSIT_RECORDS_MAX: 1000,
    WITHDRAWAL_RECORDS_MAX: 1000,
    FUTURES_ORDERS_BATCH_SIZE: 100,
    FUTURES_POSITIONS_BATCH_SIZE: 100,
    REQUEST_TIMEOUT: 10000,
    PAGE_LIMIT_MAX: 50
};

// Time Constants (in milliseconds)
const TIME_CONSTANTS = {
    ONE_DAY: 24 * 60 * 60 * 1000,
    ONE_WEEK: 7 * 24 * 60 * 60 * 1000,
    ONE_MONTH: 30 * 24 * 60 * 60 * 1000,
    THREE_MONTHS: 90 * 24 * 60 * 60 * 1000,
    MAX_DAYS_PER_FUTURES_CALL: 7,
    API_CALL_DELAY: 200,
    RETRY_DELAY: 1000,
    YEAR_2020: new Date('2020-01-01').getTime(),
    YEAR_2030: new Date('2030-01-01').getTime()
};

// Rate Limiting
const RATE_LIMITS = {
    GENERAL: {
        WINDOW_MS: 15 * 60 * 1000, // 15 minutes
        MAX_REQUESTS: 100,
        MESSAGE: '너무 많은 요청입니다. 잠시 후 다시 시도하세요.'
    },
    DEVELOPMENT: {
        MAX_REQUESTS: 1000
    },
    STRICT: {
        WINDOW_MS: 15 * 60 * 1000, // 15 minutes
        MAX_REQUESTS: 5,
        MESSAGE: '보안을 위해 이 요청은 제한됩니다. 잠시 후 다시 시도하세요.'
    }
};

// Request Limits
const REQUEST_LIMITS = {
    JSON_SIZE: '1mb',
    URL_ENCODED_SIZE: '1mb'
};

// Database Constants
const DATABASE_CONSTANTS = {
    MAX_RETRIES: 3,
    CONNECTION_TIMEOUT: 5000,
    BATCH_SIZE: 1000
};

// Bitget API Endpoints
const BITGET_ENDPOINTS = {
    // Account
    ALL_ACCOUNT_BALANCE: '/api/v2/account/all-account-balance',
    
    // Spot Trading
    SPOT_FILLS: '/api/v2/spot/trade/fills',
    SPOT_ORDERS_CURRENT: '/api/v2/spot/trade/orderCurrent',
    SPOT_BILLS: '/api/v2/spot/account/bills',
    SPOT_TRANSFER_RECORDS: '/api/spot/v1/account/transferRecords',
    
    // Wallet
    DEPOSIT_RECORDS: '/api/v2/spot/wallet/deposit-records',
    WITHDRAWAL_RECORDS: '/api/v2/spot/wallet/withdrawal-records',
    
    // Futures
    FUTURES_ORDERS_HISTORY: '/api/v2/mix/order/orders-history',
    FUTURES_POSITION_HISTORY: '/api/v2/mix/position/history-position',
    FUTURES_FILL_HISTORY: '/api/v2/mix/order/fill-history',
    FUTURES_ACCOUNTS: '/api/v2/mix/account/accounts',
    FUTURES_ALL_POSITIONS: '/api/v2/mix/position/all-position',
    FUTURES_BILLS: '/api/v2/mix/account/bills',
    
    // Margin (Optional)
    MARGIN_BORROW_HISTORY: '/api/v2/margin/account/borrow-history',
    MARGIN_REPAY_HISTORY: '/api/v2/margin/account/repay-history',
    
    // Market Data (Public)
    SPOT_TICKER: '/api/spot/v1/market/ticker'
};

// Product Types
const PRODUCT_TYPES = {
    USDT_FUTURES: 'USDT-FUTURES',
    USDT_FUTURES_LOWER: 'usdt-futures',
    SPOT: 'spot'
};

// Default Values
const DEFAULTS = {
    USER_ID: 1, // Temporary default user ID
    QUERY_DAYS: 7,
    ANALYSIS_DAYS: 30,
    PORTFOLIO_DAYS: 90,
    LIMIT: 50
};

// Error Messages
const ERROR_MESSAGES = {
    API_KEY_NOT_SET: 'API 키가 설정되지 않았습니다. 먼저 API 키를 설정하세요.',
    SYNC_FAILED: '동기화 중 오류가 발생했습니다',
    DATA_FETCH_FAILED: '데이터 조회 중 오류가 발생했습니다',
    CONNECTION_FAILED: '연결 확인 실패',
    INVALID_TIMESTAMP: '비정상적인 timestamp 감지',
    DATABASE_CONNECTION_FAILED: '데이터베이스 연결 실패'
};

// Success Messages
const SUCCESS_MESSAGES = {
    API_KEY_SET: 'API 키가 성공적으로 설정되었습니다',
    SYNC_COMPLETED: '동기화가 완료되었습니다',
    DIARY_SAVED: '매매일지가 저장되었습니다',
    DIARY_DELETED: '매매일지가 삭제되었습니다'
};

module.exports = {
    API_LIMITS,
    TIME_CONSTANTS,
    RATE_LIMITS,
    REQUEST_LIMITS,
    DATABASE_CONSTANTS,
    BITGET_ENDPOINTS,
    PRODUCT_TYPES,
    DEFAULTS,
    ERROR_MESSAGES,
    SUCCESS_MESSAGES
};