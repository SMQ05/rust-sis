-- =====================================================
-- Exam & Result Management Module Schema
-- Complete academic evaluation system
-- =====================================================

-- ============================================
-- 1. Exam Types
-- ============================================
CREATE TABLE exam_types (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES schools(id),
    
    name VARCHAR(100) NOT NULL, -- 'Weekly Test', 'Monthly Test', 'Midterm', 'Final Exam', etc.
    code VARCHAR(20),
    description TEXT,
    
    -- Weight in overall grading
    weight_percentage DECIMAL(5,2) DEFAULT 100,
    
    -- Configuration
    is_graded BOOLEAN DEFAULT true,
    is_publishable BOOLEAN DEFAULT true,
    
    display_order INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, name)
);

-- ============================================
-- 2. Grading Systems
-- ============================================
CREATE TABLE grading_systems (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES schools(id),
    
    name VARCHAR(100) NOT NULL,
    description TEXT,
    
    -- Grading type
    grading_type VARCHAR(50) NOT NULL, -- 'percentage', 'letter', 'gpa', 'pass_fail'
    
    -- GPA configuration
    max_gpa DECIMAL(3,1) DEFAULT 4.0,
    
    -- Pass threshold
    pass_threshold DECIMAL(5,2) DEFAULT 50.00,
    
    is_active BOOLEAN DEFAULT true,
    is_default BOOLEAN DEFAULT false,
    
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- 3. Grade Scales
-- Individual grade definitions
-- ============================================
CREATE TABLE grade_scales (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    grading_system_id UUID NOT NULL REFERENCES grading_systems(id) ON DELETE CASCADE,
    
    grade_label VARCHAR(10) NOT NULL, -- 'A+', 'A', 'B', etc.
    min_percentage DECIMAL(5,2) NOT NULL,
    max_percentage DECIMAL(5,2) NOT NULL,
    
    -- GPA equivalent
    gpa_value DECIMAL(3,1),
    
    -- Description
    description TEXT,
    
    -- Status
    is_passing BOOLEAN DEFAULT true,
    
    display_order INTEGER DEFAULT 0,
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Insert default grading system
INSERT INTO grading_systems (school_id, name, description, grading_type, max_gpa, pass_threshold, is_default)
SELECT id, 'Standard Percentage', 'Standard percentage-based grading', 'percentage', 100, 50, true
FROM schools
ON CONFLICT DO NOTHING;

-- Insert default grade scales
INSERT INTO grade_scales (grading_system_id, grade_label, min_percentage, max_percentage, gpa_value, is_passing, display_order)
SELECT 
    gs.id,
    scale.grade_label,
    scale.min_percentage,
    scale.max_percentage,
    scale.gpa_value,
    scale.is_passing,
    scale.display_order
FROM grading_systems gs
CROSS JOIN (VALUES
    ('A+', 90, 100, 4.0, true, 1),
    ('A', 80, 89, 3.7, true, 2),
    ('B', 70, 79, 3.0, true, 3),
    ('C', 60, 69, 2.0, true, 4),
    ('D', 50, 59, 1.0, true, 5),
    ('F', 0, 49, 0, false, 6)
) AS scale(grade_label, min_percentage, max_percentage, gpa_value, is_passing, display_order)
WHERE gs.is_default = true
ON CONFLICT DO NOTHING;

-- ============================================
-- 4. Exams
-- ============================================
CREATE TABLE exams (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES schools(id),
    
    name VARCHAR(200) NOT NULL,
    description TEXT,
    
    -- Classification
    exam_type_id UUID REFERENCES exam_types(id),
    academic_year_id UUID REFERENCES academic_years(id),
    term_id UUID REFERENCES terms(id),
    
    -- Scope
    campus_id UUID REFERENCES campuses(id),
    grade_id UUID REFERENCES grades(id),
    
    -- Dates
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    
    -- Status workflow
    status VARCHAR(20) DEFAULT 'draft', -- 'draft', 'scheduled', 'ongoing', 'completed', 'results_pending', 'published'
    
    -- Grading
    grading_system_id UUID REFERENCES grading_systems(id),
    
    -- Result publication
    result_publish_date TIMESTAMP,
    is_published BOOLEAN DEFAULT false,
    published_by UUID REFERENCES users(id),
    published_at TIMESTAMPTZ,
    
    -- Audit
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_exams_school ON exams(school_id);
CREATE INDEX idx_exams_status ON exams(status);
CREATE INDEX idx_exams_dates ON exams(start_date, end_date);

-- ============================================
-- 5. Exam Subjects
-- Subjects included in an exam
-- ============================================
CREATE TABLE exam_subjects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    exam_id UUID NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
    subject_id UUID NOT NULL REFERENCES subjects(id),
    
    -- Marks configuration
    total_marks DECIMAL(6,2) NOT NULL DEFAULT 100,
    passing_marks DECIMAL(6,2) NOT NULL DEFAULT 40,
    
    -- Components (Theory + Practical + Internal)
    theory_marks DECIMAL(6,2) DEFAULT 0,
    practical_marks DECIMAL(6,2) DEFAULT 0,
    internal_marks DECIMAL(6,2) DEFAULT 0,
    
    -- Schedule
    exam_date DATE,
    start_time TIME,
    end_time TIME,
    duration_minutes INTEGER,
    
    -- Venue
    room VARCHAR(50),
    invigilator_id UUID REFERENCES staff(id),
    
    -- Status
    is_active BOOLEAN DEFAULT true,
    
    display_order INTEGER DEFAULT 0,
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_exam_subjects_exam ON exam_subjects(exam_id);

-- ============================================
-- 6. Student Exam Enrollments
-- ============================================
CREATE TABLE student_exam_enrollments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    exam_id UUID NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id),
    
    -- Status
    enrollment_status VARCHAR(20) DEFAULT 'enrolled', -- 'enrolled', 'withdrawn', 'absent', 'exempted'
    
    -- Overall result
    total_marks_obtained DECIMAL(6,2),
    total_max_marks DECIMAL(6,2),
    percentage DECIMAL(5,2),
    grade_id UUID REFERENCES grade_scales(id),
    
    -- GPA
    gpa DECIMAL(3,1),
    
    -- Result status
    result_status VARCHAR(20), -- 'pass', 'fail', 'incomplete'
    
    -- Rankings
    class_rank INTEGER,
    grade_rank INTEGER,
    
    -- Remarks
    teacher_remarks TEXT,
    
    -- Audit
    marks_entered_by UUID REFERENCES users(id),
    marks_entered_at TIMESTAMPTZ,
    marks_verified_by UUID REFERENCES users(id),
    marks_verified_at TIMESTAMPTZ,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(exam_id, student_id)
);

CREATE INDEX idx_student_exam_enrollments_exam ON student_exam_enrollments(exam_id);
CREATE INDEX idx_student_exam_enrollments_student ON student_exam_enrollments(student_id);

-- ============================================
-- 7. Student Subject Marks
-- Individual subject marks for each student
-- ============================================
CREATE TABLE student_subject_marks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_exam_enrollment_id UUID NOT NULL REFERENCES student_exam_enrollments(id) ON DELETE CASCADE,
    exam_subject_id UUID NOT NULL REFERENCES exam_subjects(id),
    
    -- Marks breakdown
    theory_marks DECIMAL(6,2),
    practical_marks DECIMAL(6,2),
    internal_marks DECIMAL(6,2),
    total_marks_obtained DECIMAL(6,2),
    
    -- Calculation
    max_marks DECIMAL(6,2),
    percentage DECIMAL(5,2),
    grade_id UUID REFERENCES grade_scales(id),
    
    -- Result
    is_pass BOOLEAN,
    
    -- Remarks
    remarks TEXT,
    
    -- Audit
    entered_by UUID REFERENCES users(id),
    entered_at TIMESTAMPTZ DEFAULT NOW(),
    modified_by UUID REFERENCES users(id),
    modified_at TIMESTAMPTZ,
    modification_reason TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(student_exam_enrollment_id, exam_subject_id)
);

CREATE INDEX idx_student_subject_marks_enrollment ON student_subject_marks(student_exam_enrollment_id);

-- ============================================
-- 8. Marks Entry Sessions
-- Track bulk marks entry
-- ============================================
CREATE TABLE marks_entry_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    exam_subject_id UUID NOT NULL REFERENCES exam_subjects(id),
    
    teacher_id UUID REFERENCES staff(id),
    
    -- Session info
    started_at TIMESTAMPTZ DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    
    -- Progress
    total_students INTEGER DEFAULT 0,
    marks_entered INTEGER DEFAULT 0,
    
    -- Status
    status VARCHAR(20) DEFAULT 'in_progress', -- 'in_progress', 'completed', 'submitted'
    
    -- Submission
    submitted_at TIMESTAMPTZ,
    submitted_by UUID REFERENCES users(id),
    
    -- Verification
    verified_by UUID REFERENCES users(id),
    verified_at TIMESTAMPTZ,
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- 9. Report Cards
-- ============================================
CREATE TABLE report_cards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES schools(id),
    
    student_id UUID NOT NULL REFERENCES students(id),
    exam_id UUID REFERENCES exams(id),
    
    -- Academic info
    academic_year_id UUID REFERENCES academic_years(id),
    term_id UUID REFERENCES terms(id),
    grade_id UUID REFERENCES grades(id),
    section_id UUID REFERENCES sections(id),
    
    -- Overall performance
    total_marks_obtained DECIMAL(8,2),
    total_max_marks DECIMAL(8,2),
    overall_percentage DECIMAL(5,2),
    overall_grade_id UUID REFERENCES grade_scales(id),
    overall_gpa DECIMAL(3,1),
    
    -- Result
    result_status VARCHAR(20), -- 'pass', 'fail', 'promoted', 'repeat'
    
    -- Rankings
    class_rank INTEGER,
    section_rank INTEGER,
    grade_rank INTEGER,
    
    -- Remarks
    class_teacher_remarks TEXT,
    principal_remarks TEXT,
    
    -- Attendance
    attendance_percentage DECIMAL(5,2),
    
    -- Generation
    generated_at TIMESTAMPTZ DEFAULT NOW(),
    generated_by UUID REFERENCES users(id),
    
    -- Distribution
    is_published BOOLEAN DEFAULT false,
    published_at TIMESTAMPTZ,
    
    -- PDF storage
    pdf_url TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_report_cards_student ON report_cards(student_id);
CREATE INDEX idx_report_cards_exam ON report_cards(exam_id);

-- ============================================
-- 10. Report Card Subjects
-- ============================================
CREATE TABLE report_card_subjects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    report_card_id UUID NOT NULL REFERENCES report_cards(id) ON DELETE CASCADE,
    subject_id UUID REFERENCES subjects(id),
    
    -- Marks
    theory_marks DECIMAL(6,2),
    practical_marks DECIMAL(6,2),
    internal_marks DECIMAL(6,2),
    total_marks DECIMAL(6,2),
    max_marks DECIMAL(6,2),
    
    -- Result
    percentage DECIMAL(5,2),
    grade_id UUID REFERENCES grade_scales(id),
    is_pass BOOLEAN,
    
    -- Remarks
    remarks TEXT,
    
    display_order INTEGER DEFAULT 0
);

-- ============================================
-- 11. Promotion Records
-- ============================================
CREATE TABLE promotion_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES schools(id),
    
    student_id UUID NOT NULL REFERENCES students(id),
    academic_year_id UUID REFERENCES academic_years(id),
    
    -- From
    from_grade_id UUID REFERENCES grades(id),
    from_section_id UUID REFERENCES sections(id),
    
    -- To
    to_grade_id UUID REFERENCES grades(id),
    to_section_id UUID REFERENCES sections(id),
    
    -- Decision
    decision VARCHAR(20) NOT NULL, -- 'promoted', 'repeat', 'conditional', 'withdrawn'
    decision_reason TEXT,
    
    -- Criteria
    gpa_achieved DECIMAL(3,1),
    gpa_required DECIMAL(3,1),
    attendance_percentage DECIMAL(5,2),
    failed_subjects INTEGER DEFAULT 0,
    
    -- Approval
    recommended_by UUID REFERENCES users(id),
    approved_by UUID REFERENCES users(id),
    approved_at TIMESTAMPTZ,
    
    -- Override
    is_overridden BOOLEAN DEFAULT false,
    override_reason TEXT,
    overridden_by UUID REFERENCES users(id),
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- 12. Exam Audit Logs
-- ============================================
CREATE TABLE exam_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES schools(id),
    
    actor_id UUID REFERENCES users(id),
    actor_role VARCHAR(50),
    actor_ip INET,
    
    action VARCHAR(100) NOT NULL, -- 'exam_created', 'marks_entered', 'marks_modified', 'results_published', etc.
    
    entity_type VARCHAR(50) NOT NULL,
    entity_id UUID,
    
    -- Before/After
    before_state JSONB,
    after_state JSONB,
    
    -- For marks modifications
    student_id UUID REFERENCES students(id),
    subject_id UUID REFERENCES subjects(id),
    marks_changed BOOLEAN DEFAULT false,
    old_marks DECIMAL(6,2),
    new_marks DECIMAL(6,2),
    
    description TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_exam_audit_logs_school ON exam_audit_logs(school_id);
CREATE INDEX idx_exam_audit_logs_action ON exam_audit_logs(action);
CREATE INDEX idx_exam_audit_logs_created ON exam_audit_logs(created_at);

-- ============================================
-- 13. Exam Analytics Cache
-- ============================================
CREATE TABLE exam_analytics_cache (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    exam_id UUID NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
    
    -- Overall stats
    total_students INTEGER DEFAULT 0,
    students_appeared INTEGER DEFAULT 0,
    students_passed INTEGER DEFAULT 0,
    students_failed INTEGER DEFAULT 0,
    pass_percentage DECIMAL(5,2) DEFAULT 0,
    
    -- Marks stats
    highest_marks DECIMAL(6,2),
    lowest_marks DECIMAL(6,2),
    average_marks DECIMAL(6,2),
    
    -- Grade distribution
    grade_distribution JSONB DEFAULT '{}',
    
    -- Subject-wise stats
    subject_stats JSONB DEFAULT '{}',
    
    calculated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(exam_id)
);

-- ============================================
-- Views
-- ============================================

-- View: Student Results Summary
CREATE VIEW student_results_summary AS
SELECT 
    see.student_id,
    see.exam_id,
    e.name as exam_name,
    e.exam_type_id,
    et.name as exam_type_name,
    see.total_marks_obtained,
    see.total_max_marks,
    see.percentage,
    see.gpa,
    gs.grade_label,
    see.result_status,
    see.class_rank,
    e.is_published
FROM student_exam_enrollments see
JOIN exams e ON see.exam_id = e.id
JOIN exam_types et ON e.exam_type_id = et.id
LEFT JOIN grade_scales gs ON see.grade_id = gs.id
WHERE e.is_published = true;

-- View: Subject Performance
CREATE VIEW subject_performance AS
SELECT 
    es.exam_id,
    e.name as exam_name,
    es.subject_id,
    s.name as subject_name,
    COUNT(ssm.id) as total_students,
    AVG(ssm.total_marks_obtained) as average_marks,
    MAX(ssm.total_marks_obtained) as highest_marks,
    MIN(ssm.total_marks_obtained) as lowest_marks,
    COUNT(CASE WHEN ssm.is_pass = true THEN 1 END) as students_passed,
    COUNT(CASE WHEN ssm.is_pass = false THEN 1 END) as students_failed
FROM exam_subjects es
JOIN exams e ON es.exam_id = e.id
JOIN subjects s ON es.subject_id = s.id
LEFT JOIN student_subject_marks ssm ON es.id = ssm.exam_subject_id
GROUP BY es.exam_id, e.name, es.subject_id, s.name;
