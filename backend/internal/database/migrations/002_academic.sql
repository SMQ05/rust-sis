-- Academic Core Module Migration
-- Creates tables for courses, gradebook, transcripts, report cards, scheduling, IEPs, and standards

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- Academic Terms
-- ============================================
CREATE TABLE IF NOT EXISTS academic_terms (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    name VARCHAR(100) NOT NULL,
    academic_year VARCHAR(20) NOT NULL,
    term_code VARCHAR(20) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    grading_periods JSONB DEFAULT '[]',
    is_active BOOLEAN DEFAULT TRUE,
    is_current BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    
    CONSTRAINT unique_term_code UNIQUE (tenant_id, academic_year, term_code)
);

CREATE INDEX idx_academic_terms_tenant ON academic_terms(tenant_id);
CREATE INDEX idx_academic_terms_school ON academic_terms(school_id);
CREATE INDEX idx_academic_terms_year ON academic_terms(academic_year);
CREATE INDEX idx_academic_terms_current ON academic_terms(tenant_id, is_current) WHERE is_current = TRUE;
CREATE INDEX idx_academic_terms_deleted ON academic_terms(deleted_at) WHERE deleted_at IS NULL;

-- ============================================
-- Grade Scales
-- ============================================
CREATE TABLE IF NOT EXISTS grade_scales (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    name VARCHAR(100) NOT NULL,
    is_default BOOLEAN DEFAULT FALSE,
    scales JSONB NOT NULL,
    grading_type VARCHAR(20) DEFAULT 'percentage',
    passing_grade VARCHAR(5) DEFAULT 'D',
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID
);

CREATE INDEX idx_grade_scales_tenant ON grade_scales(tenant_id);
CREATE INDEX idx_grade_scales_school ON grade_scales(school_id);
CREATE INDEX idx_grade_scales_default ON grade_scales(tenant_id, is_default) WHERE is_default = TRUE;
CREATE INDEX idx_grade_scales_deleted ON grade_scales(deleted_at) WHERE deleted_at IS NULL;

-- ============================================
-- Courses
-- ============================================
CREATE TABLE IF NOT EXISTS courses (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    code VARCHAR(50) NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    credits DECIMAL(4,2) DEFAULT 1.0,
    grade_level VARCHAR(50),
    department VARCHAR(100),
    prerequisites JSONB DEFAULT '[]',
    is_active BOOLEAN DEFAULT TRUE,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    
    CONSTRAINT unique_course_code UNIQUE (tenant_id, school_id, code)
);

CREATE INDEX idx_courses_tenant ON courses(tenant_id);
CREATE INDEX idx_courses_school ON courses(school_id);
CREATE INDEX idx_courses_code ON courses(code);
CREATE INDEX idx_courses_grade_level ON courses(grade_level);
CREATE INDEX idx_courses_department ON courses(department);
CREATE INDEX idx_courses_active ON courses(tenant_id, is_active) WHERE is_active = TRUE;
CREATE INDEX idx_courses_deleted ON courses(deleted_at) WHERE deleted_at IS NULL;

-- ============================================
-- Course Offerings
-- ============================================
CREATE TABLE IF NOT EXISTS course_offerings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    term_id UUID NOT NULL REFERENCES academic_terms(id) ON DELETE CASCADE,
    teacher_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    class_id UUID,
    section VARCHAR(50),
    max_enrollment INTEGER DEFAULT 30,
    room VARCHAR(50),
    schedule JSONB DEFAULT '[]',
    start_date DATE,
    end_date DATE,
    is_active BOOLEAN DEFAULT TRUE,
    syllabus TEXT,
    materials JSONB DEFAULT '[]',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID
);

CREATE INDEX idx_course_offerings_tenant ON course_offerings(tenant_id);
CREATE INDEX idx_course_offerings_school ON course_offerings(school_id);
CREATE INDEX idx_course_offerings_course ON course_offerings(course_id);
CREATE INDEX idx_course_offerings_term ON course_offerings(term_id);
CREATE INDEX idx_course_offerings_teacher ON course_offerings(teacher_id);
CREATE INDEX idx_course_offerings_class ON course_offerings(class_id);
CREATE INDEX idx_course_offerings_active ON course_offerings(tenant_id, is_active) WHERE is_active = TRUE;
CREATE INDEX idx_course_offerings_deleted ON course_offerings(deleted_at) WHERE deleted_at IS NULL;

-- ============================================
-- Course Enrollments
-- ============================================
CREATE TABLE IF NOT EXISTS course_enrollments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    course_offering_id UUID NOT NULL REFERENCES course_offerings(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    enrolled_at TIMESTAMPTZ DEFAULT NOW(),
    dropped_at TIMESTAMPTZ,
    enrollment_status VARCHAR(20) DEFAULT 'active',
    final_grade VARCHAR(5),
    final_score DECIMAL(5,2),
    comments TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    CONSTRAINT unique_enrollment UNIQUE (course_offering_id, student_id)
);

CREATE INDEX idx_course_enrollments_tenant ON course_enrollments(tenant_id);
CREATE INDEX idx_course_enrollments_offering ON course_enrollments(course_offering_id);
CREATE INDEX idx_course_enrollments_student ON course_enrollments(student_id);
CREATE INDEX idx_course_enrollments_status ON course_enrollments(enrollment_status);
CREATE INDEX idx_course_enrollments_active ON course_enrollments(course_offering_id, enrollment_status) WHERE enrollment_status = 'active';

-- ============================================
-- Gradebook Entries
-- ============================================
CREATE TABLE IF NOT EXISTS gradebook_entries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    course_offering_id UUID NOT NULL REFERENCES course_offerings(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    assignment_id UUID,
    title VARCHAR(255) NOT NULL,
    entry_type VARCHAR(50) NOT NULL,
    score DECIMAL(6,2) NOT NULL,
    max_score DECIMAL(6,2) NOT NULL,
    percentage DECIMAL(5,2),
    grade_letter VARCHAR(5),
    weight DECIMAL(4,2) DEFAULT 1.0,
    category VARCHAR(50),
    due_date DATE,
    graded_at TIMESTAMPTZ,
    graded_by UUID REFERENCES users(id) ON DELETE SET NULL,
    is_excused BOOLEAN DEFAULT FALSE,
    is_missing BOOLEAN DEFAULT FALSE,
    is_late BOOLEAN DEFAULT FALSE,
    comments TEXT,
    private_notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID
);

CREATE INDEX idx_gradebook_tenant ON gradebook_entries(tenant_id);
CREATE INDEX idx_gradebook_school ON gradebook_entries(school_id);
CREATE INDEX idx_gradebook_offering ON gradebook_entries(course_offering_id);
CREATE INDEX idx_gradebook_student ON gradebook_entries(student_id);
CREATE INDEX idx_gradebook_assignment ON gradebook_entries(assignment_id);
CREATE INDEX idx_gradebook_type ON gradebook_entries(entry_type);
CREATE INDEX idx_gradebook_category ON gradebook_entries(category);
CREATE INDEX idx_gradebook_graded_by ON gradebook_entries(graded_by);
CREATE INDEX idx_gradebook_deleted ON gradebook_entries(deleted_at) WHERE deleted_at IS NULL;

-- ============================================
-- Standards
-- ============================================
CREATE TABLE IF NOT EXISTS standards (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    standard_code VARCHAR(50) NOT NULL,
    standard_set VARCHAR(100) NOT NULL,
    subject VARCHAR(100) NOT NULL,
    grade_level VARCHAR(50),
    description TEXT NOT NULL,
    learning_outcome TEXT,
    parent_id UUID REFERENCES standards(id) ON DELETE CASCADE,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    
    CONSTRAINT unique_standard_code UNIQUE (tenant_id, standard_code)
);

CREATE INDEX idx_standards_tenant ON standards(tenant_id);
CREATE INDEX idx_standards_school ON standards(school_id);
CREATE INDEX idx_standards_set ON standards(standard_set);
CREATE INDEX idx_standards_subject ON standards(subject);
CREATE INDEX idx_standards_grade_level ON standards(grade_level);
CREATE INDEX idx_standards_parent ON standards(parent_id);
CREATE INDEX idx_standards_deleted ON standards(deleted_at) WHERE deleted_at IS NULL;

-- ============================================
-- Standard Alignments
-- ============================================
CREATE TABLE IF NOT EXISTS standard_alignments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    standard_id UUID NOT NULL REFERENCES standards(id) ON DELETE CASCADE,
    alignable_type VARCHAR(50) NOT NULL,
    alignable_id UUID NOT NULL,
    alignment_type VARCHAR(20) DEFAULT 'primary',
    mastery_expectation VARCHAR(20) DEFAULT 'proficient',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    created_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    
    CONSTRAINT unique_alignment UNIQUE (standard_id, alignable_type, alignable_id)
);

CREATE INDEX idx_standard_alignments_tenant ON standard_alignments(tenant_id);
CREATE INDEX idx_standard_alignments_standard ON standard_alignments(standard_id);
CREATE INDEX idx_standard_alignments_alignable ON standard_alignments(alignable_type, alignable_id);

-- ============================================
-- Standards-Based Grades
-- ============================================
CREATE TABLE IF NOT EXISTS standards_based_grades (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    standard_id UUID NOT NULL REFERENCES standards(id) ON DELETE CASCADE,
    course_offering_id UUID NOT NULL REFERENCES course_offerings(id) ON DELETE CASCADE,
    mastery_level VARCHAR(20) NOT NULL,
    evidence JSONB DEFAULT '[]',
    assessment_date DATE NOT NULL,
    assessed_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    comments TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID
);

CREATE INDEX idx_sbg_tenant ON standards_based_grades(tenant_id);
CREATE INDEX idx_sbg_school ON standards_based_grades(school_id);
CREATE INDEX idx_sbg_student ON standards_based_grades(student_id);
CREATE INDEX idx_sbg_standard ON standards_based_grades(standard_id);
CREATE INDEX idx_sbg_offering ON standards_based_grades(course_offering_id);
CREATE INDEX idx_sbg_assessed_by ON standards_based_grades(assessed_by);
CREATE INDEX idx_sbg_deleted ON standards_based_grades(deleted_at) WHERE deleted_at IS NULL;

-- ============================================
-- Transcripts
-- ============================================
CREATE TABLE IF NOT EXISTS transcripts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    student_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    academic_year VARCHAR(20) NOT NULL,
    grade_level VARCHAR(50) NOT NULL,
    total_credits DECIMAL(6,2) DEFAULT 0,
    cumulative_gpa DECIMAL(3,2) DEFAULT 0,
    weighted_gpa DECIMAL(3,2) DEFAULT 0,
    class_rank INTEGER,
    class_size INTEGER,
    graduation_date DATE,
    diploma_type VARCHAR(50),
    status VARCHAR(20) DEFAULT 'active',
    verified_by UUID REFERENCES users(id) ON DELETE SET NULL,
    verified_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID
);

CREATE INDEX idx_transcripts_tenant ON transcripts(tenant_id);
CREATE INDEX idx_transcripts_school ON transcripts(school_id);
CREATE INDEX idx_transcripts_student ON transcripts(student_id);
CREATE INDEX idx_transcripts_year ON transcripts(academic_year);
CREATE INDEX idx_transcripts_status ON transcripts(status);
CREATE INDEX idx_transcripts_deleted ON transcripts(deleted_at) WHERE deleted_at IS NULL;

-- ============================================
-- Transcript Entries
-- ============================================
CREATE TABLE IF NOT EXISTS transcript_entries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    transcript_id UUID NOT NULL REFERENCES transcripts(id) ON DELETE CASCADE,
    course_id UUID NOT NULL REFERENCES courses(id) ON DELETE RESTRICT,
    course_name VARCHAR(255) NOT NULL,
    course_code VARCHAR(50) NOT NULL,
    academic_year VARCHAR(20) NOT NULL,
    term VARCHAR(50) NOT NULL,
    credits DECIMAL(4,2) NOT NULL,
    grade_letter VARCHAR(5) NOT NULL,
    grade_points DECIMAL(3,2) NOT NULL,
    percentage DECIMAL(5,2),
    is_weighted BOOLEAN DEFAULT FALSE,
    teacher_name VARCHAR(255),
    school_name VARCHAR(255),
    school_address TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_transcript_entries_transcript ON transcript_entries(transcript_id);
CREATE INDEX idx_transcript_entries_course ON transcript_entries(course_id);
CREATE INDEX idx_transcript_entries_year ON transcript_entries(academic_year);

-- ============================================
-- Report Cards
-- ============================================
CREATE TABLE IF NOT EXISTS report_cards (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    academic_year VARCHAR(20) NOT NULL,
    term VARCHAR(50) NOT NULL,
    grade_level VARCHAR(50) NOT NULL,
    term_gpa DECIMAL(3,2) DEFAULT 0,
    cumulative_gpa DECIMAL(3,2) DEFAULT 0,
    total_credits DECIMAL(6,2) DEFAULT 0,
    attendance_days INTEGER DEFAULT 0,
    absences INTEGER DEFAULT 0,
    tardies INTEGER DEFAULT 0,
    status VARCHAR(20) DEFAULT 'draft',
    published_at TIMESTAMPTZ,
    published_by UUID REFERENCES users(id) ON DELETE SET NULL,
    comments TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    
    CONSTRAINT unique_report_card UNIQUE (tenant_id, student_id, academic_year, term)
);

CREATE INDEX idx_report_cards_tenant ON report_cards(tenant_id);
CREATE INDEX idx_report_cards_school ON report_cards(school_id);
CREATE INDEX idx_report_cards_student ON report_cards(student_id);
CREATE INDEX idx_report_cards_year_term ON report_cards(academic_year, term);
CREATE INDEX idx_report_cards_status ON report_cards(status);
CREATE INDEX idx_report_cards_deleted ON report_cards(deleted_at) WHERE deleted_at IS NULL;

-- ============================================
-- Report Card Entries
-- ============================================
CREATE TABLE IF NOT EXISTS report_card_entries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    report_card_id UUID NOT NULL REFERENCES report_cards(id) ON DELETE CASCADE,
    course_id UUID NOT NULL REFERENCES courses(id) ON DELETE RESTRICT,
    course_name VARCHAR(255) NOT NULL,
    teacher_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    teacher_name VARCHAR(255) NOT NULL,
    grade_letter VARCHAR(5) NOT NULL,
    percentage DECIMAL(5,2) NOT NULL,
    effort_grade VARCHAR(5),
    conduct_grade VARCHAR(5),
    comments TEXT,
    absences INTEGER DEFAULT 0,
    tardies INTEGER DEFAULT 0,
    standards_grades JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_report_card_entries_report_card ON report_card_entries(report_card_id);
CREATE INDEX idx_report_card_entries_course ON report_card_entries(course_id);

-- ============================================
-- Schedules
-- ============================================
CREATE TABLE IF NOT EXISTS schedules (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    name VARCHAR(100) NOT NULL,
    academic_year VARCHAR(20) NOT NULL,
    term VARCHAR(50) NOT NULL,
    schedule_type VARCHAR(20) DEFAULT 'weekly',
    effective_date DATE NOT NULL,
    end_date DATE,
    is_default BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    periods JSONB NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID
);

CREATE INDEX idx_schedules_tenant ON schedules(tenant_id);
CREATE INDEX idx_schedules_school ON schedules(school_id);
CREATE INDEX idx_schedules_year ON schedules(academic_year);
CREATE INDEX idx_schedules_active ON schedules(tenant_id, is_active) WHERE is_active = TRUE;
CREATE INDEX idx_schedules_deleted ON schedules(deleted_at) WHERE deleted_at IS NULL;

-- ============================================
-- Schedule Entries
-- ============================================
CREATE TABLE IF NOT EXISTS schedule_entries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    schedule_id UUID NOT NULL REFERENCES schedules(id) ON DELETE CASCADE,
    course_offering_id UUID NOT NULL REFERENCES course_offerings(id) ON DELETE CASCADE,
    day_of_week INTEGER NOT NULL,
    period_number INTEGER,
    start_time VARCHAR(10) NOT NULL,
    end_time VARCHAR(10) NOT NULL,
    room VARCHAR(50),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_schedule_entries_tenant ON schedule_entries(tenant_id);
CREATE INDEX idx_schedule_entries_schedule ON schedule_entries(schedule_id);
CREATE INDEX idx_schedule_entries_offering ON schedule_entries(course_offering_id);
CREATE INDEX idx_schedule_entries_day ON schedule_entries(day_of_week);

-- ============================================
-- IEPs (Individualized Education Programs)
-- ============================================
CREATE TABLE IF NOT EXISTS ieps (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    student_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    case_manager_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    disability_categories JSONB DEFAULT '[]',
    present_levels TEXT NOT NULL,
    goals JSONB NOT NULL,
    services JSONB DEFAULT '[]',
    accommodations JSONB DEFAULT '[]',
    modifications JSONB DEFAULT '[]',
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    review_date DATE,
    annual_review_date DATE NOT NULL,
    triennial_due DATE NOT NULL,
    status VARCHAR(20) DEFAULT 'active',
    last_reviewed_at TIMESTAMPTZ,
    last_reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID
);

CREATE INDEX idx_ieps_tenant ON ieps(tenant_id);
CREATE INDEX idx_ieps_school ON ieps(school_id);
CREATE INDEX idx_ieps_student ON ieps(student_id);
CREATE INDEX idx_ieps_case_manager ON ieps(case_manager_id);
CREATE INDEX idx_ieps_status ON ieps(status);
CREATE INDEX idx_ieps_review_date ON ieps(annual_review_date);
CREATE INDEX idx_ieps_deleted ON ieps(deleted_at) WHERE deleted_at IS NULL;

-- ============================================
-- IEP Meetings
-- ============================================
CREATE TABLE IF NOT EXISTS iep_meetings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    iep_id UUID NOT NULL REFERENCES ieps(id) ON DELETE CASCADE,
    meeting_type VARCHAR(50) NOT NULL,
    scheduled_date DATE NOT NULL,
    scheduled_time VARCHAR(10),
    location VARCHAR(255),
    attendees JSONB DEFAULT '[]',
    agenda TEXT,
    notes TEXT,
    status VARCHAR(20) DEFAULT 'scheduled',
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID
);

CREATE INDEX idx_iep_meetings_tenant ON iep_meetings(tenant_id);
CREATE INDEX idx_iep_meetings_iep ON iep_meetings(iep_id);
CREATE INDEX idx_iep_meetings_date ON iep_meetings(scheduled_date);
CREATE INDEX idx_iep_meetings_status ON iep_meetings(status);

-- ============================================
-- Student Notes
-- ============================================
CREATE TABLE IF NOT EXISTS student_notes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    author_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    note_type VARCHAR(50) NOT NULL,
    title VARCHAR(255),
    content TEXT NOT NULL,
    priority VARCHAR(20) DEFAULT 'normal',
    is_confidential BOOLEAN DEFAULT FALSE,
    is_shared_with_parents BOOLEAN DEFAULT FALSE,
    follow_up_date DATE,
    follow_up_required BOOLEAN DEFAULT FALSE,
    follow_up_completed BOOLEAN DEFAULT FALSE,
    attachments JSONB DEFAULT '[]',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID
);

CREATE INDEX idx_student_notes_tenant ON student_notes(tenant_id);
CREATE INDEX idx_student_notes_school ON student_notes(school_id);
CREATE INDEX idx_student_notes_student ON student_notes(student_id);
CREATE INDEX idx_student_notes_author ON student_notes(author_id);
CREATE INDEX idx_student_notes_type ON student_notes(note_type);
CREATE INDEX idx_student_notes_priority ON student_notes(priority);
CREATE INDEX idx_student_notes_follow_up ON student_notes(follow_up_required, follow_up_date) WHERE follow_up_required = TRUE;
CREATE INDEX idx_student_notes_deleted ON student_notes(deleted_at) WHERE deleted_at IS NULL;

-- ============================================
-- GPA Calculations
-- ============================================
CREATE TABLE IF NOT EXISTS gpa_calculations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    academic_year VARCHAR(20) NOT NULL,
    term VARCHAR(50),
    gpa DECIMAL(3,2) NOT NULL,
    weighted_gpa DECIMAL(3,2) NOT NULL,
    total_credits DECIMAL(6,2) NOT NULL,
    total_points DECIMAL(8,2) NOT NULL,
    course_count INTEGER NOT NULL,
    calculation_date TIMESTAMPTZ DEFAULT NOW(),
    calculated_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    grade_scale_used UUID NOT NULL REFERENCES grade_scales(id) ON DELETE RESTRICT
);

CREATE INDEX idx_gpa_calc_tenant ON gpa_calculations(tenant_id);
CREATE INDEX idx_gpa_calc_school ON gpa_calculations(school_id);
CREATE INDEX idx_gpa_calc_student ON gpa_calculations(student_id);
CREATE INDEX idx_gpa_calc_year ON gpa_calculations(academic_year);

-- ============================================
-- Class Rankings
-- ============================================
CREATE TABLE IF NOT EXISTS class_rankings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    academic_year VARCHAR(20) NOT NULL,
    grade_level VARCHAR(50) NOT NULL,
    student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    rank INTEGER NOT NULL,
    class_size INTEGER NOT NULL,
    percentile DECIMAL(5,2),
    cumulative_gpa DECIMAL(3,2) NOT NULL,
    total_credits DECIMAL(6,2) NOT NULL,
    calculated_at TIMESTAMPTZ DEFAULT NOW(),
    calculated_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    
    CONSTRAINT unique_ranking UNIQUE (tenant_id, academic_year, grade_level, student_id)
);

CREATE INDEX idx_class_rankings_tenant ON class_rankings(tenant_id);
CREATE INDEX idx_class_rankings_school ON class_rankings(school_id);
CREATE INDEX idx_class_rankings_year ON class_rankings(academic_year);
CREATE INDEX idx_class_rankings_student ON class_rankings(student_id);

-- ============================================
-- Row Level Security Policies
-- ============================================

-- Enable RLS on all academic tables
ALTER TABLE academic_terms ENABLE ROW LEVEL SECURITY;
ALTER TABLE grade_scales ENABLE ROW LEVEL SECURITY;
ALTER TABLE courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE course_offerings ENABLE ROW LEVEL SECURITY;
ALTER TABLE course_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE gradebook_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE standards ENABLE ROW LEVEL SECURITY;
ALTER TABLE standard_alignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE standards_based_grades ENABLE ROW LEVEL SECURITY;
ALTER TABLE transcripts ENABLE ROW LEVEL SECURITY;
ALTER TABLE transcript_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE report_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE report_card_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE schedule_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE ieps ENABLE ROW LEVEL SECURITY;
ALTER TABLE iep_meetings ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE gpa_calculations ENABLE ROW LEVEL SECURITY;
ALTER TABLE class_rankings ENABLE ROW LEVEL SECURITY;

-- Tenant isolation policies (users can only see their tenant's data)
CREATE POLICY tenant_isolation_academic_terms ON academic_terms 
    USING (tenant_id = current_setting('app.current_tenant_id', true)::UUID);
    
CREATE POLICY tenant_isolation_grade_scales ON grade_scales 
    USING (tenant_id = current_setting('app.current_tenant_id', true)::UUID);
    
CREATE POLICY tenant_isolation_courses ON courses 
    USING (tenant_id = current_setting('app.current_tenant_id', true)::UUID);
    
CREATE POLICY tenant_isolation_course_offerings ON course_offerings 
    USING (tenant_id = current_setting('app.current_tenant_id', true)::UUID);
    
CREATE POLICY tenant_isolation_course_enrollments ON course_enrollments 
    USING (tenant_id = current_setting('app.current_tenant_id', true)::UUID);
    
CREATE POLICY tenant_isolation_gradebook ON gradebook_entries 
    USING (tenant_id = current_setting('app.current_tenant_id', true)::UUID);
    
CREATE POLICY tenant_isolation_standards ON standards 
    USING (tenant_id = current_setting('app.current_tenant_id', true)::UUID);
    
CREATE POLICY tenant_isolation_standard_alignments ON standard_alignments 
    USING (tenant_id = current_setting('app.current_tenant_id', true)::UUID);
    
CREATE POLICY tenant_isolation_sbg ON standards_based_grades 
    USING (tenant_id = current_setting('app.current_tenant_id', true)::UUID);
    
CREATE POLICY tenant_isolation_transcripts ON transcripts 
    USING (tenant_id = current_setting('app.current_tenant_id', true)::UUID);
    
CREATE POLICY tenant_isolation_transcript_entries ON transcript_entries 
    USING (tenant_id = current_setting('app.current_tenant_id', true)::UUID);
    
CREATE POLICY tenant_isolation_report_cards ON report_cards 
    USING (tenant_id = current_setting('app.current_tenant_id', true)::UUID);
    
CREATE POLICY tenant_isolation_report_card_entries ON report_card_entries 
    USING (tenant_id = current_setting('app.current_tenant_id', true)::UUID);
    
CREATE POLICY tenant_isolation_schedules ON schedules 
    USING (tenant_id = current_setting('app.current_tenant_id', true)::UUID);
    
CREATE POLICY tenant_isolation_schedule_entries ON schedule_entries 
    USING (tenant_id = current_setting('app.current_tenant_id', true)::UUID);
    
CREATE POLICY tenant_isolation_ieps ON ieps 
    USING (tenant_id = current_setting('app.current_tenant_id', true)::UUID);
    
CREATE POLICY tenant_isolation_iep_meetings ON iep_meetings 
    USING (tenant_id = current_setting('app.current_tenant_id', true)::UUID);
    
CREATE POLICY tenant_isolation_student_notes ON student_notes 
    USING (tenant_id = current_setting('app.current_tenant_id', true)::UUID);
    
CREATE POLICY tenant_isolation_gpa_calc ON gpa_calculations 
    USING (tenant_id = current_setting('app.current_tenant_id', true)::UUID);
    
CREATE POLICY tenant_isolation_class_rankings ON class_rankings 
    USING (tenant_id = current_setting('app.current_tenant_id', true)::UUID);

-- Academic data write protection - only teachers can write academic data
CREATE POLICY academic_write_protection_gradebook ON gradebook_entries
    FOR ALL TO PUBLIC
    USING (
        EXISTS (
            SELECT 1 FROM users u 
            WHERE u.id = current_setting('app.current_user_id', true)::UUID 
            AND u.role IN ('teacher', 'admin', 'institute_owner')
        )
    );

CREATE POLICY academic_write_protection_report_cards ON report_cards
    FOR ALL TO PUBLIC
    USING (
        EXISTS (
            SELECT 1 FROM users u 
            WHERE u.id = current_setting('app.current_user_id', true)::UUID 
            AND u.role IN ('teacher', 'admin', 'institute_owner')
        )
    );

CREATE POLICY academic_write_protection_transcripts ON transcripts
    FOR ALL TO PUBLIC
    USING (
        EXISTS (
            SELECT 1 FROM users u 
            WHERE u.id = current_setting('app.current_user_id', true)::UUID 
            AND u.role IN ('admin', 'institute_owner')
        )
    );

CREATE POLICY academic_write_protection_ieps ON ieps
    FOR ALL TO PUBLIC
    USING (
        EXISTS (
            SELECT 1 FROM users u 
            WHERE u.id = current_setting('app.current_user_id', true)::UUID 
            AND u.role IN ('teacher', 'admin', 'institute_owner')
        )
    );

-- Student notes write protection - authors can edit their own notes
CREATE POLICY student_notes_write_policy ON student_notes
    FOR ALL TO PUBLIC
    USING (
        author_id = current_setting('app.current_user_id', true)::UUID
        OR EXISTS (
            SELECT 1 FROM users u 
            WHERE u.id = current_setting('app.current_user_id', true)::UUID 
            AND u.role IN ('admin', 'institute_owner')
        )
    );

-- ============================================
-- Triggers for updated_at
-- ============================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create triggers for all academic tables
CREATE TRIGGER update_academic_terms_updated_at BEFORE UPDATE ON academic_terms 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_grade_scales_updated_at BEFORE UPDATE ON grade_scales 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_courses_updated_at BEFORE UPDATE ON courses 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_course_offerings_updated_at BEFORE UPDATE ON course_offerings 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_gradebook_updated_at BEFORE UPDATE ON gradebook_entries 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_standards_updated_at BEFORE UPDATE ON standards 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_sbg_updated_at BEFORE UPDATE ON standards_based_grades 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_transcripts_updated_at BEFORE UPDATE ON transcripts 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_report_cards_updated_at BEFORE UPDATE ON report_cards 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_schedules_updated_at BEFORE UPDATE ON schedules 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_ieps_updated_at BEFORE UPDATE ON ieps 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_student_notes_updated_at BEFORE UPDATE ON student_notes 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
