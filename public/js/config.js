// Configuration settings for the application
window.CONFIG = {
    // API Configuration
    API_BASE_URL: '/api',
    
    // Application Settings
    APP_NAME: 'Bitget Trading Analytics',
    APP_VERSION: '1.0.0',
    
    // Development flags
    DEBUG_MODE: window.location.hostname === 'localhost',
    
    // URLs
    URLS: {
        DASHBOARD: '/analysis.html',
        ADVANCED: '/advanced-analysis.html',
        CALENDAR: '/calendar.html'
    }
};

// Initialize configuration from server if available
window.initializeConfig = async function() {
    try {
        // Try to fetch configuration from server
        const response = await fetch('/api/config');
        if (response.ok) {
            const serverConfig = await response.json();
            console.log('✅ Configuration loaded from server');
        }
    } catch (error) {
        console.warn('⚠️ Could not load server configuration:', error.message);
    }
};

// Console log configuration in debug mode
if (window.CONFIG.DEBUG_MODE) {
    console.log('🔧 Debug Mode Enabled');
    console.log('📋 Configuration:', window.CONFIG);
}