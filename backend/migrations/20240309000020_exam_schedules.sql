-- Exam Schedules Table (Subject-wise exam schedule)
CREATE TABLE IF NOT EXISTS exam_schedules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    exam_id UUID NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
    
    -- Class & Section
    class_id UUID NOT NULL REFERENCES classes(id),
    section_id UUID REFERENCES sections(id), -- NULL means all sections of the class
    
    -- Subject
    subject_id UUID NOT NULL REFERENCES subjects(id),
    
    -- Schedule
    exam_date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    
    -- Venue
    room_number VARCHAR(50),
    
    -- Invigilator
    invigilator_id UUID REFERENCES staff(id),
    
    -- Marks Configuration
    total_marks DECIMAL(6,2) NOT NULL DEFAULT 100.00,
    passing_marks DECIMAL(6,2) DEFAULT 40.00,
    
    -- Instructions
    instructions TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Unique constraint to prevent duplicate schedule
    UNIQUE(exam_id, class_id, section_id, subject_id)
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_exam_schedules_school ON exam_schedules(school_id);
CREATE INDEX IF NOT EXISTS idx_exam_schedules_exam ON exam_schedules(exam_id);
CREATE INDEX IF NOT EXISTS idx_exam_schedules_class ON exam_schedules(class_id);
CREATE INDEX IF NOT EXISTS idx_exam_schedules_subject ON exam_schedules(subject_id);
CREATE INDEX IF NOT EXISTS idx_exam_schedules_date ON exam_schedules(exam_date);

-- Create trigger
CREATE TRIGGER update_exam_schedules_updated_at BEFORE UPDATE ON exam_schedules
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert sample exam schedules
DO $$
DECLARE
    v_school_id UUID;
    v_exam_id UUID;
    v_class_id UUID;
    v_subject_id UUID;
    v_staff_id UUID;
    exam_date DATE;
    subject_rec RECORD;
    i INTEGER := 0;
BEGIN
    -- Get the demo school ID
    SELECT id INTO v_school_id FROM saas_schools WHERE subdomain = 'demo' LIMIT 1;
    
    -- Get First Term Exam
    SELECT id INTO v_exam_id FROM exams 
    WHERE school_id = v_school_id AND code = 'FT-2024' LIMIT 1;
    
    -- Get Class 1
    SELECT id INTO v_class_id FROM classes 
    WHERE school_id = v_school_id AND code = 'C1' LIMIT 1;
    
    -- Get staff
    SELECT id INTO v_staff_id FROM staff WHERE school_id = v_school_id LIMIT 1;
    
    IF v_exam_id IS NOT NULL AND v_class_id IS NOT NULL THEN
        exam_date := CURRENT_DATE + INTERVAL '7 days';
        
        -- Schedule exams for first 5 subjects
        FOR subject_rec IN 
            SELECT id FROM subjects 
            WHERE school_id = v_school_id AND is_active = true
            ORDER BY name
            LIMIT 5
        LOOP
            i := i + 1;
            
            INSERT INTO exam_schedules (
                school_id, exam_id, class_id, section_id, subject_id,
                exam_date, start_time, end_time, room_number, invigilator_id,
                total_marks, passing_marks, instructions
            ) VALUES (
                v_school_id, v_exam_id, v_class_id, NULL, subject_rec.id,
                exam_date, '08:00:00'::TIME + (i || ' hours')::INTERVAL, 
                '10:00:00'::TIME + (i || ' hours')::INTERVAL,
                'Room ' || (100 + i), v_staff_id,
                100.00, 40.00, 'Bring your own stationery'
            )
            ON CONFLICT DO NOTHING;
        END LOOP;
    END IF;
END $$;
