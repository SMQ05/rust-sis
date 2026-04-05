-- Migration: Seed plan_modules from saas_plans.modules JSONB arrays
-- =====================================================================
-- The resolve_module_access() resolution checks plan_modules (layer c)
-- BEFORE the JSONB fallback (layer d). Populating plan_modules gives
-- an authoritative, indexed mapping and avoids JSONB parsing at runtime.
--
-- Strategy:
--   1. Insert missing saas_modules rows for codes referenced in plans
--      but not yet present in saas_modules (with proper category).
--   2. For each active plan, unnest its modules JSONB array and insert
--      a plan_modules row linking to the matching saas_modules entry.
--   3. Same for inactive plans.
-- =====================================================================

-- =====================================================================
-- STEP 1: Ensure saas_modules has entries for every code used in plans
-- =====================================================================
-- category is NOT NULL with CHECK ('core','academic','administrative',
--   'financial','communication','advanced').
-- We map each missing code to the most appropriate category.

INSERT INTO saas_modules (id, code, name, description, category, icon, display_order, is_core_module, is_enabled_by_default, is_premium, is_active)
VALUES
  -- Core / Academic
  (gen_random_uuid(), 'students',          'Students',             'Student records and management',               'core',           'users',         100, true,  true,  false, true),
  (gen_random_uuid(), 'classes',           'Classes',              'Class management',                             'core',           'layout-grid',   101, true,  true,  false, true),
  (gen_random_uuid(), 'sections',          'Sections',             'Section management within classes',            'core',           'columns',       102, true,  true,  false, true),
  (gen_random_uuid(), 'subjects',          'Subjects',             'Subject management',                           'core',           'book',          103, true,  true,  false, true),
  (gen_random_uuid(), 'attendance',        'Attendance',           'Student and staff attendance tracking',        'core',           'check-square',  104, true,  true,  false, true),
  (gen_random_uuid(), 'grading',           'Grading',              'Grading scales and mark entry',                'academic',       'award',         105, false, true,  false, true),
  (gen_random_uuid(), 'academic_calendar', 'Academic Calendar',    'Academic year, terms, and event calendar',     'academic',       'calendar',      106, false, true,  false, true),

  -- Administrative / Financial
  (gen_random_uuid(), 'accounting',        'Accounting',           'Financial accounting and ledger management',   'financial',      'calculator',    107, false, true,  false, true),
  (gen_random_uuid(), 'import_export',     'Import / Export',      'Bulk data import and export tools',            'administrative', 'upload',        108, false, true,  false, true),

  -- Communication
  (gen_random_uuid(), 'communication',     'Communication Hub',    'Multi-channel messaging (email, SMS, WhatsApp, push)', 'communication', 'message-circle', 109, false, true,  false, true),
  (gen_random_uuid(), 'student_portal',    'Student Portal',       'Student self-service portal',                  'communication',  'user',          110, false, true,  false, true),
  (gen_random_uuid(), 'teacher_portal',    'Teacher Portal',       'Teacher self-service portal',                  'communication',  'briefcase',     111, false, true,  false, true),

  -- Academic extras
  (gen_random_uuid(), 'scheduling',        'Scheduling',           'AI-powered timetable and scheduling',          'academic',       'clock',         112, false, true,  false, true),
  (gen_random_uuid(), 'behavior',          'Behavior Tracking',    'Student behaviour and discipline records',     'academic',       'shield-alert',  113, false, true,  false, true),
  (gen_random_uuid(), 'certificates',      'Certificate Generator','Generate student certificates and awards',     'academic',       'file-badge',    114, false, false, false, true),
  (gen_random_uuid(), 'lesson_planning',   'Lesson Planning',      'Detailed lesson plans and curriculum mapping', 'academic',       'book-marked',   115, false, false, true,  true),
  (gen_random_uuid(), 'analytics',         'Analytics',            'Data analytics and dashboards',                'advanced',       'bar-chart-2',   116, false, false, true,  true),

  -- Advanced / Premium (only in Premium plan)
  (gen_random_uuid(), 'ai_chatbot',        'AI Chatbot',           'AI-powered chatbot for students and parents',  'advanced',       'bot',           117, false, false, true,  true),
  (gen_random_uuid(), 'branded_email',     'Branded Email',        'Custom branded email for the school',          'advanced',       'mail',          118, false, false, true,  true),
  (gen_random_uuid(), 'official_whatsapp', 'Official WhatsApp',    'Official WhatsApp Business API integration',   'advanced',       'phone',         119, false, false, true,  true),
  (gen_random_uuid(), 'iot_biometrics',    'IoT & Biometrics',     'IoT devices and biometric attendance',         'advanced',       'fingerprint',   120, false, false, true,  true),
  (gen_random_uuid(), 'compliance',        'Compliance',           'GDPR and regulatory compliance tools',         'advanced',       'shield-check',  121, false, false, true,  true),
  (gen_random_uuid(), 'report_builder',    'Report Builder',       'Custom drag-and-drop report builder',          'advanced',       'file-text',     122, false, false, true,  true),
  (gen_random_uuid(), 'cloud_storage',     'Cloud Storage',        'Cloud file storage and sharing',               'advanced',       'cloud',         123, false, false, true,  true),
  (gen_random_uuid(), 'themes',            'Themes',               'Custom themes and UI customization',           'advanced',       'palette',       124, false, false, true,  true),
  (gen_random_uuid(), 'realtime',          'Realtime',             'Realtime notifications and workflows',         'advanced',       'zap',           125, false, false, true,  true)
ON CONFLICT (code) DO NOTHING;

-- =====================================================================
-- STEP 2: Populate plan_modules from each plan's JSONB array
-- =====================================================================
-- For each (plan_id, module_code) pair from the JSONB array, insert
-- into plan_modules linking to the saas_modules row with matching code.
-- Skip if the row already exists (unique constraint on plan_id+module_id).

INSERT INTO plan_modules (id, plan_id, module_id, is_included, display_order)
SELECT
    gen_random_uuid(),
    p.id,
    sm.id,
    true,
    ROW_NUMBER() OVER (PARTITION BY p.id ORDER BY sm.display_order, sm.code)
FROM saas_plans p
CROSS JOIN LATERAL jsonb_array_elements_text(p.modules) AS elem(code)
JOIN saas_modules sm ON sm.code = elem.code
WHERE p.modules IS NOT NULL
  AND jsonb_typeof(p.modules) = 'array'
  AND p.is_active = true
ON CONFLICT (plan_id, module_id) DO NOTHING;

-- =====================================================================
-- STEP 3: Also populate for inactive plans (in case they get reactivated)
-- =====================================================================

INSERT INTO plan_modules (id, plan_id, module_id, is_included, display_order)
SELECT
    gen_random_uuid(),
    p.id,
    sm.id,
    true,
    ROW_NUMBER() OVER (PARTITION BY p.id ORDER BY sm.display_order, sm.code)
FROM saas_plans p
CROSS JOIN LATERAL jsonb_array_elements_text(p.modules) AS elem(code)
JOIN saas_modules sm ON sm.code = elem.code
WHERE p.modules IS NOT NULL
  AND jsonb_typeof(p.modules) = 'array'
  AND p.is_active = false
ON CONFLICT (plan_id, module_id) DO NOTHING;
