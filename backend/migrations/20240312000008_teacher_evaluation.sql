-- Teacher Evaluation System
-- Performance evaluation and feedback for teachers

-- Evaluation Criteria
CREATE TABLE IF NOT EXISTS teacher_evaluation_criteria (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES saas_schools(id),
    
    criteria_name VARCHAR(200) NOT NULL,
    description TEXT,
    
    -- Scoring
    max_marks INTEGER NOT NULL DEFAULT 10,
    weightage DECIMAL(5,2) DEFAULT 100.00, -- percentage weightage
    
    -- Category
    category VARCHAR(100) NOT NULL, -- teaching_skill, communication, punctuality, etc.
    
    is_active BOOLEAN DEFAULT true,
    display_order INTEGER DEFAULT 0,
    
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_teacher_eval_criteria_school ON teacher_evaluation_criteria(school_id);
CREATE INDEX idx_teacher_eval_criteria_category ON teacher_evaluation_criteria(category);

-- Teacher Evaluations
CREATE TABLE IF NOT EXISTS teacher_evaluations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES saas_schools(id),
    academic_year_id UUID NOT NULL REFERENCES academic_years(id),
    
    -- Teacher
    teacher_id UUID NOT NULL REFERENCES staff(id),
    
    -- Evaluation Details
    evaluation_type VARCHAR(100) NOT NULL, -- self, peer, student_feedback, admin, composite
    evaluated_by UUID REFERENCES users(id), -- null for self evaluation
    
    -- Timing
    evaluation_date DATE NOT NULL DEFAULT CURRENT_DATE,
    evaluation_period_from DATE,
    evaluation_period_to DATE,
    
    -- Overall Scores
    total_score DECIMAL(8,2),
    max_possible_score DECIMAL(8,2),
    percentage DECIMAL(5,2),
    grade VARCHAR(10),
    
    -- Status
    status VARCHAR(50) DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'reviewed', 'approved')),
    
    -- Comments
    strengths TEXT,
    areas_of_improvement TEXT,
    general_comments TEXT,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_teacher_evaluations_school ON teacher_evaluations(school_id);
CREATE INDEX idx_teacher_evaluations_teacher ON teacher_evaluations(teacher_id);
CREATE INDEX idx_teacher_evaluations_type ON teacher_evaluations(evaluation_type);
CREATE INDEX idx_teacher_evaluations_year ON teacher_evaluations(academic_year_id);

-- Teacher Evaluation Details (Score per criteria)
CREATE TABLE IF NOT EXISTS teacher_evaluation_details (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES saas_schools(id),
    evaluation_id UUID NOT NULL REFERENCES teacher_evaluations(id) ON DELETE CASCADE,
    
    criteria_id UUID NOT NULL REFERENCES teacher_evaluation_criteria(id),
    
    -- Scores
    marks_obtained DECIMAL(6,2) NOT NULL,
    max_marks INTEGER NOT NULL,
    
    -- Comments
    comments TEXT,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_teacher_eval_details_eval ON teacher_evaluation_details(evaluation_id);

-- Student Feedback on Teachers
CREATE TABLE IF NOT EXISTS student_teacher_feedback (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES saas_schools(id),
    academic_year_id UUID NOT NULL REFERENCES academic_years(id),
    
    -- Feedback By
    student_id UUID NOT NULL REFERENCES students(id),
    class_id UUID NOT NULL REFERENCES classes(id),
    section_id UUID NOT NULL REFERENCES sections(id),
    
    -- Feedback For
    teacher_id UUID NOT NULL REFERENCES staff(id),
    subject_id UUID REFERENCES subjects(id),
    
    -- Feedback Details
    rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    feedback_text TEXT,
    
    -- Anonymous option
    is_anonymous BOOLEAN DEFAULT true,
    
    -- Status
    status VARCHAR(50) DEFAULT 'submitted' CHECK (status IN ('submitted', 'reviewed', 'acknowledged')),
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    UNIQUE(school_id, academic_year_id, student_id, teacher_id, subject_id)
);

CREATE INDEX idx_student_teacher_feedback_teacher ON student_teacher_feedback(teacher_id);
CREATE INDEX idx_student_teacher_feedback_student ON student_teacher_feedback(student_id);

-- Academic Calendar Events
CREATE TABLE IF NOT EXISTS academic_calendar_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES saas_schools(id),
    academic_year_id UUID NOT NULL REFERENCES academic_years(id),
    
    -- Event Details
    event_title VARCHAR(200) NOT NULL,
    description TEXT,
    event_type VARCHAR(100) NOT NULL, -- holiday, exam, event, meeting, etc.
    
    -- Timing
    event_date DATE NOT NULL,
    start_time TIME,
    end_time TIME,
    is_all_day BOOLEAN DEFAULT true,
    
    -- Recurring
    is_recurring BOOLEAN DEFAULT false,
    recurrence_pattern VARCHAR(100), -- daily, weekly, monthly, yearly
    recurrence_end_date DATE,
    
    -- Applicable To
    applicable_to VARCHAR(100) DEFAULT 'all', -- all, students, staff, specific_classes
    applicable_class_ids UUID[],
    applicable_section_ids UUID[],
    
    -- Location
    location VARCHAR(200),
    
    -- Notification
    send_notification BOOLEAN DEFAULT false,
    notification_before_days INTEGER DEFAULT 1,
    
    -- Status
    status VARCHAR(50) DEFAULT 'active' CHECK (status IN ('active', 'cancelled', 'postponed', 'completed')),
    
    -- Created By
    created_by UUID NOT NULL REFERENCES users(id),
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_academic_calendar_school ON academic_calendar_events(school_id);
CREATE INDEX idx_academic_calendar_year ON academic_calendar_events(academic_year_id);
CREATE INDEX idx_academic_calendar_date ON academic_calendar_events(event_date);
CREATE INDEX idx_academic_calendar_type ON academic_calendar_events(event_type);

-- Holidays
CREATE TABLE IF NOT EXISTS holidays (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES saas_schools(id),
    academic_year_id UUID NOT NULL REFERENCES academic_years(id),
    
    holiday_name VARCHAR(200) NOT NULL,
    description TEXT,
    
    -- Date
    holiday_date DATE NOT NULL,
    is_recurring_yearly BOOLEAN DEFAULT false,
    
    -- Type
    holiday_type VARCHAR(100) DEFAULT 'public', -- public, school_specific, restricted
    
    -- Applicable To
    applicable_to VARCHAR(100) DEFAULT 'all', -- all, students, staff
    
    is_active BOOLEAN DEFAULT true,
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_holidays_school ON holidays(school_id);
CREATE INDEX idx_holidays_year ON holidays(academic_year_id);
CREATE INDEX idx_holidays_date ON holidays(holiday_date);
