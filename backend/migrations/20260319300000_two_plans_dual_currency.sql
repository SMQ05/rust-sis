-- Migration: Two Plans with Dual Currency Pricing
-- Replaces ALL existing plans with Basic Communication and Premium Communication
-- Adds price_usd and price_pkr columns for dual-currency per-student pricing

-- Step 1: Add new columns to saas_plans (idempotent)
ALTER TABLE saas_plans ADD COLUMN IF NOT EXISTS price_usd DECIMAL(10,4) DEFAULT 0;
ALTER TABLE saas_plans ADD COLUMN IF NOT EXISTS price_pkr DECIMAL(10,2) DEFAULT 0;
ALTER TABLE saas_plans ADD COLUMN IF NOT EXISTS currency VARCHAR(3) DEFAULT 'USD';
ALTER TABLE saas_plans ADD COLUMN IF NOT EXISTS is_custom BOOLEAN DEFAULT false;
ALTER TABLE saas_plans ADD COLUMN IF NOT EXISTS custom_for_school_id UUID REFERENCES saas_schools(id) ON DELETE SET NULL;
ALTER TABLE saas_plans ADD COLUMN IF NOT EXISTS tier_level INTEGER DEFAULT 1;
ALTER TABLE saas_plans ADD COLUMN IF NOT EXISTS sms_type VARCHAR(50) DEFAULT 'none';
ALTER TABLE saas_plans ADD COLUMN IF NOT EXISTS whatsapp_type VARCHAR(50) DEFAULT 'none';
ALTER TABLE saas_plans ADD COLUMN IF NOT EXISTS max_sms_per_month INTEGER DEFAULT 0;
ALTER TABLE saas_plans ADD COLUMN IF NOT EXISTS max_whatsapp_per_month INTEGER DEFAULT 0;

-- Step 2: Clear all existing non-custom plans and related data
DELETE FROM plan_modules;
DELETE FROM school_addons;
DELETE FROM saas_plans WHERE is_custom = false OR is_custom IS NULL;

-- Step 3: Insert exactly 2 new standard plans
INSERT INTO saas_plans (
  id, name, slug, description,
  billing_type,
  base_price, per_student_price,
  price_usd, price_pkr, currency,
  billing_cycle, tier_level,
  is_active, is_featured, is_custom,
  sms_type, whatsapp_type,
  max_sms_per_month, max_whatsapp_per_month,
  max_students, max_campuses, max_staff, storage_limit_gb,
  features, modules,
  trial_days
) VALUES
(
  gen_random_uuid(),
  'Basic Communication',
  'basic_communication',
  'Standard messaging with TextBee SMS and Baileys WhatsApp integration. Perfect for schools needing reliable communication.',
  'per_student',
  0,
  1.00,
  1.00,
  100.00,
  'USD',
  'monthly',
  1,
  true,
  false,
  false,
  'generic',
  'baileys',
  5000,
  2000,
  NULL,
  999,
  NULL,
  100,
  '{"sms": true, "whatsapp": true, "textbee_integration": true, "baileys_integration": true, "standard_messaging": true}'::jsonb,
  '["students","classes","sections","subjects","attendance","grading","academic_calendar","fee_management","exam_management","communication","homework","parent_portal","student_portal","teacher_portal","scheduling","behavior","certificates","lesson_planning","analytics","report_cards","library","transport","health_records","hostel","front_office","alumni","inventory","payroll","import_export","accounting"]'::jsonb,
  14
),
(
  gen_random_uuid(),
  'Premium Communication',
  'premium_communication',
  'Full-featured with branded messaging, AI chatbots, email sending, and official WhatsApp integration.',
  'per_student',
  0,
  2.00,
  2.00,
  200.00,
  'USD',
  'monthly',
  2,
  true,
  true,
  false,
  'branded_verified',
  'official_whatsapp',
  50000,
  20000,
  NULL,
  999,
  NULL,
  500,
  '{"sms": true, "whatsapp": true, "branded_messaging": true, "ai_chatbot": true, "email_sending": true, "official_whatsapp": true, "branded_sms": true, "dedicated_whatsapp": true}'::jsonb,
  '["students","classes","sections","subjects","attendance","grading","academic_calendar","fee_management","exam_management","communication","homework","parent_portal","student_portal","teacher_portal","scheduling","behavior","certificates","lesson_planning","analytics","report_cards","library","transport","health_records","hostel","front_office","alumni","inventory","payroll","import_export","accounting","ai_reports","iot_biometrics","compliance","report_builder","cloud_storage","themes","front_cms","wallet","realtime","online_exams","ai_chatbot","branded_email","official_whatsapp"]'::jsonb,
  14
);

-- Step 4: Create plan_modules table if it doesn't exist
CREATE TABLE IF NOT EXISTS plan_modules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id UUID NOT NULL REFERENCES saas_plans(id) ON DELETE CASCADE,
  module_key VARCHAR(100) NOT NULL,
  is_enabled BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(plan_id, module_key)
);

-- Step 5: Insert plan_modules for Basic Communication
WITH basic_plan AS (SELECT id FROM saas_plans WHERE slug = 'basic_communication' LIMIT 1)
INSERT INTO plan_modules (plan_id, module_key, is_enabled)
SELECT basic_plan.id, module_key, true FROM basic_plan,
(VALUES
  ('attendance'), ('students'), ('classes'), ('sections'), ('subjects'),
  ('grading'), ('academic_calendar'), ('fee_management'), ('exam_management'),
  ('communication'), ('homework'), ('parent_portal'), ('student_portal'),
  ('teacher_portal'), ('scheduling'), ('behavior'), ('certificates'),
  ('lesson_planning'), ('analytics'), ('report_cards'), ('library'),
  ('transport'), ('health_records'), ('hostel'), ('front_office'),
  ('alumni'), ('inventory'), ('payroll'), ('import_export'), ('accounting')
) AS modules(module_key)
ON CONFLICT (plan_id, module_key) DO NOTHING;

-- Step 6: Insert plan_modules for Premium Communication
WITH premium_plan AS (SELECT id FROM saas_plans WHERE slug = 'premium_communication' LIMIT 1)
INSERT INTO plan_modules (plan_id, module_key, is_enabled)
SELECT premium_plan.id, module_key, true FROM premium_plan,
(VALUES
  ('attendance'), ('students'), ('classes'), ('sections'), ('subjects'),
  ('grading'), ('academic_calendar'), ('fee_management'), ('exam_management'),
  ('communication'), ('homework'), ('parent_portal'), ('student_portal'),
  ('teacher_portal'), ('scheduling'), ('behavior'), ('certificates'),
  ('lesson_planning'), ('analytics'), ('report_cards'), ('library'),
  ('transport'), ('health_records'), ('hostel'), ('front_office'),
  ('alumni'), ('inventory'), ('payroll'), ('import_export'), ('accounting'),
  ('ai_reports'), ('iot_biometrics'), ('compliance'), ('report_builder'),
  ('cloud_storage'), ('themes'), ('front_cms'), ('wallet'), ('realtime'),
  ('online_exams'), ('ai_chatbot'), ('branded_email'), ('official_whatsapp')
) AS modules(module_key)
ON CONFLICT (plan_id, module_key) DO NOTHING;

-- Step 7: Remap any schools/subscriptions that referenced deleted plans to basic_communication
UPDATE saas_schools
SET plan_id = (SELECT id FROM saas_plans WHERE slug = 'basic_communication' LIMIT 1)
WHERE plan_id IS NOT NULL
  AND plan_id NOT IN (SELECT id FROM saas_plans);

UPDATE saas_subscriptions
SET plan_id = (SELECT id FROM saas_plans WHERE slug = 'basic_communication' LIMIT 1)
WHERE plan_id IS NOT NULL
  AND plan_id NOT IN (SELECT id FROM saas_plans);
