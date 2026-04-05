-- Class Periods Table (Time slots)
CREATE TABLE IF NOT EXISTS class_periods (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    name VARCHAR(50) NOT NULL, -- Period 1, Period 2, etc.
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    is_break BOOLEAN DEFAULT false,
    
    display_order INTEGER DEFAULT 0,
    
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Class Routine/Schedule Table
CREATE TABLE IF NOT EXISTS class_routines (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    campus_id UUID REFERENCES campuses(id) ON DELETE SET NULL,
    academic_year_id UUID REFERENCES academic_years(id),
    
    class_id UUID NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    section_id UUID NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
    
    day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 0 AND 6), -- 0=Sunday, 6=Saturday
    period_id UUID NOT NULL REFERENCES class_periods(id),
    
    subject_id UUID NOT NULL REFERENCES subjects(id),
    teacher_id UUID REFERENCES staff(id),
    
    room_number VARCHAR(20),
    
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(class_id, section_id, day_of_week, period_id)
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_class_periods_school ON class_periods(school_id);
CREATE INDEX IF NOT EXISTS idx_class_routines_school ON class_routines(school_id);
CREATE INDEX IF NOT EXISTS idx_class_routines_class ON class_routines(class_id);
CREATE INDEX IF NOT EXISTS idx_class_routines_section ON class_routines(section_id);
CREATE INDEX IF NOT EXISTS idx_class_routines_teacher ON class_routines(teacher_id);
CREATE INDEX IF NOT EXISTS idx_class_routines_day ON class_routines(day_of_week);

-- Create triggers
CREATE TRIGGER update_class_periods_updated_at BEFORE UPDATE ON class_periods
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_class_routines_updated_at BEFORE UPDATE ON class_routines
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert sample class periods
INSERT INTO class_periods (school_id, name, start_time, end_time, is_break, display_order, is_active)
SELECT 
    s.id,
    period_data.name,
    period_data.start_time::TIME,
    period_data.end_time::TIME,
    period_data.is_break,
    period_data.display_order,
    true
FROM saas_schools s
CROSS JOIN (VALUES 
    ('Period 1', '08:00:00', '08:45:00', false, 1),
    ('Period 2', '08:45:00', '09:30:00', false, 2),
    ('Break', '09:30:00', '09:45:00', true, 3),
    ('Period 3', '09:45:00', '10:30:00', false, 4),
    ('Period 4', '10:30:00', '11:15:00', false, 5),
    ('Prayer Break', '11:15:00', '11:30:00', true, 6),
    ('Period 5', '11:30:00', '12:15:00', false, 7),
    ('Period 6', '12:15:00', '13:00:00', false, 8),
    ('Lunch Break', '13:00:00', '13:45:00', true, 9),
    ('Period 7', '13:45:00', '14:30:00', false, 10),
    ('Period 8', '14:30:00', '15:15:00', false, 11)
) AS period_data(name, start_time, end_time, is_break, display_order)
WHERE s.subdomain = 'demo'
ON CONFLICT DO NOTHING;

-- Insert sample class routine (Monday schedule for Class 1-A)
DO $$
DECLARE
    v_school_id UUID;
    v_year_id UUID;
    v_class_id UUID;
    v_section_id UUID;
    v_teacher_id UUID;
    period_rec RECORD;
    subject_rec RECORD;
    i INTEGER := 0;
BEGIN
    -- Get IDs
    SELECT id INTO v_school_id FROM saas_schools WHERE subdomain = 'demo' LIMIT 1;
    SELECT id INTO v_year_id FROM academic_years WHERE school_id = v_school_id AND is_current = true LIMIT 1;
    SELECT id INTO v_class_id FROM classes WHERE school_id = v_school_id AND code = 'C1' LIMIT 1;
    SELECT id INTO v_section_id FROM sections WHERE class_id = v_class_id AND name = 'A' LIMIT 1;
    
    -- Insert routine for Monday (day 1)
    FOR period_rec IN 
        SELECT id, display_order FROM class_periods 
        WHERE school_id = v_school_id AND is_break = false AND display_order <= 5
        ORDER BY display_order
    LOOP
        i := i + 1;
        
        -- Get a subject
        SELECT id INTO subject_rec FROM subjects 
        WHERE school_id = v_school_id 
        ORDER BY id 
        LIMIT 1 OFFSET ((period_rec.display_order - 1) % 5);
        
        -- Get a teacher
        SELECT id INTO v_teacher_id FROM staff 
        WHERE school_id = v_school_id AND status = 'active'
        LIMIT 1 OFFSET ((period_rec.display_order - 1));
        
        INSERT INTO class_routines (
            school_id, academic_year_id, class_id, section_id,
            day_of_week, period_id, subject_id, teacher_id, room_number, is_active
        ) VALUES (
            v_school_id, v_year_id, v_class_id, v_section_id,
            1, period_rec.id, subject_rec.id, v_teacher_id, 'Room 101', true
        );
    END LOOP;
END $$;
