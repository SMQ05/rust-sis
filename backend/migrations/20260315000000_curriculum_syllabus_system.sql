-- Migration: Curriculum & Syllabus System
-- Created: 2026-03-15
-- Description: Complete syllabus management with curriculum hierarchy, teacher progress tracking, and monitoring

-- ============================================
-- SYLLABUS STRUCTURE TABLES
-- ============================================

-- Table: syllabus_years - Academic years for syllabus planning
CREATE TABLE IF NOT EXISTS syllabus_years (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    year_name VARCHAR(20) NOT NULL, -- "2024-2025"
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    CONSTRAINT chk_syllabus_year_dates CHECK (end_date > start_date)
);

COMMENT ON TABLE syllabus_years IS 'Academic years for curriculum planning';

CREATE INDEX idx_syllabus_years_tenant ON syllabus_years(tenant_id);
CREATE INDEX idx_syllabus_years_active ON syllabus_years(tenant_id, is_active);

-- Trigger for updated_at
CREATE TRIGGER update_syllabus_years_updated_at 
    BEFORE UPDATE ON syllabus_years
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Table: syllabus_grades - Grade/Class within an academic year
CREATE TABLE IF NOT EXISTS syllabus_grades (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    year_id UUID NOT NULL REFERENCES syllabus_years(id) ON DELETE CASCADE,
    grade_name VARCHAR(50) NOT NULL, -- "Grade 8", "Class 10"
    grade_order INTEGER NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(tenant_id, year_id, grade_name)
);

COMMENT ON TABLE syllabus_grades IS 'Grade or class level within an academic year';

CREATE INDEX idx_syllabus_grades_tenant ON syllabus_grades(tenant_id);
CREATE INDEX idx_syllabus_grades_year ON syllabus_grades(year_id);
CREATE INDEX idx_syllabus_grades_order ON syllabus_grades(year_id, grade_order);

CREATE TRIGGER update_syllabus_grades_updated_at 
    BEFORE UPDATE ON syllabus_grades
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Table: syllabus_subjects - Subjects within a grade
CREATE TABLE IF NOT EXISTS syllabus_subjects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    grade_id UUID NOT NULL REFERENCES syllabus_grades(id) ON DELETE CASCADE,
    subject_name VARCHAR(100) NOT NULL,
    subject_code VARCHAR(20),
    description TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(tenant_id, grade_id, subject_name)
);

COMMENT ON TABLE syllabus_subjects IS 'Subjects offered within a grade level';

CREATE INDEX idx_syllabus_subjects_tenant ON syllabus_subjects(tenant_id);
CREATE INDEX idx_syllabus_subjects_grade ON syllabus_subjects(grade_id);

CREATE TRIGGER update_syllabus_subjects_updated_at 
    BEFORE UPDATE ON syllabus_subjects
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Table: syllabus_chapters - Chapters within a subject
CREATE TABLE IF NOT EXISTS syllabus_chapters (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    subject_id UUID NOT NULL REFERENCES syllabus_subjects(id) ON DELETE CASCADE,
    chapter_name VARCHAR(200) NOT NULL,
    chapter_order INTEGER NOT NULL,
    description TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(tenant_id, subject_id, chapter_name)
);

COMMENT ON TABLE syllabus_chapters IS 'Chapters or units within a subject';

CREATE INDEX idx_syllabus_chapters_tenant ON syllabus_chapters(tenant_id);
CREATE INDEX idx_syllabus_chapters_subject ON syllabus_chapters(subject_id);
CREATE INDEX idx_syllabus_chapters_order ON syllabus_chapters(subject_id, chapter_order);

CREATE TRIGGER update_syllabus_chapters_updated_at 
    BEFORE UPDATE ON syllabus_chapters
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Table: syllabus_topics - Topics within a chapter
CREATE TABLE IF NOT EXISTS syllabus_topics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    chapter_id UUID NOT NULL REFERENCES syllabus_chapters(id) ON DELETE CASCADE,
    topic_name VARCHAR(200) NOT NULL,
    topic_order INTEGER NOT NULL,
    expected_week INTEGER, -- Week number in academic year
    estimated_hours INTEGER, -- Teaching hours needed
    priority_level VARCHAR(20) CHECK (priority_level IN ('high', 'medium', 'low')),
    description TEXT,
    learning_objectives TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

COMMENT ON TABLE syllabus_topics IS 'Individual topics within a chapter';
COMMENT ON COLUMN syllabus_topics.expected_week IS 'Expected week number in academic year for this topic';
COMMENT ON COLUMN syllabus_topics.estimated_hours IS 'Estimated teaching hours needed for this topic';
COMMENT ON COLUMN syllabus_topics.priority_level IS 'Priority: high, medium, or low';

CREATE INDEX idx_syllabus_topics_tenant ON syllabus_topics(tenant_id);
CREATE INDEX idx_syllabus_topics_chapter ON syllabus_topics(chapter_id);
CREATE INDEX idx_syllabus_topics_order ON syllabus_topics(chapter_id, topic_order);
CREATE INDEX idx_syllabus_topics_week ON syllabus_topics(expected_week);

CREATE TRIGGER update_syllabus_topics_updated_at 
    BEFORE UPDATE ON syllabus_topics
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Table: teacher_syllabus_assignments - Teacher assignment to syllabus subjects
CREATE TABLE IF NOT EXISTS teacher_syllabus_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    teacher_id UUID NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
    subject_id UUID NOT NULL REFERENCES syllabus_subjects(id) ON DELETE CASCADE,
    assigned_by UUID REFERENCES staff(id) ON DELETE SET NULL,
    assigned_at TIMESTAMPTZ DEFAULT NOW(),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(tenant_id, teacher_id, subject_id)
);

COMMENT ON TABLE teacher_syllabus_assignments IS 'Links teachers to syllabus subjects they are responsible for';

CREATE INDEX idx_teacher_syllabus_assignments_tenant ON teacher_syllabus_assignments(tenant_id);
CREATE INDEX idx_teacher_syllabus_assignments_teacher ON teacher_syllabus_assignments(teacher_id);
CREATE INDEX idx_teacher_syllabus_assignments_subject ON teacher_syllabus_assignments(subject_id);

-- ============================================
-- TEACHER PROGRESS TRACKING TABLES
-- ============================================

-- Table: teacher_topic_progress - Track progress on individual topics
CREATE TABLE IF NOT EXISTS teacher_topic_progress (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    teacher_id UUID NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
    topic_id UUID NOT NULL REFERENCES syllabus_topics(id) ON DELETE CASCADE,
    class_id UUID NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    section_id UUID REFERENCES sections(id) ON DELETE SET NULL,
    status VARCHAR(20) NOT NULL CHECK (status IN ('not_started', 'in_progress', 'completed', 'delayed')),
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    completion_percentage INTEGER DEFAULT 0 CHECK (completion_percentage >= 0 AND completion_percentage <= 100),
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(tenant_id, teacher_id, topic_id, class_id, section_id)
);

COMMENT ON TABLE teacher_topic_progress IS 'Tracks teaching progress for each topic in a class';
COMMENT ON COLUMN teacher_topic_progress.status IS 'Status: not_started, in_progress, completed, delayed';

CREATE INDEX idx_teacher_topic_progress_tenant ON teacher_topic_progress(tenant_id);
CREATE INDEX idx_teacher_topic_progress_teacher ON teacher_topic_progress(teacher_id);
CREATE INDEX idx_teacher_topic_progress_topic ON teacher_topic_progress(topic_id);
CREATE INDEX idx_teacher_topic_progress_class ON teacher_topic_progress(class_id);
CREATE INDEX idx_teacher_topic_progress_status ON teacher_topic_progress(status);

CREATE TRIGGER update_teacher_topic_progress_updated_at 
    BEFORE UPDATE ON teacher_topic_progress
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Table: teaching_logs - Daily teaching activity logs
CREATE TABLE IF NOT EXISTS teaching_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    teacher_id UUID NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
    topic_id UUID NOT NULL REFERENCES syllabus_topics(id) ON DELETE CASCADE,
    class_id UUID NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    section_id UUID REFERENCES sections(id) ON DELETE SET NULL,
    log_date DATE NOT NULL,
    hours_taught INTEGER CHECK (hours_taught > 0),
    status VARCHAR(20) CHECK (status IN ('completed', 'partial', 'rescheduled')),
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

COMMENT ON TABLE teaching_logs IS 'Daily logs of teaching activities';
COMMENT ON COLUMN teaching_logs.status IS 'Status: completed, partial, or rescheduled';

CREATE INDEX idx_teaching_logs_tenant ON teaching_logs(tenant_id);
CREATE INDEX idx_teaching_logs_teacher ON teaching_logs(teacher_id);
CREATE INDEX idx_teaching_logs_topic ON teaching_logs(topic_id);
CREATE INDEX idx_teaching_logs_class ON teaching_logs(class_id);
CREATE INDEX idx_teaching_logs_date ON teaching_logs(log_date);
CREATE INDEX idx_teaching_logs_teacher_date ON teaching_logs(teacher_id, log_date);

CREATE TRIGGER update_teaching_logs_updated_at 
    BEFORE UPDATE ON teaching_logs
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- CLASS-SYLLABUS LINKAGE
-- ============================================

-- Table: class_syllabus_mappings - Map classes to syllabus grades
CREATE TABLE IF NOT EXISTS class_syllabus_mappings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    class_id UUID NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    section_id UUID REFERENCES sections(id) ON DELETE SET NULL,
    syllabus_grade_id UUID NOT NULL REFERENCES syllabus_grades(id) ON DELETE CASCADE,
    academic_year_id UUID NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(tenant_id, class_id, section_id, academic_year_id)
);

COMMENT ON TABLE class_syllabus_mappings IS 'Maps physical classes to syllabus grade levels';

CREATE INDEX idx_class_syllabus_mappings_tenant ON class_syllabus_mappings(tenant_id);
CREATE INDEX idx_class_syllabus_mappings_class ON class_syllabus_mappings(class_id);
CREATE INDEX idx_class_syllabus_mappings_grade ON class_syllabus_mappings(syllabus_grade_id);
CREATE INDEX idx_class_syllabus_mappings_year ON class_syllabus_mappings(academic_year_id);

-- Insert sample data for demo school
INSERT INTO syllabus_years (tenant_id, year_name, start_date, end_date, is_active)
SELECT s.id, '2024-2025', '2024-04-01', '2025-03-31', true
FROM saas_schools s WHERE s.subdomain = 'demo'
ON CONFLICT DO NOTHING;

-- Insert sample grades
INSERT INTO syllabus_grades (tenant_id, year_id, grade_name, grade_order)
SELECT s.tenant_id, s.id, g.grade_name, g.grade_order
FROM syllabus_years s
CROSS JOIN (VALUES 
    ('Class 8', 8),
    ('Class 9', 9),
    ('Class 10', 10)
) AS g(grade_name, grade_order)
WHERE s.year_name = '2024-2025'
ON CONFLICT DO NOTHING;

-- Insert sample subjects
INSERT INTO syllabus_subjects (tenant_id, grade_id, subject_name, subject_code)
SELECT g.tenant_id, g.id, s.subject_name, s.subject_code
FROM syllabus_grades g
CROSS JOIN (VALUES 
    ('Mathematics', 'MATH'),
    ('Science', 'SCI'),
    ('English', 'ENG'),
    ('History', 'HIST')
) AS s(subject_name, subject_code)
WHERE g.grade_name IN ('Class 8', 'Class 9', 'Class 10')
ON CONFLICT DO NOTHING;
