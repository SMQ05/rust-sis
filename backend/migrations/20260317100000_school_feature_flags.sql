-- School-specific Feature Flags
-- This table allows feature flags to be applied per-school based on subscription/contract

-- Ensure the main feature_flags table has proper seed data
INSERT INTO feature_flags (feature_key, feature_name, description, enabled_for, enabled_entities, rollout_percentage)
VALUES
    ('admissions_kanban', 'Admissions Kanban Board', 'Drag-and-drop admissions pipeline', 'all', '[]', 100),
    ('ai_insights', 'AI Insights', 'AI-powered analytics and predictions', 'none', '[]', 0),
    ('realtime_attendance', 'Real-Time Attendance', 'Live attendance tracking via QR/RFID', 'all', '[]', 100),
    ('video_conferencing', 'Video Conferencing', 'Built-in video calling for classes', 'none', '[]', 0),
    ('lms_integration', 'LMS Integration', 'Connect to external Learning Management Systems', 'none', '[]', 0),
    ('ocr_processing', 'OCR Processing', 'Optical character recognition for documents', 'none', '[]', 0),
    ('offline_mode', 'Offline Mode', 'Allow data entry without internet', 'all', '[]', 100),
    ('stripe_payments', 'Stripe Payments', 'Process payments via Stripe', 'all', '[]', 100),
    ('whatsapp_notifications', 'WhatsApp Notifications', 'Send alerts via WhatsApp', 'none', '[]', 0),
    ('predictive_analytics', 'Predictive Analytics', 'ML-based predictions for student outcomes', 'none', '[]', 0),
    ('multi_campus', 'Multi-Campus Management', 'Manage multiple campuses from one dashboard', 'none', '[]', 0),
    ('advanced_reporting', 'Advanced Reporting', 'Custom report builder with advanced visualizations', 'none', '[]', 0),
    ('api_access', 'External API Access', 'Allow third-party API integrations', 'none', '[]', 0),
    ('custom_branding', 'Custom Branding', 'School-specific branding and white-labeling', 'none', '[]', 0),
    ('sso_integration', 'SSO Integration', 'Single Sign-On with Google/Microsoft/SAML', 'none', '[]', 0)
ON CONFLICT (feature_key) DO NOTHING;

-- School Feature Flags override table  
-- Links feature flags to specific schools based on their subscription
CREATE TABLE IF NOT EXISTS school_feature_flags (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    feature_flag_id UUID NOT NULL REFERENCES feature_flags(id) ON DELETE CASCADE,
    
    -- Override status: if NULL, inherit from global feature_flags table
    is_enabled BOOLEAN NOT NULL DEFAULT true,
    
    -- Source of the override
    source VARCHAR(50) NOT NULL DEFAULT 'manual' CHECK (source IN ('subscription', 'manual', 'trial', 'contract')),
    
    -- Optional notes
    notes TEXT,
    
    -- Validity period (for trials/contracts)
    valid_from TIMESTAMPTZ DEFAULT NOW(),
    valid_until TIMESTAMPTZ,
    
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    UNIQUE(school_id, feature_flag_id)
);

CREATE INDEX IF NOT EXISTS idx_school_feature_flags_school ON school_feature_flags(school_id);
CREATE INDEX IF NOT EXISTS idx_school_feature_flags_flag ON school_feature_flags(feature_flag_id);
CREATE INDEX IF NOT EXISTS idx_school_feature_flags_enabled ON school_feature_flags(school_id, is_enabled);

-- Plan Feature Flags: which feature flags are included in which subscription plan
CREATE TABLE IF NOT EXISTS plan_feature_flags (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    plan_id UUID NOT NULL REFERENCES saas_plans(id) ON DELETE CASCADE,
    feature_flag_id UUID NOT NULL REFERENCES feature_flags(id) ON DELETE CASCADE,
    
    is_included BOOLEAN NOT NULL DEFAULT true,
    
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    UNIQUE(plan_id, feature_flag_id)
);

CREATE INDEX IF NOT EXISTS idx_plan_feature_flags_plan ON plan_feature_flags(plan_id);

-- Add category column to feature_flags if not exists
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'feature_flags' AND column_name = 'category') THEN
        ALTER TABLE feature_flags ADD COLUMN category VARCHAR(50) DEFAULT 'system';
    END IF;
END $$;

-- Update categories for existing flags
UPDATE feature_flags SET category = 'admissions' WHERE feature_key = 'admissions_kanban';
UPDATE feature_flags SET category = 'analytics' WHERE feature_key IN ('ai_insights', 'predictive_analytics');
UPDATE feature_flags SET category = 'attendance' WHERE feature_key = 'realtime_attendance';
UPDATE feature_flags SET category = 'communication' WHERE feature_key IN ('video_conferencing', 'whatsapp_notifications');
UPDATE feature_flags SET category = 'integration' WHERE feature_key IN ('lms_integration', 'api_access', 'sso_integration');
UPDATE feature_flags SET category = 'documents' WHERE feature_key = 'ocr_processing';
UPDATE feature_flags SET category = 'system' WHERE feature_key = 'offline_mode';
UPDATE feature_flags SET category = 'finance' WHERE feature_key = 'stripe_payments';
UPDATE feature_flags SET category = 'management' WHERE feature_key IN ('multi_campus', 'custom_branding');
UPDATE feature_flags SET category = 'reporting' WHERE feature_key = 'advanced_reporting';

-- Trigger for updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

DROP TRIGGER IF EXISTS update_school_feature_flags_updated_at ON school_feature_flags;
CREATE TRIGGER update_school_feature_flags_updated_at
    BEFORE UPDATE ON school_feature_flags
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_plan_feature_flags_updated_at ON plan_feature_flags;
CREATE TRIGGER update_plan_feature_flags_updated_at
    BEFORE UPDATE ON plan_feature_flags
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
