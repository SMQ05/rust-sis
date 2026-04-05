-- SaaS Subscription Plans Table
CREATE TABLE IF NOT EXISTS saas_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    billing_type VARCHAR(20) NOT NULL CHECK (billing_type IN ('per_student', 'per_school', 'hybrid')),
    base_price DECIMAL(10,2) DEFAULT 0,
    per_student_price DECIMAL(10,2) DEFAULT 0,
    billing_cycle VARCHAR(20) NOT NULL CHECK (billing_cycle IN ('monthly', 'quarterly', 'yearly')),
    max_students INTEGER, -- NULL means unlimited
    max_campuses INTEGER DEFAULT 1,
    max_staff INTEGER,
    storage_limit_gb INTEGER DEFAULT 10,
    features JSONB NOT NULL DEFAULT '{}',
    modules JSONB NOT NULL DEFAULT '[]',
    is_active BOOLEAN DEFAULT true,
    is_featured BOOLEAN DEFAULT false,
    trial_days INTEGER DEFAULT 14,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Insert default plans
INSERT INTO saas_plans (name, slug, description, billing_type, base_price, per_student_price, billing_cycle, max_students, max_campuses, max_staff, storage_limit_gb, features, modules, is_active, is_featured, trial_days) VALUES
('Starter', 'starter', 'Perfect for small schools just getting started', 'per_school', 49.00, 0, 'monthly', 100, 1, 10, 10, '{"student_management": true, "attendance": true, "examination": true, "fees_collection": true, "reports": true}'::jsonb, '["core", "student_info", "examination", "fees", "reports"]'::jsonb, true, false, 14),

('Growth', 'growth', 'Ideal for growing schools with multiple campuses', 'per_school', 99.00, 0, 'monthly', 500, 3, 50, 50, '{"student_management": true, "attendance": true, "examination": true, "fees_collection": true, "hr_payroll": true, "library": true, "transport": true, "reports": true, "bulk_print": true}'::jsonb, '["core", "student_info", "examination", "fees", "hr", "library", "transport", "reports", "bulk_print"]'::jsonb, true, true, 14),

('Enterprise', 'enterprise', 'Complete solution for large educational institutions', 'per_school', 199.00, 0, 'monthly', NULL, NULL, NULL, 500, '{"all_features": true}'::jsonb, '["all"]'::jsonb, true, false, 14),

('Pay Per Student', 'pay_per_student', 'Flexible pricing based on active students', 'per_student', 0, 0.99, 'monthly', NULL, 1, NULL, 100, '{"all_features": true}'::jsonb, '["all"]'::jsonb, true, false, 14);

-- Create updated_at trigger
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_saas_plans_updated_at BEFORE UPDATE ON saas_plans
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
