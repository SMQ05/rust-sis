-- Parent/Student/Teacher Portal Features Module
-- Created: 2024-03-09
-- Description: Creates tables for portal sessions, parent-student links, announcements,
--              homework submissions, preferences, meeting requests, portal tools, and achievements

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- Table: portal_sessions
-- Description: Tracks user login sessions for all portal types
-- ============================================
CREATE TABLE portal_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- User and portal info
    user_id UUID NOT NULL,
    portal_type VARCHAR(20) NOT NULL,
    
    -- Session timing
    login_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    logout_at TIMESTAMPTZ,
    session_duration_minutes INTEGER,
    last_activity_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    is_active BOOLEAN DEFAULT TRUE,
    
    -- Device info
    ip_address INET,
    device_type VARCHAR(50),
    browser VARCHAR(100),
    user_agent TEXT,
    
    -- Session metadata
    session_token_hash VARCHAR(255),
    
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    
    -- Constraints
    CONSTRAINT fk_portal_sessions_user FOREIGN KEY (user_id) 
        REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT chk_portal_type CHECK (portal_type IN ('parent', 'student', 'teacher', 'admin')),
    CONSTRAINT chk_session_duration CHECK (session_duration_minutes IS NULL OR session_duration_minutes >= 0),
    CONSTRAINT chk_logout_after_login CHECK (logout_at IS NULL OR logout_at >= login_at)
);

COMMENT ON TABLE portal_sessions IS 'Tracks all user login sessions across parent, student, and teacher portals';
COMMENT ON COLUMN portal_sessions.portal_type IS 'Type of portal: parent, student, teacher, or admin';
COMMENT ON COLUMN portal_sessions.session_duration_minutes IS 'Calculated session duration in minutes';
COMMENT ON COLUMN portal_sessions.session_token_hash IS 'Hashed session token for security';

-- ============================================
-- Table: parent_student_links
-- Description: Manages relationships between parents and students with portal permissions
-- ============================================
CREATE TABLE parent_student_links (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL,
    
    -- Relationship info
    parent_user_id UUID NOT NULL,
    student_id UUID NOT NULL,
    relationship VARCHAR(30) NOT NULL,
    
    -- Contact and access settings
    is_primary_contact BOOLEAN DEFAULT FALSE,
    has_portal_access BOOLEAN DEFAULT TRUE,
    is_emergency_contact BOOLEAN DEFAULT FALSE,
    
    -- Portal permissions
    can_view_academic BOOLEAN DEFAULT TRUE,
    can_view_attendance BOOLEAN DEFAULT TRUE,
    can_view_fees BOOLEAN DEFAULT TRUE,
    can_view_health BOOLEAN DEFAULT TRUE,
    can_view_behavior BOOLEAN DEFAULT TRUE,
    
    -- Notification preferences (JSON)
    notification_preferences JSONB DEFAULT '{
        "email_enabled": true,
        "sms_enabled": false,
        "push_enabled": true,
        "academic_updates": true,
        "attendance_alerts": true,
        "fee_reminders": true,
        "behavior_notices": true,
        "health_alerts": true,
        "general_announcements": true
    }'::jsonb,
    
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    
    -- Constraints
    CONSTRAINT fk_parent_student_links_school FOREIGN KEY (school_id) 
        REFERENCES saas_schools(id) ON DELETE CASCADE,
    CONSTRAINT fk_parent_student_links_parent FOREIGN KEY (parent_user_id) 
        REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_parent_student_links_student FOREIGN KEY (student_id) 
        REFERENCES students(id) ON DELETE CASCADE,
    CONSTRAINT chk_relationship CHECK (relationship IN ('father', 'mother', 'guardian', 'step_parent', 'grandparent', 'other')),
    CONSTRAINT uq_parent_student UNIQUE (parent_user_id, student_id)
);

COMMENT ON TABLE parent_student_links IS 'Manages parent-student relationships with detailed portal access controls and permissions';
COMMENT ON COLUMN parent_student_links.relationship IS 'Relationship type: father, mother, guardian, step_parent, grandparent, or other';
COMMENT ON COLUMN parent_student_links.notification_preferences IS 'JSON object containing parent notification preferences by channel and type';

-- ============================================
-- Table: portal_announcements
-- Description: School announcements for portal users with targeting capabilities
-- ============================================
CREATE TABLE portal_announcements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL,
    
    -- Content
    title VARCHAR(300) NOT NULL,
    content TEXT NOT NULL,
    content_html TEXT,
    
    -- Classification
    announcement_type VARCHAR(30) NOT NULL DEFAULT 'general',
    target_audience VARCHAR(30) NOT NULL DEFAULT 'all',
    target_classes JSONB DEFAULT '[]'::jsonb, -- Array of class IDs
    target_sections JSONB DEFAULT '[]'::jsonb, -- Array of section IDs
    
    -- Visibility settings
    is_pinned BOOLEAN DEFAULT FALSE,
    is_urgent BOOLEAN DEFAULT FALSE,
    
    -- Scheduling
    publish_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMPTZ,
    
    -- Engagement tracking
    view_count INTEGER DEFAULT 0,
    click_count INTEGER DEFAULT 0,
    
    -- Creator
    created_by UUID NOT NULL,
    
    -- Status
    status VARCHAR(20) DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
    
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    
    -- Constraints
    CONSTRAINT fk_portal_announcements_school FOREIGN KEY (school_id) 
        REFERENCES saas_schools(id) ON DELETE CASCADE,
    CONSTRAINT fk_portal_announcements_created_by FOREIGN KEY (created_by) 
        REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT chk_announcement_type CHECK (announcement_type IN ('general', 'academic', 'fee', 'event', 'urgent', 'sports', 'cultural', 'holiday')),
    CONSTRAINT chk_target_audience CHECK (target_audience IN ('all', 'parents', 'students', 'teachers', 'staff')),
    CONSTRAINT chk_expires_after_publish CHECK (expires_at IS NULL OR expires_at >= publish_at)
);

COMMENT ON TABLE portal_announcements IS 'School announcements with targeting by audience type, classes, and sections';
COMMENT ON COLUMN portal_announcements.announcement_type IS 'Type: general, academic, fee, event, urgent, sports, cultural, or holiday';
COMMENT ON COLUMN portal_announcements.target_audience IS 'Target audience: all, parents, students, teachers, or staff';
COMMENT ON COLUMN portal_announcements.target_classes IS 'JSON array of class IDs to target (empty = all classes)';
COMMENT ON COLUMN portal_announcements.target_sections IS 'JSON array of section IDs to target (empty = all sections)';

-- ============================================
-- Table: portal_announcement_views
-- Description: Tracks which users have viewed which announcements
-- ============================================
CREATE TABLE portal_announcement_views (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    announcement_id UUID NOT NULL,
    user_id UUID NOT NULL,
    
    viewed_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    ip_address INET,
    
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    
    -- Constraints
    CONSTRAINT fk_announcement_views_announcement FOREIGN KEY (announcement_id) 
        REFERENCES portal_announcements(id) ON DELETE CASCADE,
    CONSTRAINT fk_announcement_views_user FOREIGN KEY (user_id) 
        REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT uq_announcement_view UNIQUE (announcement_id, user_id)
);

COMMENT ON TABLE portal_announcement_views IS 'Tracks announcement views for analytics and read-receipt functionality';

-- ============================================
-- Table: homework_submissions_portal
-- Description: Student homework submissions with grading and regrade support
-- ============================================
CREATE TABLE homework_submissions_portal (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL,
    
    -- Submission identification
    homework_id UUID NOT NULL,
    student_id UUID NOT NULL,
    
    -- Content
    submission_text TEXT,
    attachment_urls JSONB DEFAULT '[]'::jsonb, -- Array of file URLs
    
    -- Submission timing
    submitted_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    is_late BOOLEAN DEFAULT FALSE,
    late_minutes INTEGER,
    
    -- Grading
    grading_status VARCHAR(20) DEFAULT 'pending',
    marks_obtained DECIMAL(6,2),
    percentage DECIMAL(5,2),
    grade VARCHAR(10),
    teacher_feedback TEXT,
    teacher_feedback_html TEXT,
    
    -- Grader info
    graded_by UUID,
    graded_at TIMESTAMPTZ,
    
    -- Regrade tracking
    is_regraded BOOLEAN DEFAULT FALSE,
    regrade_count INTEGER DEFAULT 0,
    previous_marks JSONB DEFAULT '[]'::jsonb, -- Array of previous marks
    regrade_reason TEXT,
    
    -- Student acknowledgment
    acknowledged_by_student BOOLEAN DEFAULT FALSE,
    acknowledged_at TIMESTAMPTZ,
    
    -- Plagiarism check
    plagiarism_score DECIMAL(5,2),
    plagiarism_report_url VARCHAR(500),
    
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    
    -- Constraints
    CONSTRAINT fk_homework_submissions_school FOREIGN KEY (school_id) 
        REFERENCES saas_schools(id) ON DELETE CASCADE,
    CONSTRAINT fk_homework_submissions_homework FOREIGN KEY (homework_id) 
        REFERENCES homework(id) ON DELETE CASCADE,
    CONSTRAINT fk_homework_submissions_student FOREIGN KEY (student_id) 
        REFERENCES students(id) ON DELETE CASCADE,
    CONSTRAINT fk_homework_submissions_graded_by FOREIGN KEY (graded_by) 
        REFERENCES staff(id) ON DELETE SET NULL,
    CONSTRAINT chk_grading_status CHECK (grading_status IN ('pending', 'graded', 'returned_for_revision', 'under_review')),
    CONSTRAINT chk_marks_non_negative CHECK (marks_obtained IS NULL OR marks_obtained >= 0),
    CONSTRAINT chk_percentage_range CHECK (percentage IS NULL OR (percentage >= 0 AND percentage <= 100)),
    CONSTRAINT chk_plagiarism_range CHECK (plagiarism_score IS NULL OR (plagiarism_score >= 0 AND plagiarism_score <= 100)),
    CONSTRAINT uq_homework_submission UNIQUE (homework_id, student_id)
);

COMMENT ON TABLE homework_submissions_portal IS 'Student homework submissions with comprehensive grading, regrade, and plagiarism tracking';
COMMENT ON COLUMN homework_submissions_portal.grading_status IS 'Status: pending, graded, returned_for_revision, or under_review';
COMMENT ON COLUMN homework_submissions_portal.attachment_urls IS 'JSON array of submitted file URLs: [{"url": "...", "name": "...", "type": "..."}]';
COMMENT ON COLUMN homework_submissions_portal.previous_marks IS 'JSON array of previous marks for regrade history';
COMMENT ON COLUMN homework_submissions_portal.plagiarism_score IS 'Plagiarism detection score (0-100)';

-- ============================================
-- Table: student_portal_preferences
-- Description: Individual student portal customization preferences
-- ============================================
CREATE TABLE student_portal_preferences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL,
    
    student_id UUID NOT NULL,
    
    -- UI preferences
    theme VARCHAR(20) DEFAULT 'light',
    language VARCHAR(10) DEFAULT 'en',
    timezone VARCHAR(50) DEFAULT 'Asia/Karachi',
    date_format VARCHAR(20) DEFAULT 'DD/MM/YYYY',
    
    -- Notification settings (JSON)
    notification_settings JSONB DEFAULT '{
        "email_enabled": true,
        "push_enabled": true,
        "sms_enabled": false,
        "homework_reminders": true,
        "exam_alerts": true,
        "attendance_alerts": true,
        "grade_notifications": true,
        "announcement_notifications": true,
        "reminder_days_before": 1
    }'::jsonb,
    
    -- Privacy settings (JSON)
    privacy_settings JSONB DEFAULT '{
        "show_profile_to_classmates": true,
        "show_contact_info": false,
        "allow_messages": true,
        "show_achievements": true
    }'::jsonb,
    
    -- Dashboard layout (JSON)
    dashboard_layout JSONB DEFAULT '{
        "widgets": [
            {"type": "upcoming_homework", "position": 1, "enabled": true},
            {"type": "attendance_summary", "position": 2, "enabled": true},
            {"type": "recent_grades", "position": 3, "enabled": true},
            {"type": "announcements", "position": 4, "enabled": true},
            {"type": "calendar", "position": 5, "enabled": true}
        ],
        "layout": "grid"
    }'::jsonb,
    
    -- Accessibility settings
    font_size VARCHAR(10) DEFAULT 'medium',
    high_contrast BOOLEAN DEFAULT FALSE,
    reduce_animations BOOLEAN DEFAULT FALSE,
    
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    
    -- Constraints
    CONSTRAINT fk_student_portal_prefs_school FOREIGN KEY (school_id) 
        REFERENCES saas_schools(id) ON DELETE CASCADE,
    CONSTRAINT fk_student_portal_prefs_student FOREIGN KEY (student_id) 
        REFERENCES students(id) ON DELETE CASCADE,
    CONSTRAINT chk_theme CHECK (theme IN ('light', 'dark', 'auto')),
    CONSTRAINT chk_font_size CHECK (font_size IN ('small', 'medium', 'large', 'extra_large')),
    CONSTRAINT uq_student_preferences UNIQUE (student_id)
);

COMMENT ON TABLE student_portal_preferences IS 'Individual student portal customization including theme, language, notifications, and dashboard layout';
COMMENT ON COLUMN student_portal_preferences.theme IS 'UI theme: light, dark, or auto';
COMMENT ON COLUMN student_portal_preferences.notification_settings IS 'JSON object with notification preferences by channel and type';
COMMENT ON COLUMN student_portal_preferences.privacy_settings IS 'JSON object with privacy controls for profile visibility';
COMMENT ON COLUMN student_portal_preferences.dashboard_layout IS 'JSON object defining widget positions and enabled state';

-- ============================================
-- Table: parent_meeting_requests
-- Description: Parent-teacher meeting scheduling requests
-- ============================================
CREATE TABLE parent_meeting_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL,
    
    -- Meeting participants
    parent_id UUID NOT NULL,
    student_id UUID NOT NULL,
    teacher_id UUID NOT NULL,
    
    -- Meeting details
    meeting_type VARCHAR(30) NOT NULL,
    purpose TEXT NOT NULL,
    priority VARCHAR(20) DEFAULT 'normal',
    
    -- Requested schedule
    requested_date DATE NOT NULL,
    requested_time_slot VARCHAR(20),
    alternate_date DATE,
    preferred_duration_minutes INTEGER DEFAULT 30,
    
    -- Mode
    meeting_mode VARCHAR(20) DEFAULT 'in_person',
    
    -- Status tracking
    status VARCHAR(20) DEFAULT 'pending',
    teacher_response TEXT,
    
    -- Scheduled details (after approval)
    scheduled_at TIMESTAMPTZ,
    scheduled_duration_minutes INTEGER,
    meeting_location VARCHAR(200),
    meeting_link VARCHAR(500),
    
    -- Attendance tracking
    parent_attended BOOLEAN,
    teacher_attended BOOLEAN,
    actual_start_at TIMESTAMPTZ,
    actual_end_at TIMESTAMPTZ,
    
    -- Follow-up
    meeting_notes TEXT,
    follow_up_required BOOLEAN DEFAULT FALSE,
    follow_up_date DATE,
    
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    
    -- Constraints
    CONSTRAINT fk_meeting_requests_school FOREIGN KEY (school_id) 
        REFERENCES saas_schools(id) ON DELETE CASCADE,
    CONSTRAINT fk_meeting_requests_parent FOREIGN KEY (parent_id) 
        REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_meeting_requests_student FOREIGN KEY (student_id) 
        REFERENCES students(id) ON DELETE CASCADE,
    CONSTRAINT fk_meeting_requests_teacher FOREIGN KEY (teacher_id) 
        REFERENCES staff(id) ON DELETE CASCADE,
    CONSTRAINT chk_meeting_type CHECK (meeting_type IN ('ptm', 'urgent', 'followup', 'academic_review', 'behavior_discussion', 'general')),
    CONSTRAINT chk_priority CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
    CONSTRAINT chk_meeting_mode CHECK (meeting_mode IN ('in_person', 'video_call', 'phone_call')),
    CONSTRAINT chk_meeting_status CHECK (status IN ('pending', 'approved', 'rejected', 'rescheduled', 'cancelled', 'completed', 'no_show')),
    CONSTRAINT chk_preferred_duration CHECK (preferred_duration_minutes > 0 AND preferred_duration_minutes <= 120),
    CONSTRAINT chk_alternate_after_requested CHECK (alternate_date IS NULL OR alternate_date >= requested_date)
);

COMMENT ON TABLE parent_meeting_requests IS 'Parent-teacher meeting scheduling with support for PTM, urgent, and follow-up meetings';
COMMENT ON COLUMN parent_meeting_requests.meeting_type IS 'Type: ptm (Parent-Teacher Meeting), urgent, followup, academic_review, behavior_discussion, or general';
COMMENT ON COLUMN parent_meeting_requests.requested_time_slot IS 'Preferred time slot (e.g., "09:00-09:30", "after_3pm")';
COMMENT ON COLUMN parent_meeting_requests.meeting_mode IS 'Meeting mode: in_person, video_call, or phone_call';
COMMENT ON COLUMN parent_meeting_requests.status IS 'Status: pending, approved, rejected, rescheduled, cancelled, completed, or no_show';

-- ============================================
-- Table: teacher_portal_tools
-- Description: Teacher-specific tools and configurations for the portal
-- ============================================
CREATE TABLE teacher_portal_tools (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL,
    
    teacher_id UUID NOT NULL,
    tool_type VARCHAR(50) NOT NULL,
    
    -- Tool configuration
    tool_name VARCHAR(100) NOT NULL,
    tool_config JSONB DEFAULT '{}'::jsonb,
    
    -- Usage tracking
    is_favorite BOOLEAN DEFAULT FALSE,
    display_order INTEGER DEFAULT 0,
    last_used_at TIMESTAMPTZ,
    use_count INTEGER DEFAULT 0,
    
    -- Sharing
    is_shared BOOLEAN DEFAULT FALSE,
    shared_with JSONB DEFAULT '[]'::jsonb, -- Array of teacher IDs
    
    -- Template settings
    is_template BOOLEAN DEFAULT FALSE,
    template_category VARCHAR(50),
    
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    
    -- Constraints
    CONSTRAINT fk_teacher_portal_tools_school FOREIGN KEY (school_id) 
        REFERENCES saas_schools(id) ON DELETE CASCADE,
    CONSTRAINT fk_teacher_portal_tools_teacher FOREIGN KEY (teacher_id) 
        REFERENCES staff(id) ON DELETE CASCADE,
    CONSTRAINT chk_tool_type CHECK (tool_type IN (
        'gradebook', 'attendance_tracker', 'lesson_planner', 'assignment_creator',
        'progress_report', 'behavior_log', 'communication_template', 'custom_report',
        'seating_chart', 'curriculum_map', 'assessment_rubric', 'parent_communication_log'
    )),
    CONSTRAINT chk_tool_config CHECK (jsonb_typeof(tool_config) = 'object'),
    CONSTRAINT uq_teacher_tool UNIQUE (teacher_id, tool_type, tool_name)
);

COMMENT ON TABLE teacher_portal_tools IS 'Teacher-specific portal tools with custom configurations, favorites, and templates';
COMMENT ON COLUMN teacher_portal_tools.tool_type IS 'Type: gradebook, attendance_tracker, lesson_planner, assignment_creator, progress_report, behavior_log, communication_template, custom_report, seating_chart, curriculum_map, assessment_rubric, or parent_communication_log';
COMMENT ON COLUMN teacher_portal_tools.tool_config IS 'JSON object containing tool-specific configuration';
COMMENT ON COLUMN teacher_portal_tools.shared_with IS 'JSON array of teacher IDs this tool is shared with';

-- ============================================
-- Table: fee_payment_portal
-- Description: Online fee payments through parent/student portal
-- ============================================
CREATE TABLE fee_payment_portal (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL,
    
    -- Payment identification
    student_id UUID NOT NULL,
    parent_id UUID,
    fee_type_id UUID,
    academic_year_id UUID,
    
    -- Fee breakdown
    amount DECIMAL(10,2) NOT NULL,
    discount_amount DECIMAL(10,2) DEFAULT 0.00,
    fine_amount DECIMAL(10,2) DEFAULT 0.00,
    net_amount DECIMAL(10,2) NOT NULL,
    
    -- Payment details
    payment_method VARCHAR(20) NOT NULL,
    transaction_id VARCHAR(100),
    payment_gateway VARCHAR(50),
    gateway_response JSONB,
    
    -- Status
    status VARCHAR(20) DEFAULT 'pending',
    failure_reason TEXT,
    
    -- Timing
    paid_at TIMESTAMPTZ,
    
    -- Receipt
    receipt_number VARCHAR(50),
    receipt_url VARCHAR(500),
    
    -- Refund info
    refund_amount DECIMAL(10,2),
    refund_reason TEXT,
    refunded_at TIMESTAMPTZ,
    refunded_by UUID,
    
    -- IP and device tracking
    ip_address INET,
    user_agent TEXT,
    
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    
    -- Constraints
    CONSTRAINT fk_fee_payment_portal_school FOREIGN KEY (school_id) 
        REFERENCES saas_schools(id) ON DELETE CASCADE,
    CONSTRAINT fk_fee_payment_portal_student FOREIGN KEY (student_id) 
        REFERENCES students(id) ON DELETE CASCADE,
    CONSTRAINT fk_fee_payment_portal_parent FOREIGN KEY (parent_id) 
        REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT fk_fee_payment_portal_fee_type FOREIGN KEY (fee_type_id) 
        REFERENCES fee_types(id) ON DELETE SET NULL,
    CONSTRAINT fk_fee_payment_portal_academic_year FOREIGN KEY (academic_year_id) 
        REFERENCES academic_years(id) ON DELETE SET NULL,
    CONSTRAINT fk_fee_payment_portal_refunded_by FOREIGN KEY (refunded_by) 
        REFERENCES staff(id) ON DELETE SET NULL,
    CONSTRAINT chk_payment_method CHECK (payment_method IN ('online', 'cash', 'cheque', 'dd', 'bank_transfer', 'wallet')),
    CONSTRAINT chk_payment_status CHECK (status IN ('pending', 'processing', 'success', 'failed', 'cancelled', 'refunded', 'partially_refunded')),
    CONSTRAINT chk_amount_positive CHECK (amount > 0),
    CONSTRAINT chk_net_amount CHECK (net_amount = amount - COALESCE(discount_amount, 0) + COALESCE(fine_amount, 0)),
    CONSTRAINT uq_receipt_number UNIQUE (school_id, receipt_number)
);

COMMENT ON TABLE fee_payment_portal IS 'Online fee payments made through the parent/student portal with gateway integration';
COMMENT ON COLUMN fee_payment_portal.status IS 'Status: pending, processing, success, failed, cancelled, refunded, or partially_refunded';
COMMENT ON COLUMN fee_payment_portal.payment_method IS 'Payment method: online, cash, cheque, dd (demand draft), bank_transfer, or wallet';
COMMENT ON COLUMN fee_payment_portal.gateway_response IS 'Raw response JSON from payment gateway';
COMMENT ON COLUMN fee_payment_portal.net_amount IS 'Net amount = amount - discount + fine';

-- ============================================
-- Table: student_achievements_portal
-- Description: Student achievements and awards visible in portal
-- ============================================
CREATE TABLE student_achievements_portal (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL,
    
    student_id UUID NOT NULL,
    
    -- Achievement details
    achievement_type VARCHAR(30) NOT NULL,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    
    -- Award info
    awarded_by VARCHAR(200),
    awarded_date DATE NOT NULL,
    
    -- Category and level
    category VARCHAR(50),
    achievement_level VARCHAR(30),
    
    -- Documents
    certificate_url VARCHAR(500),
    photos JSONB DEFAULT '[]'::jsonb, -- Array of photo URLs
    documents JSONB DEFAULT '[]'::jsonb, -- Array of document URLs
    
    -- Visibility
    is_featured BOOLEAN DEFAULT FALSE,
    is_public BOOLEAN DEFAULT TRUE,
    display_order INTEGER DEFAULT 0,
    
    -- Verification
    verified_by UUID,
    verified_at TIMESTAMPTZ,
    
    -- Engagement
    likes_count INTEGER DEFAULT 0,
    
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    
    -- Constraints
    CONSTRAINT fk_student_achievements_school FOREIGN KEY (school_id) 
        REFERENCES saas_schools(id) ON DELETE CASCADE,
    CONSTRAINT fk_student_achievements_student FOREIGN KEY (student_id) 
        REFERENCES students(id) ON DELETE CASCADE,
    CONSTRAINT fk_student_achievements_verified_by FOREIGN KEY (verified_by) 
        REFERENCES staff(id) ON DELETE SET NULL,
    CONSTRAINT chk_achievement_type CHECK (achievement_type IN ('academic', 'sports', 'cultural', 'leadership', 'community_service', 'innovation', 'other')),
    CONSTRAINT chk_achievement_level CHECK (achievement_level IS NULL OR achievement_level IN ('school', 'district', 'state', 'national', 'international')),
    CONSTRAINT chk_awarded_date CHECK (awarded_date <= CURRENT_DATE)
);

COMMENT ON TABLE student_achievements_portal IS 'Student achievements and awards displayed in the student portal';
COMMENT ON COLUMN student_achievements_portal.achievement_type IS 'Type: academic, sports, cultural, leadership, community_service, innovation, or other';
COMMENT ON COLUMN student_achievements_portal.achievement_level IS 'Level: school, district, state, national, or international';
COMMENT ON COLUMN student_achievements_portal.photos IS 'JSON array of achievement photo URLs';
COMMENT ON COLUMN student_achievements_portal.documents IS 'JSON array of supporting document URLs';

-- ============================================
-- Indexes for Performance Optimization
-- ============================================

-- portal_sessions indexes
CREATE INDEX idx_portal_sessions_user ON portal_sessions(user_id);
CREATE INDEX idx_portal_sessions_active ON portal_sessions(is_active) WHERE is_active = TRUE;
CREATE INDEX idx_portal_sessions_login_at ON portal_sessions(login_at DESC);
CREATE INDEX idx_portal_sessions_portal_type ON portal_sessions(portal_type);

-- parent_student_links indexes
CREATE INDEX idx_parent_student_links_school ON parent_student_links(school_id);
CREATE INDEX idx_parent_student_links_parent ON parent_student_links(parent_user_id);
CREATE INDEX idx_parent_student_links_student ON parent_student_links(student_id);
CREATE INDEX idx_parent_student_links_primary ON parent_student_links(is_primary_contact) WHERE is_primary_contact = TRUE;
CREATE INDEX idx_parent_student_links_emergency ON parent_student_links(is_emergency_contact) WHERE is_emergency_contact = TRUE;

-- portal_announcements indexes
CREATE INDEX idx_portal_announcements_school ON portal_announcements(school_id);
CREATE INDEX idx_portal_announcements_type ON portal_announcements(announcement_type);
CREATE INDEX idx_portal_announcements_audience ON portal_announcements(target_audience);
CREATE INDEX idx_portal_announcements_publish_at ON portal_announcements(publish_at);
CREATE INDEX idx_portal_announcements_status ON portal_announcements(status);
CREATE INDEX idx_portal_announcements_pinned ON portal_announcements(is_pinned) WHERE is_pinned = TRUE;
-- Note: Partial indexes with CURRENT_TIMESTAMP require IMMUTABLE functions
-- Using regular index on expires_at instead
CREATE INDEX idx_portal_announcements_expires ON portal_announcements(expires_at) WHERE expires_at IS NOT NULL;

-- portal_announcement_views indexes
CREATE INDEX idx_announcement_views_announcement ON portal_announcement_views(announcement_id);
CREATE INDEX idx_announcement_views_user ON portal_announcement_views(user_id);
CREATE INDEX idx_announcement_views_viewed_at ON portal_announcement_views(viewed_at DESC);

-- homework_submissions_portal indexes
CREATE INDEX idx_homework_submissions_school ON homework_submissions_portal(school_id);
CREATE INDEX idx_homework_submissions_homework ON homework_submissions_portal(homework_id);
CREATE INDEX idx_homework_submissions_student ON homework_submissions_portal(student_id);
CREATE INDEX idx_homework_submissions_status ON homework_submissions_portal(grading_status);
CREATE INDEX idx_homework_submissions_submitted_at ON homework_submissions_portal(submitted_at DESC);
CREATE INDEX idx_homework_submissions_graded_at ON homework_submissions_portal(graded_at) WHERE graded_at IS NOT NULL;

-- student_portal_preferences indexes
CREATE INDEX idx_student_portal_prefs_school ON student_portal_preferences(school_id);
CREATE INDEX idx_student_portal_prefs_student ON student_portal_preferences(student_id);

-- parent_meeting_requests indexes
CREATE INDEX idx_meeting_requests_school ON parent_meeting_requests(school_id);
CREATE INDEX idx_meeting_requests_parent ON parent_meeting_requests(parent_id);
CREATE INDEX idx_meeting_requests_student ON parent_meeting_requests(student_id);
CREATE INDEX idx_meeting_requests_teacher ON parent_meeting_requests(teacher_id);
CREATE INDEX idx_meeting_requests_status ON parent_meeting_requests(status);
CREATE INDEX idx_meeting_requests_requested_date ON parent_meeting_requests(requested_date);
CREATE INDEX idx_meeting_requests_scheduled_at ON parent_meeting_requests(scheduled_at) WHERE scheduled_at IS NOT NULL;
CREATE INDEX idx_meeting_requests_pending ON parent_meeting_requests(status, teacher_id) WHERE status = 'pending';

-- teacher_portal_tools indexes
CREATE INDEX idx_teacher_portal_tools_school ON teacher_portal_tools(school_id);
CREATE INDEX idx_teacher_portal_tools_teacher ON teacher_portal_tools(teacher_id);
CREATE INDEX idx_teacher_portal_tools_type ON teacher_portal_tools(tool_type);
CREATE INDEX idx_teacher_portal_tools_favorite ON teacher_portal_tools(is_favorite) WHERE is_favorite = TRUE;
CREATE INDEX idx_teacher_portal_tools_last_used ON teacher_portal_tools(last_used_at) WHERE last_used_at IS NOT NULL;

-- fee_payment_portal indexes
CREATE INDEX idx_fee_payment_portal_school ON fee_payment_portal(school_id);
CREATE INDEX idx_fee_payment_portal_student ON fee_payment_portal(student_id);
CREATE INDEX idx_fee_payment_portal_parent ON fee_payment_portal(parent_id);
CREATE INDEX idx_fee_payment_portal_status ON fee_payment_portal(status);
CREATE INDEX idx_fee_payment_portal_paid_at ON fee_payment_portal(paid_at) WHERE paid_at IS NOT NULL;
CREATE INDEX idx_fee_payment_portal_transaction ON fee_payment_portal(transaction_id) WHERE transaction_id IS NOT NULL;
CREATE INDEX idx_fee_payment_portal_receipt ON fee_payment_portal(receipt_number);

-- student_achievements_portal indexes
CREATE INDEX idx_student_achievements_school ON student_achievements_portal(school_id);
CREATE INDEX idx_student_achievements_student ON student_achievements_portal(student_id);
CREATE INDEX idx_student_achievements_type ON student_achievements_portal(achievement_type);
CREATE INDEX idx_student_achievements_awarded_date ON student_achievements_portal(awarded_date DESC);
CREATE INDEX idx_student_achievements_featured ON student_achievements_portal(is_featured) WHERE is_featured = TRUE;
CREATE INDEX idx_student_achievements_level ON student_achievements_portal(achievement_level);

-- ============================================
-- Triggers for updated_at
-- ============================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply triggers to all tables with updated_at
CREATE TRIGGER update_parent_student_links_updated_at
    BEFORE UPDATE ON parent_student_links
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_portal_announcements_updated_at
    BEFORE UPDATE ON portal_announcements
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_homework_submissions_portal_updated_at
    BEFORE UPDATE ON homework_submissions_portal
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_student_portal_preferences_updated_at
    BEFORE UPDATE ON student_portal_preferences
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_parent_meeting_requests_updated_at
    BEFORE UPDATE ON parent_meeting_requests
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_teacher_portal_tools_updated_at
    BEFORE UPDATE ON teacher_portal_tools
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_fee_payment_portal_updated_at
    BEFORE UPDATE ON fee_payment_portal
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_student_achievements_portal_updated_at
    BEFORE UPDATE ON student_achievements_portal
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- Additional Utility Functions and Triggers
-- ============================================

-- Function to calculate session duration on logout
CREATE OR REPLACE FUNCTION calculate_session_duration()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.logout_at IS NOT NULL AND OLD.logout_at IS NULL THEN
        NEW.session_duration_minutes := EXTRACT(EPOCH FROM (NEW.logout_at - NEW.login_at)) / 60;
        NEW.is_active := FALSE;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_calculate_session_duration
    BEFORE UPDATE ON portal_sessions
    FOR EACH ROW EXECUTE FUNCTION calculate_session_duration();

-- Function to increment announcement view count
CREATE OR REPLACE FUNCTION increment_announcement_view_count()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE portal_announcements
    SET view_count = view_count + 1
    WHERE id = NEW.announcement_id;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_increment_view_count
    AFTER INSERT ON portal_announcement_views
    FOR EACH ROW EXECUTE FUNCTION increment_announcement_view_count();

-- Function to update teacher tool last_used_at
CREATE OR REPLACE FUNCTION update_teacher_tool_last_used()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE teacher_portal_tools
    SET last_used_at = CURRENT_TIMESTAMP,
        use_count = use_count + 1
    WHERE id = NEW.id;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- Views for Common Queries
-- ============================================

-- View: Active Portal Sessions
CREATE VIEW v_active_portal_sessions AS
SELECT 
    ps.*,
    u.first_name || ' ' || u.last_name AS user_name,
    u.email AS user_email
FROM portal_sessions ps
JOIN users u ON ps.user_id = u.id
WHERE ps.is_active = TRUE
    AND ps.last_activity_at > CURRENT_TIMESTAMP - INTERVAL '30 minutes';

COMMENT ON VIEW v_active_portal_sessions IS 'Currently active portal sessions (within last 30 minutes)';

-- View: Parent Student Summary
CREATE VIEW v_parent_student_summary AS
SELECT 
    psl.*,
    p.full_name AS parent_name,
    p.email AS parent_email,
    p.phone AS parent_phone,
    s.full_name AS student_name,
    s.admission_number AS student_admission_no,
    s.roll_number AS student_roll_no,
    c.name AS class_name,
    sec.name AS section_name
FROM parent_student_links psl
JOIN parents p ON psl.parent_user_id = p.user_id
JOIN students s ON psl.student_id = s.id
LEFT JOIN classes c ON s.class_id = c.id
LEFT JOIN sections sec ON s.section_id = sec.id;

COMMENT ON VIEW v_parent_student_summary IS 'Parent-student relationships with contact and class information';

-- View: Current Announcements
CREATE VIEW v_current_announcements AS
SELECT 
    pa.*,
    u.first_name || ' ' || u.last_name AS created_by_name
FROM portal_announcements pa
LEFT JOIN users u ON pa.created_by = u.id
WHERE pa.status = 'published'
    AND pa.publish_at <= CURRENT_TIMESTAMP
    AND (pa.expires_at IS NULL OR pa.expires_at > CURRENT_TIMESTAMP)
ORDER BY pa.is_pinned DESC, pa.publish_at DESC;

COMMENT ON VIEW v_current_announcements IS 'Currently visible announcements sorted by pinned status and date';

-- View: Student Homework Summary
CREATE VIEW v_student_homework_summary AS
SELECT 
    hsp.*,
    h.title AS homework_title,
    h.due_date AS homework_due_date,
    h.total_marks,
    s.full_name AS student_name,
    sub.name AS subject_name,
    c.name AS class_name,
    sec.name AS section_name,
    st.full_name AS graded_by_name
FROM homework_submissions_portal hsp
JOIN homework h ON hsp.homework_id = h.id
JOIN students s ON hsp.student_id = s.id
LEFT JOIN subjects sub ON h.subject_id = sub.id
LEFT JOIN classes c ON h.class_id = c.id
LEFT JOIN sections sec ON h.section_id = sec.id
LEFT JOIN staff st ON hsp.graded_by = st.id;

COMMENT ON VIEW v_student_homework_summary IS 'Comprehensive homework submission data with related information';

-- View: Upcoming Meetings
CREATE VIEW v_upcoming_meetings AS
SELECT 
    pmr.*,
    p.full_name AS parent_name,
    s.full_name AS student_name,
    st.full_name AS teacher_name,
    st.email AS teacher_email
FROM parent_meeting_requests pmr
JOIN parents p ON pmr.parent_id = p.user_id
JOIN students s ON pmr.student_id = s.id
JOIN staff st ON pmr.teacher_id = st.id
WHERE pmr.status IN ('approved', 'pending')
    AND (pmr.scheduled_at > CURRENT_TIMESTAMP OR pmr.requested_date >= CURRENT_DATE)
ORDER BY COALESCE(pmr.scheduled_at, pmr.requested_date::timestamptz);

COMMENT ON VIEW v_upcoming_meetings IS 'Upcoming and pending parent-teacher meetings';

-- View: Student Achievement Summary
CREATE VIEW v_student_achievement_summary AS
SELECT 
    sap.*,
    s.full_name AS student_name,
    s.admission_number,
    c.name AS class_name,
    sec.name AS section_name
FROM student_achievements_portal sap
JOIN students s ON sap.student_id = s.id
LEFT JOIN classes c ON s.class_id = c.id
LEFT JOIN sections sec ON s.section_id = sec.id;

COMMENT ON VIEW v_student_achievement_summary IS 'Student achievements with student and class details';
