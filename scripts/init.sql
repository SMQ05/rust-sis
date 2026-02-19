-- SIS Database Initialization Script
-- Creates extensions and initial schema

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Create enum types
CREATE TYPE subscription_tier AS ENUM ('free', 'starter', 'professional', 'enterprise');
CREATE TYPE user_role AS ENUM ('business_owner', 'campus_head', 'institute_owner', 'admin', 'teacher', 'parent', 'student');
CREATE TYPE approval_status AS ENUM ('pending', 'approved', 'denied');
CREATE TYPE notification_channel AS ENUM ('whatsapp', 'sms', 'email', 'push');

-- Subscription Plans table
CREATE TABLE subscription_plans (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL,
    tier subscription_tier NOT NULL DEFAULT 'free',
    max_students INTEGER NOT NULL DEFAULT 100,
    max_campuses INTEGER NOT NULL DEFAULT 1,
    features JSONB NOT NULL DEFAULT '{}',
    price_per_student DECIMAL(10,2) DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Insert default plans
INSERT INTO subscription_plans (name, tier, max_students, max_campuses, features, price_per_student) VALUES
('Free Trial', 'free', 100, 1, '{"core_attendance": true, "basic_gradebook": true, "lms": false, "whatsapp": false, "ai_analytics": false}', 0),
('Starter', 'starter', 500, 2, '{"core_attendance": true, "basic_gradebook": true, "parent_portal": true, "email_notifications": true, "sms_notifications": true, "lms": false, "whatsapp": false}', 5),
('Professional', 'professional', 2000, 5, '{"core_attendance": true, "basic_gradebook": true, "parent_portal": true, "lms": true, "sbg": true, "behavior": true, "health": true, "cafeteria": true, "whatsapp": true, "local_sms": true}', 15),
('Enterprise', 'enterprise', 10000, 50, '{"core_attendance": true, "basic_gradebook": true, "parent_portal": true, "lms": true, "sbg": true, "behavior": true, "health": true, "cafeteria": true, "whatsapp": true, "local_sms": true, "ai_analytics": true, "blockchain_credentials": true, "multi_campus_aggregate": true, "dedicated_support": true}', 30);

-- Tenants table (Business Owners)
CREATE TABLE tenants (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    subdomain VARCHAR(100) UNIQUE,
    custom_domain VARCHAR(255),
    subscription_plan_id UUID REFERENCES subscription_plans(id),
    feature_overrides JSONB DEFAULT '{}',
    notification_quota_monthly INTEGER DEFAULT 1000,
    notification_quota_used INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE,
    deleted_by UUID
);

-- Schools/Institutes table
CREATE TABLE schools (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    name VARCHAR(255) NOT NULL,
    address TEXT,
    city VARCHAR(100),
    state VARCHAR(100),
    country VARCHAR(100),
    postal_code VARCHAR(20),
    phone VARCHAR(50),
    email VARCHAR(255),
    classification VARCHAR(50), -- Elementary, Middle, High, etc.
    medium_of_study VARCHAR(50),
    logo_url TEXT,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE,
    deleted_by UUID
);

-- Campuses table
CREATE TABLE campuses (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES schools(id),
    name VARCHAR(255) NOT NULL,
    address TEXT,
    geocode_lat DECIMAL(10,8),
    geocode_long DECIMAL(11,8),
    is_main BOOLEAN DEFAULT false,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE,
    deleted_by UUID
);

-- Users table
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    school_id UUID REFERENCES schools(id),
    email VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role user_role NOT NULL,
    delegated_from_user_id UUID REFERENCES users(id),
    first_name VARCHAR(100) NOT NULL,
    middle_name VARCHAR(100),
    last_name VARCHAR(100) NOT NULL,
    phone VARCHAR(50),
    avatar_url TEXT,
    mfa_enabled BOOLEAN DEFAULT false,
    mfa_secret VARCHAR(255),
    last_login_at TIMESTAMP WITH TIME ZONE,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE,
    deleted_by UUID,
    UNIQUE(email, tenant_id)
);

-- Permissions table (granular RBAC)
CREATE TABLE permissions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    role user_role NOT NULL,
    resource VARCHAR(100) NOT NULL, -- e.g., 'grades', 'assignments', 'attendance'
    action VARCHAR(50) NOT NULL, -- 'create', 'read', 'update', 'delete'
    is_allowed BOOLEAN NOT NULL DEFAULT true,
    conditions JSONB DEFAULT '{}', -- additional conditions like "own_students_only"
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Insert RBAC permissions (key restrictions from plan)
INSERT INTO permissions (role, resource, action, is_allowed, conditions) VALUES
-- Institute Owner: DENY academic edits
('institute_owner', 'grades', 'create', false, '{}'),
('institute_owner', 'grades', 'update', false, '{}'),
('institute_owner', 'grades', 'delete', false, '{}'),
('institute_owner', 'assignments', 'create', false, '{}'),
('institute_owner', 'assignments', 'update', false, '{}'),
('institute_owner', 'assignments', 'delete', false, '{}'),
('institute_owner', 'mcqs', 'create', false, '{}'),
('institute_owner', 'mcqs', 'update', false, '{}'),
('institute_owner', 'homework', 'create', false, '{}'),
('institute_owner', 'homework', 'update', false, '{}'),
-- Institute Owner: ALLOW other operations
('institute_owner', 'users', 'read', true, '{}'),
('institute_owner', 'users', 'update', true, '{"except_academic": true}'),
('institute_owner', 'schools', 'read', true, '{}'),
('institute_owner', 'schools', 'update', true, '{}'),
('institute_owner', 'approvals', 'read', true, '{}'),
('institute_owner', 'approvals', 'update', true, '{}'),
-- Teacher permissions
('teacher', 'grades', 'create', true, '{"own_classes": true}'),
('teacher', 'grades', 'read', true, '{"own_classes": true}'),
('teacher', 'grades', 'update', true, '{"own_classes": true}'),
('teacher', 'assignments', 'create', true, '{"own_classes": true}'),
('teacher', 'assignments', 'update', true, '{"own_classes": true}'),
('teacher', 'attendance', 'create', true, '{"own_classes": true}'),
('teacher', 'attendance', 'update', true, '{"own_classes": true}'),
-- Parent permissions
('parent', 'grades', 'read', true, '{"own_children": true}'),
('parent', 'attendance', 'read', true, '{"own_children": true}'),
('parent', 'assignments', 'read', true, '{"own_children": true}'),
('parent', 'payments', 'create', true, '{"own_family": true}'),
-- Student permissions
('student', 'grades', 'read', true, '{"self_only": true}'),
('student', 'attendance', 'read', true, '{"self_only": true}'),
('student', 'assignments', 'read', true, '{"self_only": true}'),
('student', 'assignments', 'update', true, '{"submissions_only": true}');

-- Approval Workflows table
CREATE TABLE approval_workflows (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES schools(id),
    requestor_user_id UUID NOT NULL REFERENCES users(id),
    approver_user_id UUID REFERENCES users(id),
    entity_type VARCHAR(50) NOT NULL, -- 'teacher', 'student'
    entity_id UUID NOT NULL,
    action VARCHAR(50) NOT NULL, -- 'remove', 'suspend'
    reason TEXT,
    status approval_status NOT NULL DEFAULT 'pending',
    decided_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Notification Configs table (per-school)
CREATE TABLE notification_configs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES schools(id),
    channel notification_channel NOT NULL,
    provider VARCHAR(50), -- 'twilio', 'msg91', 'textlocal', 'firebase', etc.
    api_key_encrypted TEXT,
    api_secret_encrypted TEXT,
    sender_id VARCHAR(50),
    is_enabled BOOLEAN DEFAULT true,
    priority INTEGER DEFAULT 1, -- for fallback order
    monthly_quota INTEGER DEFAULT 1000,
    quota_used INTEGER DEFAULT 0,
    enabled_events JSONB DEFAULT '["attendance", "grades", "fees", "announcements"]',
    whatsapp_templates JSONB DEFAULT '[]', -- approved template IDs
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(school_id, channel)
);

-- Audit Logs table (immutable)
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    user_id UUID,
    action VARCHAR(50) NOT NULL, -- 'create', 'read', 'update', 'delete'
    resource VARCHAR(100) NOT NULL,
    resource_id UUID,
    old_values JSONB,
    new_values JSONB,
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for performance
CREATE INDEX idx_schools_tenant ON schools(tenant_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_campuses_school ON campuses(school_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_users_tenant ON users(tenant_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_users_school ON users(school_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_permissions_role ON permissions(role);
CREATE INDEX idx_audit_logs_tenant ON audit_logs(tenant_id);
CREATE INDEX idx_audit_logs_created ON audit_logs(created_at);
CREATE INDEX idx_notification_configs_school ON notification_configs(school_id);

-- Create view for active records (soft delete filter)
CREATE OR REPLACE VIEW active_schools AS
SELECT * FROM schools WHERE deleted_at IS NULL;

CREATE OR REPLACE VIEW active_users AS
SELECT * FROM users WHERE deleted_at IS NULL;

CREATE OR REPLACE VIEW active_campuses AS
SELECT * FROM campuses WHERE deleted_at IS NULL;

-- =====================================================
-- NEW TABLES (Phase 1.5 Enhancement)
-- =====================================================

-- Classes table (needed for class-scoped permissions)
CREATE TABLE classes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES schools(id),
    name VARCHAR(100) NOT NULL,
    grade_level VARCHAR(50),
    section VARCHAR(50),
    academic_year VARCHAR(20),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE,
    deleted_by UUID
);

-- Class enrollments (teacher-class and student-class mappings)
CREATE TABLE class_enrollments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    class_id UUID NOT NULL REFERENCES classes(id),
    user_id UUID NOT NULL REFERENCES users(id),
    role VARCHAR(20) NOT NULL CHECK (role IN ('teacher', 'student')),
    enrolled_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    is_active BOOLEAN DEFAULT true,
    UNIQUE(class_id, user_id)
);

-- Admin Permissions (delegated permissions per admin)
CREATE TABLE admin_permissions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    admin_user_id UUID NOT NULL REFERENCES users(id),
    granted_by_user_id UUID NOT NULL REFERENCES users(id),
    permission_key VARCHAR(100) NOT NULL, -- e.g., 'send_notifications', 'manage_students'
    is_enabled BOOLEAN DEFAULT true,
    granted_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    revoked_at TIMESTAMP WITH TIME ZONE,
    UNIQUE(admin_user_id, permission_key)
);

-- Device Tokens (for NFC/biometric attendance hardware)
CREATE TABLE device_tokens (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES schools(id),
    device_name VARCHAR(100) NOT NULL,
    device_type VARCHAR(50) NOT NULL CHECK (device_type IN ('nfc_reader', 'biometric', 'tablet_kiosk')),
    token_hash VARCHAR(255) NOT NULL UNIQUE, -- hashed device token
    public_key TEXT, -- for signature verification
    is_active BOOLEAN DEFAULT true,
    last_seen_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Lecture Videos table
CREATE TABLE lecture_videos (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    class_id UUID NOT NULL REFERENCES classes(id),
    teacher_id UUID NOT NULL REFERENCES users(id),
    title VARCHAR(255) NOT NULL,
    description TEXT,
    video_url TEXT NOT NULL, -- S3 presigned URL or CDN link
    thumbnail_url TEXT,
    duration_seconds INTEGER,
    is_published BOOLEAN DEFAULT false,
    published_at TIMESTAMP WITH TIME ZONE,
    view_count INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE,
    deleted_by UUID
);

-- Assignments table (enhanced for submissions)
CREATE TABLE assignments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    class_id UUID NOT NULL REFERENCES classes(id),
    teacher_id UUID NOT NULL REFERENCES users(id),
    title VARCHAR(255) NOT NULL,
    description TEXT,
    instructions TEXT,
    due_date TIMESTAMP WITH TIME ZONE NOT NULL,
    max_score DECIMAL(5,2),
    assignment_type VARCHAR(50) DEFAULT 'homework', -- homework, quiz, test, project
    attachments JSONB DEFAULT '[]', -- [{url, filename, size}]
    is_published BOOLEAN DEFAULT false,
    allow_late_submission BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE,
    deleted_by UUID
);

-- Assignment Submissions table
CREATE TABLE assignment_submissions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    assignment_id UUID NOT NULL REFERENCES assignments(id),
    student_id UUID NOT NULL REFERENCES users(id),
    submission_type VARCHAR(50) NOT NULL CHECK (submission_type IN ('text', 'file', 'url', 'marked_done')),
    text_content TEXT,
    file_url TEXT, -- S3 URL
    file_name VARCHAR(255),
    url_link TEXT,
    submitted_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    is_late BOOLEAN DEFAULT false,
    -- Grading (by teacher)
    score DECIMAL(5,2),
    feedback TEXT,
    graded_by UUID REFERENCES users(id),
    graded_at TIMESTAMP WITH TIME ZONE,
    -- Status tracking
    status VARCHAR(50) DEFAULT 'submitted' CHECK (status IN ('draft', 'submitted', 'graded', 'returned')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(assignment_id, student_id)
);

-- Login Sessions (for tracking unique logins per account)
CREATE TABLE login_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    session_token_hash VARCHAR(255) NOT NULL,
    ip_address INET,
    user_agent TEXT,
    device_fingerprint VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    last_activity_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    is_active BOOLEAN DEFAULT true
);

-- Attendance table (enhanced with device validation)
CREATE TABLE attendance_records (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    class_id UUID NOT NULL REFERENCES classes(id),
    student_id UUID NOT NULL REFERENCES users(id),
    recorded_by UUID NOT NULL REFERENCES users(id),
    device_token_id UUID REFERENCES device_tokens(id), -- NULL = manual entry (legacy)
    attendance_date DATE NOT NULL,
    status VARCHAR(20) NOT NULL CHECK (status IN ('present', 'absent', 'late', 'excused')),
    check_in_time TIME WITH TIME ZONE,
    check_out_time TIME WITH TIME ZONE,
    notes TEXT,
    recorded_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    -- Hardware verification
    hardware_verified BOOLEAN DEFAULT false,
    hardware_signature TEXT, -- cryptographic signature from device
    UNIQUE(class_id, student_id, attendance_date)
);

-- Parent-Child relationships
CREATE TABLE parent_child_links (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    parent_id UUID NOT NULL REFERENCES users(id),
    child_id UUID NOT NULL REFERENCES users(id),
    relationship VARCHAR(50) DEFAULT 'parent', -- parent, guardian, emergency_contact
    is_primary BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(parent_id, child_id)
);

-- Additional RBAC permissions for new resources
INSERT INTO permissions (role, resource, action, is_allowed, conditions) VALUES
-- Lecture Videos
('teacher', 'lecture_videos', 'create', true, '{"own_classes": true}'),
('teacher', 'lecture_videos', 'read', true, '{"own_classes": true}'),
('teacher', 'lecture_videos', 'update', true, '{"own_classes": true}'),
('teacher', 'lecture_videos', 'delete', true, '{"own_classes": true}'),
('student', 'lecture_videos', 'read', true, '{"enrolled_classes": true}'),
-- Assignment Submissions
('student', 'submissions', 'create', true, '{"own_assignments": true}'),
('student', 'submissions', 'read', true, '{"self_only": true}'),
('student', 'submissions', 'update', true, '{"own_submissions": true, "before_grading": true}'),
('teacher', 'submissions', 'read', true, '{"own_classes": true}'),
('teacher', 'submissions', 'update', true, '{"grading_only": true, "own_classes": true}'),
('parent', 'submissions', 'read', true, '{"own_children": true}'),
-- Attendance with hardware requirement
('teacher', 'attendance', 'create', true, '{"own_classes": true, "hardware_required": true}'),
-- Admin delegated permissions
('admin', 'notifications', 'create', true, '{"delegated": true, "check_admin_permissions": true}'),
('admin', 'users', 'create', true, '{"delegated": true}'),
('admin', 'users', 'update', true, '{"delegated": true}'),
('admin', 'users', 'delete', false, '{"request_only": true}'),
-- Login monitoring (Business Owner only)
('business_owner', 'login_sessions', 'read', true, '{}'),
-- Payments
('student', 'payments', 'create', true, '{"own_family": true}');

-- Create indexes for new tables
CREATE INDEX idx_classes_school ON classes(school_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_class_enrollments_class ON class_enrollments(class_id);
CREATE INDEX idx_class_enrollments_user ON class_enrollments(user_id);
CREATE INDEX idx_admin_permissions_admin ON admin_permissions(admin_user_id);
CREATE INDEX idx_device_tokens_school ON device_tokens(school_id);
CREATE INDEX idx_lecture_videos_class ON lecture_videos(class_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_assignments_class ON assignments(class_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_submissions_assignment ON assignment_submissions(assignment_id);
CREATE INDEX idx_submissions_student ON assignment_submissions(student_id);
CREATE INDEX idx_attendance_class_date ON attendance_records(class_id, attendance_date);
CREATE INDEX idx_login_sessions_user ON login_sessions(user_id);
CREATE INDEX idx_parent_child_parent ON parent_child_links(parent_id);
CREATE INDEX idx_parent_child_child ON parent_child_links(child_id);

-- Views for new tables
CREATE OR REPLACE VIEW active_lecture_videos AS
SELECT * FROM lecture_videos WHERE deleted_at IS NULL AND is_published = true;

CREATE OR REPLACE VIEW active_assignments AS
SELECT * FROM assignments WHERE deleted_at IS NULL AND is_published = true;

