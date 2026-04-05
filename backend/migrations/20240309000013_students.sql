-- Students Table
CREATE TABLE IF NOT EXISTS students (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID, -- References users.id (optional, for portal access)
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    campus_id UUID REFERENCES campuses(id) ON DELETE SET NULL,
    
    -- Student ID/Admission Number
    admission_number VARCHAR(50) NOT NULL,
    roll_number VARCHAR(50),
    
    -- Admission Info
    admission_date DATE NOT NULL DEFAULT CURRENT_DATE,
    
    -- Current Academic Info
    class_id UUID REFERENCES classes(id),
    section_id UUID REFERENCES sections(id),
    academic_year_id UUID REFERENCES academic_years(id),
    
    -- Personal Info
    first_name VARCHAR(50) NOT NULL,
    last_name VARCHAR(50) NOT NULL,
    full_name VARCHAR(100) GENERATED ALWAYS AS (first_name || ' ' || last_name) STORED,
    date_of_birth DATE,
    gender VARCHAR(10) CHECK (gender IN ('male', 'female', 'other')),
    blood_group VARCHAR(5),
    religion VARCHAR(30),
    nationality VARCHAR(50) DEFAULT 'Pakistani',
    
    -- Contact Info
    email VARCHAR(100),
    phone VARCHAR(20),
    address TEXT,
    city VARCHAR(50),
    state VARCHAR(50),
    country VARCHAR(50) DEFAULT 'Pakistan',
    postal_code VARCHAR(20),
    
    -- Emergency Contact
    emergency_contact_name VARCHAR(100),
    emergency_contact_phone VARCHAR(20),
    emergency_contact_relation VARCHAR(30),
    
    -- Documents
    photo_url VARCHAR(500),
    documents JSONB DEFAULT '[]',
    
    -- Status
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'transferred', 'graduated', 'dropped')),
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, admission_number)
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_students_school ON students(school_id);
CREATE INDEX IF NOT EXISTS idx_students_class ON students(class_id);
CREATE INDEX IF NOT EXISTS idx_students_section ON students(section_id);
CREATE INDEX IF NOT EXISTS idx_students_status ON students(status);

-- Create trigger
CREATE TRIGGER update_students_updated_at BEFORE UPDATE ON students
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert sample students (only if demo school exists)
DO $$
DECLARE
    v_school_id UUID;
    v_year_id UUID;
    names TEXT[] := ARRAY['Ali', 'Ahmed', 'Muhammad', 'Omar', 'Hassan', 'Fatima', 'Aisha', 'Zainab', 'Maryam', 'Khadija'];
    surnames TEXT[] := ARRAY['Khan', 'Ahmed', 'Ali', 'Hassan', 'Hussain', 'Raza', 'Jafri', 'Naqvi', 'Zaidi', 'Bukhari'];
    genders TEXT[] := ARRAY['male', 'male', 'male', 'male', 'male', 'female', 'female', 'female', 'female', 'female'];
    i INTEGER := 0;
    class_rec RECORD;
BEGIN
    -- Get the demo school ID (if exists)
    SELECT id INTO v_school_id FROM saas_schools WHERE subdomain = 'demo' LIMIT 1;
    
    -- Skip if no demo school
    IF v_school_id IS NULL THEN
        RETURN;
    END IF;
    
    -- Get current academic year
    SELECT id INTO v_year_id FROM academic_years 
    WHERE school_id = v_school_id AND is_current = true LIMIT 1;
    
    -- Skip if no academic year
    IF v_year_id IS NULL THEN
        RETURN;
    END IF;
    
    -- Insert students for each class/section
    FOR class_rec IN 
        SELECT c.id as class_id, sec.id as section_id
        FROM classes c
        JOIN sections sec ON c.id = sec.class_id
        WHERE c.school_id = v_school_id
        LIMIT 5
    LOOP
        FOR j IN 1..5 LOOP
            i := i + 1;
            INSERT INTO students (
                school_id, admission_number, roll_number, admission_date,
                class_id, section_id, academic_year_id,
                first_name, last_name, date_of_birth, gender,
                email, phone, address, city,
                emergency_contact_name, emergency_contact_phone, emergency_contact_relation,
                status
            ) VALUES (
                v_school_id,
                'ADM' || LPAD(i::text, 4, '0'),
                LPAD(i::text, 3, '0'),
                CURRENT_DATE - INTERVAL '1 month',
                class_rec.class_id,
                class_rec.section_id,
                v_year_id,
                names[1 + (i % 10)],
                surnames[1 + (i % 10)],
                CURRENT_DATE - INTERVAL '10 years' - (i || ' days')::INTERVAL,
                genders[1 + (i % 10)],
                'student' || i || '@demo.edu',
                '+92-3' || LPAD(i::text, 9, '0'),
                'House ' || i || ', Street ' || i,
                'Karachi',
                'Parent of ' || names[1 + (i % 10)],
                '+92-300-' || LPAD(i::text, 7, '0'),
                'father',
                'active'
            );
        END LOOP;
    END LOOP;
END $$;
