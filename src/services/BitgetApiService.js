const axios = require('axios');
const crypto = require('crypto');
const { API_LIMITS, TIME_CONSTANTS, BITGET_ENDPOINTS, PRODUCT_TYPES, ERROR_MESSAGES } = require('../config/constants');
const ErrorHandler = require('../utils/errorHandler');
const Logger = require('../utils/logger');

class BitgetApiService {
    constructor(apiKey, secretKey, passphrase, isTestnet = false) {
        this.apiKey = apiKey;
        this.secretKey = secretKey;
        this.passphrase = passphrase;
        this.baseURL = isTestnet 
            ? 'https://api.bitget.com' 
            : 'https://api.bitget.com';
        
        this.axiosInstance = axios.create({
            baseURL: this.baseURL,
            timeout: API_LIMITS.REQUEST_TIMEOUT
        });
    }

    // API 서명 생성
    generateSignature(timestamp, method, requestPath, body = '') {
        const message = timestamp + method.toUpperCase() + requestPath + body;
        return crypto
            .createHmac('sha256', this.secretKey)
            .update(message)
            .digest('base64');
    }

    // API 요청 헤더 생성
    getHeaders(method, requestPath, body = '') {
        const timestamp = Date.now().toString();
        const signature = this.generateSignature(timestamp, method, requestPath, body);
        
        return {
            'ACCESS-KEY': this.apiKey,
            'ACCESS-SIGN': signature,
            'ACCESS-TIMESTAMP': timestamp,
            'ACCESS-PASSPHRASE': this.passphrase,
            'Content-Type': 'application/json',
            'locale': 'en-US'
        };
    }

    /**
     * Make authenticated API request to Bitget
     * @param {string} method - HTTP method (GET, POST, etc.)
     * @param {string} endpoint - API endpoint
     * @param {Object} params - Request parameters
     * @returns {Promise<*>} API response data
     * @throws {Error} Request error
     */
    async makeRequest(method, endpoint, params = {}) {
        const startTime = Date.now();
        
        try {
            const requestPath = endpoint + (Object.keys(params).length ? '?' + new URLSearchParams(params).toString() : '');
            const body = method === 'POST' ? JSON.stringify(params) : '';
            const headers = this.getHeaders(method, requestPath, body);

            Logger.debug('Bitget API 요청', {
                method,
                endpoint,
                paramsCount: Object.keys(params).length
            });

            const config = {
                method: method.toLowerCase(),
                url: requestPath,
                headers: headers
            };

            if (method === 'POST' && body) {
                config.data = body;
            }

            const response = await this.axiosInstance(config);
            const duration = Date.now() - startTime;
            
            Logger.debug('Bitget API 응답', {
                status: response.status,
                code: response.data?.code,
                duration: `${duration}ms`
            });
            
            if (response.data.code !== '00000') {
                const error = new Error(`Bitget API Error: ${response.data.msg || 'Unknown error'}`);
                error.code = response.data.code;
                error.response = response;
                throw error;
            }

            // Log performance for slow requests
            ErrorHandler.logPerformance('Bitget API Request', duration, { endpoint, method });

            return response.data.data;
        } catch (error) {
            const duration = Date.now() - startTime;
            
            Logger.error('Bitget API 요청 실패', error, {
                method,
                endpoint,
                duration: `${duration}ms`,
                status: error.response?.status,
                errorCode: error.response?.data?.code
            });
            
            throw error;
        }
    }

    /**
     * Get spot trading history
     * @param {string} symbol - Trading symbol (optional)
     * @param {number} limit - Number of records to fetch
     * @param {number} days - Number of days to look back
     * @returns {Promise<Array>} Trading history
     */
    async getTradeHistory(symbol = '', limit = 100, days = 30) {
        const endTime = Date.now();
        const startTime = endTime - (days * TIME_CONSTANTS.ONE_DAY);
        
        const params = { 
            limit: Math.min(limit, API_LIMITS.TRADE_HISTORY_MAX),
            startTime: startTime.toString(),
            endTime: endTime.toString()
        };
        if (symbol) params.symbol = symbol;
        
        return await this.makeRequest('GET', BITGET_ENDPOINTS.SPOT_FILLS, params);
    }

    // 주문 내역 조회 (v2 API)
    async getOrderHistory(symbol = '', limit = 100) {
        const params = { limit: Math.min(limit, 100) };
        if (symbol) params.symbol = symbol;
        
        return await this.makeRequest('GET', '/api/v2/spot/trade/orderCurrent', params);
    }

    // 계정 자산 조회 (v2 API) - 전체 계정 잔고 조회로 변경
    async getAccountAssets() {
        return await this.makeRequest('GET', '/api/v2/account/all-account-balance');
    }

    // 계정 변동 내역 조회 (v2 API)
    async getAccountBills(coinId = '', groupType = '', bizType = '', limit = 100) {
        const params = { limit: Math.min(limit, 100) };
        if (coinId) params.coinId = coinId;
        if (groupType) params.groupType = groupType;
        if (bizType) params.bizType = bizType;
        
        return await this.makeRequest('GET', '/api/v2/spot/account/bills', params);
    }

    // 이체 기록 조회
    async getTransferRecords(coinId = '', fromType = '', limit = 100) {
        const params = { limit: Math.min(limit, 100) };
        if (coinId) params.coinId = coinId;
        if (fromType) params.fromType = fromType;
        
        return await this.makeRequest('GET', '/api/spot/v1/account/transferRecords', params);
    }

    // 선물 주문 내역 조회 (v2 API) - 집계된 주문 데이터
    async getFuturesOrderHistory(productType = 'usdt-futures', symbol = '', limit = 100, days = 90) {
        const allOrders = [];
        
        // 최근 90일간 조회 (실제 거래 시점 탐색)
        const endTime = Date.now();
        const startTime = endTime - (days * 24 * 60 * 60 * 1000);
        
        console.log(`🔍 선물 주문 내역 조회: 최근 ${days}일간, ${productType}`);
        
        const params = { 
            productType: productType,
            startTime: startTime.toString(),
            endTime: endTime.toString()
        };
        if (symbol) params.symbol = symbol;
        
        console.log(`📅 조회 파라미터:`, {
            startTime: new Date(startTime).toISOString(),
            endTime: new Date(endTime).toISOString(),
            symbol: symbol || 'ALL'
        });
        
        try {
            let endId = null;
            let previousEndId = null;
            let hasMore = true;
            
            while (hasMore) {
                if (endId) {
                    params.endId = endId;
                }
                
                const response = await this.makeRequest('GET', '/api/v2/mix/order/orders-history', params);
                if (response && response.entrustedList && response.entrustedList.length > 0) {
                    allOrders.push(...response.entrustedList);
                    console.log(`✅ ${response.entrustedList.length}개 주문 발견 (총 ${allOrders.length}개)`);
                    
                    // 다음 페이지가 있는지 확인
                    previousEndId = endId;
                    endId = response.endId;
                    
                    // 종료 조건: 더 이상 데이터가 없거나, endId가 변경되지 않음
                    hasMore = response.entrustedList.length === 100 && endId && endId !== previousEndId;
                    
                    if (endId === previousEndId) {
                        console.log(`🔚 페이지네이션 종료: endId가 변경되지 않음 (${endId})`);
                    }
                } else {
                    console.log(`ℹ️ 해당 기간에 주문 없음`);
                    hasMore = false;
                }
                
                // API 호출 간격 조절
                if (hasMore) {
                    await new Promise(resolve => setTimeout(resolve, 200));
                }
            }
        } catch (error) {
            console.error(`❌ 선물 주문 조회 오류:`, error.message);
        }
        
        return {
            entrustedList: allOrders,
            endId: null
        };
    }

    // 선물 포지션 히스토리 조회 (closed PnL) - v2 API
    async getFuturesPositionHistory(productType = 'usdt-futures', symbol = '', days = 90) {
        const allPositions = [];
        const endTime = Date.now();
        const startTime = endTime - (days * 24 * 60 * 60 * 1000);
        
        console.log(`🔍 선물 포지션 히스토리 조회: 최근 ${days}일간, ${productType}`);
        
        const params = { 
            productType: 'USDT-FUTURES',
            startTime: startTime.toString(),
            endTime: endTime.toString(),
            limit: '100'  // Maximum records per request
        };
        if (symbol) params.symbol = symbol;
        
        console.log(`📅 조회 파라미터:`, {
            startTime: new Date(startTime).toISOString(),
            endTime: new Date(endTime).toISOString(),
            symbol: symbol || 'ALL'
        });
        
        let pageCount = 0;
        
        try {
            let idLessThan = null;
            let hasMore = true;
            const maxPages = 50; // Prevent infinite loops
            
            while (hasMore && pageCount < maxPages) {
                pageCount++;
                
                if (idLessThan) {
                    params.idLessThan = idLessThan;
                } else if (params.idLessThan) {
                    delete params.idLessThan;
                }
                
                const response = await this.makeRequest('GET', '/api/v2/mix/position/history-position', params);
                if (response && response.list && response.list.length > 0) {
                    allPositions.push(...response.list);
                    console.log(`✅ ${response.list.length}개 포지션 발견 (페이지 ${pageCount}, 총 ${allPositions.length}개)`);
                    
                    // 다음 페이지 준비: 마지막 항목의 ID를 사용
                    const lastItem = response.list[response.list.length - 1];
                    const newIdLessThan = lastItem.positionId;
                    
                    // 종료 조건: 더 이상 데이터가 없거나, ID가 변경되지 않음
                    hasMore = response.list.length === 100 && newIdLessThan && newIdLessThan !== idLessThan;
                    
                    if (newIdLessThan === idLessThan) {
                        console.log(`🔚 포지션 히스토리 페이지네이션 종료: ID가 변경되지 않음 (${newIdLessThan})`);
                        hasMore = false;
                    } else {
                        idLessThan = newIdLessThan;
                    }
                } else {
                    console.log(`ℹ️ 해당 기간에 포지션 히스토리 없음`);
                    hasMore = false;
                }
                
                // API 호출 간격 조절
                if (hasMore) {
                    await new Promise(resolve => setTimeout(resolve, 200));
                }
            }
        } catch (error) {
            console.error(`❌ 선물 포지션 히스토리 조회 오류:`, error.message);
        }
        
        console.log(`🎯 포지션 히스토리 조회 완료: 총 ${allPositions.length}개 포지션, ${pageCount}개 페이지`);
        
        return {
            list: allPositions,
            totalPages: pageCount,
            totalCount: allPositions.length
        };
    }

    // 선물 거래 내역 조회 (v2 API) - 7일 단위로 분할 조회
    async getFuturesTradeHistory(productType = 'usdt-futures', symbol = '', limit = 100, days = 90) {
        const allTrades = [];
        const maxDaysPerCall = 7; // API 제한사항
        const endTime = Date.now();
        
        console.log(`🔍 선물 거래 조회 시작: ${days}일간, ${productType}`);
        
        // 7일씩 분할해서 조회
        for (let i = 0; i < days; i += maxDaysPerCall) {
            const currentEndTime = endTime - (i * 24 * 60 * 60 * 1000);
            const currentStartTime = currentEndTime - (maxDaysPerCall * 24 * 60 * 60 * 1000);
            
            const params = { 
                productType: productType,
                startTime: currentStartTime.toString(),
                endTime: currentEndTime.toString()
            };
            if (symbol) params.symbol = symbol;
            
            console.log(`📅 조회 구간 ${i+1}-${Math.min(i+maxDaysPerCall, days)}일: ${new Date(currentStartTime).toISOString().split('T')[0]} ~ ${new Date(currentEndTime).toISOString().split('T')[0]}`);
            
            try {
                const response = await this.makeRequest('GET', '/api/v2/mix/order/fill-history', params);
                if (response && response.fillList && response.fillList.length > 0) {
                    allTrades.push(...response.fillList);
                    console.log(`✅ ${response.fillList.length}개 거래 발견 (누적: ${allTrades.length}개)`);
                } else {
                    console.log(`ℹ️ 해당 구간에 거래 없음`);
                }
            } catch (error) {
                console.error(`❌ 선물 거래 조회 오류 (${i}-${i+maxDaysPerCall}일):`, error.message);
            }
            
            // API 요청 간격 조절
            await new Promise(resolve => setTimeout(resolve, 200));
        }
        
        return {
            fillList: allTrades,
            endId: null
        };
    }

    // 선물 계정 자산 조회 (v2 API)
    async getFuturesAccountAssets(productType = 'usdt-futures') {
        const params = { productType: productType };
        
        return await this.makeRequest('GET', '/api/v2/mix/account/accounts', params);
    }

    // API 연결 테스트
    async testConnection() {
        try {
            const assets = await this.getAccountAssets();
            return { success: true, message: 'API connection successful', data: assets };
        } catch (error) {
            return { success: false, message: error.message, data: null };
        }
    }

    // 현재 시장 가격 조회 (공개 API)
    async getMarketPrice(symbol) {
        try {
            const response = await axios.get(`${this.baseURL}/api/spot/v1/market/ticker?symbol=${symbol}`);
            return response.data.data;
        } catch (error) {
            console.error('Market price fetch error:', error.message);
            return null;
        }
    }

    // === 계정 분석 관련 API ===

    // 입출금 내역 조회
    async getDepositRecords(coinId = '', limit = 100, days = 30) {
        const endTime = Date.now();
        const startTime = endTime - (days * 24 * 60 * 60 * 1000);
        
        const params = { 
            limit: Math.min(limit, 1000),
            startTime: startTime.toString(),
            endTime: endTime.toString()
        };
        if (coinId) params.coinId = coinId;
        
        return await this.makeRequest('GET', '/api/v2/spot/wallet/deposit-records', params);
    }

    // 출금 내역 조회
    async getWithdrawalRecords(coinId = '', limit = 100, days = 30) {
        const endTime = Date.now();
        const startTime = endTime - (days * 24 * 60 * 60 * 1000);
        
        const params = { 
            limit: Math.min(limit, 1000),
            startTime: startTime.toString(),
            endTime: endTime.toString()
        };
        if (coinId) params.coinId = coinId;
        
        return await this.makeRequest('GET', '/api/v2/spot/wallet/withdrawal-records', params);
    }

    // 이체 기록 조회 (계정간 이체) - 기존 이체 기록 API 사용
    async getTransferHistory(coinId = '', fromType = '', toType = '', limit = 100, days = 30) {
        const endTime = Date.now();
        const startTime = endTime - (days * 24 * 60 * 60 * 1000);
        
        const params = { 
            limit: Math.min(limit, 100)
        };
        if (coinId) params.coinId = coinId;
        if (fromType) params.fromType = fromType;
        
        return await this.makeRequest('GET', '/api/spot/v1/account/transferRecords', params);
    }

    // 선물 포지션 정보 조회
    async getFuturesPositions(productType = 'usdt-futures') {
        const params = { productType };
        return await this.makeRequest('GET', '/api/v2/mix/position/all-position', params);
    }

    // 선물 계정 수익률 조회 - 계정 변동 내역에서 선물 관련 데이터 조회
    async getFuturesProfitLoss(productType = 'usdt-futures', symbol = '', limit = 100, days = 30) {
        const endTime = Date.now();
        const startTime = endTime - (days * 24 * 60 * 60 * 1000);
        
        const params = { 
            productType,
            limit: Math.min(limit, 1000),
            startTime: startTime.toString(),
            endTime: endTime.toString(),
            bizType: 'realized_pnl'  // 실현 손익만 조회
        };
        if (symbol) params.symbol = symbol;
        
        return await this.makeRequest('GET', '/api/v2/mix/account/bills', params);
    }

    // 마진 거래 기능은 일반 사용자에게 제공되지 않을 수 있어 제거
    // 대출 기록 조회 (사용 불가능한 경우 빈 배열 반환)
    async getBorrowHistory(coinId = '', limit = 100, days = 30) {
        try {
            const endTime = Date.now();
            const startTime = endTime - (days * 24 * 60 * 60 * 1000);
            
            const params = { 
                limit: Math.min(limit, 1000),
                startTime: startTime.toString(),
                endTime: endTime.toString()
            };
            if (coinId) params.coinId = coinId;
            
            return await this.makeRequest('GET', '/api/v2/margin/account/borrow-history', params);
        } catch (error) {
            console.log('마진 대출 기록 조회 불가능:', error.message);
            return [];
        }
    }

    // 상환 기록 조회 (사용 불가능한 경우 빈 배열 반환)
    async getRepayHistory(coinId = '', limit = 100, days = 30) {
        try {
            const endTime = Date.now();
            const startTime = endTime - (days * 24 * 60 * 60 * 1000);
            
            const params = { 
                limit: Math.min(limit, 1000),
                startTime: startTime.toString(),
                endTime: endTime.toString()
            };
            if (coinId) params.coinId = coinId;
            
            return await this.makeRequest('GET', '/api/v2/margin/account/repay-history', params);
        } catch (error) {
            console.log('마진 상환 기록 조회 불가능:', error.message);
            return [];
        }
    }

    // 계정 전체 자산 평가 (USD 기준) - 기존 계정 자산 조회 API 활용
    async getAccountValuation() {
        try {
            const accounts = await this.makeRequest('GET', '/api/v2/account/all-account-balance');
            
            // 각 계정별 자산을 합산하여 총 평가액 계산
            let totalBalance = 0;
            let availableBalance = 0;
            let frozenBalance = 0;
            
            if (accounts && accounts.length > 0) {
                accounts.forEach(account => {
                    if (account.assetsList) {
                        account.assetsList.forEach(asset => {
                            const available = parseFloat(asset.available || 0);
                            const frozen = parseFloat(asset.frozen || 0);
                            const locked = parseFloat(asset.lock || 0);
                            
                            // USDT 기준으로만 계산 (간단히)
                            if (asset.coinName === 'USDT' || asset.coinId === 'USDT') {
                                availableBalance += available;
                                frozenBalance += frozen + locked;
                                totalBalance += available + frozen + locked;
                            }
                        });
                    }
                });
            }
            
            return {
                totalWalletBalance: totalBalance,
                availableBalance: availableBalance,
                frozenBalance: frozenBalance
            };
        } catch (error) {
            console.error('자산 평가 계산 오류:', error.message);
            return {
                totalWalletBalance: 0,
                availableBalance: 0,
                frozenBalance: 0
            };
        }
    }

    // 전체 데이터 동기화 메서드 (DatabaseService와 연동)
    async syncAllData(userId, dbService) {
        console.log('🔄 전체 데이터 동기화 시작...');
        const results = {
            futures_trades: 0,
            positions: 0,
            account_balance: 0,
            errors: []
        };

        try {
            // 1. 선물 거래 내역 동기화
            console.log('📊 선물 거래 내역 조회 중...');
            const tradesData = await this.getFuturesTradeHistory('usdt-futures', '', 100, 30);
            if (tradesData && tradesData.fillList && tradesData.fillList.length > 0) {
                console.log(`📊 ${tradesData.fillList.length}개 선물 거래 내역 조회 완료, 데이터베이스 저장 중...`);
                await dbService.saveFuturesTrades(userId, tradesData.fillList);
                results.futures_trades = tradesData.fillList.length;
                console.log(`✅ ${results.futures_trades}개 선물 거래 내역 저장 완료`);
            } else {
                console.log('ℹ️ 선물 거래 내역 없음');
            }

            // 2. 선물 포지션 히스토리 동기화
            console.log('📈 선물 포지션 히스토리 조회 중...');
            const positionsData = await this.getFuturesPositionHistory('usdt-futures', '', 30);
            if (positionsData && positionsData.list && positionsData.list.length > 0) {
                console.log(`📈 ${positionsData.list.length}개 포지션 히스토리 조회 완료, 데이터베이스 저장 중...`);
                await dbService.saveFuturesPositionHistory(userId, positionsData.list);
                results.positions = positionsData.list.length;
                console.log(`✅ ${results.positions}개 포지션 히스토리 저장 완료`);
            } else {
                console.log('ℹ️ 포지션 히스토리 없음');
            }

            // 3. 계정 잔고 조회 및 저장
            console.log('💰 계정 잔고 조회 중...');
            const accountData = await this.getAccountAssets();
            if (accountData && accountData.length > 0) {
                console.log(`💰 계정 잔고 조회 완료, 데이터베이스 저장 중...`);
                await dbService.saveAccountBalances(userId, accountData);
                results.account_balance = accountData.length;
                console.log(`✅ ${results.account_balance}개 계정 잔고 저장 완료`);
            } else {
                console.log('ℹ️ 계정 잔고 정보 없음');
            }

        } catch (error) {
            console.error('❌ 동기화 중 오류:', error.message);
            results.errors.push(error.message);
        }

        console.log('🎯 동기화 완료:', results);
        return results;
    }
}

module.exports = BitgetApiService;