-- Attendance Table
CREATE TABLE IF NOT EXISTS attendance (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    campus_id UUID REFERENCES campuses(id) ON DELETE SET NULL,
    
    attendance_date DATE NOT NULL,
    
    -- For student attendance
    student_id UUID REFERENCES students(id) ON DELETE CASCADE,
    class_id UUID REFERENCES classes(id),
    section_id UUID REFERENCES sections(id),
    
    -- For staff attendance
    staff_id UUID REFERENCES staff(id) ON DELETE CASCADE,
    
    -- Common fields
    status VARCHAR(20) NOT NULL CHECK (status IN ('present', 'absent', 'late', 'half_day', 'on_leave')),
    note TEXT,
    marked_by UUID REFERENCES staff(id),
    
    -- Check-in/out for biometric
    check_in_time TIMESTAMPTZ,
    check_out_time TIMESTAMPTZ,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_attendance_school ON attendance(school_id);
CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance(attendance_date);
CREATE INDEX IF NOT EXISTS idx_attendance_student ON attendance(student_id);
CREATE INDEX IF NOT EXISTS idx_attendance_staff ON attendance(staff_id);
CREATE INDEX IF NOT EXISTS idx_attendance_class ON attendance(class_id, section_id);
CREATE INDEX IF NOT EXISTS idx_attendance_status ON attendance(status);

-- Create unique constraint to prevent duplicate entries
CREATE UNIQUE INDEX idx_unique_student_attendance 
    ON attendance(student_id, attendance_date) 
    WHERE student_id IS NOT NULL;
    
CREATE UNIQUE INDEX idx_unique_staff_attendance 
    ON attendance(staff_id, attendance_date) 
    WHERE staff_id IS NOT NULL;

-- Create trigger
CREATE TRIGGER update_attendance_updated_at BEFORE UPDATE ON attendance
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert sample attendance for today
DO $$
DECLARE
    v_school_id UUID;
    v_staff_id UUID;
    statuses TEXT[] := ARRAY['present', 'present', 'present', 'absent', 'late'];
    student_rec RECORD;
    i INTEGER := 0;
BEGIN
    -- Get the demo school ID
    SELECT id INTO v_school_id FROM saas_schools WHERE subdomain = 'demo' LIMIT 1;
    
    -- Get a staff member
    SELECT id INTO v_staff_id FROM staff WHERE school_id = v_school_id LIMIT 1;
    
    -- Insert attendance for active students
    FOR student_rec IN 
        SELECT id, class_id, section_id, school_id
        FROM students
        WHERE school_id = v_school_id AND status = 'active'
        LIMIT 50
    LOOP
        i := i + 1;
        INSERT INTO attendance (
            school_id, student_id, class_id, section_id, attendance_date, status, note, marked_by
        ) VALUES (
            student_rec.school_id,
            student_rec.id,
            student_rec.class_id,
            student_rec.section_id,
            CURRENT_DATE,
            statuses[1 + (i % 5)],
            NULL,
            v_staff_id
        );
    END LOOP;
END $$;
