/**
 * 공통 헤더 컴포넌트
 * 모든 페이지에서 사용할 통일된 네비게이션 헤더
 */

class CommonHeader {
    constructor(options = {}) {
        this.currentPage = options.currentPage || 'analysis';
        this.title = options.title || 'Bitget 거래 분석';
        this.icon = options.icon || 'fas fa-chart-line';
        this.showPeriodSelector = options.showPeriodSelector !== false;
        this.showConnectionStatus = options.showConnectionStatus !== false;
        this.init();
    }

    init() {
        this.createHeader();
        this.bindEvents();
        if (this.showConnectionStatus) {
            this.checkConnectionStatus();
        }
    }

    createHeader() {
        const headerHTML = `
            <div class="unified-header" data-theme="${this.getPageTheme()}">
                <!-- 메인 네비게이션 -->
                <div class="main-nav">
                    <div class="logo-section">
                        <i class="${this.icon}"></i>
                        <h1>${this.title}</h1>
                    </div>
                    
                    <nav class="nav-menu">
                        <a href="/analysis.html" class="nav-item ${this.currentPage === 'analysis' ? 'active' : ''}" data-page="analysis">
                            <i class="fas fa-chart-line"></i>
                            <span>거래분석</span>
                        </a>
                        <a href="/advanced-analysis.html" class="nav-item ${this.currentPage === 'advanced' ? 'active' : ''}" data-page="advanced">
                            <i class="fas fa-chart-area"></i>
                            <span>고급분석</span>
                        </a>
                        <a href="/calendar.html" class="nav-item ${this.currentPage === 'calendar' ? 'active' : ''}" data-page="calendar">
                            <i class="fas fa-calendar-alt"></i>
                            <span>거래캘린더</span>
                        </a>
                    </nav>
                </div>

                <!-- 컨트롤 섹션 -->
                <div class="header-controls">
                    ${this.showPeriodSelector ? this.createPeriodSelector() : ''}
                    ${this.showConnectionStatus ? this.createConnectionStatus() : ''}
                    ${this.createActionButtons()}
                </div>
            </div>
        `;

        // 기존 헤더를 교체하거나 페이지 상단에 삽입
        const existingHeader = document.querySelector('.header, .unified-header');
        if (existingHeader) {
            existingHeader.outerHTML = headerHTML;
        } else {
            document.body.insertAdjacentHTML('afterbegin', headerHTML);
        }

        this.addStyles();
    }

    getPageTheme() {
        // 페이지별 테마 감지
        const bodyBg = window.getComputedStyle(document.body).backgroundColor;
        const bodyColor = window.getComputedStyle(document.body).color;
        
        // RGB 값을 파싱해서 밝기 계산
        const rgb = bodyBg.match(/\d+/g);
        if (rgb) {
            const brightness = (parseInt(rgb[0]) * 299 + parseInt(rgb[1]) * 587 + parseInt(rgb[2]) * 114) / 1000;
            if (brightness < 128) {
                return 'dark'; // 어두운 배경
            } else if (brightness > 240) {
                return 'light'; // 밝은 배경
            } else {
                return 'neutral'; // 중간 톤
            }
        }
        
        // 페이지별 기본값
        switch(this.currentPage) {
            case 'advanced': return 'dark';
            case 'analysis': return 'light';
            case 'calendar': return 'neutral';
            default: return 'light';
        }
    }

    createPeriodSelector() {
        return `
            <div class="period-selector">
                <label class="period-label">기간:</label>
                <div class="period-buttons">
                    <button class="period-btn" data-days="7">7일</button>
                    <button class="period-btn" data-days="30">30일</button>
                    <button class="period-btn active" data-days="90">90일</button>
                    <button class="period-btn" data-days="180">180일</button>
                </div>
            </div>
        `;
    }

    createConnectionStatus() {
        return `
            <div class="connection-status status-checking" id="connectionStatus">
                <div class="status-indicator">
                    <span class="status-dot"></span>
                    <span class="status-text" id="statusText">연결 상태 확인 중...</span>
                </div>
            </div>
        `;
    }

    createActionButtons() {
        return `
            <div class="action-buttons">
                <button class="action-btn sync-btn" id="syncBtn" title="데이터 동기화">
                    <i class="fas fa-sync-alt"></i>
                    <span>동기화</span>
                </button>
                <a href="/config.html" class="action-btn config-btn" title="API 설정">
                    <i class="fas fa-cog"></i>
                    <span>설정</span>
                </a>
            </div>
        `;
    }

    bindEvents() {
        // 기간 선택 버튼 이벤트
        if (this.showPeriodSelector) {
            document.querySelectorAll('.period-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    document.querySelectorAll('.period-btn').forEach(b => b.classList.remove('active'));
                    e.target.classList.add('active');
                    
                    const days = parseInt(e.target.dataset.days);
                    this.onPeriodChange(days);
                });
            });
        }

        // 동기화 버튼 이벤트
        const syncBtn = document.getElementById('syncBtn');
        if (syncBtn) {
            syncBtn.addEventListener('click', () => this.handleSync());
        }

        // 네비게이션 아이템 활성화
        document.querySelectorAll('.nav-item').forEach(item => {
            item.addEventListener('click', (e) => {
                // 기본 동작 방지하지 않음 (페이지 이동 허용)
                document.querySelectorAll('.nav-item').forEach(i => i.classList.remove('active'));
                e.currentTarget.classList.add('active');
            });
        });
    }

    addStyles() {
        if (document.getElementById('common-header-styles')) return;

        const styles = `
            <style id="common-header-styles">
                /* Light Theme - 밝은 배경 (analysis.html) */
                .unified-header[data-theme="light"] {
                    background: linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%);
                    color: #1e293b;
                    border-bottom: 1px solid #e2e8f0;
                    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
                }

                /* Dark Theme - 어두운 배경 (advanced-analysis.html) */
                .unified-header[data-theme="dark"] {
                    background: linear-gradient(135deg, #1a1a1a 0%, #2d2d2d 100%);
                    color: white;
                    border-bottom: 1px solid #333333;
                    box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
                }

                /* Neutral Theme - 중간 톤 (calendar.html) */
                .unified-header[data-theme="neutral"] {
                    background: linear-gradient(135deg, #ffffff 0%, #f1f5f9 100%);
                    color: #0f172a;
                    border-bottom: 1px solid #e2e8f0;
                    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
                }

                .unified-header {
                    padding: 16px 24px;
                    position: sticky;
                    top: 0;
                    z-index: 1000;
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    flex-wrap: wrap;
                    gap: 16px;
                    min-height: 70px;
                }

                .main-nav {
                    display: flex;
                    align-items: center;
                    gap: 32px;
                    flex: 1;
                }

                .logo-section {
                    display: flex;
                    align-items: center;
                    gap: 12px;
                    min-width: 200px;
                }

                .logo-section i {
                    font-size: 24px;
                }

                .logo-section h1 {
                    font-size: 20px;
                    font-weight: 700;
                    margin: 0;
                }

                /* Light Theme 로고 */
                .unified-header[data-theme="light"] .logo-section i,
                .unified-header[data-theme="light"] .logo-section h1 {
                    color: #3b82f6;
                }

                /* Dark Theme 로고 */
                .unified-header[data-theme="dark"] .logo-section i,
                .unified-header[data-theme="dark"] .logo-section h1 {
                    color: #60a5fa;
                }

                /* Neutral Theme 로고 */
                .unified-header[data-theme="neutral"] .logo-section i,
                .unified-header[data-theme="neutral"] .logo-section h1 {
                    color: #1e40af;
                }

                .nav-menu {
                    display: flex;
                    gap: 8px;
                }

                .nav-item {
                    display: flex;
                    align-items: center;
                    gap: 8px;
                    padding: 10px 16px;
                    border-radius: 8px;
                    text-decoration: none;
                    font-weight: 500;
                    font-size: 14px;
                    transition: all 0.3s ease;
                    border: 1px solid transparent;
                }

                /* Light Theme 네비게이션 */
                .unified-header[data-theme="light"] .nav-item {
                    background: rgba(59, 130, 246, 0.05);
                    color: #64748b;
                }

                .unified-header[data-theme="light"] .nav-item:hover {
                    background: rgba(59, 130, 246, 0.1);
                    color: #1e293b;
                    text-decoration: none;
                    transform: translateY(-1px);
                }

                .unified-header[data-theme="light"] .nav-item.active {
                    background: #3b82f6;
                    color: white;
                    border-color: #2563eb;
                    box-shadow: 0 2px 8px rgba(59, 130, 246, 0.3);
                }

                /* Dark Theme 네비게이션 */
                .unified-header[data-theme="dark"] .nav-item {
                    background: rgba(96, 165, 250, 0.1);
                    color: rgba(255, 255, 255, 0.7);
                }

                .unified-header[data-theme="dark"] .nav-item:hover {
                    background: rgba(96, 165, 250, 0.2);
                    color: #ffffff;
                    text-decoration: none;
                    transform: translateY(-1px);
                }

                .unified-header[data-theme="dark"] .nav-item.active {
                    background: #60a5fa;
                    color: #000000;
                    border-color: #3b82f6;
                    box-shadow: 0 2px 8px rgba(96, 165, 250, 0.3);
                }

                /* Neutral Theme 네비게이션 */
                .unified-header[data-theme="neutral"] .nav-item {
                    background: rgba(30, 64, 175, 0.05);
                    color: #64748b;
                }

                .unified-header[data-theme="neutral"] .nav-item:hover {
                    background: rgba(30, 64, 175, 0.1);
                    color: #0f172a;
                    text-decoration: none;
                    transform: translateY(-1px);
                }

                .unified-header[data-theme="neutral"] .nav-item.active {
                    background: #1e40af;
                    color: white;
                    border-color: #1d4ed8;
                    box-shadow: 0 2px 8px rgba(30, 64, 175, 0.3);
                }

                .nav-item i {
                    font-size: 16px;
                }

                .header-controls {
                    display: flex;
                    align-items: center;
                    gap: 20px;
                    flex-wrap: wrap;
                }

                .period-selector {
                    display: flex;
                    align-items: center;
                    gap: 12px;
                    padding: 8px 16px;
                    border-radius: 8px;
                    border: 1px solid;
                }

                /* Light Theme 기간 선택기 */
                .unified-header[data-theme="light"] .period-selector {
                    background: rgba(59, 130, 246, 0.05);
                    border-color: rgba(59, 130, 246, 0.2);
                }

                .unified-header[data-theme="light"] .period-label {
                    color: #64748b;
                }

                .unified-header[data-theme="light"] .period-btn {
                    background: rgba(59, 130, 246, 0.1);
                    color: #475569;
                    border-color: rgba(59, 130, 246, 0.2);
                }

                .unified-header[data-theme="light"] .period-btn:hover {
                    background: rgba(59, 130, 246, 0.15);
                    color: #1e293b;
                }

                .unified-header[data-theme="light"] .period-btn.active {
                    background: #3b82f6;
                    color: white;
                    border-color: #2563eb;
                    box-shadow: 0 1px 4px rgba(59, 130, 246, 0.3);
                }

                /* Dark Theme 기간 선택기 */
                .unified-header[data-theme="dark"] .period-selector {
                    background: rgba(96, 165, 250, 0.1);
                    border-color: rgba(96, 165, 250, 0.2);
                }

                .unified-header[data-theme="dark"] .period-label {
                    color: rgba(255, 255, 255, 0.8);
                }

                .unified-header[data-theme="dark"] .period-btn {
                    background: rgba(96, 165, 250, 0.1);
                    color: rgba(255, 255, 255, 0.7);
                    border-color: rgba(96, 165, 250, 0.2);
                }

                .unified-header[data-theme="dark"] .period-btn:hover {
                    background: rgba(96, 165, 250, 0.2);
                    color: #ffffff;
                }

                .unified-header[data-theme="dark"] .period-btn.active {
                    background: #60a5fa;
                    color: #000000;
                    border-color: #3b82f6;
                    box-shadow: 0 1px 4px rgba(96, 165, 250, 0.3);
                }

                /* Neutral Theme 기간 선택기 */
                .unified-header[data-theme="neutral"] .period-selector {
                    background: rgba(30, 64, 175, 0.05);
                    border-color: rgba(30, 64, 175, 0.2);
                }

                .unified-header[data-theme="neutral"] .period-label {
                    color: #64748b;
                }

                .unified-header[data-theme="neutral"] .period-btn {
                    background: rgba(30, 64, 175, 0.1);
                    color: #475569;
                    border-color: rgba(30, 64, 175, 0.2);
                }

                .unified-header[data-theme="neutral"] .period-btn:hover {
                    background: rgba(30, 64, 175, 0.15);
                    color: #0f172a;
                }

                .unified-header[data-theme="neutral"] .period-btn.active {
                    background: #1e40af;
                    color: white;
                    border-color: #1d4ed8;
                    box-shadow: 0 1px 4px rgba(30, 64, 175, 0.3);
                }

                .period-label {
                    font-size: 14px;
                    font-weight: 500;
                    margin: 0;
                }

                .period-buttons {
                    display: flex;
                    gap: 4px;
                }

                .period-btn {
                    padding: 6px 12px;
                    border: 1px solid;
                    border-radius: 6px;
                    font-size: 12px;
                    font-weight: 500;
                    cursor: pointer;
                    transition: all 0.2s ease;
                }

                .connection-status {
                    display: flex;
                    align-items: center;
                    gap: 8px;
                    padding: 8px 12px;
                    border-radius: 6px;
                    font-size: 12px;
                    font-weight: 500;
                    min-width: 120px;
                }

                .status-indicator {
                    display: flex;
                    align-items: center;
                    gap: 6px;
                }

                .status-dot {
                    width: 8px;
                    height: 8px;
                    border-radius: 50%;
                    display: inline-block;
                }

                .status-connected {
                    background: rgba(34, 197, 94, 0.2);
                    color: #22c55e;
                    border: 1px solid rgba(34, 197, 94, 0.3);
                }

                .status-connected .status-dot {
                    background: #22c55e;
                    animation: pulse 2s infinite;
                }

                .status-disconnected {
                    background: rgba(239, 68, 68, 0.2);
                    color: #ef4444;
                    border: 1px solid rgba(239, 68, 68, 0.3);
                }

                .status-disconnected .status-dot {
                    background: #ef4444;
                }

                .status-checking {
                    background: rgba(251, 191, 36, 0.2);
                    color: #fbbf24;
                    border: 1px solid rgba(251, 191, 36, 0.3);
                }

                .status-checking .status-dot {
                    background: #fbbf24;
                    animation: pulse 1.5s infinite;
                }

                .action-buttons {
                    display: flex;
                    gap: 8px;
                }

                .action-btn {
                    display: flex;
                    align-items: center;
                    gap: 6px;
                    padding: 8px 12px;
                    border: 1px solid;
                    border-radius: 6px;
                    font-size: 12px;
                    font-weight: 500;
                    text-decoration: none;
                    cursor: pointer;
                    transition: all 0.2s ease;
                }

                /* Light Theme 액션 버튼 */
                .unified-header[data-theme="light"] .action-btn {
                    background: rgba(59, 130, 246, 0.1);
                    color: #475569;
                    border-color: rgba(59, 130, 246, 0.2);
                }

                .unified-header[data-theme="light"] .action-btn:hover {
                    background: rgba(59, 130, 246, 0.15);
                    color: #1e293b;
                    text-decoration: none;
                    transform: translateY(-1px);
                }

                /* Dark Theme 액션 버튼 */
                .unified-header[data-theme="dark"] .action-btn {
                    background: rgba(96, 165, 250, 0.15);
                    color: rgba(255, 255, 255, 0.8);
                    border-color: rgba(96, 165, 250, 0.2);
                }

                .unified-header[data-theme="dark"] .action-btn:hover {
                    background: rgba(96, 165, 250, 0.25);
                    color: #ffffff;
                    text-decoration: none;
                    transform: translateY(-1px);
                }

                /* Neutral Theme 액션 버튼 */
                .unified-header[data-theme="neutral"] .action-btn {
                    background: rgba(30, 64, 175, 0.1);
                    color: #475569;
                    border-color: rgba(30, 64, 175, 0.2);
                }

                .unified-header[data-theme="neutral"] .action-btn:hover {
                    background: rgba(30, 64, 175, 0.15);
                    color: #0f172a;
                    text-decoration: none;
                    transform: translateY(-1px);
                }

                .sync-btn.syncing {
                    pointer-events: none;
                    opacity: 0.7;
                }

                .sync-btn.syncing i {
                    animation: spin 1s linear infinite;
                }

                @keyframes pulse {
                    0%, 100% { opacity: 1; }
                    50% { opacity: 0.5; }
                }

                @keyframes spin {
                    0% { transform: rotate(0deg); }
                    100% { transform: rotate(360deg); }
                }

                /* 반응형 디자인 */
                @media (max-width: 768px) {
                    .unified-header {
                        flex-direction: column;
                        align-items: stretch;
                        padding: 12px 16px;
                    }

                    .main-nav {
                        flex-direction: column;
                        gap: 16px;
                        align-items: stretch;
                    }

                    .nav-menu {
                        justify-content: center;
                        flex-wrap: wrap;
                    }

                    .header-controls {
                        justify-content: center;
                        flex-wrap: wrap;
                    }

                    .period-selector {
                        flex-direction: column;
                        gap: 8px;
                        text-align: center;
                    }

                    .logo-section {
                        justify-content: center;
                        min-width: auto;
                    }

                    /* 모바일에서 테마별 조정 */
                    .unified-header[data-theme="light"] {
                        box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05);
                    }

                    .unified-header[data-theme="dark"] {
                        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.5);
                    }

                    .unified-header[data-theme="neutral"] {
                        box-shadow: 0 2px 4px rgba(0, 0, 0, 0.08);
                    }
                }

                @media (max-width: 480px) {
                    .nav-item span,
                    .action-btn span {
                        display: none;
                    }

                    .nav-item,
                    .action-btn {
                        padding: 10px;
                        min-width: 40px;
                        justify-content: center;
                    }

                    .period-buttons {
                        display: grid;
                        grid-template-columns: 1fr 1fr;
                        gap: 4px;
                        width: 100%;
                    }
                }
            </style>
        `;

        document.head.insertAdjacentHTML('beforeend', styles);
    }

    // 기간 변경 콜백 (각 페이지에서 오버라이드)
    onPeriodChange(days) {
        if (window.updateDashboard) {
            window.updateDashboard(days);
        }
        console.log('Period changed to:', days);
    }

    // 동기화 처리
    async handleSync() {
        const syncBtn = document.getElementById('syncBtn');
        const syncIcon = syncBtn.querySelector('i');
        
        syncBtn.classList.add('syncing');
        syncIcon.classList.add('fa-spin');
        
        try {
            const response = await fetch('/api/sync', { method: 'POST' });
            const result = await response.json();
            
            if (result.success) {
                this.showNotification('동기화가 완료되었습니다', 'success');
                // 페이지 새로고침 또는 데이터 업데이트
                if (window.loadDashboardData) {
                    window.loadDashboardData();
                }
            } else {
                this.showNotification('동기화 실패: ' + result.message, 'error');
            }
        } catch (error) {
            this.showNotification('동기화 중 오류가 발생했습니다', 'error');
            console.error('Sync error:', error);
        } finally {
            syncBtn.classList.remove('syncing');
            syncIcon.classList.remove('fa-spin');
        }
    }

    // 연결 상태 확인
    async checkConnectionStatus() {
        const statusElement = document.getElementById('connectionStatus');
        const statusText = document.getElementById('statusText');
        
        try {
            const response = await fetch('/api/connection-status');
            const result = await response.json();
            
            if (result.success && result.connected) {
                statusElement.className = 'connection-status status-connected';
                statusText.textContent = 'API 연결됨';
            } else {
                statusElement.className = 'connection-status status-disconnected';
                statusText.textContent = 'API 연결 안됨';
            }
        } catch (error) {
            statusElement.className = 'connection-status status-disconnected';
            statusText.textContent = '연결 확인 실패';
        }
    }

    // 알림 표시
    showNotification(message, type = 'info') {
        // 기존 알림 제거
        const existing = document.querySelector('.notification');
        if (existing) existing.remove();

        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.innerHTML = `
            <div class="notification-content">
                <i class="fas ${type === 'success' ? 'fa-check-circle' : type === 'error' ? 'fa-exclamation-circle' : 'fa-info-circle'}"></i>
                <span>${message}</span>
            </div>
        `;

        // 알림 스타일
        notification.style.cssText = `
            position: fixed;
            top: 100px;
            right: 24px;
            background: ${type === 'success' ? '#22c55e' : type === 'error' ? '#ef4444' : '#3b82f6'};
            color: white;
            padding: 12px 16px;
            border-radius: 8px;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
            z-index: 10000;
            animation: slideIn 0.3s ease;
        `;

        document.body.appendChild(notification);

        // 3초 후 자동 제거
        setTimeout(() => {
            notification.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => notification.remove(), 300);
        }, 3000);
    }
}

// 전역에서 사용할 수 있도록 export
window.CommonHeader = CommonHeader;