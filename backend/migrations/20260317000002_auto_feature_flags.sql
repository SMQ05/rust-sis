-- Migration: Populate all system features as feature flags
-- Date: 2026-03-17

-- First, ensure feature_flags table exists and add is_system column if needed
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'feature_flags' AND column_name = 'is_system') THEN
        ALTER TABLE feature_flags ADD COLUMN is_system BOOLEAN DEFAULT false;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'feature_flags' AND column_name = 'category') THEN
        ALTER TABLE feature_flags ADD COLUMN category VARCHAR(50) DEFAULT 'General';
    END IF;
END $$;

-- Clear existing system feature flags
DELETE FROM feature_flags WHERE is_system = true;

-- Academic Management Features
INSERT INTO feature_flags (feature_key, feature_name, description, category, enabled_for, rollout_percentage, is_system, created_at, updated_at) VALUES
('academics.students', 'Student Management', 'Complete student information system with profiles, documents, and history', 'Academic', 'all', 100, true, NOW(), NOW()),
('academics.classes', 'Class Management', 'Manage classes, sections, and student allocations', 'Academic', 'all', 100, true, NOW(), NOW()),
('academics.subjects', 'Subject Management', 'Define subjects and assign teachers', 'Academic', 'all', 100, true, NOW(), NOW()),
('academics.curriculum', 'Curriculum Planning', 'Curriculum and syllabus management', 'Academic', 'all', 100, true, NOW(), NOW()),
('academics.lesson_plans', 'Lesson Plans', 'Teacher lesson plan creation and tracking', 'Academic', 'all', 100, true, NOW(), NOW()),
('academics.syllabus', 'Syllabus Monitoring', 'Track syllabus completion progress', 'Academic', 'all', 100, true, NOW(), NOW()),
('academics.promotions', 'Student Promotions', 'Promote students to next class/level', 'Academic', 'all', 100, true, NOW(), NOW()),

-- Attendance Features
('attendance.student', 'Student Attendance', 'Daily student attendance tracking', 'Attendance', 'all', 100, true, NOW(), NOW()),
('attendance.staff', 'Staff Attendance', 'Teacher and staff attendance tracking', 'Attendance', 'all', 100, true, NOW(), NOW()),
('attendance.biometric', 'Biometric Attendance', 'Integration with biometric devices', 'Attendance', 'none', 0, true, NOW(), NOW()),
('attendance.leave', 'Leave Management', 'Student and staff leave requests', 'Attendance', 'all', 100, true, NOW(), NOW()),

-- Examination Features
('exams.planning', 'Exam Planning', 'Create and manage exam schedules', 'Examination', 'all', 100, true, NOW(), NOW()),
('exams.online', 'Online Exams', 'Conduct exams online', 'Examination', 'none', 0, true, NOW(), NOW()),
('exams.marks', 'Marks Entry', 'Gradebook and marks entry', 'Examination', 'all', 100, true, NOW(), NOW()),
('exams.report_cards', 'Report Cards', 'Generate and print report cards', 'Examination', 'all', 100, true, NOW(), NOW()),
('exams.merit_lists', 'Merit Lists', 'Create merit lists and rankings', 'Examination', 'all', 100, true, NOW(), NOW()),
('exams.certificates', 'Certificate Generation', 'Generate certificates', 'Examination', 'all', 100, true, NOW(), NOW()),

-- Finance & Fees Features
('fees.structure', 'Fee Structure', 'Define fee heads and structures', 'Finance', 'all', 100, true, NOW(), NOW()),
('fees.collection', 'Fee Collection', 'Collect fees online and offline', 'Finance', 'all', 100, true, NOW(), NOW()),
('fees.installments', 'Installments', 'Payment in installments', 'Finance', 'all', 100, true, NOW(), NOW()),
('fees.expenses', 'Expense Tracking', 'Track school expenses', 'Finance', 'all', 100, true, NOW(), NOW()),
('fees.payroll', 'Payroll Management', 'Staff salary and payroll', 'Finance', 'none', 0, true, NOW(), NOW()),
('fees.accounting', 'Financial Accounting', 'Complete accounting module', 'Finance', 'none', 0, true, NOW(), NOW()),
('fees.invoices', 'Invoice Generation', 'Generate invoices for fees', 'Finance', 'all', 100, true, NOW(), NOW()),
('fees.payment_gateway', 'Online Payments', 'Payment gateway integration', 'Finance', 'none', 0, true, NOW(), NOW()),

-- Library Features
('library.books', 'Library Management', 'Book catalog and management', 'Library', 'none', 0, true, NOW(), NOW()),
('library.issuing', 'Book Issuing', 'Issue and return books', 'Library', 'none', 0, true, NOW(), NOW()),

-- Transport Features
('transport.routes', 'Transport Routes', 'Manage transport routes', 'Transport', 'none', 0, true, NOW(), NOW()),
('transport.tracking', 'Live Tracking', 'Real-time vehicle tracking', 'Transport', 'none', 0, true, NOW(), NOW()),
('transport.fees', 'Transport Fees', 'Collect transport fees', 'Transport', 'none', 0, true, NOW(), NOW()),

-- Hostel Features
('hostel.rooms', 'Hostel Management', 'Manage hostel rooms and beds', 'Hostel', 'none', 0, true, NOW(), NOW()),
('hostel.allocation', 'Room Allocation', 'Allocate rooms to students', 'Hostel', 'none', 0, true, NOW(), NOW()),

-- Communication Features
('comm.parent_portal', 'Parent Portal', 'Parent self-service portal', 'Communication', 'all', 100, true, NOW(), NOW()),
('comm.student_portal', 'Student Portal', 'Student self-service portal', 'Communication', 'all', 100, true, NOW(), NOW()),
('comm.teacher_portal', 'Teacher Portal', 'Teacher self-service portal', 'Communication', 'all', 100, true, NOW(), NOW()),
('comm.notices', 'Notice Board', 'School notice board', 'Communication', 'all', 100, true, NOW(), NOW()),
('comm.sms', 'SMS Notifications', 'Send SMS notifications', 'Communication', 'none', 0, true, NOW(), NOW()),
('comm.email', 'Email Notifications', 'Send email notifications', 'Communication', 'none', 0, true, NOW(), NOW()),
('comm.messages', 'Messaging', 'Internal messaging system', 'Communication', 'all', 100, true, NOW(), NOW()),

-- Administration Features
('admin.multi_campus', 'Multi-Campus', 'Manage multiple campuses', 'Administration', 'none', 0, true, NOW(), NOW()),
('admin.documents', 'Document Management', 'Document upload and storage', 'Administration', 'all', 100, true, NOW(), NOW()),
('admin.front_office', 'Front Office', 'Visitor and call management', 'Administration', 'none', 0, true, NOW(), NOW()),
('admin.visitors', 'Visitor Management', 'Track visitors', 'Administration', 'none', 0, true, NOW(), NOW()),
('admin.inventory', 'Inventory Management', 'School inventory tracking', 'Administration', 'none', 0, true, NOW(), NOW()),
('admin.alumni', 'Alumni Management', 'Track ex-students', 'Administration', 'none', 0, true, NOW(), NOW()),

-- Reports & Analytics
('reports.dashboard', 'Dashboard', 'Real-time analytics dashboard', 'Reports', 'all', 100, true, NOW(), NOW()),
('reports.custom', 'Custom Reports', 'Create custom reports', 'Reports', 'all', 100, true, NOW(), NOW()),
('reports.exports', 'Data Export', 'Export to PDF/Excel', 'Reports', 'all', 100, true, NOW(), NOW()),
('reports.analytics', 'Advanced Analytics', 'AI-powered analytics', 'Reports', 'none', 0, true, NOW(), NOW()),

-- Security & Compliance
('security.2fa', 'Two-Factor Authentication', 'Enable 2FA for users', 'Security', 'none', 0, true, NOW(), NOW()),
('security.audit_logs', 'Audit Logs', 'Track all system activities', 'Security', 'all', 100, true, NOW(), NOW()),
('security.rbac', 'Role-Based Access', 'Fine-grained permissions', 'Security', 'all', 100, true, NOW(), NOW()),
('security.backup', 'Data Backup', 'Automated backups', 'Security', 'all', 100, true, NOW(), NOW()),

-- Other Features
('other.homework', 'Homework', 'Assign and track homework', 'Other', 'all', 100, true, NOW(), NOW()),
('other.assignments', 'Assignments', 'Online assignments', 'Other', 'none', 0, true, NOW(), NOW()),
('other.behavior', 'Behavior Records', 'Track student behavior', 'Other', 'none', 0, true, NOW(), NOW()),
('other.health', 'Health Records', 'Student health records', 'Other', 'none', 0, true, NOW(), NOW()),
('other.ai', 'AI Features', 'AI-powered suggestions', 'Other', 'none', 0, true, NOW(), NOW()),
('other.iot', 'IoT Integration', 'Smart campus IoT devices', 'Other', 'none', 0, true, NOW(), NOW())
ON CONFLICT (feature_key) DO NOTHING;

-- Enable all core features for existing schools by default
INSERT INTO school_feature_flags (school_id, feature_flag_id, is_enabled, source, created_at, updated_at)
SELECT s.id, f.id, CASE WHEN f.enabled_for = 'all' THEN true ELSE false END, 'subscription', NOW(), NOW()
FROM saas_schools s
CROSS JOIN feature_flags f
WHERE f.is_system = true
ON CONFLICT (school_id, feature_flag_id) DO NOTHING;
