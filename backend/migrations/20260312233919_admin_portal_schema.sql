-- =====================================================
-- Admin Portal Schema Migration
-- Creates restricted Admin role system with approval workflows
-- =====================================================

-- ============================================
-- 1. Approval Requests System
-- For actions requiring Institute Owner approval
-- ============================================
CREATE TABLE approval_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES schools(id),
    
    -- Who requested
    requested_by UUID NOT NULL REFERENCES users(id),
    requester_role VARCHAR(50) NOT NULL,
    
    -- What is being requested
    request_type VARCHAR(50) NOT NULL, 
    -- 'staff_termination', 'student_dismissal', 'assign_financial_admin', 
    -- 'assign_exam_admin', 'fee_waiver', 'bulk_notification', 'role_change'
    
    -- Request details
    target_type VARCHAR(50) NOT NULL, -- 'staff', 'student', 'role', 'fee', 'user'
    target_id UUID,
    request_data JSONB NOT NULL DEFAULT '{}',
    reason TEXT NOT NULL,
    
    -- Status
    status VARCHAR(20) DEFAULT 'pending', -- 'pending', 'approved', 'rejected', 'cancelled'
    
    -- Review details
    reviewed_by UUID REFERENCES users(id),
    review_note TEXT,
    reviewed_at TIMESTAMPTZ,
    
    -- Audit
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_approval_requests_school ON approval_requests(school_id);
CREATE INDEX idx_approval_requests_status ON approval_requests(status);
CREATE INDEX idx_approval_requests_requester ON approval_requests(requested_by);
CREATE INDEX idx_approval_requests_created ON approval_requests(created_at DESC);

-- ============================================
-- 2. Custom Roles System
-- Admin-created operational roles
-- ============================================
CREATE TABLE custom_roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES schools(id),
    
    -- Role definition
    name VARCHAR(50) NOT NULL,
    description TEXT,
    
    -- Permissions (granular)
    permissions JSONB NOT NULL DEFAULT '{}',
    -- {
    --   "staff_management": {"view": true, "create": true, "edit": true, "suspend": true},
    --   "student_registration": {"view": true, "create": true},
    --   "attendance_monitoring": {"view": true, "mark": true},
    --   "event_coordination": {"view": true, "create": true},
    --   "notifications": {"view": true, "send_staff": true, "send_teachers": true},
    --   "department_operations": {"view": true, "manage": true}
    -- }
    
    -- Who created it
    created_by UUID NOT NULL REFERENCES users(id),
    
    -- Is this a protected role?
    is_protected BOOLEAN DEFAULT false,
    
    -- Status
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, name)
);

CREATE INDEX idx_custom_roles_school ON custom_roles(school_id);
CREATE INDEX idx_custom_roles_active ON custom_roles(school_id, is_active);

-- ============================================
-- 3. User Roles Junction Table
-- Many-to-many: users can have multiple roles
-- ============================================
CREATE TABLE user_roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_type VARCHAR(50) NOT NULL, -- 'system', 'custom'
    role_name VARCHAR(50) NOT NULL, -- 'teacher', 'admission_officer', etc.
    custom_role_id UUID REFERENCES custom_roles(id),
    
    -- Who assigned
    assigned_by UUID NOT NULL REFERENCES users(id),
    assigned_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Status
    is_active BOOLEAN DEFAULT true,
    
    UNIQUE(user_id, role_name)
);

CREATE INDEX idx_user_roles_user ON user_roles(user_id);
CREATE INDEX idx_user_roles_role ON user_roles(role_name);
CREATE INDEX idx_user_roles_active ON user_roles(user_id, is_active);

-- ============================================
-- 4. Role Change Audit Logs
-- Track all role assignments and removals
-- ============================================
CREATE TABLE role_change_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES schools(id),
    
    -- Who made the change
    actor_id UUID NOT NULL REFERENCES users(id),
    actor_role VARCHAR(50) NOT NULL,
    
    -- What changed
    action VARCHAR(50) NOT NULL, -- 'assign', 'remove', 'create_custom', 'delete_custom', 'suspend'
    target_user_id UUID REFERENCES users(id),
    
    -- Role details
    role_name VARCHAR(50),
    previous_role VARCHAR(50),
    new_role VARCHAR(50),
    
    -- Was this an approval-based change?
    approval_request_id UUID REFERENCES approval_requests(id),
    
    -- Reason
    reason TEXT,
    
    -- Audit
    created_at TIMESTAMPTZ DEFAULT NOW(),
    ip_address INET,
    user_agent TEXT
);

CREATE INDEX idx_role_change_logs_school ON role_change_logs(school_id);
CREATE INDEX idx_role_change_logs_target ON role_change_logs(target_user_id);
CREATE INDEX idx_role_change_logs_created ON role_change_logs(created_at DESC);

-- ============================================
-- 5. Departments
-- Department management for Admin
-- ============================================
CREATE TABLE departments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES schools(id),
    
    name VARCHAR(100) NOT NULL,
    code VARCHAR(20),
    description TEXT,
    
    -- Department head
    head_staff_id UUID REFERENCES staff(id),
    
    -- Contact
    email VARCHAR(255),
    phone VARCHAR(20),
    
    -- Status
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, name)
);

CREATE INDEX idx_departments_school ON departments(school_id);
CREATE INDEX idx_departments_head ON departments(head_staff_id);

-- Add department_id to staff table if not exists
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'staff' AND column_name = 'department_id'
    ) THEN
        ALTER TABLE staff ADD COLUMN department_id UUID REFERENCES departments(id);
    END IF;
END $$;

-- Add account_status to staff table if not exists
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'staff' AND column_name = 'account_status'
    ) THEN
        ALTER TABLE staff ADD COLUMN account_status VARCHAR(20) DEFAULT 'active';
    END IF;
END $$;

-- ============================================
-- 6. Staff Activity Logs
-- Timeline of all staff-related activities
-- ============================================
CREATE TABLE staff_activity_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES schools(id),
    
    staff_id UUID NOT NULL REFERENCES staff(id),
    
    activity_type VARCHAR(50) NOT NULL,
    -- 'profile_created', 'role_assigned', 'role_removed', 'department_changed',
    -- 'account_suspended', 'account_activated', 'account_reactivated', 'invitation_sent', 
    -- 'invitation_accepted', 'invitation_cancelled', 'profile_updated', 'status_changed'
    
    details JSONB DEFAULT '{}',
    
    -- Who performed the action
    performed_by UUID NOT NULL REFERENCES users(id),
    performed_by_role VARCHAR(50) NOT NULL,
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_staff_activity_logs_staff ON staff_activity_logs(staff_id);
CREATE INDEX idx_staff_activity_logs_type ON staff_activity_logs(activity_type);
CREATE INDEX idx_staff_activity_logs_created ON staff_activity_logs(created_at DESC);

-- ============================================
-- 7. Staff Invitations
-- Onboarding workflow for new staff
-- ============================================
CREATE TABLE staff_invitations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES schools(id),
    
    -- Invitation details
    email VARCHAR(255) NOT NULL,
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    
    -- Proposed assignment
    department_id UUID REFERENCES departments(id),
    proposed_roles TEXT[],
    
    -- Token for invitation link
    token VARCHAR(255) UNIQUE NOT NULL,
    
    -- Status
    status VARCHAR(20) DEFAULT 'pending', -- 'pending', 'accepted', 'expired', 'cancelled'
    
    -- Who invited
    invited_by UUID NOT NULL REFERENCES users(id),
    
    -- Timestamps
    expires_at TIMESTAMPTZ NOT NULL,
    accepted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_staff_invitations_token ON staff_invitations(token);
CREATE INDEX idx_staff_invitations_email ON staff_invitations(email);
CREATE INDEX idx_staff_invitations_school ON staff_invitations(school_id, status);

-- ============================================
-- 8. Admin Action Limits & Logs
-- Rate limiting for Admin actions
-- ============================================
CREATE TABLE admin_action_limits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES schools(id),
    
    action_type VARCHAR(50) NOT NULL,
    -- 'staff_create', 'role_change', 'notification_send', 'department_create'
    
    hourly_limit INTEGER NOT NULL DEFAULT 20,
    daily_limit INTEGER NOT NULL DEFAULT 100,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, action_type)
);

-- Action logs for rate limiting
CREATE TABLE admin_action_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES schools(id),
    user_id UUID NOT NULL REFERENCES users(id),
    action_type VARCHAR(50) NOT NULL,
    details JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_admin_action_logs_lookup ON admin_action_logs(school_id, user_id, action_type, created_at);

-- Insert default limits for existing schools
INSERT INTO admin_action_limits (school_id, action_type, hourly_limit, daily_limit)
SELECT id, 'staff_create', 20, 100 FROM schools
ON CONFLICT (school_id, action_type) DO NOTHING;

INSERT INTO admin_action_limits (school_id, action_type, hourly_limit, daily_limit)
SELECT id, 'role_change', 50, 200 FROM schools
ON CONFLICT (school_id, action_type) DO NOTHING;

INSERT INTO admin_action_limits (school_id, action_type, hourly_limit, daily_limit)
SELECT id, 'notification_send', 10, 100 FROM schools
ON CONFLICT (school_id, action_type) DO NOTHING;

INSERT INTO admin_action_limits (school_id, action_type, hourly_limit, daily_limit)
SELECT id, 'department_create', 5, 20 FROM schools
ON CONFLICT (school_id, action_type) DO NOTHING;

-- ============================================
-- 9. Sub-Admin Permissions
-- Granular permissions for Sub-Admins
-- ============================================
CREATE TABLE sub_admin_permissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    
    -- Granular permissions
    permissions JSONB NOT NULL DEFAULT '{}',
    -- {
    --   "can_manage_staff": true,
    --   "can_manage_departments": false,
    --   "can_send_notifications": true,
    --   "can_view_approvals": true,
    --   "managed_departments": ["uuid1", "uuid2"]
    -- }
    
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(user_id)
);

CREATE INDEX idx_sub_admin_permissions_user ON sub_admin_permissions(user_id);

-- ============================================
-- 10. Admin Notifications
-- Notifications sent by Admin (separate from system notifications)
-- ============================================
CREATE TABLE admin_notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES schools(id),
    
    sender_id UUID NOT NULL REFERENCES users(id),
    
    title VARCHAR(200) NOT NULL,
    content TEXT NOT NULL,
    
    target_type VARCHAR(50) NOT NULL, -- 'teachers', 'staff', 'departments', 'roles'
    target_ids UUID[],
    recipient_count INTEGER DEFAULT 0,
    
    -- Delivery status
    sent_via_email BOOLEAN DEFAULT false,
    sent_via_push BOOLEAN DEFAULT false,
    sent_via_in_app BOOLEAN DEFAULT true,
    
    -- Timestamps
    sent_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_admin_notifications_school ON admin_notifications(school_id);
CREATE INDEX idx_admin_notifications_sender ON admin_notifications(sender_id);

-- ============================================
-- 11. Staff Profile Fields Enhancement
-- Add missing fields for complete staff profiles
-- ============================================

-- Add employment_type if not exists
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'staff' AND column_name = 'employment_type'
    ) THEN
        ALTER TABLE staff ADD COLUMN employment_type VARCHAR(20) DEFAULT 'full_time';
    END IF;
END $$;

-- Add emergency_contact if not exists  
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'staff' AND column_name = 'emergency_contact'
    ) THEN
        ALTER TABLE staff ADD COLUMN emergency_contact JSONB DEFAULT '{}';
    END IF;
END $$;

-- ============================================
-- 12. Update existing users to support multiple roles
-- Create initial user_roles entries for existing users
-- ============================================

INSERT INTO user_roles (user_id, role_type, role_name, assigned_by)
SELECT 
    id as user_id,
    'system' as role_type,
    role as role_name,
    id as assigned_by  -- Self-assigned for existing
FROM users
WHERE role IS NOT NULL
  AND NOT EXISTS (
      SELECT 1 FROM user_roles ur WHERE ur.user_id = users.id
  )
ON CONFLICT (user_id, role_name) DO NOTHING;

-- ============================================
-- 13. Create views for easier querying
-- ============================================

-- View: Staff with roles
CREATE OR REPLACE VIEW staff_with_roles AS
SELECT 
    s.id,
    s.staff_id,
    s.first_name || ' ' || s.last_name as full_name,
    u.email,
    s.phone,
    s.department_id,
    d.name as department_name,
    s.position,
    s.employment_type,
    s.joining_date,
    s.account_status,
    s.is_active,
    s.school_id,
    ARRAY_AGG(DISTINCT ur.role_name) FILTER (WHERE ur.is_active = true) as roles
FROM staff s
JOIN users u ON s.user_id = u.id
LEFT JOIN departments d ON s.department_id = d.id
LEFT JOIN user_roles ur ON u.id = ur.user_id
GROUP BY s.id, u.email, d.name;

-- View: Pending approval requests with details
CREATE OR REPLACE VIEW pending_approval_requests AS
SELECT 
    ar.*,
    u.first_name || ' ' || u.last_name as requester_name,
    u.email as requester_email,
    CASE ar.target_type
        WHEN 'staff' THEN (SELECT first_name || ' ' || last_name FROM staff WHERE id = ar.target_id)
        WHEN 'user' THEN (SELECT first_name || ' ' || last_name FROM users WHERE id = ar.target_id)
        ELSE NULL
    END as target_name
FROM approval_requests ar
JOIN users u ON ar.requested_by = u.id
WHERE ar.status = 'pending';

-- ============================================
-- 14. Add comments for documentation
-- ============================================

COMMENT ON TABLE approval_requests IS 'Tracks sensitive actions requiring Institute Owner approval';
COMMENT ON TABLE custom_roles IS 'Custom operational roles created by Admin';
COMMENT ON TABLE user_roles IS 'Junction table for many-to-many user-role relationships';
COMMENT ON TABLE role_change_logs IS 'Audit trail for all role assignments and changes';
COMMENT ON TABLE departments IS 'Departments within a school';
COMMENT ON TABLE staff_activity_logs IS 'Timeline of staff-related activities';
COMMENT ON TABLE staff_invitations IS 'Pending staff invitations for onboarding';
COMMENT ON TABLE admin_action_limits IS 'Rate limits for Admin actions';
COMMENT ON TABLE admin_action_logs IS 'Logs of Admin actions for rate limiting';
COMMENT ON TABLE sub_admin_permissions IS 'Granular permissions for Sub-Admins';
COMMENT ON TABLE admin_notifications IS 'Notifications sent by Admin to staff';
