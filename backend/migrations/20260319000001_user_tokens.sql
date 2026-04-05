-- User Password Reset Tokens
-- For regular users (school admins, teachers, etc.)

CREATE TABLE IF NOT EXISTS email_verification_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    school_id UUID REFERENCES saas_schools(id) ON DELETE CASCADE,
    token VARCHAR(255) NOT NULL UNIQUE,
    token_type VARCHAR(50) NOT NULL, -- 'email_verification', 'password_reset'
    expires_at TIMESTAMPTZ NOT NULL,
    used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_user_tokens_user ON email_verification_tokens(user_id);
CREATE INDEX idx_user_tokens_token ON email_verification_tokens(token);

-- Enable RLS
ALTER TABLE email_verification_tokens ENABLE ROW LEVEL SECURITY;

-- Policy
DROP POLICY IF EXISTS "public_access_tokens" ON email_verification_tokens;
CREATE POLICY "public_access_tokens" ON email_verification_tokens
    FOR ALL USING (true);
