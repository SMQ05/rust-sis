-- ============================================================================
-- Migration: Convert ALL Plans to Pay-Per-Student Model
-- Created: 2026-03-19
-- Description: Converts all existing plans from flat-rate to pay-per-student
--              pricing with 3 tiers: Basic, Standard, Premium.
--              Removes the old Starter/Growth/Enterprise/Pay-Per-Student plans.
-- ============================================================================

-- ============================================================================
-- 1. Deactivate any plans not in the 3 core tiers (free, custom, etc.)
-- ============================================================================

-- First deactivate the old "free" plan from seeder if it exists
UPDATE saas_plans SET is_active = false WHERE slug = 'free';
UPDATE saas_plans SET is_active = false WHERE slug = 'professional';

-- ============================================================================
-- 2. Convert Starter -> Basic ($0.99/student/mo)
-- ============================================================================

UPDATE saas_plans SET
    name = 'Basic',
    slug = 'basic',
    description = 'Essential school management features — attendance, students, classes, basic grading',
    billing_type = 'per_student',
    base_price = 0,
    per_student_price = 0.99,
    billing_cycle = 'monthly',
    tier_level = 1,
    sms_type = 'none',
    whatsapp_type = 'none',
    max_sms_per_month = 0,
    max_whatsapp_per_month = 0,
    max_students = NULL,
    max_staff = NULL,
    max_campuses = 1,
    storage_limit_gb = 10,
    is_active = true,
    is_featured = false,
    features = '{"attendance": true, "students": true, "classes": true, "basic_grading": true, "academic_calendar": true}'::jsonb,
    modules = '{"students": true, "classes": true, "sections": true, "subjects": true, "attendance": true, "grades": true, "academic_years": true}'::jsonb,
    updated_at = NOW()
WHERE slug = 'starter';

-- Handle case where slug was already 'basic' from a previous partial migration
UPDATE saas_plans SET
    name = 'Basic',
    description = 'Essential school management features — attendance, students, classes, basic grading',
    billing_type = 'per_student',
    base_price = 0,
    per_student_price = 0.99,
    billing_cycle = 'monthly',
    tier_level = 1,
    sms_type = 'none',
    whatsapp_type = 'none',
    max_sms_per_month = 0,
    max_whatsapp_per_month = 0,
    max_students = NULL,
    max_staff = NULL,
    max_campuses = 1,
    storage_limit_gb = 10,
    is_active = true,
    is_featured = false,
    updated_at = NOW()
WHERE slug = 'basic' AND name != 'Basic';

-- ============================================================================
-- 3. Convert Growth -> Standard ($2.99/student/mo)
-- ============================================================================

UPDATE saas_plans SET
    name = 'Standard',
    slug = 'standard',
    description = 'Advanced school management with generic SMS & WhatsApp communication',
    billing_type = 'per_student',
    base_price = 0,
    per_student_price = 2.99,
    billing_cycle = 'monthly',
    tier_level = 2,
    sms_type = 'generic',
    whatsapp_type = 'generic',
    max_sms_per_month = 1000,
    max_whatsapp_per_month = 500,
    max_students = NULL,
    max_staff = NULL,
    max_campuses = 3,
    storage_limit_gb = 50,
    is_active = true,
    is_featured = true,
    features = '{"all_basic": true, "sms_generic": true, "whatsapp_generic": true, "fee_management": true, "exam_management": true, "library": true, "transport": true, "homework": true, "parent_portal": true, "analytics": true}'::jsonb,
    modules = '{"students": true, "classes": true, "sections": true, "subjects": true, "attendance": true, "grades": true, "academic_years": true, "fee_management": true, "exam_management": true, "report_cards": true, "homework": true, "library": true, "transport": true, "parent_portal": true, "sms_alerts": true, "whatsapp_integration": true, "health_records": true, "hostel": true, "front_office": true, "communication": true, "student_portal": true, "analytics": true, "payroll": true, "scheduling": true, "behavior": true, "certificates": true, "import_export": true, "lesson_planning": true, "alumni": true, "online_exams": true}'::jsonb,
    updated_at = NOW()
WHERE slug = 'growth';

-- Handle case where slug was already 'standard'
UPDATE saas_plans SET
    name = 'Standard',
    description = 'Advanced school management with generic SMS & WhatsApp communication',
    billing_type = 'per_student',
    base_price = 0,
    per_student_price = 2.99,
    billing_cycle = 'monthly',
    tier_level = 2,
    sms_type = 'generic',
    whatsapp_type = 'generic',
    max_sms_per_month = 1000,
    max_whatsapp_per_month = 500,
    max_students = NULL,
    max_staff = NULL,
    max_campuses = 3,
    storage_limit_gb = 50,
    is_active = true,
    is_featured = true,
    updated_at = NOW()
WHERE slug = 'standard' AND name != 'Standard';

-- ============================================================================
-- 4. Convert Enterprise -> Premium ($4.99/student/mo)
-- ============================================================================

UPDATE saas_plans SET
    name = 'Premium',
    slug = 'premium',
    description = 'Complete school management with branded SMS/WhatsApp (blue tick) and AI',
    billing_type = 'per_student',
    base_price = 0,
    per_student_price = 4.99,
    billing_cycle = 'monthly',
    tier_level = 3,
    sms_type = 'branded_verified',
    whatsapp_type = 'branded_verified',
    max_sms_per_month = 10000,
    max_whatsapp_per_month = 5000,
    max_students = NULL,
    max_staff = NULL,
    max_campuses = 10,
    storage_limit_gb = 500,
    is_active = true,
    is_featured = true,
    features = '{"all_features": true, "branded_sms": true, "branded_whatsapp": true, "blue_tick_whatsapp": true, "ai_reports": true, "biometric": true, "advanced_analytics": true, "multi_campus": true}'::jsonb,
    modules = '{"students": true, "classes": true, "sections": true, "subjects": true, "attendance": true, "grades": true, "academic_years": true, "fee_management": true, "exam_management": true, "report_cards": true, "homework": true, "library": true, "transport": true, "parent_portal": true, "sms_alerts": true, "whatsapp_integration": true, "online_exams": true, "payroll": true, "hr_management": true, "hostel": true, "inventory": true, "front_office": true, "alumni": true, "health_records": true, "ai_reports": true, "biometric": true, "iot_integration": true, "custom_reports": true, "advanced_analytics": true, "accounting": true, "cloud_storage": true, "themes": true, "front_cms": true, "wallet": true, "realtime": true, "compliance": true, "report_builder": true}'::jsonb,
    updated_at = NOW()
WHERE slug = 'enterprise';

-- Handle case where slug was already 'premium'
UPDATE saas_plans SET
    name = 'Premium',
    description = 'Complete school management with branded SMS/WhatsApp (blue tick) and AI',
    billing_type = 'per_student',
    base_price = 0,
    per_student_price = 4.99,
    billing_cycle = 'monthly',
    tier_level = 3,
    sms_type = 'branded_verified',
    whatsapp_type = 'branded_verified',
    max_sms_per_month = 10000,
    max_whatsapp_per_month = 5000,
    max_students = NULL,
    max_staff = NULL,
    max_campuses = 10,
    storage_limit_gb = 500,
    is_active = true,
    is_featured = true,
    updated_at = NOW()
WHERE slug = 'premium' AND name != 'Premium';

-- ============================================================================
-- 5. Deactivate old Pay-Per-Student plan (replaced by the 3 tiers above)
-- ============================================================================

UPDATE saas_plans SET is_active = false WHERE slug = 'pay_per_student';

-- ============================================================================
-- 6. If plans were created by the frontend auto-seeder with old names,
--    deactivate them too (Starter, Professional, Enterprise from frontend code)
-- ============================================================================

-- Deactivate any leftover plans that aren't our 3 new tiers
UPDATE saas_plans SET is_active = false
WHERE slug NOT IN ('basic', 'standard', 'premium')
  AND is_custom = false;

-- ============================================================================
-- 7. Insert plans if they don't exist yet (fresh install scenario)
-- ============================================================================

-- Basic Plan
INSERT INTO saas_plans (
    name, slug, description, billing_type, base_price, per_student_price,
    billing_cycle, tier_level, sms_type, whatsapp_type,
    max_students, max_staff, max_campuses, max_sms_per_month, max_whatsapp_per_month,
    storage_limit_gb, is_active, is_featured, trial_days, features, modules
)
VALUES (
    'Basic', 'basic',
    'Essential school management features — attendance, students, classes, basic grading',
    'per_student', 0, 0.99, 'monthly',
    1, 'none', 'none',
    NULL, NULL, 1, 0, 0,
    10, true, false, 14,
    '{"attendance": true, "students": true, "classes": true, "basic_grading": true, "academic_calendar": true}'::jsonb,
    '{"students": true, "classes": true, "sections": true, "subjects": true, "attendance": true, "grades": true, "academic_years": true}'::jsonb
)
ON CONFLICT (slug) DO NOTHING;

-- Standard Plan
INSERT INTO saas_plans (
    name, slug, description, billing_type, base_price, per_student_price,
    billing_cycle, tier_level, sms_type, whatsapp_type,
    max_students, max_staff, max_campuses, max_sms_per_month, max_whatsapp_per_month,
    storage_limit_gb, is_active, is_featured, trial_days, features, modules
)
VALUES (
    'Standard', 'standard',
    'Advanced school management with generic SMS & WhatsApp communication',
    'per_student', 0, 2.99, 'monthly',
    2, 'generic', 'generic',
    NULL, NULL, 3, 1000, 500,
    50, true, true, 14,
    '{"all_basic": true, "sms_generic": true, "whatsapp_generic": true, "fee_management": true, "exam_management": true, "library": true, "transport": true, "homework": true, "parent_portal": true, "analytics": true}'::jsonb,
    '{"students": true, "classes": true, "sections": true, "subjects": true, "attendance": true, "grades": true, "academic_years": true, "fee_management": true, "exam_management": true, "report_cards": true, "homework": true, "library": true, "transport": true, "parent_portal": true, "sms_alerts": true, "whatsapp_integration": true, "health_records": true, "hostel": true, "front_office": true, "communication": true, "student_portal": true, "analytics": true, "payroll": true, "scheduling": true, "behavior": true, "certificates": true, "import_export": true, "lesson_planning": true, "alumni": true, "online_exams": true}'::jsonb
)
ON CONFLICT (slug) DO NOTHING;

-- Premium Plan
INSERT INTO saas_plans (
    name, slug, description, billing_type, base_price, per_student_price,
    billing_cycle, tier_level, sms_type, whatsapp_type,
    max_students, max_staff, max_campuses, max_sms_per_month, max_whatsapp_per_month,
    storage_limit_gb, is_active, is_featured, trial_days, features, modules
)
VALUES (
    'Premium', 'premium',
    'Complete school management with branded SMS/WhatsApp (blue tick) and AI',
    'per_student', 0, 4.99, 'monthly',
    3, 'branded_verified', 'branded_verified',
    NULL, NULL, 10, 10000, 5000,
    500, true, true, 14,
    '{"all_features": true, "branded_sms": true, "branded_whatsapp": true, "blue_tick_whatsapp": true, "ai_reports": true, "biometric": true, "advanced_analytics": true, "multi_campus": true}'::jsonb,
    '{"students": true, "classes": true, "sections": true, "subjects": true, "attendance": true, "grades": true, "academic_years": true, "fee_management": true, "exam_management": true, "report_cards": true, "homework": true, "library": true, "transport": true, "parent_portal": true, "sms_alerts": true, "whatsapp_integration": true, "online_exams": true, "payroll": true, "hr_management": true, "hostel": true, "inventory": true, "front_office": true, "alumni": true, "health_records": true, "ai_reports": true, "biometric": true, "iot_integration": true, "custom_reports": true, "advanced_analytics": true, "accounting": true, "cloud_storage": true, "themes": true, "front_cms": true, "wallet": true, "realtime": true, "compliance": true, "report_builder": true}'::jsonb
)
ON CONFLICT (slug) DO NOTHING;

-- ============================================================================
-- 8. Re-seed plan_modules for the 3 new tiers
-- ============================================================================

-- Clear existing plan_modules for the 3 plans
DELETE FROM plan_modules
WHERE plan_id IN (
    SELECT id FROM saas_plans WHERE slug IN ('basic', 'standard', 'premium')
);

-- Basic Plan: Core modules only (attendance, students, classes, sections, subjects, grading, academic calendar)
INSERT INTO plan_modules (plan_id, module_id, is_included)
SELECT p.id, m.id, true
FROM saas_plans p
CROSS JOIN saas_modules m
WHERE p.slug = 'basic'
AND m.code IN (
    'school_admin',
    'student_info',
    'academic',
    'examination',
    'notices'
)
ON CONFLICT (plan_id, module_id) DO UPDATE SET is_included = true;

-- Standard Plan: Everything in Basic + many more modules
INSERT INTO plan_modules (plan_id, module_id, is_included)
SELECT p.id, m.id, true
FROM saas_plans p
CROSS JOIN saas_modules m
WHERE p.slug = 'standard'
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
    'hostel',
    'inventory',
    'notices',
    'messaging',
    'front_cms',
    'homework',
    'exam_management',
    'report_cards',
    'parent_portal',
    'sms_alerts',
    'whatsapp_integration',
    'health_records',
    'front_office',
    'alumni',
    'online_exams',
    'behaviour',
    'bulk_print',
    'lesson_plan'
)
ON CONFLICT (plan_id, module_id) DO UPDATE SET is_included = true;

-- Premium Plan: ALL active modules
INSERT INTO plan_modules (plan_id, module_id, is_included)
SELECT p.id, m.id, true
FROM saas_plans p
CROSS JOIN saas_modules m
WHERE p.slug = 'premium'
AND m.is_active = true
ON CONFLICT (plan_id, module_id) DO UPDATE SET is_included = true;

-- ============================================================================
-- 9. Update any schools still referencing old plan slugs
--    (move schools from pay_per_student -> standard, since it was tier 2 equivalent)
-- ============================================================================

UPDATE saas_schools SET plan_id = (SELECT id FROM saas_plans WHERE slug = 'standard' LIMIT 1)
WHERE plan_id = (SELECT id FROM saas_plans WHERE slug = 'pay_per_student' LIMIT 1);

-- End of migration
