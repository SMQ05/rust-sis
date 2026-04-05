-- Student Leaves Table
-- For student leave applications and tracking

-- Student Leave Types (school-specific)
CREATE TABLE IF NOT EXISTS student_leave_types (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    name VARCHAR(50) NOT NULL,
    code VARCHAR(20) NOT NULL,
    description TEXT,
    
    -- Configuration
    max_days_per_year INTEGER DEFAULT 0, -- 0 means unlimited
    requires_document BOOLEAN DEFAULT false,
    requires_approval BOOLEAN DEFAULT true,
    
    -- Applicability
    applicable_for_classes JSONB DEFAULT '[]', -- empty means all classes
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, code)
);

-- Student Leave Requests
CREATE TABLE IF NOT EXISTS student_leaves (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- Student Info
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    leave_type_id UUID NOT NULL REFERENCES student_leave_types(id) ON DELETE CASCADE,
    
    -- Leave Details
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    reason TEXT NOT NULL,
    document_url VARCHAR(500),
    
    -- Status Workflow: pending -> reviewed -> approved/rejected
    status VARCHAR(20) NOT NULL DEFAULT 'pending' 
        CHECK (status IN ('pending', 'reviewed', 'approved', 'rejected', 'cancelled')),
    
    -- Review/Approval Tracking
    reviewed_by UUID REFERENCES staff(id),
    reviewed_at TIMESTAMPTZ,
    review_remarks TEXT,
    
    approved_by UUID REFERENCES staff(id),
    approved_at TIMESTAMPTZ,
    approval_remarks TEXT,
    
    -- Metadata
    applied_at TIMESTAMPTZ DEFAULT NOW(),
    cancelled_at TIMESTAMPTZ,
    cancellation_reason TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Ensure start_date <= end_date
    CONSTRAINT valid_date_range CHECK (start_date <= end_date)
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_student_leave_types_school ON student_leave_types(school_id);
CREATE INDEX IF NOT EXISTS idx_student_leave_types_active ON student_leave_types(is_active);

CREATE INDEX IF NOT EXISTS idx_student_leaves_school ON student_leaves(school_id);
CREATE INDEX IF NOT EXISTS idx_student_leaves_student ON student_leaves(student_id);
CREATE INDEX IF NOT EXISTS idx_student_leaves_status ON student_leaves(status);
CREATE INDEX IF NOT EXISTS idx_student_leaves_dates ON student_leaves(start_date, end_date);
CREATE INDEX IF NOT EXISTS idx_student_leaves_applied ON student_leaves(applied_at);

-- Create triggers
CREATE TRIGGER update_student_leave_types_updated_at BEFORE UPDATE ON student_leave_types
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_student_leaves_updated_at BEFORE UPDATE ON student_leaves
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert default student leave types for demo school
DO $$
DECLARE
    v_school_id UUID;
BEGIN
    -- Get the demo school ID
    SELECT id INTO v_school_id FROM saas_schools WHERE subdomain = 'demo' LIMIT 1;
    
    IF v_school_id IS NULL THEN
        RETURN;
    END IF;
    
    -- Insert default leave types
    INSERT INTO student_leave_types (school_id, name, code, description, max_days_per_year, requires_document, requires_approval)
    VALUES 
        (v_school_id, 'Sick Leave', 'SICK', 'Medical or health-related leave', 10, true, true),
        (v_school_id, 'Family Emergency', 'FAMILY', 'Urgent family matters', 5, false, true),
        (v_school_id, 'Personal Leave', 'PERSONAL', 'Personal reasons', 3, false, true),
        (v_school_id, 'Religious Observance', 'RELIGIOUS', 'Religious holidays or events', 5, false, true),
        (v_school_id, 'Academic Event', 'ACADEMIC', 'School-sanctioned academic activities', 10, false, false)
    ON CONFLICT (school_id, code) DO NOTHING;
END $$;
