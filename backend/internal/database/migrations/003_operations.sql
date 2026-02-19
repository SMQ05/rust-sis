-- Migration: Attendance, Behavior, and Transport Operations
-- Description: Creates tables for attendance tracking, behavior management, and transport operations

-- ==================== ATTENDANCE TABLES ====================

-- Attendance Sessions: Daily attendance sessions per class
CREATE TABLE IF NOT EXISTS attendance_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL,
    class_id UUID NOT NULL,
    teacher_id UUID NOT NULL,
    session_date DATE NOT NULL,
    session_type VARCHAR(20) NOT NULL DEFAULT 'morning', -- morning, afternoon, full_day
    status VARCHAR(20) NOT NULL DEFAULT 'open', -- open, closed, cancelled
    started_at TIMESTAMPTZ,
    closed_at TIMESTAMPTZ,
    total_students INTEGER DEFAULT 0,
    present_count INTEGER DEFAULT 0,
    absent_count INTEGER DEFAULT 0,
    late_count INTEGER DEFAULT 0,
    excused_count INTEGER DEFAULT 0,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID
);

-- Attendance Codes: Custom attendance codes (present, absent, late, excused, medical)
CREATE TABLE IF NOT EXISTS attendance_codes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL,
    code VARCHAR(20) NOT NULL,
    name VARCHAR(100) NOT NULL,
    type VARCHAR(20) NOT NULL CHECK (type IN ('present', 'absent', 'late', 'excused', 'medical')),
    color VARCHAR(7),
    requires_note BOOLEAN DEFAULT FALSE,
    requires_approval BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    sort_order INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

-- Attendance Records: Student attendance records with hardware verification
CREATE TABLE IF NOT EXISTS attendance_records (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL,
    class_id UUID NOT NULL,
    student_id UUID NOT NULL,
    session_id UUID,
    recorded_by UUID NOT NULL,
    device_token_id UUID,
    attendance_date DATE NOT NULL,
    status VARCHAR(20) NOT NULL CHECK (status IN ('present', 'absent', 'late', 'excused', 'medical')),
    attendance_code_id UUID,
    check_in_time TIMETZ,
    check_out_time TIMETZ,
    check_in_location TEXT, -- GPS coordinates
    check_out_location TEXT,
    notes TEXT,
    parent_notified BOOLEAN DEFAULT FALSE,
    notified_at TIMESTAMPTZ,
    excuse_reason TEXT,
    excuse_document_url TEXT,
    approved_by UUID,
    approved_at TIMESTAMPTZ,
    hardware_verified BOOLEAN DEFAULT FALSE,
    hardware_signature TEXT,
    verification_type VARCHAR(50), -- manual, nfc, biometric, qr
    recorded_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Holiday Calendar: School holidays and schedules
CREATE TABLE IF NOT EXISTS holiday_calendars (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    holiday_type VARCHAR(50) NOT NULL CHECK (holiday_type IN ('holiday', 'event', 'exam_week', 'early_dismissal')),
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    is_recurring BOOLEAN DEFAULT FALSE,
    recurrence_rule TEXT, -- iCal RRULE format
    affects_attendance BOOLEAN DEFAULT TRUE,
    is_school_day BOOLEAN DEFAULT FALSE,
    start_time TIMETZ,
    end_time TIMETZ,
    color VARCHAR(7),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

-- ==================== BEHAVIOR TABLES ====================

-- Behavior Incidents: Behavior logging with severity levels
CREATE TABLE IF NOT EXISTS behavior_incidents (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL,
    student_id UUID NOT NULL,
    reporter_id UUID NOT NULL,
    class_id UUID,
    incident_date DATE NOT NULL,
    incident_time TIMETZ,
    location VARCHAR(255),
    category VARCHAR(100) NOT NULL, -- bullying, disruption, tardiness, etc.
    severity VARCHAR(20) NOT NULL CHECK (severity IN ('minor', 'moderate', 'major', 'critical')),
    status VARCHAR(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_review', 'resolved', 'escalated')),
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    witnesses JSONB DEFAULT '[]',
    evidence_urls JSONB DEFAULT '[]',
    action_taken TEXT,
    action_date DATE,
    resolved_by UUID,
    resolved_at TIMESTAMPTZ,
    resolution_notes TEXT,
    parent_notified BOOLEAN DEFAULT FALSE,
    parent_notified_at TIMESTAMPTZ,
    parent_response TEXT,
    requires_follow_up BOOLEAN DEFAULT FALSE,
    follow_up_date DATE,
    related_incident_id UUID,
    points INTEGER DEFAULT 0, -- Demerit points
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID
);

-- Merit Points: Positive behavior tracking
CREATE TABLE IF NOT EXISTS merit_points (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL,
    student_id UUID NOT NULL,
    awarded_by UUID NOT NULL,
    class_id UUID,
    points INTEGER NOT NULL DEFAULT 1,
    category VARCHAR(100) NOT NULL, -- academic, behavior, extracurricular, attendance
    title VARCHAR(255) NOT NULL,
    description TEXT,
    awarded_date DATE NOT NULL,
    parent_notified BOOLEAN DEFAULT FALSE,
    notified_at TIMESTAMPTZ,
    badge_url TEXT,
    is_redeemed BOOLEAN DEFAULT FALSE,
    redeemed_at TIMESTAMPTZ,
    redeemed_for TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

-- Detentions: Detention scheduling and tracking
CREATE TABLE IF NOT EXISTS detentions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL,
    student_id UUID NOT NULL,
    assigned_by UUID NOT NULL,
    incident_id UUID,
    scheduled_date DATE NOT NULL,
    start_time TIMETZ NOT NULL,
    end_time TIMETZ NOT NULL,
    location VARCHAR(255) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'served', 'missed', 'excused')),
    reason TEXT NOT NULL,
    notes TEXT,
    parent_notified BOOLEAN DEFAULT FALSE,
    notified_at TIMESTAMPTZ,
    served_at TIMESTAMPTZ,
    supervised_by UUID,
    supervisor_notes TEXT,
    rescheduled_from UUID,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

-- Conferences: Parent-teacher conference scheduling
CREATE TABLE IF NOT EXISTS conferences (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL,
    student_id UUID NOT NULL,
    teacher_id UUID NOT NULL,
    parent_id UUID NOT NULL,
    scheduled_date DATE NOT NULL,
    start_time TIMETZ NOT NULL,
    end_time TIMETZ NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'confirmed', 'completed', 'cancelled', 'rescheduled')),
    type VARCHAR(50) NOT NULL DEFAULT 'in_person', -- in_person, virtual, phone
    location VARCHAR(255),
    meeting_link TEXT,
    topic VARCHAR(255),
    agenda TEXT,
    parent_confirmed BOOLEAN DEFAULT FALSE,
    confirmed_at TIMESTAMPTZ,
    reminder_sent BOOLEAN DEFAULT FALSE,
    reminder_sent_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    cancellation_reason TEXT,
    rescheduled_from UUID,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

-- Conference Notes: Shared notes from conferences
CREATE TABLE IF NOT EXISTS conference_notes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    conference_id UUID NOT NULL,
    added_by UUID NOT NULL,
    note_type VARCHAR(50) NOT NULL CHECK (note_type IN ('discussion_point', 'action_item', 'follow_up', 'general')),
    content TEXT NOT NULL,
    is_private BOOLEAN DEFAULT FALSE,
    requires_action BOOLEAN DEFAULT FALSE,
    action_due_date DATE,
    action_completed BOOLEAN DEFAULT FALSE,
    completed_at TIMESTAMPTZ,
    completed_by UUID,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==================== TRANSPORT TABLES ====================

-- Transport Routes: GPS transport tracking
CREATE TABLE IF NOT EXISTS transport_routes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL,
    route_number VARCHAR(50) NOT NULL,
    route_name VARCHAR(255) NOT NULL,
    vehicle_number VARCHAR(50) NOT NULL,
    vehicle_type VARCHAR(50) NOT NULL CHECK (vehicle_type IN ('bus', 'van', 'car')),
    driver_id UUID,
    driver_name VARCHAR(255) NOT NULL,
    driver_phone VARCHAR(50),
    assistant_name VARCHAR(255),
    assistant_phone VARCHAR(50),
    capacity INTEGER NOT NULL,
    gps_device_id VARCHAR(100),
    gps_device_active BOOLEAN DEFAULT FALSE,
    current_latitude DECIMAL(10,8),
    current_longitude DECIMAL(11,8),
    last_location_at TIMESTAMPTZ,
    route_start_time TIMETZ,
    route_end_time TIMETZ,
    stops JSONB DEFAULT '[]',
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

-- Transport Alerts: Bus alerts for parents
CREATE TABLE IF NOT EXISTS transport_alerts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL,
    route_id UUID NOT NULL,
    alert_type VARCHAR(20) NOT NULL CHECK (alert_type IN ('delay', 'breakdown', 'route_change', 'emergency', 'arrival')),
    severity VARCHAR(20) NOT NULL DEFAULT 'info', -- info, warning, critical
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    affected_students JSONB DEFAULT '[]',
    estimated_delay INTEGER, -- in minutes
    location_lat DECIMAL(10,8),
    location_lng DECIMAL(11,8),
    resolved_at TIMESTAMPTZ,
    resolved_by UUID,
    resolution_notes TEXT,
    sent_to_parents BOOLEAN DEFAULT FALSE,
    sent_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Student Transport Assignments
CREATE TABLE IF NOT EXISTS student_transport_assignments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL,
    student_id UUID NOT NULL,
    route_id UUID NOT NULL,
    pickup_stop_id VARCHAR(50) NOT NULL,
    dropoff_stop_id VARCHAR(50) NOT NULL,
    pickup_time TIMETZ,
    dropoff_time TIMETZ,
    effective_from DATE NOT NULL,
    effective_until DATE,
    is_active BOOLEAN DEFAULT TRUE,
    special_needs TEXT,
    emergency_contact TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Attendance Analytics: Aggregated attendance data
CREATE TABLE IF NOT EXISTS attendance_analytics (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL,
    class_id UUID,
    student_id UUID,
    analytics_type VARCHAR(50) NOT NULL, -- daily, weekly, monthly
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,
    total_days INTEGER,
    present_days INTEGER,
    absent_days INTEGER,
    late_days INTEGER,
    excused_days INTEGER,
    medical_days INTEGER,
    attendance_rate DECIMAL(5,2),
    is_chronic_absentee BOOLEAN DEFAULT FALSE,
    trend_direction VARCHAR(20), -- improving, stable, declining
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Behavior Analytics: Aggregated behavior data
CREATE TABLE IF NOT EXISTS behavior_analytics (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL,
    student_id UUID NOT NULL,
    analytics_type VARCHAR(50) NOT NULL, -- weekly, monthly, yearly
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,
    incident_count INTEGER,
    minor_count INTEGER,
    moderate_count INTEGER,
    major_count INTEGER,
    critical_count INTEGER,
    merit_points_earned INTEGER,
    demerit_points INTEGER,
    net_behavior_score INTEGER,
    detention_count INTEGER,
    trend_direction VARCHAR(20), -- improving, stable, declining
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==================== INDEXES ====================

-- Attendance indexes
CREATE INDEX IF NOT EXISTS idx_attendance_sessions_school ON attendance_sessions(school_id);
CREATE INDEX IF NOT EXISTS idx_attendance_sessions_class ON attendance_sessions(class_id);
CREATE INDEX IF NOT EXISTS idx_attendance_sessions_date ON attendance_sessions(session_date);
CREATE INDEX IF NOT EXISTS idx_attendance_records_school ON attendance_records(school_id);
CREATE INDEX IF NOT EXISTS idx_attendance_records_student ON attendance_records(student_id);
CREATE INDEX IF NOT EXISTS idx_attendance_records_class ON attendance_records(class_id);
CREATE INDEX IF NOT EXISTS idx_attendance_records_date ON attendance_records(attendance_date);
CREATE INDEX IF NOT EXISTS idx_attendance_records_date_range ON attendance_records(attendance_date, school_id, class_id);
CREATE INDEX IF NOT EXISTS idx_holiday_calendars_school ON holiday_calendars(school_id);
CREATE INDEX IF NOT EXISTS idx_holiday_calendars_dates ON holiday_calendars(start_date, end_date);

-- Behavior indexes
CREATE INDEX IF NOT EXISTS idx_behavior_incidents_school ON behavior_incidents(school_id);
CREATE INDEX IF NOT EXISTS idx_behavior_incidents_student ON behavior_incidents(student_id);
CREATE INDEX IF NOT EXISTS idx_behavior_incidents_date ON behavior_incidents(incident_date);
CREATE INDEX IF NOT EXISTS idx_behavior_incidents_status ON behavior_incidents(status);
CREATE INDEX IF NOT EXISTS idx_behavior_incidents_severity ON behavior_incidents(severity);
CREATE INDEX IF NOT EXISTS idx_merit_points_school ON merit_points(school_id);
CREATE INDEX IF NOT EXISTS idx_merit_points_student ON merit_points(student_id);
CREATE INDEX IF NOT EXISTS idx_merit_points_date ON merit_points(awarded_date);
CREATE INDEX IF NOT EXISTS idx_detentions_school ON detentions(school_id);
CREATE INDEX IF NOT EXISTS idx_detentions_student ON detentions(student_id);
CREATE INDEX IF NOT EXISTS idx_detentions_date ON detentions(scheduled_date);
CREATE INDEX IF NOT EXISTS idx_conferences_school ON conferences(school_id);
CREATE INDEX IF NOT EXISTS idx_conferences_student ON conferences(student_id);
CREATE INDEX IF NOT EXISTS idx_conferences_teacher ON conferences(teacher_id);
CREATE INDEX IF NOT EXISTS idx_conferences_parent ON conferences(parent_id);
CREATE INDEX IF NOT EXISTS idx_conference_notes_conference ON conference_notes(conference_id);

-- Transport indexes
CREATE INDEX IF NOT EXISTS idx_transport_routes_school ON transport_routes(school_id);
CREATE INDEX IF NOT EXISTS idx_transport_routes_active ON transport_routes(school_id, is_active);
CREATE INDEX IF NOT EXISTS idx_transport_alerts_route ON transport_alerts(route_id);
CREATE INDEX IF NOT EXISTS idx_transport_alerts_school ON transport_alerts(school_id);
CREATE INDEX IF NOT EXISTS idx_student_transport_student ON student_transport_assignments(student_id);
CREATE INDEX IF NOT EXISTS idx_student_transport_route ON student_transport_assignments(route_id);

-- Analytics indexes
CREATE INDEX IF NOT EXISTS idx_attendance_analytics_school ON attendance_analytics(school_id);
CREATE INDEX IF NOT EXISTS idx_attendance_analytics_student ON attendance_analytics(student_id);
CREATE INDEX IF NOT EXISTS idx_attendance_analytics_period ON attendance_analytics(period_start, period_end);
CREATE INDEX IF NOT EXISTS idx_behavior_analytics_school ON behavior_analytics(school_id);
CREATE INDEX IF NOT EXISTS idx_behavior_analytics_student ON behavior_analytics(student_id);
CREATE INDEX IF NOT EXISTS idx_behavior_analytics_period ON behavior_analytics(period_start, period_end);

-- ==================== ROW LEVEL SECURITY POLICIES ====================

-- Enable RLS on all tables
ALTER TABLE attendance_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE holiday_calendars ENABLE ROW LEVEL SECURITY;
ALTER TABLE behavior_incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE merit_points ENABLE ROW LEVEL SECURITY;
ALTER TABLE detentions ENABLE ROW LEVEL SECURITY;
ALTER TABLE conferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE conference_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE transport_routes ENABLE ROW LEVEL SECURITY;
ALTER TABLE transport_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_transport_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance_analytics ENABLE ROW LEVEL SECURITY;
ALTER TABLE behavior_analytics ENABLE ROW LEVEL SECURITY;

-- Attendance Sessions RLS
DROP POLICY IF EXISTS attendance_sessions_isolation ON attendance_sessions;
CREATE POLICY attendance_sessions_isolation ON attendance_sessions
    USING (school_id = current_setting('app.current_school_id', true)::UUID);

-- Attendance Codes RLS
DROP POLICY IF EXISTS attendance_codes_isolation ON attendance_codes;
CREATE POLICY attendance_codes_isolation ON attendance_codes
    USING (school_id = current_setting('app.current_school_id', true)::UUID);

-- Attendance Records RLS
DROP POLICY IF EXISTS attendance_records_isolation ON attendance_records;
CREATE POLICY attendance_records_isolation ON attendance_records
    USING (school_id = current_setting('app.current_school_id', true)::UUID);

-- Holiday Calendar RLS
DROP POLICY IF EXISTS holiday_calendars_isolation ON holiday_calendars;
CREATE POLICY holiday_calendars_isolation ON holiday_calendars
    USING (school_id = current_setting('app.current_school_id', true)::UUID);

-- Behavior Incidents RLS
DROP POLICY IF EXISTS behavior_incidents_isolation ON behavior_incidents;
CREATE POLICY behavior_incidents_isolation ON behavior_incidents
    USING (school_id = current_setting('app.current_school_id', true)::UUID);

-- Merit Points RLS
DROP POLICY IF EXISTS merit_points_isolation ON merit_points;
CREATE POLICY merit_points_isolation ON merit_points
    USING (school_id = current_setting('app.current_school_id', true)::UUID);

-- Detentions RLS
DROP POLICY IF EXISTS detentions_isolation ON detentions;
CREATE POLICY detentions_isolation ON detentions
    USING (school_id = current_setting('app.current_school_id', true)::UUID);

-- Conferences RLS
DROP POLICY IF EXISTS conferences_isolation ON conferences;
CREATE POLICY conferences_isolation ON conferences
    USING (school_id = current_setting('app.current_school_id', true)::UUID);

-- Conference Notes RLS
DROP POLICY IF EXISTS conference_notes_isolation ON conference_notes;
CREATE POLICY conference_notes_isolation ON conference_notes
    USING (EXISTS (
        SELECT 1 FROM conferences c 
        WHERE c.id = conference_notes.conference_id 
        AND c.school_id = current_setting('app.current_school_id', true)::UUID
    ));

-- Transport Routes RLS
DROP POLICY IF EXISTS transport_routes_isolation ON transport_routes;
CREATE POLICY transport_routes_isolation ON transport_routes
    USING (school_id = current_setting('app.current_school_id', true)::UUID);

-- Transport Alerts RLS
DROP POLICY IF EXISTS transport_alerts_isolation ON transport_alerts;
CREATE POLICY transport_alerts_isolation ON transport_alerts
    USING (school_id = current_setting('app.current_school_id', true)::UUID);

-- Student Transport Assignments RLS
DROP POLICY IF EXISTS student_transport_assignments_isolation ON student_transport_assignments;
CREATE POLICY student_transport_assignments_isolation ON student_transport_assignments
    USING (school_id = current_setting('app.current_school_id', true)::UUID);

-- Attendance Analytics RLS
DROP POLICY IF EXISTS attendance_analytics_isolation ON attendance_analytics;
CREATE POLICY attendance_analytics_isolation ON attendance_analytics
    USING (school_id = current_setting('app.current_school_id', true)::UUID);

-- Behavior Analytics RLS
DROP POLICY IF EXISTS behavior_analytics_isolation ON behavior_analytics;
CREATE POLICY behavior_analytics_isolation ON behavior_analytics
    USING (school_id = current_setting('app.current_school_id', true)::UUID);

-- ==================== TRIGGERS ====================

-- Update timestamp trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create update triggers for all tables
CREATE TRIGGER update_attendance_sessions_updated_at BEFORE UPDATE ON attendance_sessions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_attendance_codes_updated_at BEFORE UPDATE ON attendance_codes
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_attendance_records_updated_at BEFORE UPDATE ON attendance_records
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_holiday_calendars_updated_at BEFORE UPDATE ON holiday_calendars
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_behavior_incidents_updated_at BEFORE UPDATE ON behavior_incidents
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_merit_points_updated_at BEFORE UPDATE ON merit_points
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_detentions_updated_at BEFORE UPDATE ON detentions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_conferences_updated_at BEFORE UPDATE ON conferences
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_conference_notes_updated_at BEFORE UPDATE ON conference_notes
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_transport_routes_updated_at BEFORE UPDATE ON transport_routes
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_transport_alerts_updated_at BEFORE UPDATE ON transport_alerts
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_student_transport_assignments_updated_at BEFORE UPDATE ON student_transport_assignments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_attendance_analytics_updated_at BEFORE UPDATE ON attendance_analytics
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_behavior_analytics_updated_at BEFORE UPDATE ON behavior_analytics
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
