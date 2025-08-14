const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const Logger = require('../utils/logger');

class DatabaseService {
    constructor(dbPath = null) {
        // Railway 환경에서는 /app/data 디렉토리 사용
        const isRailway = process.env.RAILWAY_ENVIRONMENT !== undefined;
        this.dbPath = dbPath || process.env.DB_PATH || (isRailway 
            ? '/app/data/trading.db' 
            : path.join(__dirname, '../../data/trading.db'));
        this.db = null;
        this.isConnected = false;
        this.retryCount = 0;
        this.maxRetries = 3;
    }

    // timestamp 파싱 헬퍼 메서드
    parseTimestamp(timestamp) {
        if (!timestamp) {
            return new Date();
        }
        
        const ts = parseInt(timestamp);
        const year2020 = new Date('2020-01-01').getTime();
        const year2030 = new Date('2030-01-01').getTime();
        
        // 밀리초 단위 타임스탬프인 경우
        if (ts.toString().length === 13) {
            if (ts < year2020 || ts > year2030) {
                Logger.warn('비정상적인 timestamp 감지, 현재 시간 사용', { timestamp: ts });
                return new Date();
            }
            return new Date(ts);
        }
        
        // 초 단위 타임스탬프인 경우
        if (ts.toString().length === 10) {
            const tsMs = ts * 1000;
            if (tsMs < year2020 || tsMs > year2030) {
                Logger.warn('비정상적인 timestamp 감지, 현재 시간 사용', { timestamp: ts, timestampMs: tsMs });
                return new Date();
            }
            return new Date(tsMs);
        }
        
        Logger.warn('알 수 없는 timestamp 형식, 현재 시간 사용', { timestamp });
        return new Date();
    }

    // 데이터베이스 연결
    async connect() {
        return new Promise((resolve, reject) => {
            const connectWithRetry = (retryCount = 0) => {
                this.db = new sqlite3.Database(this.dbPath, (err) => {
                    if (err) {
                        Logger.error(`데이터베이스 연결 실패 (시도 ${retryCount + 1}/${this.maxRetries})`, err, { attempt: retryCount + 1, maxRetries: this.maxRetries, dbPath: this.dbPath });
                        
                        if (retryCount < this.maxRetries - 1) {
                            setTimeout(() => {
                                connectWithRetry(retryCount + 1);
                            }, 1000 * (retryCount + 1));
                        } else {
                            reject(new Error(`데이터베이스 연결 실패: ${err.message}`));
                        }
                    } else {
                        this.isConnected = true;
                        Logger.database('SQLite 데이터베이스 연결 성공', { dbPath: this.dbPath });
                        resolve();
                    }
                });
            };
            
            connectWithRetry();
        });
    }

    // 테이블 생성
    async createTables() {
        const tables = [
            // 현물 거래 테이블
            `CREATE TABLE IF NOT EXISTS trades (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                trade_id TEXT UNIQUE NOT NULL,
                symbol TEXT NOT NULL,
                side TEXT NOT NULL,
                type TEXT NOT NULL,
                amount REAL NOT NULL,
                price REAL NOT NULL,
                fee REAL DEFAULT 0,
                timestamp INTEGER NOT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id)
            )`,
            
            // 선물 거래 테이블
            `CREATE TABLE IF NOT EXISTS futures_trades (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                trade_id TEXT UNIQUE NOT NULL,
                order_id TEXT,
                symbol TEXT NOT NULL,
                side TEXT NOT NULL,
                size REAL NOT NULL,
                price REAL NOT NULL,
                fee REAL DEFAULT 0,
                pnl REAL DEFAULT 0,
                c_time INTEGER NOT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id)
            )`,
            
            // 선물 주문 테이블
            `CREATE TABLE IF NOT EXISTS futures_orders (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                order_id TEXT UNIQUE NOT NULL,
                symbol TEXT NOT NULL,
                side TEXT NOT NULL,
                size REAL NOT NULL,
                price REAL DEFAULT 0,
                price_avg REAL DEFAULT 0,
                status TEXT NOT NULL,
                c_time INTEGER NOT NULL,
                u_time INTEGER NOT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id)
            )`,
            
            // 선물 포지션 히스토리 테이블 (Closed PnL)
            `CREATE TABLE IF NOT EXISTS futures_position_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                position_id TEXT UNIQUE NOT NULL,
                symbol TEXT NOT NULL,
                product_type TEXT DEFAULT 'usdt-futures',
                margin_coin TEXT DEFAULT 'USDT',
                margin_mode TEXT DEFAULT 'isolated',
                hold_side TEXT NOT NULL,
                open_avg_price REAL NOT NULL,
                close_avg_price REAL NOT NULL,
                open_total_pos REAL NOT NULL,
                close_total_pos REAL NOT NULL,
                pnl REAL NOT NULL,
                net_profit REAL NOT NULL,
                total_funding REAL DEFAULT 0,
                open_fee REAL DEFAULT 0,
                close_fee REAL DEFAULT 0,
                c_time INTEGER NOT NULL,
                u_time INTEGER NOT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id)
            )`,
            
            // 계좌 잔고 테이블
            `CREATE TABLE IF NOT EXISTS account_balances (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                coin TEXT NOT NULL,
                available REAL NOT NULL,
                frozen REAL DEFAULT 0,
                locked REAL DEFAULT 0,
                total REAL NOT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id)
            )`,
            
            // API 키 테이블
            `CREATE TABLE IF NOT EXISTS api_keys (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                api_key_hash TEXT NOT NULL,
                api_secret_hash TEXT NOT NULL,
                passphrase_hash TEXT NOT NULL,
                is_testnet BOOLEAN DEFAULT 0,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id)
            )`,
            
            // 동기화 기록 테이블
            `CREATE TABLE IF NOT EXISTS sync_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                sync_type TEXT NOT NULL,
                last_sync_time INTEGER NOT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id)
            )`,
            
            // 사용자 테이블
            `CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                clerk_user_id TEXT UNIQUE,
                email TEXT UNIQUE NOT NULL,
                password_hash TEXT,
                username TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                is_active BOOLEAN DEFAULT 1
            )`,

            // 매매일지 테이블
            `CREATE TABLE IF NOT EXISTS trading_diary (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                trade_date DATE NOT NULL,
                title TEXT,
                content TEXT,
                mood TEXT,  -- 'good', 'neutral', 'bad'
                market_analysis TEXT,
                lessons_learned TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id),
                UNIQUE(user_id, trade_date)
            )`
        ];

        for (const tableSQL of tables) {
            await this.run(tableSQL);
        }

        // 인덱스 생성
        const indexes = [
            'CREATE INDEX IF NOT EXISTS idx_trades_user_time ON trades(user_id, timestamp DESC)',
            'CREATE INDEX IF NOT EXISTS idx_trades_symbol ON trades(symbol)',
            'CREATE INDEX IF NOT EXISTS idx_futures_trades_user_time ON futures_trades(user_id, c_time DESC)',
            'CREATE INDEX IF NOT EXISTS idx_futures_trades_symbol ON futures_trades(symbol)',
            'CREATE INDEX IF NOT EXISTS idx_futures_orders_user_time ON futures_orders(user_id, c_time DESC)',
            'CREATE INDEX IF NOT EXISTS idx_futures_orders_symbol ON futures_orders(symbol)',
            'CREATE INDEX IF NOT EXISTS idx_futures_position_history_user_time ON futures_position_history(user_id, c_time DESC)',
            'CREATE INDEX IF NOT EXISTS idx_futures_position_history_symbol ON futures_position_history(symbol)',
            'CREATE INDEX IF NOT EXISTS idx_account_balances_user_coin ON account_balances(user_id, coin)',
            'CREATE INDEX IF NOT EXISTS idx_sync_history_user_type ON sync_history(user_id, sync_type)'
        ];

        for (const indexSQL of indexes) {
            await this.run(indexSQL);
        }

        Logger.database('데이터베이스 테이블 및 인덱스 생성 완료');
    }

    // SQL 실행 (Promise 래퍼)
    async run(sql, params = []) {
        if (!this.isConnected) {
            throw new Error('데이터베이스가 연결되지 않았습니다');
        }

        return new Promise((resolve, reject) => {
            this.db.run(sql, params, function(err) {
                if (err) {
                    reject(err);
                } else {
                    resolve({ id: this.lastID, changes: this.changes });
                }
            });
        });
    }

    // 단일 행 조회
    get(sql, params = []) {
        return new Promise((resolve, reject) => {
            this.db.get(sql, params, (err, row) => {
                if (err) {
                    reject(err);
                } else {
                    resolve(row);
                }
            });
        });
    }

    // 복수 행 조회
    all(sql, params = []) {
        return new Promise((resolve, reject) => {
            this.db.all(sql, params, (err, rows) => {
                if (err) {
                    reject(err);
                } else {
                    resolve(rows);
                }
            });
        });
    }

    // === 필수 비즈니스 로직 함수들만 포함 ===

    // 사용자 생성/확인
    async ensureUser(userId) {
        const user = await this.get('SELECT id FROM users WHERE id = ?', [userId]);
        if (!user) {
            await this.run('INSERT OR IGNORE INTO users (id) VALUES (?)', [userId]);
        }
    }

    // API 키 저장
    async saveApiKeys(userId, apiKey, secretKey, passphrase, isTestnet = false) {
        const Encryption = require('../utils/encryption');
        
        try {
            // 암호화 전에 환경변수 확인
            const encryptedApiKey = Encryption.encrypt(apiKey);
            const encryptedSecretKey = Encryption.encrypt(secretKey);
            const encryptedPassphrase = Encryption.encrypt(passphrase);
            
            const sql = `
                INSERT OR REPLACE INTO api_keys 
                (user_id, api_key_hash, api_secret_hash, passphrase_hash, is_testnet, updated_at)
                VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
            `;
            
            await this.run(sql, [
                userId,
                encryptedApiKey,
                encryptedSecretKey,
                encryptedPassphrase,
                isTestnet ? 1 : 0
            ]);
            
            Logger.business('API 키 암호화 및 저장 완료', { userId });
        } catch (error) {
            Logger.error('API 키 저장 중 암호화 오류', error, { userId });
            throw new Error('API 키 저장에 실패했습니다. 암호화 설정을 확인하세요.');
        }
    }

    // API 키 조회
    async getApiKeys(userId) {
        const result = await this.get(
            'SELECT api_key_hash, api_secret_hash, passphrase_hash, is_testnet FROM api_keys WHERE user_id = ?',
            [userId]
        );
        
        if (!result) return null;
        
        const Encryption = require('../utils/encryption');
        
        try {
            const decryptedData = {
                apiKey: Encryption.decrypt(result.api_key_hash),
                secretKey: Encryption.decrypt(result.api_secret_hash),
                passphrase: Encryption.decrypt(result.passphrase_hash),
                isTestnet: result.is_testnet === 1
            };
            
            Logger.business('API 키 복호화 완료', { userId });
            return decryptedData;
        } catch (error) {
            Logger.error('API 키 복호화 오류', error, { userId });
            throw new Error('저장된 API 키를 불러올 수 없습니다. 암호화 설정을 확인하거나 API 키를 다시 설정하세요.');
        }
    }

    // 선물 포지션 히스토리 저장 (핵심 함수)
    async saveFuturesPositionHistory(userId, positions) {
        const insertSQL = `
            INSERT OR REPLACE INTO futures_position_history 
            (user_id, position_id, symbol, product_type, margin_coin, margin_mode, hold_side, open_avg_price, close_avg_price, open_total_pos, close_total_pos, pnl, net_profit, total_funding, open_fee, close_fee, c_time, u_time)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `;

        let savedCount = 0;
        Logger.business('선물 포지션 히스토리 저장 시작', { count: positions.length, userId });
        
        await this.run('BEGIN TRANSACTION');
        
        try {
            for (const position of positions) {
                const result = await this.run(insertSQL, [
                    userId,
                    position.positionId,
                    position.symbol,
                    position.productType || 'usdt-futures',
                    position.marginCoin || 'USDT',
                    position.marginMode || 'isolated',
                    position.holdSide,
                    parseFloat(position.openAvgPrice || 0),
                    parseFloat(position.closeAvgPrice || 0),
                    parseFloat(position.openTotalPos || 0),
                    parseFloat(position.closeTotalPos || 0),
                    parseFloat(position.pnl || 0),
                    parseFloat(position.netProfit || 0),
                    parseFloat(position.totalFunding || 0),
                    parseFloat(position.openFee || 0),
                    parseFloat(position.closeFee || 0),
                    this.parseTimestamp(position.ctime || position.cTime),
                    this.parseTimestamp(position.utime || position.uTime)
                ]);
                
                if (result.changes > 0) {
                    savedCount++;
                }
            }
            
            await this.run('COMMIT');
            Logger.business('선물 포지션 히스토리 저장 완료', { savedCount, totalCount: positions.length, userId });
            
        } catch (error) {
            await this.run('ROLLBACK');
            Logger.error('선물 포지션 히스토리 저장 오류', error, { userId });
            throw error;
        }
        
        return savedCount;
    }

    // Closed PnL 통계 (대시보드 핵심 함수)
    async getClosedPnLStats(userId, days = 30) {
        const resolvedUserId = await this.resolveUserId(userId);
        const sql = `
            SELECT 
                COUNT(*) as total_positions,
                SUM(pnl) as total_pnl,
                SUM(net_profit) as total_net_profit,
                SUM(open_fee + close_fee) as total_fees,
                SUM(total_funding) as total_funding,
                AVG(pnl) as avg_pnl,
                MAX(pnl) as max_profit,
                MIN(pnl) as max_loss,
                COUNT(CASE WHEN pnl > 0 THEN 1 END) as winning_positions,
                COUNT(CASE WHEN pnl < 0 THEN 1 END) as losing_positions,
                CASE 
                    WHEN COUNT(*) > 0 THEN (COUNT(CASE WHEN pnl > 0 THEN 1 END) * 100.0 / COUNT(*))
                    ELSE 0 
                END as win_rate,
                COUNT(CASE WHEN hold_side = 'long' THEN 1 END) as long_positions,
                COUNT(CASE WHEN hold_side = 'short' THEN 1 END) as short_positions,
                SUM(CASE WHEN hold_side = 'long' THEN pnl ELSE 0 END) as long_pnl,
                SUM(CASE WHEN hold_side = 'short' THEN pnl ELSE 0 END) as short_pnl
            FROM futures_position_history 
            WHERE user_id = ? 
            AND datetime(c_time/1000, 'unixepoch') >= datetime('now', '-' || ? || ' days')
        `;
        
        const result = await this.get(sql, [resolvedUserId, days]);
        return result || {
            total_positions: 0,
            total_pnl: 0,
            total_net_profit: 0,
            total_fees: 0,
            total_funding: 0,
            avg_pnl: 0,
            max_profit: 0,
            max_loss: 0,
            winning_positions: 0,
            losing_positions: 0,
            win_rate: 0,
            long_positions: 0,
            short_positions: 0,
            long_pnl: 0,
            short_pnl: 0
        };
    }

    // Closed PnL 심볼별 성과 분석
    async getClosedPnLSymbolStats(userId, days = 30) {
        const sql = `
            SELECT 
                symbol,
                COUNT(*) as total_positions,
                SUM(pnl) as total_pnl,
                SUM(net_profit) as total_net_profit,
                AVG(pnl) as avg_pnl,
                MAX(pnl) as max_profit,
                MIN(pnl) as max_loss,
                COUNT(CASE WHEN pnl > 0 THEN 1 END) as winning_positions,
                COUNT(CASE WHEN pnl < 0 THEN 1 END) as losing_positions,
                CASE 
                    WHEN COUNT(*) > 0 THEN (COUNT(CASE WHEN pnl > 0 THEN 1 END) * 100.0 / COUNT(*))
                    ELSE 0 
                END as win_rate,
                COUNT(CASE WHEN hold_side = 'long' THEN 1 END) as long_positions,
                COUNT(CASE WHEN hold_side = 'short' THEN 1 END) as short_positions,
                SUM(open_fee + close_fee) as total_fees,
                SUM(total_funding) as total_funding
            FROM futures_position_history 
            WHERE user_id = ? 
            AND datetime(c_time/1000, 'unixepoch') >= datetime('now', '-' || ? || ' days')
            GROUP BY symbol
            ORDER BY total_pnl DESC
        `;
        
        return await this.all(sql, [userId, days]);
    }

    // 최근 PnL 거래 내역 조회
    async getRecentPnLTrades(userId, days = 30, limit = 50) {
        const resolvedUserId = await this.resolveUserId(userId);
        const sql = `
            SELECT 
                position_id,
                symbol,
                hold_side,
                open_avg_price,
                close_avg_price,
                open_total_pos,
                close_total_pos,
                pnl,
                net_profit,
                total_funding,
                open_fee,
                close_fee,
                (open_fee + close_fee) as total_fees,
                datetime(c_time/1000, 'unixepoch', '+9 hours') as close_time,
                datetime(u_time/1000, 'unixepoch', '+9 hours') as update_time
            FROM futures_position_history 
            WHERE user_id = ? 
            AND datetime(c_time/1000, 'unixepoch') >= datetime('now', '-' || ? || ' days')
            ORDER BY c_time DESC
            LIMIT ?
        `;
        
        return await this.all(sql, [resolvedUserId, days, limit]);
    }

    // Closed PnL 일별 분석
    async getClosedPnLDailyStats(userId, days = 30) {
        const resolvedUserId = await this.resolveUserId(userId);
        
        const sql = `
            SELECT 
                DATE(c_time/1000, 'unixepoch', '+9 hours') as trade_date,
                COUNT(*) as daily_positions,
                SUM(pnl) as daily_pnl,
                SUM(net_profit) as daily_net_profit,
                AVG(pnl) as avg_pnl,
                MAX(pnl) as max_profit,
                MIN(pnl) as max_loss,
                COUNT(CASE WHEN pnl > 0 THEN 1 END) as winning_positions,
                COUNT(CASE WHEN pnl < 0 THEN 1 END) as losing_positions,
                COUNT(CASE WHEN hold_side = 'long' THEN 1 END) as long_positions,
                COUNT(CASE WHEN hold_side = 'short' THEN 1 END) as short_positions,
                SUM(open_fee + close_fee) as daily_fees,
                SUM(total_funding) as daily_funding
            FROM futures_position_history 
            WHERE user_id = ? 
            AND datetime(c_time/1000, 'unixepoch') >= datetime('now', '-' || ? || ' days')
            GROUP BY DATE(c_time/1000, 'unixepoch', '+9 hours')
            ORDER BY trade_date DESC
        `;
        
        return await this.all(sql, [resolvedUserId, days]);
    }

    // 동기화 시간 저장
    async saveLastSyncTime(userId, syncType = 'futures') {
        const sql = `
            INSERT OR REPLACE INTO sync_history (user_id, sync_type, last_sync_time)
            VALUES (?, ?, ?)
        `;
        await this.run(sql, [userId, syncType, Date.now()]);
    }

    // 동기화 시간 조회
    async getLastSyncTime(userId, syncType = 'futures') {
        const result = await this.get(
            'SELECT last_sync_time FROM sync_history WHERE user_id = ? AND sync_type = ?',
            [userId, syncType]
        );
        return result ? result.last_sync_time : null;
    }

    // 다른 필수 저장 함수들 (기존 코드 유지)
    async saveFuturesTrades(userId, trades) {
        // 기존 구현 유지 (간소화된 버전)
        if (!trades || trades.length === 0) return 0;
        
        const insertSQL = `
            INSERT OR REPLACE INTO futures_trades 
            (user_id, trade_id, order_id, symbol, side, size, price, fee, pnl, c_time)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `;
        
        let savedCount = 0;
        for (const trade of trades) {
            try {
                const result = await this.run(insertSQL, [
                    userId,
                    trade.tradeId,
                    trade.orderId,
                    trade.symbol,
                    trade.side,
                    parseFloat(trade.size || 0),
                    parseFloat(trade.price || 0),
                    parseFloat(trade.fee || 0),
                    parseFloat(trade.profit || 0),
                    this.parseTimestamp(trade.cTime || trade.timestamp)
                ]);
                
                if (result.changes > 0) savedCount++;
            } catch (error) {
                Logger.error('선물 거래 저장 오류', error, { tradeId: trade.tradeId, userId });
            }
        }
        
        return savedCount;
    }

    async saveFuturesOrders(userId, orders) {
        // 기존 구현 유지 (간소화된 버전)
        if (!orders || orders.length === 0) return 0;
        
        const insertSQL = `
            INSERT OR REPLACE INTO futures_orders 
            (user_id, order_id, symbol, side, size, price, price_avg, status, c_time, u_time)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `;
        
        let savedCount = 0;
        for (const order of orders) {
            try {
                const result = await this.run(insertSQL, [
                    userId,
                    order.orderId,
                    order.symbol,
                    order.side,
                    parseFloat(order.size || 0),
                    parseFloat(order.price || 0),
                    parseFloat(order.priceAvg || 0),
                    order.status,
                    this.parseTimestamp(order.cTime),
                    this.parseTimestamp(order.uTime)
                ]);
                
                if (result.changes > 0) savedCount++;
            } catch (error) {
                Logger.error('선물 주문 저장 오류', error, { orderId: order.orderId, userId });
            }
        }
        
        return savedCount;
    }

    async saveAccountBalances(userId, assets) {
        // 기존 구현 유지 (간소화된 버전)
        if (!assets || assets.length === 0) return 0;
        
        // 기존 잔고 데이터 삭제
        await this.run('DELETE FROM account_balances WHERE user_id = ?', [userId]);
        
        const insertSQL = `
            INSERT INTO account_balances (user_id, coin, available, frozen, locked, total)
            VALUES (?, ?, ?, ?, ?, ?)
        `;
        
        let savedCount = 0;
        for (const asset of assets) {
            try {
                const available = parseFloat(asset.available || 0);
                const frozen = parseFloat(asset.frozen || 0);
                const locked = parseFloat(asset.locked || 0);
                
                await this.run(insertSQL, [
                    userId,
                    asset.coin,
                    available,
                    frozen,
                    locked,
                    available + frozen + locked
                ]);
                
                savedCount++;
            } catch (error) {
                Logger.error('계좌 잔고 저장 오류', error, { coin: asset.coin, userId });
            }
        }
        
        return savedCount;
    }

    async saveTrades(userId, trades) {
        // 현물 거래 저장 (필요시)
        if (!trades || trades.length === 0) return 0;
        
        const insertSQL = `
            INSERT OR REPLACE INTO trades 
            (user_id, trade_id, symbol, side, type, amount, price, fee, timestamp)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `;
        
        let savedCount = 0;
        for (const trade of trades) {
            try {
                const result = await this.run(insertSQL, [
                    userId,
                    trade.tradeId,
                    trade.symbol,
                    trade.side,
                    trade.type || 'market',
                    parseFloat(trade.amount || 0),
                    parseFloat(trade.price || 0),
                    parseFloat(trade.fee || 0),
                    this.parseTimestamp(trade.timestamp)
                ]);
                
                if (result.changes > 0) savedCount++;
            } catch (error) {
                Logger.error('현물 거래 저장 오류', error, { tradeId: trade.tradeId, userId });
            }
        }
        
        return savedCount;
    }

    // 초기화
    async initialize() {
        await this.connect();
        await this.createTables();
    }

    // 연결 종료
    async close() {
        if (this.db) {
            return new Promise((resolve) => {
                this.db.close((err) => {
                    if (err) {
                        Logger.error('데이터베이스 종료 오류', err);
                    } else {
                        Logger.database('데이터베이스 연결 종료');
                    }
                    this.isConnected = false;
                    resolve();
                });
            });
        }
    }

    // === Clerk 사용자 관리 메서드 ===

    // Clerk 사용자 ID로 내부 사용자 ID 조회 또는 생성
    async getOrCreateUserByClerkId(clerkUserId, email = null, username = null) {
        return new Promise((resolve, reject) => {
            // 먼저 기존 사용자 조회
            this.db.get(
                'SELECT id, clerk_user_id, email, username FROM users WHERE clerk_user_id = ?',
                [clerkUserId],
                (err, row) => {
                    if (err) {
                        Logger.error('사용자 조회 오류', err, { clerkUserId });
                        reject(err);
                        return;
                    }

                    if (row) {
                        // 기존 사용자 반환
                        Logger.business('기존 사용자 조회', { clerkUserId, internalId: row.id });
                        resolve(row);
                    } else {
                        // 새 사용자 생성
                        const userEmail = email || `${clerkUserId}@clerk.generated`;
                        const userUsername = username || clerkUserId.substring(0, 20);

                        this.db.run(
                            `INSERT INTO users (clerk_user_id, email, username, is_active) 
                             VALUES (?, ?, ?, 1)`,
                            [clerkUserId, userEmail, userUsername],
                            function(err) {
                                if (err) {
                                    Logger.error('사용자 생성 오류', err, { clerkUserId, userEmail });
                                    reject(err);
                                } else {
                                    const newUser = {
                                        id: this.lastID,
                                        clerk_user_id: clerkUserId,
                                        email: userEmail,
                                        username: userUsername
                                    };
                                    Logger.business('새 사용자 생성', { clerkUserId, internalId: this.lastID, userEmail });
                                    resolve(newUser);
                                }
                            }
                        );
                    }
                }
            );
        });
    }

    // Clerk 사용자 ID를 내부 사용자 ID로 변환
    async resolveUserId(userIdOrClerkId) {
        // 숫자인 경우 내부 사용자 ID로 간주
        if (typeof userIdOrClerkId === 'number' || /^\d+$/.test(userIdOrClerkId)) {
            return parseInt(userIdOrClerkId);
        }

        // 문자열인 경우 Clerk 사용자 ID로 간주
        try {
            const user = await this.getOrCreateUserByClerkId(userIdOrClerkId);
            return user.id;
        } catch (error) {
            Logger.error('사용자 ID 변환 오류', error, { userIdOrClerkId });
            // 실패시 기본 사용자 ID 반환
            return 1;
        }
    }

    // === 고급 트레이딩 분석 지표 ===

    // 누적 PnL 및 드로우다운 분석
    async getAdvancedPnLAnalytics(userId, days = 30) {
        const sql = `
            WITH daily_pnl AS (
                SELECT 
                    DATE(c_time / 1000, 'unixepoch') as date,
                    SUM(pnl) as daily_pnl,
                    COUNT(*) as trades_count
                FROM futures_position_history 
                WHERE user_id = ? 
                    AND c_time >= (strftime('%s', 'now', '-${days} days') * 1000)
                GROUP BY DATE(c_time / 1000, 'unixepoch')
                ORDER BY date ASC
            ),
            cumulative_pnl AS (
                SELECT 
                    date,
                    daily_pnl,
                    trades_count,
                    SUM(daily_pnl) OVER (ORDER BY date ASC ROWS UNBOUNDED PRECEDING) as cumulative_pnl
                FROM daily_pnl
            ),
            peak_analysis AS (
                SELECT 
                    *,
                    MAX(cumulative_pnl) OVER (ORDER BY date ASC ROWS UNBOUNDED PRECEDING) as running_peak,
                    cumulative_pnl - MAX(cumulative_pnl) OVER (ORDER BY date ASC ROWS UNBOUNDED PRECEDING) as drawdown
                FROM cumulative_pnl
            )
            SELECT 
                date,
                daily_pnl,
                trades_count,
                cumulative_pnl,
                running_peak,
                drawdown,
                CASE WHEN running_peak != 0 THEN (drawdown / running_peak * 100) ELSE 0 END as drawdown_percent
            FROM peak_analysis
            ORDER BY date ASC
        `;
        
        return await this.all(sql, [userId]);
    }

    // 위험 및 수익률 지표
    async getRiskMetrics(userId, days = 30) {
        const sql = `
            WITH position_stats AS (
                SELECT 
                    pnl,
                    ABS(pnl) as abs_pnl,
                    CASE WHEN pnl > 0 THEN pnl ELSE 0 END as profit,
                    CASE WHEN pnl <= 0 THEN ABS(pnl) ELSE 0 END as loss,
                    symbol,
                    DATE(c_time / 1000, 'unixepoch') as trade_date
                FROM futures_position_history 
                WHERE user_id = ? 
                    AND c_time >= (strftime('%s', 'now', '-${days} days') * 1000)
            ),
            daily_stats AS (
                SELECT 
                    trade_date,
                    SUM(pnl) as daily_pnl,
                    COUNT(*) as daily_trades
                FROM position_stats
                GROUP BY trade_date
            )
            SELECT 
                -- 기본 통계
                COUNT(*) as total_positions,
                SUM(pnl) as total_pnl,
                AVG(pnl) as avg_pnl_per_trade,
                
                -- 승률 관련
                SUM(CASE WHEN pnl > 0 THEN 1 ELSE 0 END) as winning_trades,
                SUM(CASE WHEN pnl <= 0 THEN 1 ELSE 0 END) as losing_trades,
                ROUND(SUM(CASE WHEN pnl > 0 THEN 1 ELSE 0 END) * 100.0 / COUNT(*), 2) as win_rate,
                
                -- 수익/손실 분석
                MAX(pnl) as max_profit,
                MIN(pnl) as max_loss,
                AVG(CASE WHEN pnl > 0 THEN pnl END) as avg_profit,
                AVG(CASE WHEN pnl <= 0 THEN ABS(pnl) END) as avg_loss,
                
                -- 위험 지표
                CASE 
                    WHEN AVG(CASE WHEN pnl <= 0 THEN ABS(pnl) END) != 0 
                    THEN ROUND(AVG(CASE WHEN pnl > 0 THEN pnl END) / AVG(CASE WHEN pnl <= 0 THEN ABS(pnl) END), 2)
                    ELSE 0 
                END as profit_factor,
                
                -- 일별 변동성
                (SELECT AVG(daily_pnl) FROM daily_stats) as avg_daily_pnl,
                (SELECT 
                    CASE 
                        WHEN COUNT(*) > 1 
                        THEN SQRT(SUM((daily_pnl - avg_daily_pnl) * (daily_pnl - avg_daily_pnl)) / (COUNT(*) - 1))
                        ELSE 0 
                    END
                FROM daily_stats, (SELECT AVG(daily_pnl) as avg_daily_pnl FROM daily_stats)
                ) as daily_volatility,
                
                -- 샤프 비율 (단순화된 버전)
                CASE 
                    WHEN (SELECT 
                        CASE 
                            WHEN COUNT(*) > 1 
                            THEN SQRT(SUM((daily_pnl - avg_daily_pnl) * (daily_pnl - avg_daily_pnl)) / (COUNT(*) - 1))
                            ELSE 0 
                        END
                    FROM daily_stats, (SELECT AVG(daily_pnl) as avg_daily_pnl FROM daily_stats)
                    ) != 0
                    THEN ROUND((SELECT AVG(daily_pnl) FROM daily_stats) / 
                        (SELECT 
                            CASE 
                                WHEN COUNT(*) > 1 
                                THEN SQRT(SUM((daily_pnl - avg_daily_pnl) * (daily_pnl - avg_daily_pnl)) / (COUNT(*) - 1))
                                ELSE 0 
                            END
                        FROM daily_stats, (SELECT AVG(daily_pnl) as avg_daily_pnl FROM daily_stats)
                        ), 2)
                    ELSE 0
                END as sharpe_ratio
                
            FROM position_stats
        `;
        
        return await this.get(sql, [userId]);
    }

    // 심볼별 상세 성과 분석
    async getSymbolPerformanceDetailed(userId, days = 30) {
        const sql = `
            WITH symbol_stats AS (
                SELECT 
                    symbol,
                    COUNT(*) as total_trades,
                    SUM(pnl) as total_pnl,
                    AVG(pnl) as avg_pnl,
                    SUM(CASE WHEN pnl > 0 THEN 1 ELSE 0 END) as wins,
                    SUM(CASE WHEN pnl <= 0 THEN 1 ELSE 0 END) as losses,
                    MAX(pnl) as best_trade,
                    MIN(pnl) as worst_trade,
                    AVG(CASE WHEN pnl > 0 THEN pnl END) as avg_win,
                    AVG(CASE WHEN pnl <= 0 THEN ABS(pnl) END) as avg_loss,
                    SUM(ABS(pnl)) as total_volume
                FROM futures_position_history 
                WHERE user_id = ? 
                    AND c_time >= (strftime('%s', 'now', '-${days} days') * 1000)
                GROUP BY symbol
            )
            SELECT 
                symbol,
                total_trades,
                ROUND(total_pnl, 2) as total_pnl,
                ROUND(avg_pnl, 2) as avg_pnl,
                wins,
                losses,
                ROUND(wins * 100.0 / total_trades, 2) as win_rate,
                ROUND(best_trade, 2) as best_trade,
                ROUND(worst_trade, 2) as worst_trade,
                ROUND(avg_win, 2) as avg_win,
                ROUND(avg_loss, 2) as avg_loss,
                CASE 
                    WHEN avg_loss != 0 
                    THEN ROUND(avg_win / avg_loss, 2)
                    ELSE 0 
                END as profit_factor,
                ROUND(total_volume, 2) as total_volume,
                ROUND(total_pnl / total_volume * 100, 2) as roi_percent
            FROM symbol_stats
            ORDER BY total_pnl DESC
        `;
        
        return await this.all(sql, [userId]);
    }

    // 연속 손익 분석 (연승/연패 기록) - 선택한 기간 내에서만 계산
    async getStreakAnalysis(userId, days = 30) {
        const sql = `
            WITH ordered_trades AS (
                SELECT 
                    CAST(pnl AS REAL) as pnl,
                    CASE WHEN CAST(pnl AS REAL) > 0 THEN 1 ELSE 0 END as is_win,
                    c_time
                FROM futures_position_history 
                WHERE user_id = ? 
                    AND c_time >= (strftime('%s', 'now', '-${days} days') * 1000)
                    AND pnl IS NOT NULL
                    AND pnl != ''
                ORDER BY c_time ASC
            ),
            numbered_trades AS (
                SELECT 
                    pnl,
                    is_win,
                    c_time,
                    ROW_NUMBER() OVER (ORDER BY c_time) as rn
                FROM ordered_trades
            ),
            streak_groups AS (
                SELECT 
                    pnl,
                    is_win,
                    c_time,
                    rn,
                    rn - ROW_NUMBER() OVER (PARTITION BY is_win ORDER BY c_time) as group_id
                FROM numbered_trades
            ),
            streaks AS (
                SELECT 
                    is_win,
                    COUNT(*) as streak_length,
                    SUM(pnl) as streak_pnl,
                    MIN(c_time) as streak_start,
                    MAX(c_time) as streak_end,
                    MIN(rn) as first_rn,
                    MAX(rn) as last_rn
                FROM streak_groups
                GROUP BY is_win, group_id
                ORDER BY streak_start
            ),
            period_streaks AS (
                SELECT 
                    -- 선택 기간 내 최대 연속승
                    MAX(CASE WHEN is_win = 1 THEN streak_length ELSE 0 END) as max_win_streak,
                    -- 선택 기간 내 최대 연속패  
                    MAX(CASE WHEN is_win = 0 THEN streak_length ELSE 0 END) as max_loss_streak,
                    -- 선택 기간 마지막 거래의 연속 상태 계산
                    (
                        SELECT 
                            CASE 
                                WHEN (SELECT is_win FROM numbered_trades ORDER BY c_time DESC LIMIT 1) = 1 
                                THEN (
                                    SELECT streak_length 
                                    FROM streaks 
                                    WHERE is_win = 1 
                                      AND last_rn = (SELECT MAX(rn) FROM numbered_trades WHERE is_win = 1)
                                    LIMIT 1
                                )
                                ELSE 0 
                            END
                    ) as current_win_streak,
                    (
                        SELECT 
                            CASE 
                                WHEN (SELECT is_win FROM numbered_trades ORDER BY c_time DESC LIMIT 1) = 0 
                                THEN (
                                    SELECT streak_length 
                                    FROM streaks 
                                    WHERE is_win = 0 
                                      AND last_rn = (SELECT MAX(rn) FROM numbered_trades WHERE is_win = 0)
                                    LIMIT 1
                                )
                                ELSE 0 
                            END
                    ) as current_loss_streak,
                    (SELECT COUNT(*) FROM numbered_trades) as total_trades
                FROM streaks
            )
            SELECT 
                COALESCE(max_win_streak, 0) as max_win_streak,
                COALESCE(max_loss_streak, 0) as max_loss_streak,
                COALESCE(current_win_streak, 0) as current_win_streak,
                COALESCE(current_loss_streak, 0) as current_loss_streak,
                COALESCE(total_trades, 0) as total_trades
            FROM period_streaks
        `;
        
        return await this.all(sql, [userId]);
    }

    // === 사용자 관리 메서드 ===
    
    // 사용자 생성
    async createUser(email, passwordHash, username = null) {
        const sql = `
            INSERT INTO users (email, password_hash, username)
            VALUES (?, ?, ?)
        `;
        
        const result = await this.run(sql, [email, passwordHash, username]);
        return result.lastID;
    }
    
    // 이메일로 사용자 조회
    async getUserByEmail(email) {
        const sql = `
            SELECT * FROM users 
            WHERE email = ? AND is_active = 1
        `;
        
        return await this.get(sql, [email]);
    }
    
    // ID로 사용자 조회
    async getUserById(userId) {
        const sql = `
            SELECT id, email, username, created_at, updated_at, is_active
            FROM users 
            WHERE id = ? AND is_active = 1
        `;
        
        return await this.get(sql, [userId]);
    }
    
    // 사용자 정보 업데이트
    async updateUser(userId, updates) {
        const fields = [];
        const values = [];
        
        if (updates.username !== undefined) {
            fields.push('username = ?');
            values.push(updates.username);
        }
        
        if (updates.password_hash !== undefined) {
            fields.push('password_hash = ?');
            values.push(updates.password_hash);
        }
        
        if (fields.length === 0) return false;
        
        fields.push('updated_at = CURRENT_TIMESTAMP');
        values.push(userId);
        
        const sql = `
            UPDATE users 
            SET ${fields.join(', ')}
            WHERE id = ?
        `;
        
        const result = await this.run(sql, values);
        return result.changes > 0;
    }

    // === 매매일지 관련 메서드 ===
    
    // 매매일지 저장/업데이트
    async saveTradingDiary(userId, tradeDate, title, content, mood, marketAnalysis, lessonsLearned) {
        const sql = `
            INSERT OR REPLACE INTO trading_diary 
            (user_id, trade_date, title, content, mood, market_analysis, lessons_learned, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
        `;
        
        const result = await this.run(sql, [userId, tradeDate, title, content, mood, marketAnalysis, lessonsLearned]);
        return result.lastID;
    }

    // 매매일지 조회
    async getTradingDiary(userId, tradeDate) {
        const sql = `
            SELECT * FROM trading_diary 
            WHERE user_id = ? AND trade_date = ?
        `;
        
        return await this.get(sql, [userId, tradeDate]);
    }

    // 월별 매매일지 목록 조회
    async getTradingDiariesByMonth(userId, year, month) {
        const sql = `
            SELECT trade_date, title, mood 
            FROM trading_diary 
            WHERE user_id = ? 
                AND strftime('%Y', trade_date) = ? 
                AND strftime('%m', trade_date) = ?
            ORDER BY trade_date DESC
        `;
        
        return await this.all(sql, [userId, year.toString(), month.toString().padStart(2, '0')]);
    }

    // 매매일지 삭제
    async deleteTradingDiary(userId, tradeDate) {
        const sql = `
            DELETE FROM trading_diary 
            WHERE user_id = ? AND trade_date = ?
        `;
        
        const result = await this.run(sql, [userId, tradeDate]);
        return result.changes > 0;
    }

    // 날짜별 PnL 요약 조회 (캘린더용)
    async getDailyPnLSummary(userId, year, month) {
        const sql = `
            SELECT 
                date(datetime(c_time / 1000, 'unixepoch', 'localtime')) as trade_date,
                COUNT(*) as trade_count,
                ROUND(SUM(CAST(pnl AS REAL)), 2) as daily_pnl,
                COUNT(CASE WHEN CAST(pnl AS REAL) > 0 THEN 1 END) as winning_trades,
                COUNT(CASE WHEN CAST(pnl AS REAL) <= 0 THEN 1 END) as losing_trades
            FROM futures_position_history 
            WHERE user_id = ? 
                AND strftime('%Y', datetime(c_time / 1000, 'unixepoch', 'localtime')) = ?
                AND strftime('%m', datetime(c_time / 1000, 'unixepoch', 'localtime')) = ?
                AND pnl IS NOT NULL 
                AND pnl != ''
            GROUP BY date(datetime(c_time / 1000, 'unixepoch', 'localtime'))
            ORDER BY trade_date
        `;
        
        return await this.all(sql, [userId, year.toString(), month.toString().padStart(2, '0')]);
    }
}

module.exports = DatabaseService;