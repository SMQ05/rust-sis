-- Merit List System
-- Academic ranking and merit list generation

CREATE TABLE IF NOT EXISTS merit_lists (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES saas_schools(id),
    academic_year_id UUID NOT NULL REFERENCES academic_years(id),
    
    -- Merit List Details
    list_name VARCHAR(200) NOT NULL,
    description TEXT,
    
    -- Scope
    exam_id UUID REFERENCES exams(id), -- specific exam
    class_id UUID REFERENCES classes(id),
    section_id UUID REFERENCES sections(id),
    
    -- Criteria
    merit_type VARCHAR(50) NOT NULL DEFAULT 'exam_wise' CHECK (merit_type IN ('exam_wise', 'class_wise', 'section_wise', 'overall')),
    sort_by VARCHAR(50) DEFAULT 'total_marks' CHECK (sort_by IN ('total_marks', 'percentage', 'grade_point')),
    
    -- Generated At
    generated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    generated_by UUID NOT NULL REFERENCES users(id),
    
    -- Export
    pdf_url TEXT,
    excel_url TEXT,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_merit_lists_school ON merit_lists(school_id);
CREATE INDEX idx_merit_lists_exam ON merit_lists(exam_id);
CREATE INDEX idx_merit_lists_class ON merit_lists(class_id);

-- Merit List Entries (Student Rankings)
CREATE TABLE IF NOT EXISTS merit_list_entries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES saas_schools(id),
    merit_list_id UUID NOT NULL REFERENCES merit_lists(id) ON DELETE CASCADE,
    academic_year_id UUID NOT NULL REFERENCES academic_years(id),
    
    -- Student
    student_id UUID NOT NULL REFERENCES students(id),
    admission_number VARCHAR(50),
    roll_number VARCHAR(50),
    student_name VARCHAR(200),
    
    -- Class Info
    class_id UUID REFERENCES classes(id),
    section_id UUID REFERENCES sections(id),
    class_name VARCHAR(100),
    section_name VARCHAR(100),
    
    -- Marks
    total_marks_obtained DECIMAL(10,2),
    total_max_marks DECIMAL(10,2),
    percentage DECIMAL(5,2),
    grade VARCHAR(10),
    grade_point DECIMAL(4,2),
    
    -- Rank
    rank_in_class INTEGER,
    rank_in_section INTEGER,
    rank_overall INTEGER,
    
    -- Subject-wise marks (JSONB for flexibility)
    subject_marks JSONB, -- [{"subject_id": "...", "subject_name": "...", "marks": 85, "max_marks": 100}]
    
    -- Remarks
    remarks TEXT,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    UNIQUE(merit_list_id, student_id)
);

CREATE INDEX idx_merit_list_entries_merit_list ON merit_list_entries(merit_list_id);
CREATE INDEX idx_merit_list_entries_student ON merit_list_entries(student_id);
CREATE INDEX idx_merit_list_entries_rank_class ON merit_list_entries(merit_list_id, rank_in_class);
CREATE INDEX idx_merit_list_entries_percentage ON merit_list_entries(merit_list_id, percentage DESC);

-- Tabulation Sheets
CREATE TABLE IF NOT EXISTS tabulation_sheets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES saas_schools(id),
    academic_year_id UUID NOT NULL REFERENCES academic_years(id),
    
    -- Tabulation Details
    sheet_name VARCHAR(200) NOT NULL,
    description TEXT,
    
    -- Scope
    class_id UUID NOT NULL REFERENCES classes(id),
    section_id UUID REFERENCES sections(id), -- null for class-wise
    
    -- Exam(s) Included
    exam_ids UUID[] NOT NULL, -- array of exam_ids
    
    -- Generated At
    generated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    generated_by UUID NOT NULL REFERENCES users(id),
    
    -- Export
    pdf_url TEXT,
    excel_url TEXT,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_tabulation_sheets_school ON tabulation_sheets(school_id);
CREATE INDEX idx_tabulation_sheets_class ON tabulation_sheets(class_id);

-- Tabulation Sheet Entries
CREATE TABLE IF NOT EXISTS tabulation_sheet_entries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES saas_schools(id),
    tabulation_sheet_id UUID NOT NULL REFERENCES tabulation_sheets(id) ON DELETE CASCADE,
    academic_year_id UUID NOT NULL REFERENCES academic_years(id),
    
    -- Student
    student_id UUID NOT NULL REFERENCES students(id),
    admission_number VARCHAR(50),
    roll_number VARCHAR(50),
    student_name VARCHAR(200),
    
    -- Class Info
    section_id UUID REFERENCES sections(id),
    section_name VARCHAR(100),
    
    -- Exam Results (JSONB)
    exam_results JSONB, -- [{"exam_id": "...", "exam_name": "...", "total_marks": 450, "max_marks": 500, "percentage": 90}]
    
    -- Subject-wise Results (JSONB)
    subject_results JSONB, -- [{"subject_id": "...", "subject_name": "...", "exam_marks": {"exam1": 85, "exam2": 88}, "total": 173, "average": 86.5}]
    
    -- Grand Total
    grand_total_obtained DECIMAL(10,2),
    grand_total_max DECIMAL(10,2),
    overall_percentage DECIMAL(5,2),
    overall_grade VARCHAR(10),
    
    -- Rank
    rank_in_class INTEGER,
    rank_in_section INTEGER,
    
    -- Result Status
    result_status VARCHAR(50) DEFAULT 'pass' CHECK (result_status IN ('pass', 'fail', 'promoted', 'detained')),
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    UNIQUE(tabulation_sheet_id, student_id)
);

CREATE INDEX idx_tabulation_sheet_entries_sheet ON tabulation_sheet_entries(tabulation_sheet_id);
CREATE INDEX idx_tabulation_sheet_entries_student ON tabulation_sheet_entries(student_id);
CREATE INDEX idx_tabulation_sheet_entries_rank ON tabulation_sheet_entries(tabulation_sheet_id, rank_in_class);

-- Exam Results Archive
CREATE TABLE IF NOT EXISTS exam_results_archive (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES saas_schools(id),
    academic_year_id UUID NOT NULL REFERENCES academic_years(id),
    
    -- Original Record Reference
    original_exam_id UUID REFERENCES exams(id),
    original_student_id UUID REFERENCES students(id),
    
    -- Archived Data
    exam_name VARCHAR(200),
    class_name VARCHAR(100),
    section_name VARCHAR(100),
    
    student_admission_number VARCHAR(50),
    student_name VARCHAR(200),
    student_roll_number VARCHAR(50),
    
    -- Results
    subject_marks JSONB NOT NULL, -- [{"subject_id": "...", "subject_name": "...", "marks": 85, "grade": "A"}]
    total_marks DECIMAL(10,2),
    total_max_marks DECIMAL(10,2),
    percentage DECIMAL(5,2),
    grade VARCHAR(10),
    
    -- Additional Data
    rank INTEGER,
    division VARCHAR(50),
    remarks TEXT,
    
    -- Archive Info
    archived_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    archived_by UUID NOT NULL REFERENCES users(id),
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_exam_results_archive_school ON exam_results_archive(school_id);
CREATE INDEX idx_exam_results_archive_year ON exam_results_archive(academic_year_id);
CREATE INDEX idx_exam_results_archive_exam ON exam_results_archive(original_exam_id);
