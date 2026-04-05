-- Subject-wise Attendance System
-- Tracks attendance per subject, not just daily

-- Subject attendance table
CREATE TABLE IF NOT EXISTS subject_attendance (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES saas_schools(id),
    academic_year_id UUID NOT NULL REFERENCES academic_years(id),
    class_id UUID NOT NULL REFERENCES classes(id),
    section_id UUID NOT NULL REFERENCES sections(id),
    subject_id UUID NOT NULL REFERENCES subjects(id),
    teacher_id UUID NOT NULL REFERENCES staff(id),
    student_id UUID NOT NULL REFERENCES students(id),
    attendance_date DATE NOT NULL,
    status VARCHAR(20) NOT NULL CHECK (status IN ('present', 'absent', 'late', 'half_day', 'excused')),
    remarks TEXT,
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(school_id, class_id, section_id, subject_id, student_id, attendance_date)
);

CREATE INDEX idx_subject_attendance_school ON subject_attendance(school_id);
CREATE INDEX idx_subject_attendance_class_section ON subject_attendance(class_id, section_id);
CREATE INDEX idx_subject_attendance_subject ON subject_attendance(subject_id);
CREATE INDEX idx_subject_attendance_student ON subject_attendance(student_id);
CREATE INDEX idx_subject_attendance_teacher ON subject_attendance(teacher_id);
CREATE INDEX idx_subject_attendance_date ON subject_attendance(attendance_date);

-- Subject attendance summary (cached for reports)
CREATE TABLE IF NOT EXISTS subject_attendance_summary (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES saas_schools(id),
    academic_year_id UUID NOT NULL REFERENCES academic_years(id),
    class_id UUID NOT NULL REFERENCES classes(id),
    section_id UUID NOT NULL REFERENCES sections(id),
    subject_id UUID NOT NULL REFERENCES subjects(id),
    student_id UUID NOT NULL REFERENCES students(id),
    total_classes INTEGER NOT NULL DEFAULT 0,
    present_count INTEGER NOT NULL DEFAULT 0,
    absent_count INTEGER NOT NULL DEFAULT 0,
    late_count INTEGER NOT NULL DEFAULT 0,
    half_day_count INTEGER NOT NULL DEFAULT 0,
    excused_count INTEGER NOT NULL DEFAULT 0,
    attendance_percentage DECIMAL(5,2) NOT NULL DEFAULT 0.00,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(school_id, academic_year_id, class_id, section_id, subject_id, student_id)
);

CREATE INDEX idx_subject_attendance_summary_school ON subject_attendance_summary(school_id);
CREATE INDEX idx_subject_attendance_summary_student ON subject_attendance_summary(student_id);

-- Subject assignment to teachers (for which subjects a teacher teaches to which classes)
CREATE TABLE IF NOT EXISTS subject_assignments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES saas_schools(id),
    academic_year_id UUID NOT NULL REFERENCES academic_years(id),
    class_id UUID NOT NULL REFERENCES classes(id),
    section_id UUID NOT NULL REFERENCES sections(id),
    subject_id UUID NOT NULL REFERENCES subjects(id),
    teacher_id UUID NOT NULL REFERENCES staff(id),
    is_primary BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(school_id, academic_year_id, class_id, section_id, subject_id, teacher_id)
);

CREATE INDEX idx_subject_assignments_school ON subject_assignments(school_id);
CREATE INDEX idx_subject_assignments_teacher ON subject_assignments(teacher_id);
CREATE INDEX idx_subject_assignments_class ON subject_assignments(class_id, section_id);

-- Trigger to update subject attendance summary
CREATE OR REPLACE FUNCTION update_subject_attendance_summary()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO subject_attendance_summary (
        school_id, academic_year_id, class_id, section_id, subject_id, student_id,
        total_classes, present_count, absent_count, late_count, half_day_count, excused_count
    )
    SELECT 
        school_id, academic_year_id, class_id, section_id, subject_id, student_id,
        COUNT(*),
        COUNT(*) FILTER (WHERE status = 'present'),
        COUNT(*) FILTER (WHERE status = 'absent'),
        COUNT(*) FILTER (WHERE status = 'late'),
        COUNT(*) FILTER (WHERE status = 'half_day'),
        COUNT(*) FILTER (WHERE status = 'excused')
    FROM subject_attendance
    WHERE school_id = NEW.school_id 
      AND academic_year_id = NEW.academic_year_id
      AND class_id = NEW.class_id
      AND section_id = NEW.section_id
      AND subject_id = NEW.subject_id
      AND student_id = NEW.student_id
    GROUP BY school_id, academic_year_id, class_id, section_id, subject_id, student_id
    ON CONFLICT (school_id, academic_year_id, class_id, section_id, subject_id, student_id)
    DO UPDATE SET
        total_classes = EXCLUDED.total_classes,
        present_count = EXCLUDED.present_count,
        absent_count = EXCLUDED.absent_count,
        late_count = EXCLUDED.late_count,
        half_day_count = EXCLUDED.half_day_count,
        excused_count = EXCLUDED.excused_count,
        attendance_percentage = (EXCLUDED.present_count::DECIMAL / NULLIF(EXCLUDED.total_classes, 0) * 100),
        updated_at = CURRENT_TIMESTAMP;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_subject_attendance_summary
AFTER INSERT OR UPDATE ON subject_attendance
FOR EACH ROW EXECUTE FUNCTION update_subject_attendance_summary();
