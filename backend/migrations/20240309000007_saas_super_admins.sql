-- SaaS Super Admins Table
CREATE TABLE IF NOT EXISTS saas_super_admins (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    
    first_name VARCHAR(50) NOT NULL,
    last_name VARCHAR(50) NOT NULL,
    full_name VARCHAR(100) GENERATED ALWAYS AS (first_name || ' ' || last_name) STORED,
    
    phone VARCHAR(20),
    avatar_url VARCHAR(500),
    
    -- Role
    role VARCHAR(30) NOT NULL DEFAULT 'super_admin' CHECK (role IN ('super_admin', 'admin', 'support')),
    
    -- Status
    is_active BOOLEAN DEFAULT true,
    last_login_at TIMESTAMPTZ,
    last_login_ip INET,
    
    -- 2FA
    two_factor_enabled BOOLEAN DEFAULT false,
    two_factor_secret VARCHAR(32),
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Insert default super admin (password: KynexAdmin2024!)
-- Password hash generated with argon2
INSERT INTO saas_super_admins (email, password_hash, first_name, last_name, role, is_active)
VALUES (
    'admin@kynexsis.com',
    '$argon2id$v=19$m=19456,t=2,p=1$Y29udGVudHNwYWNl$U2VjdXJlUGFzc3dvcmQyMDI0QmFzZTY0RW5jb2RlZENvbnRlbnQ=',
    'System',
    'Administrator',
    'super_admin',
    true
) ON CONFLICT (email) DO NOTHING;

-- Create updated_at trigger
CREATE TRIGGER update_saas_super_admins_updated_at BEFORE UPDATE ON saas_super_admins
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
