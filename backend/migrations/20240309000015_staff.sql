-- Departments Table
CREATE TABLE IF NOT EXISTS departments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    name VARCHAR(100) NOT NULL,
    code VARCHAR(20),
    description TEXT,
    
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Designations Table
CREATE TABLE IF NOT EXISTS designations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    name VARCHAR(100) NOT NULL,
    code VARCHAR(20),
    description TEXT,
    
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Staff/Teachers Table
CREATE TABLE IF NOT EXISTS staff (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID, -- References users.id (for portal access)
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    campus_id UUID REFERENCES campuses(id) ON DELETE SET NULL,
    
    employee_id VARCHAR(50) NOT NULL,
    
    first_name VARCHAR(50) NOT NULL,
    last_name VARCHAR(50) NOT NULL,
    full_name VARCHAR(100) GENERATED ALWAYS AS (first_name || ' ' || last_name) STORED,
    
    email VARCHAR(100) NOT NULL,
    phone VARCHAR(20),
    
    -- Professional Info
    qualification TEXT,
    specialization VARCHAR(100),
    experience_years INTEGER,
    
    -- Department & Designation
    department_id UUID REFERENCES departments(id),
    designation_id UUID REFERENCES designations(id),
    
    -- Joining Info
    joining_date DATE,
    
    -- Salary
    basic_salary DECIMAL(10,2),
    
    -- Documents
    photo_url VARCHAR(500),
    documents JSONB DEFAULT '[]',
    
    -- Status
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'resigned', 'terminated')),
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, employee_id),
    UNIQUE(school_id, email)
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_departments_school ON departments(school_id);
CREATE INDEX IF NOT EXISTS idx_designations_school ON designations(school_id);
CREATE INDEX IF NOT EXISTS idx_staff_school ON staff(school_id);
CREATE INDEX IF NOT EXISTS idx_staff_department ON staff(department_id);
CREATE INDEX IF NOT EXISTS idx_staff_designation ON staff(designation_id);

-- Create triggers
CREATE TRIGGER update_departments_updated_at BEFORE UPDATE ON departments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_designations_updated_at BEFORE UPDATE ON designations
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_staff_updated_at BEFORE UPDATE ON staff
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert sample departments
INSERT INTO departments (school_id, name, code, description, is_active)
SELECT 
    s.id,
    dept_data.name,
    dept_data.code,
    dept_data.description,
    true
FROM saas_schools s
CROSS JOIN (VALUES 
    ('Academics', 'ACAD', 'Teaching and academic affairs'),
    ('Administration', 'ADMIN', 'Administrative operations'),
    ('Finance', 'FIN', 'Financial management'),
    ('IT', 'IT', 'Information Technology'),
    ('Library', 'LIB', 'Library management'),
    ('Sports', 'SPORTS', 'Physical education and sports')
) AS dept_data(name, code, description)
WHERE s.subdomain = 'demo'
ON CONFLICT DO NOTHING;

-- Insert sample designations
INSERT INTO designations (school_id, name, code, description, is_active)
SELECT 
    s.id,
    desig_data.name,
    desig_data.code,
    desig_data.description,
    true
FROM saas_schools s
CROSS JOIN (VALUES 
    ('Principal', 'PRIN', 'School principal'),
    ('Vice Principal', 'VP', 'Vice principal'),
    ('Head Teacher', 'HT', 'Head of department'),
    ('Senior Teacher', 'ST', 'Senior faculty member'),
    ('Teacher', 'TCH', 'Class teacher'),
    ('Librarian', 'LIB', 'Library staff'),
    ('Accountant', 'ACC', 'Finance staff'),
    ('Clerk', 'CLK', 'Administrative staff')
) AS desig_data(name, code, description)
WHERE s.subdomain = 'demo'
ON CONFLICT DO NOTHING;

-- Insert sample teachers (only if demo school exists)
DO $$
DECLARE
    v_school_id UUID;
    v_dept_id UUID;
    v_desig_id UUID;
    first_names TEXT[] := ARRAY['Syed', 'Muhammad', 'Ali', 'Fatima', 'Aisha', 'Hassan', 'Omar', 'Zainab', 'Khadija', 'Bilal'];
    last_names TEXT[] := ARRAY['Ahmed', 'Khan', 'Raza', 'Hassan', 'Jafri', 'Naqvi', 'Zaidi', 'Bukhari', 'Qureshi', 'Siddiqui'];
    subjects TEXT[] := ARRAY['Mathematics', 'English', 'Science', 'Physics', 'Chemistry', 'Biology', 'History', 'Computer Science', 'Arts', 'Physical Education'];
    i INTEGER;
BEGIN
    -- Get the demo school ID
    SELECT id INTO v_school_id FROM saas_schools WHERE subdomain = 'demo' LIMIT 1;
    
    -- Skip if no demo school
    IF v_school_id IS NULL THEN
        RETURN;
    END IF;
    
    -- Get department and designation
    SELECT id INTO v_dept_id FROM departments WHERE school_id = v_school_id LIMIT 1;
    SELECT id INTO v_desig_id FROM designations WHERE school_id = v_school_id AND code = 'TCH' LIMIT 1;
    
    -- Skip if department or designation not found
    IF v_dept_id IS NULL OR v_desig_id IS NULL THEN
        RETURN;
    END IF;
    
    -- Insert 20 teachers
    FOR i IN 1..20 LOOP
        INSERT INTO staff (
            school_id, employee_id, first_name, last_name, email, phone,
            qualification, specialization, experience_years,
            department_id, designation_id, joining_date, basic_salary, status
        ) VALUES (
            v_school_id,
            'EMP' || LPAD(i::text, 3, '0'),
            first_names[1 + (i % 10)],
            last_names[1 + (i % 10)],
            'teacher' || i || '@demo.edu',
            '+92-3' || LPAD(i::text, 9, '0'),
            'Masters in Education',
            subjects[1 + (i % 10)],
            (i % 15) + 1,
            v_dept_id,
            v_desig_id,
            CURRENT_DATE - INTERVAL '2 years',
            50000 + (i % 10) * 5000,
            'active'
        );
    END LOOP;
END $$;
