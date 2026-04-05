-- Exams Table (Exam Schedule/Definition)
CREATE TABLE IF NOT EXISTS exams (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    campus_id UUID REFERENCES campuses(id) ON DELETE SET NULL,
    academic_year_id UUID REFERENCES academic_years(id),
    
    exam_type_id UUID NOT NULL REFERENCES exam_types(id),
    
    name VARCHAR(200) NOT NULL,
    code VARCHAR(50),
    description TEXT,
    
    -- Exam Schedule
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    
    -- Status
    status VARCHAR(20) DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'ongoing', 'completed', 'cancelled')),
    
    -- Result publication
    result_publish_date TIMESTAMPTZ,
    result_published_by UUID REFERENCES staff(id),
    is_result_published BOOLEAN DEFAULT false,
    
    -- Configuration
    pass_percentage DECIMAL(5,2) DEFAULT 40.00,
    
    created_by UUID REFERENCES staff(id),
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_exams_school ON exams(school_id);
CREATE INDEX IF NOT EXISTS idx_exams_academic_year ON exams(academic_year_id);
CREATE INDEX IF NOT EXISTS idx_exams_type ON exams(exam_type_id);
CREATE INDEX IF NOT EXISTS idx_exams_status ON exams(status);
CREATE INDEX IF NOT EXISTS idx_exams_dates ON exams(start_date, end_date);

-- Create trigger
CREATE TRIGGER update_exams_updated_at BEFORE UPDATE ON exams
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert sample exams for demo school
DO $$
DECLARE
    v_school_id UUID;
    v_year_id UUID;
    v_exam_type_id UUID;
    v_staff_id UUID;
BEGIN
    -- Get the demo school ID
    SELECT id INTO v_school_id FROM saas_schools WHERE subdomain = 'demo' LIMIT 1;
    
    -- Get current academic year
    SELECT id INTO v_year_id FROM academic_years 
    WHERE school_id = v_school_id AND is_current = true LIMIT 1;
    
    -- Get a staff member
    SELECT id INTO v_staff_id FROM staff WHERE school_id = v_school_id LIMIT 1;
    
    -- Get First Term exam type
    SELECT id INTO v_exam_type_id FROM exam_types 
    WHERE school_id = v_school_id AND code = 'FT' LIMIT 1;
    
    -- Insert First Term Exam
    IF v_exam_type_id IS NOT NULL THEN
        INSERT INTO exams (
            school_id, academic_year_id, exam_type_id, name, code, description,
            start_date, end_date, status, pass_percentage, created_by
        ) VALUES (
            v_school_id, v_year_id, v_exam_type_id, 'First Term Examination 2024', 'FT-2024',
            'First terminal examination for academic year 2024',
            CURRENT_DATE + INTERVAL '7 days', CURRENT_DATE + INTERVAL '14 days',
            'published', 40.00, v_staff_id
        );
    END IF;
    
    -- Get Mid Year exam type
    SELECT id INTO v_exam_type_id FROM exam_types 
    WHERE school_id = v_school_id AND code = 'MY' LIMIT 1;
    
    IF v_exam_type_id IS NOT NULL THEN
        INSERT INTO exams (
            school_id, academic_year_id, exam_type_id, name, code, description,
            start_date, end_date, status, pass_percentage, created_by
        ) VALUES (
            v_school_id, v_year_id, v_exam_type_id, 'Mid Year Examination 2024', 'MY-2024',
            'Mid year examination for academic year 2024',
            CURRENT_DATE + INTERVAL '60 days', CURRENT_DATE + INTERVAL '67 days',
            'draft', 40.00, v_staff_id
        );
    END IF;
END $$;
