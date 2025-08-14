const crypto = require('crypto');

const ALGORITHM = 'aes-256-cbc';
const IV_LENGTH = 16;
const SALT = 'bitget-trading-salt-2025'; // 고정된 솔트

class Encryption {
    static getEncryptionKey() {
        const encryptionKey = process.env.ENCRYPTION_KEY;
        
        if (!encryptionKey) {
            throw new Error(
                '🔒 보안 오류: ENCRYPTION_KEY 환경변수가 설정되지 않았습니다. ' +
                '다음 명령어로 설정하세요: export ENCRYPTION_KEY="$(openssl rand -hex 32)"'
            );
        }
        
        if (encryptionKey.length < 32) {
            throw new Error(
                '🔒 보안 오류: ENCRYPTION_KEY는 최소 32자 이상이어야 합니다. ' +
                '다음 명령어로 새로 생성하세요: export ENCRYPTION_KEY="$(openssl rand -hex 32)"'
            );
        }
        
        return encryptionKey;
    }

    static generateKey() {
        const secretKey = this.getEncryptionKey();
        return crypto.scryptSync(secretKey, SALT, 32);
    }

    static encrypt(text) {
        if (!text) return null;
        
        try {
            const key = this.generateKey();
            const iv = crypto.randomBytes(IV_LENGTH);
            const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
            
            let encrypted = cipher.update(text, 'utf8', 'hex');
            encrypted += cipher.final('hex');
            
            // IV를 암호화된 텍스트 앞에 붙여서 반환
            return iv.toString('hex') + ':' + encrypted;
        } catch (error) {
            console.error('🔒 암호화 오류:', error);
            throw new Error('암호화 처리 중 오류가 발생했습니다. 환경변수 설정을 확인하세요.');
        }
    }

    static decrypt(encryptedText) {
        if (!encryptedText) return null;
        
        try {
            // 새로운 방식 먼저 시도 (IV가 포함된 경우)
            if (encryptedText.includes(':')) {
                const parts = encryptedText.split(':');
                if (parts.length === 2) {
                    const iv = Buffer.from(parts[0], 'hex');
                    const encrypted = parts[1];
                    const key = this.generateKey();
                    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
                    
                    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
                    decrypted += decipher.final('utf8');
                    
                    return decrypted;
                }
            }
            
            // 레거시 방식 시도 (기존 데이터 호환성) - 보안상 제거
            console.warn('⚠️ 지원되지 않는 암호화 형식입니다. 새로운 형식으로 다시 암호화하세요.');
            throw new Error('지원되지 않는 암호화 형식입니다.');
            
        } catch (error) {
            console.error('🔒 복호화 오류:', error);
            throw new Error('복호화 처리 중 오류가 발생했습니다. 데이터 형식을 확인하세요.');
        }
    }
}

module.exports = Encryption;