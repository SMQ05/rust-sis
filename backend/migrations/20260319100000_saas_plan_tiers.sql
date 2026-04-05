-- ============================================================================
-- Migration: SaaS 3-Tier Plan System
-- Created: 2026-03-19
-- Description: Adds tier_level, custom plan support, SMS/WhatsApp config,
--              communication_configs table, school_addons table, and seeds
--              the 3-tier plans with module mappings.
-- ============================================================================

-- Note: SQLx runs each migration in an implicit transaction.
-- Do NOT use explicit BEGIN/COMMIT as SQLx handles this automatically.

-- ============================================================================
-- 1. Add new columns to saas_plans
-- ============================================================================

ALTER TABLE saas_plans ADD COLUMN IF NOT EXISTS tier_level INTEGER DEFAULT 1;
-- tier_level: 1=Starter, 2=Growth, 3=Enterprise

ALTER TABLE saas_plans ADD COLUMN IF NOT EXISTS is_custom BOOLEAN DEFAULT false;
ALTER TABLE saas_plans ADD COLUMN IF NOT EXISTS custom_for_school_id UUID REFERENCES saas_schools(id);

-- Communication tier columns
ALTER TABLE saas_plans ADD COLUMN IF NOT EXISTS sms_type VARCHAR(20) DEFAULT 'none';
-- sms_type: 'none', 'generic', 'branded'

ALTER TABLE saas_plans ADD COLUMN IF NOT EXISTS whatsapp_type VARCHAR(20) DEFAULT 'none';
-- whatsapp_type: 'none', 'generic', 'branded_verified'

ALTER TABLE saas_plans ADD COLUMN IF NOT EXISTS max_sms_per_month INTEGER DEFAULT 0;
ALTER TABLE saas_plans ADD COLUMN IF NOT EXISTS max_whatsapp_per_month INTEGER DEFAULT 0;

-- ============================================================================
-- 2. Create communication_configs table
-- ============================================================================

CREATE TABLE IF NOT EXISTS communication_configs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,

    -- SMS Configuration
    sms_provider VARCHAR(50),           -- 'twilio', 'jazzcash', 'easypaisa'
    sms_api_key_encrypted TEXT,
    sms_sender_id VARCHAR(20),          -- branded sender name
    sms_monthly_limit INTEGER DEFAULT 0,
    sms_used_this_month INTEGER DEFAULT 0,

    -- WhatsApp Configuration
    whatsapp_provider VARCHAR(50),      -- 'meta_business', 'twilio_whatsapp'
    whatsapp_api_key_encrypted TEXT,
    whatsapp_phone_number VARCHAR(20),
    whatsapp_business_verified BOOLEAN DEFAULT false,
    whatsapp_monthly_limit INTEGER DEFAULT 0,
    whatsapp_used_this_month INTEGER DEFAULT 0,

    -- Billing cycle reset
    billing_reset_day INTEGER DEFAULT 1,  -- day of month to reset counters

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    UNIQUE(school_id)
);

-- Indexes for communication_configs
CREATE INDEX IF NOT EXISTS idx_communication_configs_school
    ON communication_configs(school_id);

-- Trigger for updated_at
CREATE TRIGGER update_communication_configs_updated_at
    BEFORE UPDATE ON communication_configs
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- 3. Create school_addons table (per-school feature overrides / paid add-ons)
-- ============================================================================

CREATE TABLE IF NOT EXISTS school_addons (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    module_key VARCHAR(100) NOT NULL,    -- references saas_modules.code
    is_enabled BOOLEAN DEFAULT true,
    additional_price DECIMAL(10,2) DEFAULT 0,
    valid_from TIMESTAMPTZ DEFAULT NOW(),
    valid_until TIMESTAMPTZ,
    notes TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    UNIQUE(school_id, module_key)
);

-- Indexes for school_addons
CREATE INDEX IF NOT EXISTS idx_school_addons_school
    ON school_addons(school_id);
CREATE INDEX IF NOT EXISTS idx_school_addons_module_key
    ON school_addons(module_key);
CREATE INDEX IF NOT EXISTS idx_school_addons_enabled
    ON school_addons(school_id, is_enabled);

-- Trigger for updated_at
CREATE TRIGGER update_school_addons_updated_at
    BEFORE UPDATE ON school_addons
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- 4. Add billing columns to saas_invoices
-- ============================================================================

ALTER TABLE saas_invoices ADD COLUMN IF NOT EXISTS billing_target VARCHAR(20) DEFAULT 'school';
-- billing_target: 'school' (Institute Owner) or 'organization' (Multi-Campus Head)

ALTER TABLE saas_invoices ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES saas_schools(id);
-- organization_id: references the parent org school for MCH billing

-- Note: line_items JSONB already exists in saas_invoices, no need to add it

-- Index for organization billing lookups
CREATE INDEX IF NOT EXISTS idx_saas_invoices_organization
    ON saas_invoices(organization_id) WHERE organization_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_saas_invoices_billing_target
    ON saas_invoices(billing_target);

-- ============================================================================
-- 5. Seed the 3-tier plans (upsert on slug)
-- ============================================================================

-- Starter Plan (Tier 1) - $49/month
INSERT INTO saas_plans (
    id, name, slug, description, billing_type, base_price, per_student_price,
    billing_cycle, tier_level, sms_type, whatsapp_type,
    max_students, max_staff, max_campuses, max_sms_per_month, max_whatsapp_per_month,
    storage_limit_gb, is_active, is_featured, trial_days, features, modules
)
VALUES (
    'a0000000-0000-0000-0000-000000000001',
    'Starter', 'starter',
    'Essential school management for small institutions',
    'per_school', 49.00, 0, 'monthly',
    1, 'none', 'none',
    500, 50, 1, 0, 0,
    10, true, false, 14,
    '{"core_management": true, "basic_attendance": true, "basic_grades": true, "email_notifications": true}'::jsonb,
    '{"students": true, "classes": true, "sections": true, "subjects": true, "attendance": true, "grades": true, "academic_years": true}'::jsonb
)
ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    base_price = EXCLUDED.base_price,
    per_student_price = EXCLUDED.per_student_price,
    tier_level = EXCLUDED.tier_level,
    sms_type = EXCLUDED.sms_type,
    whatsapp_type = EXCLUDED.whatsapp_type,
    max_students = EXCLUDED.max_students,
    max_staff = EXCLUDED.max_staff,
    max_campuses = EXCLUDED.max_campuses,
    max_sms_per_month = EXCLUDED.max_sms_per_month,
    max_whatsapp_per_month = EXCLUDED.max_whatsapp_per_month,
    features = EXCLUDED.features,
    modules = EXCLUDED.modules,
    updated_at = NOW();

-- Growth Plan (Tier 2) - $99/month
INSERT INTO saas_plans (
    id, name, slug, description, billing_type, base_price, per_student_price,
    billing_cycle, tier_level, sms_type, whatsapp_type,
    max_students, max_staff, max_campuses, max_sms_per_month, max_whatsapp_per_month,
    storage_limit_gb, is_active, is_featured, trial_days, features, modules
)
VALUES (
    'a0000000-0000-0000-0000-000000000002',
    'Growth', 'growth',
    'Professional plan with communication and advanced features',
    'per_school', 99.00, 0, 'monthly',
    2, 'generic', 'generic',
    2000, 200, 3, 5000, 3000,
    50, true, true, 14,
    '{"core_management": true, "attendance": true, "grades": true, "email_notifications": true, "sms_generic": true, "whatsapp_generic": true, "fee_management": true, "exam_management": true, "report_cards": true, "homework": true, "library": true, "parent_portal": true, "transport": true}'::jsonb,
    '{"students": true, "classes": true, "sections": true, "subjects": true, "attendance": true, "grades": true, "academic_years": true, "fee_management": true, "exam_management": true, "report_cards": true, "homework": true, "library": true, "transport": true, "parent_portal": true, "sms_alerts": true, "whatsapp_integration": true}'::jsonb
)
ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    base_price = EXCLUDED.base_price,
    per_student_price = EXCLUDED.per_student_price,
    tier_level = EXCLUDED.tier_level,
    sms_type = EXCLUDED.sms_type,
    whatsapp_type = EXCLUDED.whatsapp_type,
    max_students = EXCLUDED.max_students,
    max_staff = EXCLUDED.max_staff,
    max_campuses = EXCLUDED.max_campuses,
    max_sms_per_month = EXCLUDED.max_sms_per_month,
    max_whatsapp_per_month = EXCLUDED.max_whatsapp_per_month,
    features = EXCLUDED.features,
    modules = EXCLUDED.modules,
    is_featured = EXCLUDED.is_featured,
    updated_at = NOW();

-- Enterprise Plan (Tier 3) - $199/month
INSERT INTO saas_plans (
    id, name, slug, description, billing_type, base_price, per_student_price,
    billing_cycle, tier_level, sms_type, whatsapp_type,
    max_students, max_staff, max_campuses, max_sms_per_month, max_whatsapp_per_month,
    storage_limit_gb, is_active, is_featured, trial_days, features, modules
)
VALUES (
    'a0000000-0000-0000-0000-000000000003',
    'Enterprise', 'enterprise',
    'All-in-one premium with branded communications and AI',
    'per_school', 199.00, 0, 'monthly',
    3, 'branded', 'branded_verified',
    10000, 1000, 10, 20000, 15000,
    500, true, false, 14,
    '{"all_features": true, "branded_sms": true, "branded_whatsapp": true, "blue_tick_whatsapp": true, "ai_reports": true, "biometric": true, "advanced_analytics": true, "multi_campus": true}'::jsonb,
    '{"students": true, "classes": true, "sections": true, "subjects": true, "attendance": true, "grades": true, "academic_years": true, "fee_management": true, "exam_management": true, "report_cards": true, "homework": true, "library": true, "transport": true, "parent_portal": true, "sms_alerts": true, "whatsapp_integration": true, "online_exams": true, "payroll": true, "hr_management": true, "hostel": true, "inventory": true, "front_office": true, "alumni": true, "health_records": true, "ai_reports": true, "biometric": true, "iot_integration": true, "custom_reports": true, "advanced_analytics": true}'::jsonb
)
ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    base_price = EXCLUDED.base_price,
    per_student_price = EXCLUDED.per_student_price,
    tier_level = EXCLUDED.tier_level,
    sms_type = EXCLUDED.sms_type,
    whatsapp_type = EXCLUDED.whatsapp_type,
    max_students = EXCLUDED.max_students,
    max_staff = EXCLUDED.max_staff,
    max_campuses = EXCLUDED.max_campuses,
    max_sms_per_month = EXCLUDED.max_sms_per_month,
    max_whatsapp_per_month = EXCLUDED.max_whatsapp_per_month,
    features = EXCLUDED.features,
    modules = EXCLUDED.modules,
    updated_at = NOW();

-- Pay-Per-Student Plan (Tier 2 equivalent) - $0.99/student/month
INSERT INTO saas_plans (
    id, name, slug, description, billing_type, base_price, per_student_price,
    billing_cycle, tier_level, sms_type, whatsapp_type,
    max_students, max_staff, max_campuses, max_sms_per_month, max_whatsapp_per_month,
    storage_limit_gb, is_active, is_featured, trial_days, features, modules
)
VALUES (
    'a0000000-0000-0000-0000-000000000004',
    'Pay Per Student', 'pay_per_student',
    'Flexible pricing at $0.99 per student per month',
    'per_student', 0, 0.99, 'monthly',
    2, 'generic', 'generic',
    999999, 999999, 5, 5000, 3000,
    100, true, false, 14,
    '{"core_management": true, "attendance": true, "grades": true, "email_notifications": true, "sms_generic": true, "whatsapp_generic": true, "fee_management": true, "exam_management": true, "parent_portal": true}'::jsonb,
    '{"students": true, "classes": true, "sections": true, "subjects": true, "attendance": true, "grades": true, "academic_years": true, "fee_management": true, "exam_management": true, "report_cards": true, "parent_portal": true, "sms_alerts": true, "whatsapp_integration": true}'::jsonb
)
ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    base_price = EXCLUDED.base_price,
    per_student_price = EXCLUDED.per_student_price,
    tier_level = EXCLUDED.tier_level,
    sms_type = EXCLUDED.sms_type,
    whatsapp_type = EXCLUDED.whatsapp_type,
    max_students = EXCLUDED.max_students,
    max_staff = EXCLUDED.max_staff,
    max_campuses = EXCLUDED.max_campuses,
    max_sms_per_month = EXCLUDED.max_sms_per_month,
    max_whatsapp_per_month = EXCLUDED.max_whatsapp_per_month,
    features = EXCLUDED.features,
    modules = EXCLUDED.modules,
    updated_at = NOW();

-- ============================================================================
-- 6. Ensure additional module definitions exist in saas_modules
--    (add any that are referenced by the new tier plans but not yet seeded)
-- ============================================================================

INSERT INTO saas_modules (name, code, description, category, icon, display_order, is_core_module, is_enabled_by_default, is_premium, additional_price) VALUES
    -- Communication modules for tier system
    ('SMS Alerts', 'sms_alerts', 'SMS notification and alert system', 'communication', 'message-square', 31, false, false, false, 0.00),
    ('WhatsApp Integration', 'whatsapp_integration', 'WhatsApp messaging integration', 'communication', 'phone', 32, false, false, true, 49.00),
    -- Academic modules
    ('Fee Management', 'fee_management', 'Advanced fee collection and tracking', 'financial', 'banknote', 33, false, true, false, 0.00),
    ('Exam Management', 'exam_management', 'Comprehensive exam scheduling and management', 'academic', 'file-check', 34, false, true, false, 0.00),
    ('Report Cards', 'report_cards', 'Student report card generation', 'academic', 'file-bar-chart', 35, false, true, false, 0.00),
    -- Advanced modules
    ('Parent Portal', 'parent_portal', 'Parent access portal with student tracking', 'communication', 'users', 36, false, false, false, 0.00),
    ('Front Office', 'front_office', 'Visitor management and reception', 'administrative', 'door-open', 37, false, false, true, 29.00),
    ('Alumni Management', 'alumni', 'Alumni tracking and engagement', 'administrative', 'graduation-cap', 38, false, false, true, 29.00),
    ('Health Records', 'health_records', 'Student health and medical records', 'administrative', 'heart-pulse', 39, false, false, true, 29.00),
    ('AI Reports', 'ai_reports', 'AI-powered analytics and report generation', 'advanced', 'brain', 40, false, false, true, 99.00),
    ('IoT Integration', 'iot_integration', 'Internet of Things device integration', 'advanced', 'cpu', 41, false, false, true, 149.00),
    ('Custom Reports', 'custom_reports', 'Custom report builder', 'advanced', 'file-spreadsheet', 42, false, false, true, 49.00),
    ('HR Management', 'hr_management', 'Advanced human resources management', 'administrative', 'user-cog', 43, false, false, true, 49.00)
ON CONFLICT (code) DO NOTHING;

-- ============================================================================
-- 7. Seed plan_modules mappings for the 4 plans
--    Maps each plan to the appropriate saas_modules rows
-- ============================================================================

-- Clear existing plan_modules for the 4 plans so we can re-seed cleanly
-- (only deletes rows for plans we're about to re-populate)
DELETE FROM plan_modules
WHERE plan_id IN (
    SELECT id FROM saas_plans WHERE slug IN ('starter', 'growth', 'enterprise', 'pay_per_student')
);

-- Starter Plan: Core modules only
INSERT INTO plan_modules (plan_id, module_id, is_included)
SELECT p.id, m.id, true
FROM saas_plans p
CROSS JOIN saas_modules m
WHERE p.slug = 'starter'
AND m.code IN (
    'school_admin',
    'student_info',
    'academic',
    'examination',
    'notices'
)
ON CONFLICT (plan_id, module_id) DO UPDATE SET is_included = true;

-- Growth Plan: Core + administrative + financial + communication
INSERT INTO plan_modules (plan_id, module_id, is_included)
SELECT p.id, m.id, true
FROM saas_plans p
CROSS JOIN saas_modules m
WHERE p.slug = 'growth'
AND m.code IN (
    'school_admin',
    'student_info',
    'academic',
    'examination',
    'hr',
    'leave',
    'fees',
    'fee_management',
    'accounts',
    'payroll',
    'library',
    'transport',
    'inventory',
    'notices',
    'messaging',
    'front_cms',
    'homework',
    'exam_management',
    'report_cards',
    'parent_portal',
    'sms_alerts',
    'whatsapp_integration'
)
ON CONFLICT (plan_id, module_id) DO UPDATE SET is_included = true;

-- Enterprise Plan: ALL modules included
INSERT INTO plan_modules (plan_id, module_id, is_included)
SELECT p.id, m.id, true
FROM saas_plans p
CROSS JOIN saas_modules m
WHERE p.slug = 'enterprise'
AND m.is_active = true
ON CONFLICT (plan_id, module_id) DO UPDATE SET is_included = true;

-- Pay Per Student Plan: Same as Growth tier
INSERT INTO plan_modules (plan_id, module_id, is_included)
SELECT p.id, m.id, true
FROM saas_plans p
CROSS JOIN saas_modules m
WHERE p.slug = 'pay_per_student'
AND m.code IN (
    'school_admin',
    'student_info',
    'academic',
    'examination',
    'hr',
    'leave',
    'fees',
    'fee_management',
    'accounts',
    'library',
    'transport',
    'notices',
    'messaging',
    'front_cms',
    'exam_management',
    'report_cards',
    'parent_portal',
    'sms_alerts',
    'whatsapp_integration'
)
ON CONFLICT (plan_id, module_id) DO UPDATE SET is_included = true;

-- ============================================================================
-- 8. Add display_order to plan_modules if not exists
-- ============================================================================

ALTER TABLE plan_modules ADD COLUMN IF NOT EXISTS display_order INTEGER DEFAULT 0;

-- End of migration
