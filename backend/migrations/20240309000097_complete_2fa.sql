-- Migration: Complete Two-Factor Authentication
-- Created: 2024-03-09
-- Description: Creates tables for 2FA settings, backup codes, and attempt logging

-- ============================================
-- Table: user_2fa_settings
-- Description: User 2FA configuration
-- ============================================
CREATE TABLE user_2fa_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    is_enabled BOOLEAN NOT NULL DEFAULT false,
    method VARCHAR(20) NOT NULL CHECK (method IN ('email', 'sms', 'app', 'none')),
    secret TEXT, -- encrypted TOTP secret
    backup_codes TEXT, -- encrypted backup codes
    verified_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_user_2fa_settings_user 
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT uq_user_2fa_settings_user 
        UNIQUE (user_id)
);

COMMENT ON TABLE user_2fa_settings IS 'Two-factor authentication settings for users';
COMMENT ON COLUMN user_2fa_settings.method IS '2FA method: email, sms, authenticator app, or none';
COMMENT ON COLUMN user_2fa_settings.secret IS 'Encrypted TOTP secret for authenticator apps';
COMMENT ON COLUMN user_2fa_settings.backup_codes IS 'Encrypted backup codes for account recovery';
COMMENT ON COLUMN user_2fa_settings.verified_at IS 'When 2FA was verified and activated';

-- Indexes for user_2fa_settings
CREATE INDEX idx_user_2fa_settings_user ON user_2fa_settings(user_id);
CREATE INDEX idx_user_2fa_settings_enabled ON user_2fa_settings(is_enabled);
CREATE INDEX idx_user_2fa_settings_method ON user_2fa_settings(method);

-- ============================================
-- Table: user_2fa_backup_codes
-- Description: Individual backup codes for 2FA recovery
-- ============================================
CREATE TABLE user_2fa_backup_codes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    code_hash VARCHAR(255) NOT NULL, -- hashed backup code
    is_used BOOLEAN NOT NULL DEFAULT false,
    used_at TIMESTAMP WITH TIME ZONE,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_user_2fa_backup_codes_user 
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

COMMENT ON TABLE user_2fa_backup_codes IS 'Individual hashed backup codes for 2FA account recovery';
COMMENT ON COLUMN user_2fa_backup_codes.code_hash IS 'BCrypt hash of the backup code';
COMMENT ON COLUMN user_2fa_backup_codes.expires_at IS 'When the backup code expires';

-- Indexes for user_2fa_backup_codes
CREATE INDEX idx_user_2fa_backup_codes_user ON user_2fa_backup_codes(user_id);
CREATE INDEX idx_user_2fa_backup_codes_used ON user_2fa_backup_codes(is_used);
CREATE INDEX idx_user_2fa_backup_codes_expires ON user_2fa_backup_codes(expires_at);

-- ============================================
-- Table: two_factor_attempts
-- Description: Log of 2FA verification attempts
-- ============================================
CREATE TABLE two_factor_attempts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    attempt_code VARCHAR(10), -- truncated code for logging (last 4 digits only for security)
    ip_address INET,
    user_agent TEXT,
    is_successful BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_two_factor_attempts_user 
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

COMMENT ON TABLE two_factor_attempts IS 'Audit log of two-factor authentication attempts';
COMMENT ON COLUMN two_factor_attempts.attempt_code IS 'Partial code for audit (only last digits)';
COMMENT ON COLUMN two_factor_attempts.ip_address IS 'IP address of the authentication attempt';
COMMENT ON COLUMN two_factor_attempts.user_agent IS 'Browser/client user agent';

-- Indexes for two_factor_attempts
CREATE INDEX idx_two_factor_attempts_user ON two_factor_attempts(user_id);
CREATE INDEX idx_two_factor_attempts_success ON two_factor_attempts(is_successful);
CREATE INDEX idx_two_factor_attempts_created ON two_factor_attempts(created_at);
CREATE INDEX idx_two_factor_attempts_ip ON two_factor_attempts(ip_address);
