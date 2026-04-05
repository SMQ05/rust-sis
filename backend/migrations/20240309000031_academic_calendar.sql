-- Academic Calendar Module
-- Events, holidays, and exam schedules calendar

-- Academic Calendar Events
CREATE TABLE IF NOT EXISTS academic_calendar_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- Event details
    title VARCHAR(200) NOT NULL,
    description TEXT,
    
    -- Event type
    event_type VARCHAR(50) NOT NULL CHECK (event_type IN (
        'holiday', 'exam', 'admission', 'event', 'meeting', 'deadline', 'sports', 'cultural', 'other'
    )),
    
    -- For holidays
    holiday_type VARCHAR(20) CHECK (holiday_type IN ('public', 'school', 'academic')),
    
    -- Date/Time
    start_date DATE NOT NULL,
    end_date DATE, -- NULL = single day event
    start_time TIME,
    end_time TIME,
    
    -- Is this an all-day event?
    is_all_day BOOLEAN DEFAULT true,
    
    -- Is this a recurring event?
    is_recurring BOOLEAN DEFAULT false,
    recurrence_pattern VARCHAR(50), -- 'daily', 'weekly', 'monthly', 'yearly'
    recurrence_end_date DATE,
    
    -- Location
    location VARCHAR(200),
    
    -- For exam events - link to exam
    exam_id UUID REFERENCES exams(id) ON DELETE SET NULL,
    
    -- Target audience
    applicable_to VARCHAR(20) CHECK (applicable_to IN ('all', 'students', 'staff', 'parents', 'specific_classes')),
    
    -- If applicable to specific classes
    target_classes JSONB DEFAULT '[]', -- Array of class IDs
    
    -- Notification settings
    send_notification BOOLEAN DEFAULT false,
    notification_days_before INTEGER DEFAULT 1,
    
    -- Status
    is_active BOOLEAN DEFAULT true,
    
    -- Created by
    created_by UUID REFERENCES staff(id),
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Academic Year Terms/Semesters
CREATE TABLE IF NOT EXISTS academic_terms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    academic_year_id UUID NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    
    name VARCHAR(100) NOT NULL, -- First Term, Second Term, etc.
    term_no INTEGER NOT NULL, -- 1, 2, 3
    
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    
    -- Exam settings
    exam_start_date DATE,
    exam_end_date DATE,
    result_publish_date DATE,
    
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, academic_year_id, term_no)
);

-- Syllabus Management
CREATE TABLE IF NOT EXISTS syllabus (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    subject_id UUID NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    class_id UUID NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    academic_year_id UUID REFERENCES academic_years(id),
    
    title VARCHAR(200) NOT NULL,
    description TEXT,
    
    -- Syllabus file
    file_url VARCHAR(500),
    file_name VARCHAR(200),
    file_size INTEGER,
    file_type VARCHAR(50),
    
    -- Status
    status VARCHAR(20) DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
    
    -- Published by
    published_by UUID REFERENCES staff(id),
    published_at TIMESTAMPTZ,
    
    created_by UUID REFERENCES staff(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Syllabus Topics
CREATE TABLE IF NOT EXISTS syllabus_topics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    syllabus_id UUID NOT NULL REFERENCES syllabus(id) ON DELETE CASCADE,
    
    title VARCHAR(200) NOT NULL,
    description TEXT,
    
    -- Order
    display_order INTEGER DEFAULT 0,
    
    -- Duration
    estimated_hours INTEGER,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Lesson Plans
CREATE TABLE IF NOT EXISTS lesson_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    teacher_id UUID NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
    subject_id UUID NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    class_id UUID NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    section_id UUID REFERENCES sections(id) ON DELETE SET NULL,
    academic_year_id UUID REFERENCES academic_years(id),
    
    title VARCHAR(200) NOT NULL,
    description TEXT,
    
    -- Lesson details
    objectives TEXT, -- Learning objectives
    materials_needed TEXT, -- Teaching aids/materials
    teaching_methods TEXT,
    
    -- Duration
    planned_date DATE,
    duration_minutes INTEGER DEFAULT 45,
    
    -- Status
    status VARCHAR(20) DEFAULT 'planned' CHECK (status IN ('planned', 'completed', 'cancelled', 'postponed')),
    
    -- Completion
    completed_at TIMESTAMPTZ,
    completion_notes TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Lesson Plan Topics (Sub-topics covered in lesson)
CREATE TABLE IF NOT EXISTS lesson_plan_topics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lesson_plan_id UUID NOT NULL REFERENCES lesson_plans(id) ON DELETE CASCADE,
    
    topic_name VARCHAR(200) NOT NULL,
    description TEXT,
    
    display_order INTEGER DEFAULT 0,
    
    is_completed BOOLEAN DEFAULT false,
    completed_at TIMESTAMPTZ,
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Teacher Subject Assignments (Explicit assignment table)
CREATE TABLE IF NOT EXISTS teacher_subjects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    teacher_id UUID NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
    subject_id UUID NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    class_id UUID NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    section_id UUID REFERENCES sections(id) ON DELETE CASCADE,
    academic_year_id UUID REFERENCES academic_years(id),
    
    -- Is this the primary teacher?
    is_primary BOOLEAN DEFAULT true,
    
    -- Effective dates
    effective_from DATE,
    effective_to DATE,
    
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, teacher_id, subject_id, class_id, section_id, academic_year_id)
);

-- Teacher Class Teacher Assignments
CREATE TABLE IF NOT EXISTS class_teachers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    teacher_id UUID NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
    class_id UUID NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    section_id UUID NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
    academic_year_id UUID REFERENCES academic_years(id),
    
    -- Effective dates
    effective_from DATE,
    effective_to DATE,
    
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, class_id, section_id, academic_year_id)
);

-- Create indexes
CREATE INDEX idx_academic_calendar_school ON academic_calendar_events(school_id);
CREATE INDEX idx_academic_calendar_dates ON academic_calendar_events(start_date, end_date);
CREATE INDEX idx_academic_calendar_type ON academic_calendar_events(event_type);
CREATE INDEX idx_academic_terms_year ON academic_terms(academic_year_id);
CREATE INDEX idx_syllabus_school ON syllabus(school_id);
CREATE INDEX idx_syllabus_subject ON syllabus(subject_id);
CREATE INDEX idx_syllabus_class ON syllabus(class_id);
CREATE INDEX idx_syllabus_topics_syllabus ON syllabus_topics(syllabus_id);
CREATE INDEX idx_lesson_plans_school ON lesson_plans(school_id);
CREATE INDEX idx_lesson_plans_teacher ON lesson_plans(teacher_id);
CREATE INDEX idx_lesson_plans_subject ON lesson_plans(subject_id);
CREATE INDEX idx_lesson_plans_class ON lesson_plans(class_id);
CREATE INDEX idx_lesson_plans_date ON lesson_plans(planned_date);
CREATE INDEX idx_teacher_subjects_school ON teacher_subjects(school_id);
CREATE INDEX idx_teacher_subjects_teacher ON teacher_subjects(teacher_id);
CREATE INDEX idx_teacher_subjects_subject ON teacher_subjects(subject_id);
CREATE INDEX idx_teacher_subjects_class ON teacher_subjects(class_id);
CREATE INDEX idx_class_teachers_school ON class_teachers(school_id);
CREATE INDEX idx_class_teachers_teacher ON class_teachers(teacher_id);
CREATE INDEX idx_class_teachers_class ON class_teachers(class_id, section_id);

-- Create triggers
CREATE TRIGGER update_academic_calendar_events_updated_at BEFORE UPDATE ON academic_calendar_events
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_academic_terms_updated_at BEFORE UPDATE ON academic_terms
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_syllabus_updated_at BEFORE UPDATE ON syllabus
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_syllabus_topics_updated_at BEFORE UPDATE ON syllabus_topics
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_lesson_plans_updated_at BEFORE UPDATE ON lesson_plans
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_teacher_subjects_updated_at BEFORE UPDATE ON teacher_subjects
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_class_teachers_updated_at BEFORE UPDATE ON class_teachers
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
