-- Institute Owner Module Tables
-- Approval Workflow, Policy Management, and supporting tables

-- =============================================================================
-- Approval Requests Table
-- =============================================================================
CREATE TABLE IF NOT EXISTS approval_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    requester_id UUID NOT NULL REFERENCES users(id),
    requester_role VARCHAR(50) NOT NULL,
    action_type VARCHAR(50) NOT NULL, -- staff_termination, protected_role_assignment, student_dismissal, etc.
    target_id UUID NOT NULL,
    target_name VARCHAR(255) NOT NULL,
    target_type VARCHAR(50) NOT NULL, -- staff, student, user, etc.
    reason TEXT NOT NULL,
    details JSONB DEFAULT '{}',
    status VARCHAR(20) NOT NULL DEFAULT 'pending', -- pending, approved, rejected, cancelled
    reviewed_by UUID REFERENCES users(id),
    review_note TEXT,
    reviewed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for approval requests
CREATE INDEX IF NOT EXISTS idx_approval_requests_tenant ON approval_requests(tenant_id);
CREATE INDEX IF NOT EXISTS idx_approval_requests_status ON approval_requests(status);
CREATE INDEX IF NOT EXISTS idx_approval_requests_requester ON approval_requests(requester_id);
CREATE INDEX IF NOT EXISTS idx_approval_requests_action_type ON approval_requests(action_type);
CREATE INDEX IF NOT EXISTS idx_approval_requests_created_at ON approval_requests(created_at);

-- =============================================================================
-- Policies Table
-- =============================================================================
CREATE TABLE IF NOT EXISTS policies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    policy_type VARCHAR(50) NOT NULL, -- attendance, promotion, disciplinary, fee, admission, examination, general
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    effective_date DATE NOT NULL,
    applies_to VARCHAR(50)[] DEFAULT ARRAY['all'], -- students, staff, all, parents, teachers
    is_active BOOLEAN DEFAULT true,
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for policies
CREATE INDEX IF NOT EXISTS idx_policies_tenant ON policies(tenant_id);
CREATE INDEX IF NOT EXISTS idx_policies_type ON policies(policy_type);
CREATE INDEX IF NOT EXISTS idx_policies_active ON policies(is_active);

-- =============================================================================
-- Behavior Incidents Table (for disciplinary tracking)
-- =============================================================================
CREATE TABLE IF NOT EXISTS behavior_incidents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    student_id UUID REFERENCES students(id) ON DELETE SET NULL,
    staff_id UUID REFERENCES staff(id) ON DELETE SET NULL,
    incident_type VARCHAR(50) NOT NULL, -- disciplinary, academic, attendance, etc.
    description TEXT NOT NULL,
    severity VARCHAR(20) NOT NULL DEFAULT 'low', -- low, medium, high, critical
    action_taken TEXT,
    reported_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for behavior incidents
CREATE INDEX IF NOT EXISTS idx_behavior_incidents_school ON behavior_incidents(school_id);
CREATE INDEX IF NOT EXISTS idx_behavior_incidents_student ON behavior_incidents(student_id);
CREATE INDEX IF NOT EXISTS idx_behavior_incidents_severity ON behavior_incidents(severity);
CREATE INDEX IF NOT EXISTS idx_behavior_incidents_created ON behavior_incidents(created_at);

-- =============================================================================
-- Emergency Controls Table (fallback for when Redis is not available)
-- =============================================================================
CREATE TABLE IF NOT EXISTS emergency_controls (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    control_type VARCHAR(50) NOT NULL UNIQUE, -- financial_frozen, role_changes_disabled, exam_modifications_locked, notifications_disabled
    is_active BOOLEAN DEFAULT false,
    activated_by UUID REFERENCES users(id),
    activated_at TIMESTAMPTZ,
    reason TEXT,
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for emergency controls
CREATE INDEX IF NOT EXISTS idx_emergency_controls_tenant ON emergency_controls(tenant_id);
CREATE INDEX IF NOT EXISTS idx_emergency_controls_type ON emergency_controls(control_type);
CREATE INDEX IF NOT EXISTS idx_emergency_controls_active ON emergency_controls(is_active);

-- =============================================================================
-- Update Triggers
-- =============================================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Drop existing triggers if they exist (for idempotency)
DROP TRIGGER IF EXISTS update_approval_requests_updated_at ON approval_requests;
DROP TRIGGER IF EXISTS update_policies_updated_at ON policies;
DROP TRIGGER IF EXISTS update_behavior_incidents_updated_at ON behavior_incidents;
DROP TRIGGER IF EXISTS update_emergency_controls_updated_at ON emergency_controls;

-- Create triggers
CREATE TRIGGER update_approval_requests_updated_at
    BEFORE UPDATE ON approval_requests
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_policies_updated_at
    BEFORE UPDATE ON policies
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_behavior_incidents_updated_at
    BEFORE UPDATE ON behavior_incidents
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_emergency_controls_updated_at
    BEFORE UPDATE ON emergency_controls
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =============================================================================
-- Add comments for documentation
-- =============================================================================
COMMENT ON TABLE approval_requests IS 'Approval workflow requests requiring institute owner approval';
COMMENT ON TABLE policies IS 'Institutional policies and guidelines';
COMMENT ON TABLE behavior_incidents IS 'Student and staff disciplinary incidents';
COMMENT ON TABLE emergency_controls IS 'Emergency control flags for the institution';
