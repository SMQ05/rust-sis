-- Homework Module
-- Assignment creation, submission, and evaluation

-- Homework/Assignments
CREATE TABLE IF NOT EXISTS homework (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- Homework details
    title VARCHAR(300) NOT NULL,
    description TEXT,
    description_html TEXT,
    
    -- Subject & Class
    subject_id UUID NOT NULL REFERENCES subjects(id),
    class_id UUID NOT NULL REFERENCES classes(id),
    section_id UUID REFERENCES sections(id), -- NULL = all sections
    
    -- Teacher
    teacher_id UUID NOT NULL REFERENCES staff(id),
    
    -- Due date
    due_date DATE NOT NULL,
    due_time TIME,
    
    -- Attachments (JSON array)
    attachments JSONB DEFAULT '[]',
    -- [{"url": "...", "name": "...", "type": "pdf"}]
    
    -- Type
    homework_type VARCHAR(30) CHECK (homework_type IN ('assignment', 'project', 'reading', 'practice', 'research')),
    
    -- Total marks
    total_marks DECIMAL(6,2) DEFAULT 100.00,
    
    -- Submission settings
    allow_late_submission BOOLEAN DEFAULT false,
    late_submission_penalty DECIMAL(5,2) DEFAULT 0.00, -- Percentage deduction
    
    -- Submission type
    submission_type VARCHAR(30) CHECK (submission_type IN ('online', 'offline', 'both')),
    
    -- File upload settings
    max_file_uploads INTEGER DEFAULT 1,
    max_file_size_mb INTEGER DEFAULT 10,
    allowed_file_types TEXT[], -- ['pdf', 'doc', 'docx', 'jpg']
    
    -- Grading
    grading_criteria TEXT,
    
    -- Status
    status VARCHAR(20) DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'closed')),
    
    -- Published
    published_at TIMESTAMPTZ,
    
    -- Statistics
    total_students INTEGER DEFAULT 0,
    submitted_count INTEGER DEFAULT 0,
    graded_count INTEGER DEFAULT 0,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Homework Submissions
CREATE TABLE IF NOT EXISTS homework_submissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    homework_id UUID NOT NULL REFERENCES homework(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    
    -- Submission content
    submission_text TEXT,
    submission_html TEXT,
    
    -- Attachments
    attachments JSONB DEFAULT '[]',
    
    -- Submission time
    submitted_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Late submission
    is_late BOOLEAN DEFAULT false,
    days_late INTEGER DEFAULT 0,
    
    -- Grading
    marks_obtained DECIMAL(6,2),
    grade VARCHAR(10),
    percentage DECIMAL(5,2),
    
    -- Feedback
    teacher_feedback TEXT,
    teacher_feedback_html TEXT,
    
    -- Graded by
    graded_by UUID REFERENCES staff(id),
    graded_at TIMESTAMPTZ,
    
    -- Status
    status VARCHAR(20) DEFAULT 'submitted' CHECK (status IN ('submitted', 'returned_for_revision', 'graded', 'acknowledged')),
    
    -- Student acknowledgment
    acknowledged_by_parent BOOLEAN DEFAULT false,
    acknowledged_at TIMESTAMPTZ,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(homework_id, student_id)
);

-- Homework Submission Revisions (for resubmissions)
CREATE TABLE IF NOT EXISTS homework_submission_revisions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    submission_id UUID NOT NULL REFERENCES homework_submissions(id) ON DELETE CASCADE,
    
    revision_number INTEGER NOT NULL,
    
    submission_text TEXT,
    submission_html TEXT,
    attachments JSONB DEFAULT '[]',
    
    submitted_at TIMESTAMPTZ DEFAULT NOW(),
    
    marks_obtained DECIMAL(6,2),
    teacher_feedback TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Homework Reminders (Auto-generated)
CREATE TABLE IF NOT EXISTS homework_reminders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    homework_id UUID NOT NULL REFERENCES homework(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    
    reminder_type VARCHAR(20) CHECK (reminder_type IN ('due_soon', 'overdue', 'custom')),
    reminder_date DATE,
    
    -- Notification status
    notification_sent BOOLEAN DEFAULT false,
    notification_sent_at TIMESTAMPTZ,
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Homework Analytics (Aggregated stats)
CREATE TABLE IF NOT EXISTS homework_analytics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    homework_id UUID NOT NULL REFERENCES homework(id) ON DELETE CASCADE,
    
    -- Submission stats
    total_students INTEGER DEFAULT 0,
    submitted_count INTEGER DEFAULT 0,
    not_submitted_count INTEGER DEFAULT 0,
    late_submissions INTEGER DEFAULT 0,
    
    -- Grade distribution
    highest_marks DECIMAL(6,2),
    lowest_marks DECIMAL(6,2),
    average_marks DECIMAL(6,2),
    
    -- Grade categories
    grade_a_count INTEGER DEFAULT 0, -- >= 90%
    grade_b_count INTEGER DEFAULT 0, -- 80-89%
    grade_c_count INTEGER DEFAULT 0, -- 70-79%
    grade_d_count INTEGER DEFAULT 0, -- 60-69%
    grade_f_count INTEGER DEFAULT 0, -- < 60%
    
    calculated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(homework_id)
);

-- Create indexes
CREATE INDEX idx_homework_school ON homework(school_id);
CREATE INDEX idx_homework_subject ON homework(subject_id);
CREATE INDEX idx_homework_class ON homework(class_id);
CREATE INDEX idx_homework_teacher ON homework(teacher_id);
CREATE INDEX idx_homework_due_date ON homework(due_date);
CREATE INDEX idx_homework_status ON homework(status);
CREATE INDEX idx_homework_submissions_homework ON homework_submissions(homework_id);
CREATE INDEX idx_homework_submissions_student ON homework_submissions(student_id);
CREATE INDEX idx_homework_submissions_status ON homework_submissions(status);
CREATE INDEX idx_homework_submission_revisions_submission ON homework_submission_revisions(submission_id);
CREATE INDEX idx_homework_reminders_homework ON homework_reminders(homework_id);
CREATE INDEX idx_homework_reminders_student ON homework_reminders(student_id);

-- Create triggers
CREATE TRIGGER update_homework_updated_at BEFORE UPDATE ON homework
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_homework_submissions_updated_at BEFORE UPDATE ON homework_submissions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
