-- Behavior Records Module
-- Student incident tracking and behavior management

-- Behavior Categories
CREATE TABLE IF NOT EXISTS behavior_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    name VARCHAR(100) NOT NULL,
    code VARCHAR(20) NOT NULL,
    description TEXT,
    
    -- Category type
    category_type VARCHAR(20) CHECK (category_type IN ('positive', 'negative', 'neutral')),
    
    -- Points system
    points INTEGER DEFAULT 0, -- Positive for good behavior, negative for incidents
    
    -- Severity (for negative behaviors)
    default_severity VARCHAR(20) CHECK (default_severity IN ('low', 'medium', 'high', 'critical')),
    
    -- Actions
    requires_parent_notification BOOLEAN DEFAULT false,
    requires_counselor_notification BOOLEAN DEFAULT false,
    requires_principal_notification BOOLEAN DEFAULT false,
    
    -- Follow up
    requires_follow_up BOOLEAN DEFAULT false,
    default_follow_up_days INTEGER,
    
    display_order INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, code)
);

-- Behavior Incidents (Enhanced version)
CREATE TABLE IF NOT EXISTS behavior_incidents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- Student involved
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    
    -- Category
    category_id UUID REFERENCES behavior_categories(id),
    
    -- Incident details
    title VARCHAR(300) NOT NULL,
    description TEXT NOT NULL,
    
    -- Date and location
    incident_date DATE NOT NULL,
    incident_time TIME,
    location VARCHAR(200),
    
    -- Severity
    severity VARCHAR(20) NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
    
    -- Reporter
    reported_by UUID NOT NULL REFERENCES staff(id),
    reported_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Witnesses (stored as JSON array)
    witnesses JSONB DEFAULT '[]',
    -- [{"name": "...", "contact": "...", "statement": "..."}]
    
    -- Students involved (if multiple)
    other_students_involved JSONB DEFAULT '[]',
    -- [student_id1, student_id2]
    
    -- Action taken
    action_taken TEXT,
    disciplinary_action VARCHAR(50) CHECK (disciplinary_action IN (
        'verbal_warning', 'written_warning', 'detention', 'suspension', 
        'expulsion', 'counseling', 'community_service', 'other', 'none'
    )),
    
    -- Suspension details (if applicable)
    suspension_start_date DATE,
    suspension_end_date DATE,
    suspension_days INTEGER,
    
    -- Resolution
    resolution_notes TEXT,
    resolved_by UUID REFERENCES staff(id),
    resolved_at TIMESTAMPTZ,
    is_resolved BOOLEAN DEFAULT false,
    
    -- Parent notification
    parent_notified BOOLEAN DEFAULT false,
    parent_notified_at TIMESTAMPTZ,
    parent_notification_method VARCHAR(20) CHECK (parent_notification_method IN ('sms', 'email', 'phone', 'in_person', 'app')),
    parent_acknowledgment TEXT,
    parent_acknowledged_at TIMESTAMPTZ,
    
    -- Follow up
    requires_follow_up BOOLEAN DEFAULT false,
    follow_up_date DATE,
    follow_up_notes TEXT,
    follow_up_completed BOOLEAN DEFAULT false,
    follow_up_completed_at TIMESTAMPTZ,
    
    -- Attachments
    attachments JSONB DEFAULT '[]',
    -- [{"url": "...", "name": "...", "type": "image/pdf"}]
    
    -- Confidential flag
    is_confidential BOOLEAN DEFAULT false,
    
    -- Status
    status VARCHAR(20) DEFAULT 'open' CHECK (status IN ('open', 'under_review', 'resolved', 'escalated', 'closed')),
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Positive Behavior Records (Merits/Awards)
CREATE TABLE IF NOT EXISTS behavior_rewards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    
    category_id UUID REFERENCES behavior_categories(id),
    
    -- Reward details
    title VARCHAR(200) NOT NULL,
    description TEXT,
    
    -- Points
    points INTEGER DEFAULT 0,
    
    -- Awarded by
    awarded_by UUID NOT NULL REFERENCES staff(id),
    awarded_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Recognition
    recognition_type VARCHAR(50) CHECK (recognition_type IN (
        'verbal_praise', 'certificate', 'merit_badge', 'house_points', 
        'scholar_badge', 'special_award', 'other'
    )),
    
    -- Public recognition
    display_on_notice_board BOOLEAN DEFAULT false,
    notify_parents BOOLEAN DEFAULT true,
    
    -- Certificate
    certificate_url VARCHAR(500),
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Student Behavior Points Summary
CREATE TABLE IF NOT EXISTS student_behavior_summary (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    academic_year_id UUID REFERENCES academic_years(id),
    
    -- Points summary
    total_positive_points INTEGER DEFAULT 0,
    total_negative_points INTEGER DEFAULT 0,
    net_points INTEGER GENERATED ALWAYS AS (total_positive_points - total_negative_points) STORED,
    
    -- Incidents count
    total_incidents INTEGER DEFAULT 0,
    minor_incidents INTEGER DEFAULT 0,
    major_incidents INTEGER DEFAULT 0,
    critical_incidents INTEGER DEFAULT 0,
    
    -- Rewards count
    total_rewards INTEGER DEFAULT 0,
    
    -- Current standing
    behavior_grade VARCHAR(10), -- A, B, C, D, F
    conduct_remarks TEXT,
    
    -- Calculated
    calculated_at TIMESTAMPTZ DEFAULT NOW(),
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, student_id, academic_year_id)
);

-- Behavior Improvement Plans (for students with recurring issues)
CREATE TABLE IF NOT EXISTS behavior_improvement_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    
    -- Plan details
    title VARCHAR(200) NOT NULL,
    description TEXT,
    
    -- Goals
    goals TEXT,
    intervention_strategies TEXT,
    support_needed TEXT,
    
    -- Timeline
    start_date DATE NOT NULL,
    review_date DATE,
    end_date DATE,
    
    -- Team
    counselor_id UUID REFERENCES staff(id),
    teacher_id UUID REFERENCES staff(id),
    parent_id UUID REFERENCES parents(id),
    
    -- Progress
    progress_percentage INTEGER DEFAULT 0,
    progress_notes TEXT,
    
    -- Status
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'completed', 'cancelled')),
    
    created_by UUID REFERENCES staff(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Counselor Notes (Additional notes from counselor meetings)
CREATE TABLE IF NOT EXISTS counselor_notes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    counselor_id UUID NOT NULL REFERENCES staff(id),
    
    -- Related to incident (optional)
    incident_id UUID REFERENCES behavior_incidents(id),
    
    -- Note details
    note_type VARCHAR(50) CHECK (note_type IN ('general', 'incident_follow_up', 'improvement_plan', 'parent_meeting')),
    notes TEXT NOT NULL,
    
    -- Meeting details
    meeting_date DATE,
    meeting_duration_minutes INTEGER,
    
    -- Follow up
    follow_up_required BOOLEAN DEFAULT false,
    follow_up_date DATE,
    
    -- Confidential
    is_confidential BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes
CREATE INDEX idx_behavior_categories_school ON behavior_categories(school_id);
CREATE INDEX idx_behavior_categories_type ON behavior_categories(category_type);
CREATE INDEX idx_behavior_incidents_school ON behavior_incidents(school_id);
CREATE INDEX idx_behavior_incidents_student ON behavior_incidents(student_id);
CREATE INDEX idx_behavior_incidents_category ON behavior_incidents(category_id);
CREATE INDEX idx_behavior_incidents_date ON behavior_incidents(incident_date);
CREATE INDEX idx_behavior_incidents_severity ON behavior_incidents(severity);
CREATE INDEX idx_behavior_incidents_status ON behavior_incidents(status);
CREATE INDEX idx_behavior_rewards_school ON behavior_rewards(school_id);
CREATE INDEX idx_behavior_rewards_student ON behavior_rewards(student_id);
CREATE INDEX idx_student_behavior_summary_school ON student_behavior_summary(school_id);
CREATE INDEX idx_student_behavior_summary_student ON student_behavior_summary(student_id);
CREATE INDEX idx_behavior_improvement_plans_school ON behavior_improvement_plans(school_id);
CREATE INDEX idx_behavior_improvement_plans_student ON behavior_improvement_plans(student_id);
CREATE INDEX idx_counselor_notes_school ON counselor_notes(school_id);
CREATE INDEX idx_counselor_notes_student ON counselor_notes(student_id);

-- Create triggers
CREATE TRIGGER update_behavior_categories_updated_at BEFORE UPDATE ON behavior_categories
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_behavior_incidents_updated_at BEFORE UPDATE ON behavior_incidents
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_behavior_rewards_updated_at BEFORE UPDATE ON behavior_rewards
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_student_behavior_summary_updated_at BEFORE UPDATE ON student_behavior_summary
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_behavior_improvement_plans_updated_at BEFORE UPDATE ON behavior_improvement_plans
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert default behavior categories
INSERT INTO behavior_categories (school_id, name, code, category_type, points, default_severity, requires_parent_notification, display_order) 
SELECT id, 'Excellent Performance', 'EXCELLENT', 'positive', 10, null, false, 1 FROM saas_schools WHERE subdomain = 'demo'
ON CONFLICT DO NOTHING;

INSERT INTO behavior_categories (school_id, name, code, category_type, points, default_severity, requires_parent_notification, display_order) 
SELECT id, 'Good Behavior', 'GOOD_BEHAVIOR', 'positive', 5, null, false, 2 FROM saas_schools WHERE subdomain = 'demo'
ON CONFLICT DO NOTHING;

INSERT INTO behavior_categories (school_id, name, code, category_type, points, default_severity, requires_parent_notification, display_order) 
SELECT id, 'Helping Others', 'HELPING', 'positive', 5, null, false, 3 FROM saas_schools WHERE subdomain = 'demo'
ON CONFLICT DO NOTHING;

INSERT INTO behavior_categories (school_id, name, code, category_type, points, default_severity, requires_parent_notification, display_order) 
SELECT id, 'Late to Class', 'LATE', 'negative', -2, 'low', false, 4 FROM saas_schools WHERE subdomain = 'demo'
ON CONFLICT DO NOTHING;

INSERT INTO behavior_categories (school_id, name, code, category_type, points, default_severity, requires_parent_notification, display_order) 
SELECT id, 'Disruptive Behavior', 'DISRUPTIVE', 'negative', -5, 'medium', true, 5 FROM saas_schools WHERE subdomain = 'demo'
ON CONFLICT DO NOTHING;

INSERT INTO behavior_categories (school_id, name, code, category_type, points, default_severity, requires_parent_notification, requires_counselor_notification, display_order) 
SELECT id, 'Bullying', 'BULLYING', 'negative', -20, 'high', true, true, 6 FROM saas_schools WHERE subdomain = 'demo'
ON CONFLICT DO NOTHING;

INSERT INTO behavior_categories (school_id, name, code, category_type, points, default_severity, requires_parent_notification, requires_principal_notification, display_order) 
SELECT id, 'Violence', 'VIOLENCE', 'negative', -50, 'critical', true, true, 7 FROM saas_schools WHERE subdomain = 'demo'
ON CONFLICT DO NOTHING;
