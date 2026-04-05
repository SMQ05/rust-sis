-- Seed SaaS initial data
-- This file seeds the initial SaaS data needed for the super admin to work

BEGIN;

-- Seed Super Admin users
-- Password: Password123!
INSERT INTO saas_super_admins (email, password_hash, first_name, last_name, role, is_active)
VALUES (
    'owner@sis.app',
    '$argon2id$v=19$m=19456,t=2,p=1$vjRIVR2iT6Y5m/CcnhyMdw$UUN0h1UgxYCSZsvkVXQJwIrW3UfRkd8eDzOM2ytR1Cw',
    'Owner',
    'SuperAdmin',
    'super_admin',
    true
) ON CONFLICT (email) DO NOTHING;

-- Also ensure the original admin exists
INSERT INTO saas_super_admins (email, password_hash, first_name, last_name, role, is_active)
VALUES (
    'admin@kynexsis.com',
    '$argon2id$v=19$m=19456,t=2,p=1$vjRIVR2iT6Y5m/CcnhyMdw$UUN0h1UgxYCSZsvkVXQJwIrW3UfRkd8eDzOM2ytR1Cw',
    'System',
    'Administrator',
    'super_admin',
    true
) ON CONFLICT (email) DO NOTHING;

-- Plans are now seeded by migration 20260319300000_two_plans_dual_currency.sql
-- which creates exactly 2 plans: Basic Communication and Premium Communication.
-- Do NOT re-seed old plans here; delete any stale leftovers instead.
DELETE FROM saas_plans
WHERE slug NOT IN ('basic_communication', 'premium_communication')
  AND (is_custom = false OR is_custom IS NULL);

-- Seed Feature Flags
INSERT INTO feature_flags (
    feature_key, feature_name, description, category,
    enabled_for, rollout_percentage, created_at, updated_at
) VALUES
    ('ai_chatbot', 'AI Chatbot', 'Enable AI-powered chatbot for support', 'system', 'none', 0, NOW(), NOW()),
    ('ai_analytics', 'AI Analytics', 'Enable AI-powered advanced analytics', 'analytics', 'none', 0, NOW(), NOW()),
    ('ai_predictions', 'AI Predictions', 'Enable student performance predictions', 'analytics', 'none', 0, NOW(), NOW()),
    ('advanced_analytics', 'Advanced Analytics', 'Enable advanced reporting and analytics', 'analytics', 'none', 0, NOW(), NOW()),
    ('online_exams', 'Online Exams', 'Enable online examination system', 'exam', 'none', 0, NOW(), NOW()),
    ('parent_portal', 'Parent Portal', 'Enable parent portal access', 'communication', 'none', 0, NOW(), NOW()),
    ('transport_tracking', 'Transport Tracking', 'Enable bus tracking', 'system', 'none', 0, NOW(), NOW()),
    ('hostel_management', 'Hostel Management', 'Enable hostel/dormitory management', 'system', 'none', 0, NOW(), NOW()),
    ('library_system', 'Library System', 'Enable library management', 'system', 'none', 0, NOW(), NOW()),
    ('inventory_system', 'Inventory System', 'Enable inventory management', 'system', 'none', 0, NOW(), NOW()),
    ('fee_installments', 'Fee Installments', 'Enable fee payment in installments', 'finance', 'none', 0, NOW(), NOW()),
    ('mobile_app', 'Mobile App', 'Enable mobile app access', 'system', 'none', 0, NOW(), NOW())
ON CONFLICT (feature_key) DO UPDATE SET
    feature_name = EXCLUDED.feature_name,
    description = EXCLUDED.description;

-- Seed SaaS Settings
INSERT INTO system_settings (category, key, value, data_type, is_editable, created_at, updated_at) VALUES
    ('general', 'platform_name', '"Kynex SIS"', 'string', true, NOW(), NOW()),
    ('general', 'platform_email', '"support@kynex.app"', 'string', true, NOW(), NOW()),
    ('general', 'support_email', '"support@kynex.app"', 'string', true, NOW(), NOW()),
    ('general', 'default_timezone', '"UTC"', 'string', true, NOW(), NOW()),
    ('general', 'default_currency', '"USD"', 'string', true, NOW(), NOW()),
    ('general', 'date_format', '"YYYY-MM-DD"', 'string', true, NOW(), NOW()),
    ('security', 'require_2fa', 'false', 'boolean', true, NOW(), NOW()),
    ('security', 'session_timeout_minutes', '60', 'number', true, NOW(), NOW()),
    ('security', 'max_login_attempts', '5', 'number', true, NOW(), NOW()),
    ('security', 'password_min_length', '8', 'number', true, NOW(), NOW()),
    ('email', 'smtp_host', '""', 'string', true, NOW(), NOW()),
    ('email', 'smtp_port', '587', 'number', true, NOW(), NOW()),
    ('email', 'smtp_user', '""', 'string', true, NOW(), NOW()),
    ('email', 'smtp_password', '""', 'string', true, NOW(), NOW()),
    ('email', 'smtp_from', '"noreply@kynex.app"', 'string', true, NOW(), NOW()),
    ('email', 'enable_email_notifications', 'true', 'boolean', true, NOW(), NOW()),
    ('sms', 'sms_provider', '"twilio"', 'string', true, NOW(), NOW()),
    ('sms', 'twilio_sid', '""', 'string', true, NOW(), NOW()),
    ('sms', 'twilio_token', '""', 'string', true, NOW(), NOW()),
    ('sms', 'twilio_phone', '""', 'string', true, NOW(), NOW()),
    ('payment', 'stripe_enabled', 'false', 'boolean', true, NOW(), NOW()),
    ('payment', 'stripe_key', '""', 'string', true, NOW(), NOW()),
    ('payment', 'stripe_secret', '""', 'string', true, NOW(), NOW()),
    ('payment', 'paypal_enabled', 'false', 'boolean', true, NOW(), NOW()),
    ('branding', 'logo_url', '""', 'string', true, NOW(), NOW()),
    ('branding', 'favicon_url', '""', 'string', true, NOW(), NOW()),
    ('branding', 'primary_color', '"#3b82f6"', 'string', true, NOW(), NOW())
ON CONFLICT (category, key) DO UPDATE SET
    value = EXCLUDED.value,
    updated_at = NOW();

-- Seed demo school
INSERT INTO saas_schools (
    subdomain, custom_domain, name, code, email, phone, address,
    city, state, country, postal_code, website, plan_id,
    timezone, currency, language, subscription_status, trial_ends_at,
    current_students_count, current_staff_count, current_campuses_count,
    is_active, is_verified, created_at, updated_at
) VALUES (
    'demo', NULL, 'Demo School', 'DEMO001', 'admin@demo.school', '+1-555-0100', '123 Education Street',
    'New York', 'NY', 'US', '10001', 'https://demo.school', NULL,
    'America/New_York', 'USD', 'en', 'trial', NOW() + INTERVAL '14 days',
    0, 0, 1,
    true, true, NOW(), NOW()
)
ON CONFLICT (subdomain) DO UPDATE SET
    name = EXCLUDED.name,
    updated_at = NOW();

COMMIT;
