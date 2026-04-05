-- Report Cards Table (Consolidated student results)
CREATE TABLE IF NOT EXISTS report_cards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    campus_id UUID REFERENCES campuses(id) ON DELETE SET NULL,
    academic_year_id UUID REFERENCES academic_years(id),
    
    -- Student Info
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    class_id UUID NOT NULL REFERENCES classes(id),
    section_id UUID REFERENCES sections(id),
    
    -- Exam Info
    exam_id UUID NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
    
    -- Summary Marks
    total_obtained_marks DECIMAL(8,2),
    total_maximum_marks DECIMAL(8,2),
    overall_percentage DECIMAL(5,2),
    overall_grade VARCHAR(10),
    overall_grade_point DECIMAL(3,2),
    
    -- Result Status
    result_status VARCHAR(20) CHECK (result_status IN ('passed', 'failed', 'promoted', 'detained')),
    
    -- Rank (if calculated)
    class_rank INTEGER,
    section_rank INTEGER,
    
    -- Remarks
    class_teacher_remarks TEXT,
    principal_remarks TEXT,
    
    -- Attendance during exam period
    attendance_percentage DECIMAL(5,2),
    
    -- Publication
    is_published BOOLEAN DEFAULT false,
    published_at TIMESTAMPTZ,
    published_by UUID REFERENCES staff(id),
    
    -- Parent Acknowledgement
    parent_acknowledged BOOLEAN DEFAULT false,
    parent_acknowledged_at TIMESTAMPTZ,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Unique constraint
    UNIQUE(student_id, exam_id)
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_report_cards_school ON report_cards(school_id);
CREATE INDEX IF NOT EXISTS idx_report_cards_student ON report_cards(student_id);
CREATE INDEX IF NOT EXISTS idx_report_cards_exam ON report_cards(exam_id);
CREATE INDEX IF NOT EXISTS idx_report_cards_class ON report_cards(class_id);
CREATE INDEX IF NOT EXISTS idx_report_cards_published ON report_cards(is_published);

-- Create trigger
CREATE TRIGGER update_report_cards_updated_at BEFORE UPDATE ON report_cards
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Subject-wise marks for report card (denormalized for quick access)
CREATE TABLE IF NOT EXISTS report_card_subjects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    report_card_id UUID NOT NULL REFERENCES report_cards(id) ON DELETE CASCADE,
    subject_id UUID NOT NULL REFERENCES subjects(id),
    
    -- Marks
    theory_marks DECIMAL(6,2),
    practical_marks DECIMAL(6,2),
    total_marks DECIMAL(6,2),
    max_marks DECIMAL(6,2),
    
    -- Grade
    percentage DECIMAL(5,2),
    grade VARCHAR(10),
    grade_point DECIMAL(3,2),
    
    -- Status
    is_passed BOOLEAN,
    is_absent BOOLEAN DEFAULT false,
    
    remarks TEXT,
    
    UNIQUE(report_card_id, subject_id)
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_report_card_subjects_report ON report_card_subjects(report_card_id);
CREATE INDEX IF NOT EXISTS idx_report_card_subjects_subject ON report_card_subjects(subject_id);
