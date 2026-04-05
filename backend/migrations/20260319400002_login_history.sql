-- Login history tracking
CREATE TABLE IF NOT EXISTS user_login_history (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID NOT NULL,
    tenant_id UUID,
    ip_address INET,
    user_agent TEXT,
    login_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    logout_at TIMESTAMPTZ,
    session_token_hash VARCHAR(64),
    success BOOLEAN NOT NULL DEFAULT TRUE,
    failure_reason TEXT,
    device_info JSONB DEFAULT '{}'
);
CREATE INDEX IF NOT EXISTS idx_login_history_user_id ON user_login_history(user_id);
CREATE INDEX IF NOT EXISTS idx_login_history_tenant_id ON user_login_history(tenant_id);
CREATE INDEX IF NOT EXISTS idx_login_history_login_at ON user_login_history(login_at DESC);

-- Session management table for active sessions
CREATE TABLE IF NOT EXISTS user_active_sessions (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID NOT NULL,
    tenant_id UUID,
    session_token_hash VARCHAR(64) UNIQUE NOT NULL,
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_activity TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    device_info JSONB DEFAULT '{}'
);
CREATE INDEX IF NOT EXISTS idx_active_sessions_user_id ON user_active_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_active_sessions_token ON user_active_sessions(session_token_hash);
