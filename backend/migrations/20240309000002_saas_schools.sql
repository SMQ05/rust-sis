-- SaaS Schools (Tenants) Table
CREATE TABLE IF NOT EXISTS saas_schools (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    subdomain VARCHAR(100) UNIQUE NOT NULL,
    custom_domain VARCHAR(200) UNIQUE,
    name VARCHAR(200) NOT NULL,
    code VARCHAR(50) UNIQUE,
    email VARCHAR(100) NOT NULL,
    phone VARCHAR(20),
    address TEXT,
    city VARCHAR(50),
    state VARCHAR(50),
    country VARCHAR(50) DEFAULT 'US',
    postal_code VARCHAR(20),
    website VARCHAR(100),
    logo_url VARCHAR(500),
    favicon_url VARCHAR(500),
    
    -- Subscription Info
    plan_id UUID REFERENCES saas_plans(id),
    subscription_status VARCHAR(20) NOT NULL DEFAULT 'trial' 
        CHECK (subscription_status IN ('trial', 'active', 'expired', 'suspended', 'cancelled')),
    subscription_start_date DATE,
    subscription_end_date DATE,
    trial_ends_at TIMESTAMPTZ,
    
    -- Billing Info
    billing_email VARCHAR(100),
    billing_address TEXT,
    billing_cycle VARCHAR(20),
    next_billing_date DATE,
    
    -- Settings
    timezone VARCHAR(50) DEFAULT 'UTC',
    currency VARCHAR(10) DEFAULT 'USD',
    date_format VARCHAR(20) DEFAULT 'YYYY-MM-DD',
    language VARCHAR(10) DEFAULT 'en',
    
    -- Usage Tracking
    current_students_count INTEGER DEFAULT 0,
    current_staff_count INTEGER DEFAULT 0,
    current_campuses_count INTEGER DEFAULT 0,
    storage_used_mb BIGINT DEFAULT 0,
    
    -- Status
    is_active BOOLEAN DEFAULT true,
    is_verified BOOLEAN DEFAULT false,
    maintenance_mode BOOLEAN DEFAULT false,
    
    -- Metadata
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes
CREATE INDEX idx_saas_schools_status ON saas_schools(subscription_status);
CREATE INDEX idx_saas_schools_plan ON saas_schools(plan_id);
CREATE INDEX idx_saas_schools_active ON saas_schools(is_active);

-- Create updated_at trigger
CREATE TRIGGER update_saas_schools_updated_at BEFORE UPDATE ON saas_schools
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
