-- SaaS Modules Management Table
-- This table defines all available modules in the system
CREATE TABLE IF NOT EXISTS saas_modules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- Module Info
    name VARCHAR(100) NOT NULL, -- Student Management, Examination, Fees, etc.
    code VARCHAR(50) NOT NULL UNIQUE, -- student_management, examination, fees, etc.
    description TEXT,
    
    -- Module Category
    category VARCHAR(50) NOT NULL CHECK (category IN ('core', 'academic', 'administrative', 'financial', 'communication', 'advanced')),
    
    -- Icon and Display
    icon VARCHAR(100), -- Lucide icon name
    display_order INTEGER DEFAULT 0,
    
    -- Dependencies (JSON array of module codes that must be enabled first)
    dependencies JSONB DEFAULT '[]',
    
    -- Default Availability
    is_enabled_by_default BOOLEAN DEFAULT true,
    is_core_module BOOLEAN DEFAULT false, -- Core modules cannot be disabled
    
    -- Pricing
    is_premium BOOLEAN DEFAULT false, -- Premium modules cost extra
    additional_price DECIMAL(10,2) DEFAULT 0.00,
    
    -- Status
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- School-Module mapping (which modules are enabled for which school)
CREATE TABLE IF NOT EXISTS school_modules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    module_id UUID NOT NULL REFERENCES saas_modules(id) ON DELETE CASCADE,
    
    -- Status
    is_enabled BOOLEAN DEFAULT true,
    enabled_at TIMESTAMPTZ DEFAULT NOW(),
    enabled_by UUID REFERENCES saas_super_admins(id),
    
    -- Custom settings for this school
    settings JSONB DEFAULT '{}',
    
    -- Billing
    billing_starts_at TIMESTAMPTZ,
    billing_ends_at TIMESTAMPTZ,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, module_id)
);

-- Plan-Module mapping (which modules are included in which plan)
CREATE TABLE IF NOT EXISTS plan_modules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    plan_id UUID NOT NULL REFERENCES saas_plans(id) ON DELETE CASCADE,
    module_id UUID NOT NULL REFERENCES saas_modules(id) ON DELETE CASCADE,
    
    -- Is this module included in the plan?
    is_included BOOLEAN DEFAULT true,
    
    -- Limits (0 or NULL = unlimited)
    max_students INTEGER,
    max_staff INTEGER,
    max_storage_gb INTEGER,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(plan_id, module_id)
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_saas_modules_category ON saas_modules(category);
CREATE INDEX IF NOT EXISTS idx_saas_modules_active ON saas_modules(is_active);
CREATE INDEX IF NOT EXISTS idx_school_modules_school ON school_modules(school_id);
CREATE INDEX IF NOT EXISTS idx_school_modules_enabled ON school_modules(school_id, is_enabled);
CREATE INDEX IF NOT EXISTS idx_plan_modules_plan ON plan_modules(plan_id);

-- Create triggers
CREATE TRIGGER update_saas_modules_updated_at BEFORE UPDATE ON saas_modules
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_school_modules_updated_at BEFORE UPDATE ON school_modules
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_plan_modules_updated_at BEFORE UPDATE ON plan_modules
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert default modules
INSERT INTO saas_modules (name, code, description, category, icon, display_order, is_core_module, is_enabled_by_default, is_premium, additional_price) VALUES
-- Core Modules
('School Administration', 'school_admin', 'Basic school administration features', 'core', 'school', 1, true, true, false, 0.00),
('Student Information', 'student_info', 'Student admission, profiles, and management', 'core', 'users', 2, true, true, false, 0.00),
('Academic Management', 'academic', 'Classes, sections, subjects, and timetables', 'core', 'book-open', 3, true, true, false, 0.00),
('Examination', 'examination', 'Exam scheduling, marks entry, and report cards', 'academic', 'file-text', 4, false, true, false, 0.00),

-- Administrative
('Human Resources', 'hr', 'Staff management, attendance, and payroll', 'administrative', 'briefcase', 5, false, true, false, 0.00),
('Leave Management', 'leave', 'Staff and student leave management', 'administrative', 'calendar-off', 6, false, true, false, 0.00),

-- Financial
('Fees Collection', 'fees', 'Fee types, collection, and reports', 'financial', 'dollar-sign', 7, false, true, false, 0.00),
('Accounts', 'accounts', 'Income, expense, and financial reports', 'financial', 'calculator', 8, false, true, false, 0.00),
('Payroll', 'payroll', 'Salary calculation and payslip generation', 'financial', 'credit-card', 9, false, true, true, 49.00),

-- Facilities
('Library', 'library', 'Book management and circulation', 'administrative', 'library', 10, false, true, false, 0.00),
('Transport', 'transport', 'Vehicle and route management', 'administrative', 'bus', 11, false, true, false, 0.00),
('Hostel', 'hostel', 'Dormitory and room allocation', 'administrative', 'home', 12, false, false, true, 29.00),
('Inventory', 'inventory', 'Stock and asset management', 'administrative', 'package', 13, false, true, false, 0.00),

-- Communication
('Notice Board', 'notices', 'School announcements and notices', 'communication', 'bell', 14, false, true, false, 0.00),
('Messaging', 'messaging', 'SMS and email notifications', 'communication', 'message-circle', 15, false, true, false, 0.00),
('Front CMS', 'front_cms', 'Website and public pages management', 'communication', 'globe', 16, false, true, false, 0.00),

-- Advanced (Premium)
('Online Exams', 'online_exams', 'Digital exams and assessments', 'advanced', 'monitor', 17, false, false, true, 99.00),
('Homework', 'homework', 'Online homework assignment and submission', 'advanced', 'clipboard-list', 18, false, false, true, 49.00),
('Lesson Planning', 'lesson_plan', 'Detailed lesson plans and topics', 'advanced', 'book-marked', 19, false, false, true, 39.00),
('Zoom Integration', 'zoom', 'Video conferencing for online classes', 'advanced', 'video', 20, false, false, true, 29.00),
('Wallet', 'wallet', 'Student and parent wallet system', 'advanced', 'wallet', 21, false, false, true, 49.00),
('Behaviour Records', 'behaviour', 'Student discipline and behaviour tracking', 'advanced', 'shield-alert', 22, false, false, true, 29.00),
('Bulk Print', 'bulk_print', 'ID cards, certificates, and bulk printing', 'advanced', 'printer', 23, false, false, true, 39.00),
('Biometric Integration', 'biometric', 'Biometric attendance integration', 'advanced', 'fingerprint', 24, false, false, true, 99.00),
('Mobile App', 'mobile_app', 'Mobile application access', 'advanced', 'smartphone', 25, false, false, true, 149.00),
('API Access', 'api_access', 'Third-party API integration', 'advanced', 'code', 26, false, false, true, 199.00),
('White Label', 'white_label', 'Custom branding and white labeling', 'advanced', 'palette', 27, false, false, true, 299.00),
('Multi-Campus', 'multi_campus', 'Multiple campus management', 'advanced', 'git-branch', 28, false, false, true, 199.00),
('Advanced Reports', 'advanced_reports', 'Custom report builder and analytics', 'advanced', 'bar-chart-2', 29, false, false, true, 99.00),
('Parent Mobile App', 'parent_app', 'Dedicated parent mobile application', 'advanced', 'smartphone', 30, false, false, true, 79.00)
ON CONFLICT (code) DO NOTHING;

-- Assign modules to default plans
-- Starter Plan (Basic modules only)
INSERT INTO plan_modules (plan_id, module_id, is_included)
SELECT 
    p.id,
    m.id,
    true
FROM saas_plans p
CROSS JOIN saas_modules m
WHERE p.slug = 'starter'
AND m.code IN ('school_admin', 'student_info', 'academic', 'examination', 'notices')
ON CONFLICT DO NOTHING;

-- Growth Plan (Most modules)
INSERT INTO plan_modules (plan_id, module_id, is_included)
SELECT 
    p.id,
    m.id,
    true
FROM saas_plans p
CROSS JOIN saas_modules m
WHERE p.slug = 'growth'
AND m.code IN (
    'school_admin', 'student_info', 'academic', 'examination', 
    'hr', 'leave', 'fees', 'accounts', 'library', 'transport',
    'inventory', 'notices', 'messaging', 'front_cms'
)
ON CONFLICT DO NOTHING;

-- Enterprise Plan (All non-premium modules)
INSERT INTO plan_modules (plan_id, module_id, is_included)
SELECT 
    p.id,
    m.id,
    NOT m.is_premium
FROM saas_plans p
CROSS JOIN saas_modules m
WHERE p.slug = 'enterprise'
ON CONFLICT DO NOTHING;

-- Pay Per Student (All non-premium modules)
INSERT INTO plan_modules (plan_id, module_id, is_included)
SELECT 
    p.id,
    m.id,
    NOT m.is_premium
FROM saas_plans p
CROSS JOIN saas_modules m
WHERE p.slug = 'pay-per-student'
ON CONFLICT DO NOTHING;
