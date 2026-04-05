-- Online Exam Module
-- Question bank, online exams, and auto-grading system

-- Question Categories (Subject/Topic wise)
CREATE TABLE IF NOT EXISTS question_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    subject_id UUID REFERENCES subjects(id) ON DELETE SET NULL,
    class_id UUID REFERENCES classes(id) ON DELETE SET NULL,
    
    name VARCHAR(200) NOT NULL,
    code VARCHAR(50),
    description TEXT,
    
    parent_category_id UUID REFERENCES question_categories(id),
    
    display_order INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, code)
);

-- Question Bank
CREATE TABLE IF NOT EXISTS question_bank (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- Question details
    question_text TEXT NOT NULL,
    question_html TEXT, -- Rich text version
    
    -- Question type
    question_type VARCHAR(30) NOT NULL CHECK (question_type IN (
        'mcq_single', 'mcq_multiple', 'true_false', 'fill_blank', 
        'short_answer', 'essay', 'matching', 'ordering'
    )),
    
    -- Categorization
    subject_id UUID REFERENCES subjects(id),
    class_id UUID REFERENCES classes(id),
    category_id UUID REFERENCES question_categories(id),
    
    -- Difficulty level
    difficulty VARCHAR(20) CHECK (difficulty IN ('easy', 'medium', 'hard', 'expert')),
    
    -- Marks
    marks DECIMAL(5,2) DEFAULT 1.00,
    negative_marks DECIMAL(5,2) DEFAULT 0.00,
    
    -- For MCQ/True-False: Options stored as JSON
    options JSONB DEFAULT '[]',
    -- Example: [{"id": "a", "text": "Option A", "is_correct": true}, ...]
    
    -- Correct answer (for objective questions)
    correct_answer TEXT, -- Can be 'a', 'true', 'answer text', etc.
    
    -- For fill in blanks: Acceptable answers
    acceptable_answers JSONB DEFAULT '[]',
    
    -- Explanation/Solution
    answer_explanation TEXT,
    answer_explanation_html TEXT,
    
    -- Hint
    hint TEXT,
    
    -- Tags for search
    tags TEXT[], -- Array of tags
    
    -- Usage statistics
    times_used INTEGER DEFAULT 0,
    times_correctly_answered INTEGER DEFAULT 0,
    
    -- Media
    question_image_url VARCHAR(500),
    explanation_image_url VARCHAR(500),
    
    -- Status
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('draft', 'active', 'archived')),
    
    -- Created by
    created_by UUID REFERENCES staff(id),
    verified_by UUID REFERENCES staff(id),
    verified_at TIMESTAMPTZ,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Online Exams
CREATE TABLE IF NOT EXISTS online_exams (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- Exam details
    title VARCHAR(300) NOT NULL,
    description TEXT,
    instructions TEXT,
    
    -- Link to academic exam (optional)
    exam_id UUID REFERENCES exams(id) ON DELETE SET NULL,
    
    -- Class/Subject
    class_id UUID REFERENCES classes(id),
    section_id UUID REFERENCES sections(id),
    subject_id UUID REFERENCES subjects(id),
    
    -- Duration
    duration_minutes INTEGER NOT NULL, -- 0 = no limit
    
    -- Schedule
    start_time TIMESTAMPTZ NOT NULL,
    end_time TIMESTAMPTZ NOT NULL,
    
    -- Settings
    passing_percentage DECIMAL(5,2) DEFAULT 40.00,
    total_marks DECIMAL(8,2) NOT NULL,
    
    -- Question selection
    shuffle_questions BOOLEAN DEFAULT true,
    shuffle_options BOOLEAN DEFAULT true,
    questions_per_page INTEGER DEFAULT 1,
    
    -- Attempt settings
    max_attempts INTEGER DEFAULT 1,
    allow_multiple_attempts BOOLEAN DEFAULT false,
    
    -- Result settings
    show_result_immediately BOOLEAN DEFAULT true,
    show_correct_answers BOOLEAN DEFAULT true,
    show_explanation BOOLEAN DEFAULT true,
    release_result_after TIMESTAMPTZ,
    
    -- Security settings
    enable_fullscreen_mode BOOLEAN DEFAULT false,
    enable_tab_switch_detection BOOLEAN DEFAULT false,
    enable_copy_paste_prevention BOOLEAN DEFAULT false,
    enable_camera_proctoring BOOLEAN DEFAULT false,
    max_tab_switches_allowed INTEGER DEFAULT 3,
    
    -- Negative marking
    enable_negative_marking BOOLEAN DEFAULT false,
    
    -- Status
    status VARCHAR(20) DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'ongoing', 'completed', 'cancelled')),
    
    -- Created by
    created_by UUID REFERENCES staff(id),
    published_by UUID REFERENCES staff(id),
    published_at TIMESTAMPTZ,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Online Exam Questions
CREATE TABLE IF NOT EXISTS online_exam_questions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    exam_id UUID NOT NULL REFERENCES online_exams(id) ON DELETE CASCADE,
    question_id UUID NOT NULL REFERENCES question_bank(id) ON DELETE CASCADE,
    
    display_order INTEGER NOT NULL,
    marks DECIMAL(5,2) NOT NULL,
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Student Exam Attempts
CREATE TABLE IF NOT EXISTS student_exam_attempts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    exam_id UUID NOT NULL REFERENCES online_exams(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    
    -- Attempt number
    attempt_number INTEGER DEFAULT 1,
    
    -- Timing
    started_at TIMESTAMPTZ,
    submitted_at TIMESTAMPTZ,
    auto_submitted BOOLEAN DEFAULT false, -- If time ran out
    
    -- IP and Device info (for security)
    ip_address INET,
    user_agent TEXT,
    device_info JSONB,
    
    -- Security violations
    tab_switch_count INTEGER DEFAULT 0,
    fullscreen_exits INTEGER DEFAULT 0,
    violations JSONB DEFAULT '[]',
    
    -- Result
    total_marks DECIMAL(8,2),
    obtained_marks DECIMAL(8,2),
    percentage DECIMAL(5,2),
    grade VARCHAR(10),
    is_passed BOOLEAN,
    
    -- Question stats
    total_questions INTEGER,
    answered_count INTEGER DEFAULT 0,
    correct_count INTEGER DEFAULT 0,
    wrong_count INTEGER DEFAULT 0,
    skipped_count INTEGER DEFAULT 0,
    
    -- Status
    status VARCHAR(20) DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'submitted', 'graded', 'abandoned')),
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(exam_id, student_id, attempt_number)
);

-- Student Answers
CREATE TABLE IF NOT EXISTS student_exam_answers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    attempt_id UUID NOT NULL REFERENCES student_exam_attempts(id) ON DELETE CASCADE,
    question_id UUID NOT NULL REFERENCES question_bank(id) ON DELETE CASCADE,
    
    -- Student's answer
    answer_text TEXT,
    selected_options JSONB DEFAULT '[]', -- For MCQ: ['a', 'c']
    
    -- For file upload questions
    uploaded_file_url VARCHAR(500),
    
    -- Marking
    marks_obtained DECIMAL(5,2),
    is_correct BOOLEAN,
    
    -- Time tracking
    time_spent_seconds INTEGER, -- Time spent on this question
    answered_at TIMESTAMPTZ,
    
    -- For manual grading
    graded_by UUID REFERENCES staff(id),
    graded_at TIMESTAMPTZ,
    grading_remarks TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(attempt_id, question_id)
);

-- Exam Proctoring Logs
CREATE TABLE IF NOT EXISTS exam_proctoring_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    attempt_id UUID NOT NULL REFERENCES student_exam_attempts(id) ON DELETE CASCADE,
    
    event_type VARCHAR(50) NOT NULL, -- 'tab_switch', 'fullscreen_exit', 'copy_attempt', 'paste_attempt', 'right_click', 'multiple_faces', 'no_face'
    event_data JSONB, -- Additional data about the event
    
    occurred_at TIMESTAMPTZ DEFAULT NOW(),
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes
CREATE INDEX idx_question_categories_school ON question_categories(school_id);
CREATE INDEX idx_question_categories_subject ON question_categories(subject_id);
CREATE INDEX idx_question_bank_school ON question_bank(school_id);
CREATE INDEX idx_question_bank_subject ON question_bank(subject_id);
CREATE INDEX idx_question_bank_type ON question_bank(question_type);
CREATE INDEX idx_question_bank_difficulty ON question_bank(difficulty);
CREATE INDEX idx_question_bank_status ON question_bank(status);
CREATE INDEX idx_online_exams_school ON online_exams(school_id);
CREATE INDEX idx_online_exams_status ON online_exams(status);
CREATE INDEX idx_online_exams_schedule ON online_exams(start_time, end_time);
CREATE INDEX idx_online_exam_questions_exam ON online_exam_questions(exam_id);
CREATE INDEX idx_student_exam_attempts_exam ON student_exam_attempts(exam_id);
CREATE INDEX idx_student_exam_attempts_student ON student_exam_attempts(student_id);
CREATE INDEX idx_student_exam_attempts_status ON student_exam_attempts(status);
CREATE INDEX idx_student_exam_answers_attempt ON student_exam_answers(attempt_id);
CREATE INDEX idx_exam_proctoring_logs_attempt ON exam_proctoring_logs(attempt_id);

-- Create triggers
CREATE TRIGGER update_question_categories_updated_at BEFORE UPDATE ON question_categories
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_question_bank_updated_at BEFORE UPDATE ON question_bank
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_online_exams_updated_at BEFORE UPDATE ON online_exams
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_student_exam_attempts_updated_at BEFORE UPDATE ON student_exam_attempts
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_student_exam_answers_updated_at BEFORE UPDATE ON student_exam_answers
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
