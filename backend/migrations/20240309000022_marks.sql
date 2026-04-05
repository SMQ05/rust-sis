-- Marks/Grades Table
CREATE TABLE IF NOT EXISTS marks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    campus_id UUID REFERENCES campuses(id) ON DELETE SET NULL,
    
    -- References
    exam_id UUID NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
    exam_schedule_id UUID REFERENCES exam_schedules(id) ON DELETE CASCADE,
    
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    class_id UUID NOT NULL REFERENCES classes(id),
    section_id UUID REFERENCES sections(id),
    subject_id UUID NOT NULL REFERENCES subjects(id),
    
    -- Marks
    theory_marks DECIMAL(6,2), -- Written exam marks
    practical_marks DECIMAL(6,2), -- Practical/Viva marks
    total_marks DECIMAL(6,2), -- Total obtained marks
    
    -- Grade (auto-calculated based on percentage)
    percentage DECIMAL(5,2),
    grade VARCHAR(10), -- A+, A, B, etc.
    grade_point DECIMAL(3,2),
    
    -- Status
    is_passed BOOLEAN,
    is_absent BOOLEAN DEFAULT false,
    
    -- Remarks
    remarks TEXT,
    
    -- Entry info
    entered_by UUID REFERENCES staff(id),
    entered_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Verification
    verified_by UUID REFERENCES staff(id),
    verified_at TIMESTAMPTZ,
    
    -- Audit
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Unique constraint
    UNIQUE(exam_id, student_id, subject_id)
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_marks_school ON marks(school_id);
CREATE INDEX IF NOT EXISTS idx_marks_exam ON marks(exam_id);
CREATE INDEX IF NOT EXISTS idx_marks_student ON marks(student_id);
CREATE INDEX IF NOT EXISTS idx_marks_subject ON marks(subject_id);
CREATE INDEX IF NOT EXISTS idx_marks_class ON marks(class_id);
CREATE INDEX IF NOT EXISTS idx_marks_grade ON marks(grade);
CREATE INDEX IF NOT EXISTS idx_marks_passed ON marks(is_passed);

-- Create trigger
CREATE TRIGGER update_marks_updated_at BEFORE UPDATE ON marks
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert sample marks for demo
DO $$
DECLARE
    v_school_id UUID;
    v_exam_id UUID;
    v_student_id UUID;
    v_subject_id UUID;
    v_schedule_id UUID;
    v_staff_id UUID;
    v_class_id UUID;
    v_section_id UUID;
    student_rec RECORD;
    subject_rec RECORD;
    total_marks_val DECIMAL(6,2);
    percentage_val DECIMAL(5,2);
    grade_val VARCHAR(10);
    grade_point_val DECIMAL(3,2);
    is_passed_val BOOLEAN;
BEGIN
    -- Get the demo school ID
    SELECT id INTO v_school_id FROM saas_schools WHERE subdomain = 'demo' LIMIT 1;
    
    -- Get First Term Exam
    SELECT id INTO v_exam_id FROM exams 
    WHERE school_id = v_school_id AND code = 'FT-2024' LIMIT 1;
    
    -- Get staff
    SELECT id INTO v_staff_id FROM staff WHERE school_id = v_school_id LIMIT 1;
    
    -- Get Class 1 and Section A
    SELECT c.id, s.id INTO v_class_id, v_section_id
    FROM classes c
    JOIN sections s ON s.class_id = c.id
    WHERE c.school_id = v_school_id AND c.code = 'C1' AND s.name = 'A';
    
    IF v_exam_id IS NOT NULL AND v_class_id IS NOT NULL THEN
        -- For each student in Class 1-A
        FOR student_rec IN 
            SELECT id FROM students 
            WHERE class_id = v_class_id AND section_id = v_section_id AND status = 'active'
            LIMIT 5
        LOOP
            -- For each subject in exam schedule
            FOR subject_rec IN 
                SELECT es.id as schedule_id, es.subject_id, es.total_marks
                FROM exam_schedules es
                WHERE es.exam_id = v_exam_id AND es.class_id = v_class_id
            LOOP
                -- Generate random marks (40-100)
                total_marks_val := 40 + (random() * 60)::INTEGER;
                percentage_val := (total_marks_val / subject_rec.total_marks) * 100;
                
                -- Determine grade
                SELECT name, grade_point INTO grade_val, grade_point_val
                FROM grade_scales
                WHERE school_id = v_school_id 
                AND min_percentage <= percentage_val 
                AND max_percentage >= percentage_val
                ORDER BY min_percentage DESC
                LIMIT 1;
                
                IF grade_val IS NULL THEN
                    grade_val := 'F';
                    grade_point_val := 0.00;
                END IF;
                
                -- Determine pass/fail
                SELECT is_passing_grade INTO is_passed_val
                FROM grade_scales
                WHERE school_id = v_school_id AND name = grade_val
                LIMIT 1;
                
                IF is_passed_val IS NULL THEN
                    is_passed_val := false;
                END IF;
                
                -- Insert mark
                INSERT INTO marks (
                    school_id, exam_id, exam_schedule_id, student_id, 
                    class_id, section_id, subject_id,
                    theory_marks, total_marks, percentage, grade, grade_point,
                    is_passed, is_absent, entered_by, entered_at
                ) VALUES (
                    v_school_id, v_exam_id, subject_rec.schedule_id, student_rec.id,
                    v_class_id, v_section_id, subject_rec.subject_id,
                    total_marks_val, total_marks_val, percentage_val, grade_val, grade_point_val,
                    is_passed_val, false, v_staff_id, NOW()
                )
                ON CONFLICT DO NOTHING;
            END LOOP;
        END LOOP;
    END IF;
END $$;
