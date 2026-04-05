-- Parents/Guardians Table
CREATE TABLE IF NOT EXISTS parents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID, -- References users.id (for portal access)
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    first_name VARCHAR(50) NOT NULL,
    last_name VARCHAR(50) NOT NULL,
    full_name VARCHAR(100) GENERATED ALWAYS AS (first_name || ' ' || last_name) STORED,
    
    email VARCHAR(100),
    phone VARCHAR(20) NOT NULL,
    
    occupation VARCHAR(100),
    company_name VARCHAR(100),
    annual_income DECIMAL(12,2),
    
    -- Address
    address TEXT,
    city VARCHAR(50),
    state VARCHAR(50),
    country VARCHAR(50) DEFAULT 'Pakistan',
    
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create index
CREATE INDEX IF NOT EXISTS idx_parents_school ON parents(school_id);

-- Create trigger
CREATE TRIGGER update_parents_updated_at BEFORE UPDATE ON parents
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Student-Parents Link Table (Many-to-Many)
CREATE TABLE IF NOT EXISTS student_parents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    parent_id UUID NOT NULL REFERENCES parents(id) ON DELETE CASCADE,
    
    relation VARCHAR(30) NOT NULL, -- father, mother, guardian
    is_primary_contact BOOLEAN DEFAULT false,
    can_pickup BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(student_id, parent_id)
);

-- Create index
CREATE INDEX IF NOT EXISTS idx_student_parents_student ON student_parents(student_id);
CREATE INDEX IF NOT EXISTS idx_student_parents_parent ON student_parents(parent_id);

-- Insert sample parents and link to students
DO $$
DECLARE
    v_school_id UUID;
    student_rec RECORD;
    parent_id UUID;
    i INTEGER := 0;
BEGIN
    -- Get the demo school ID
    SELECT id INTO v_school_id FROM saas_schools WHERE subdomain = 'demo' LIMIT 1;
    
    -- Create parents for each student
    FOR student_rec IN 
        SELECT id, first_name, last_name, address, city, school_id
        FROM students
        WHERE school_id = v_school_id
    LOOP
        i := i + 1;
        
        -- Insert parent
        INSERT INTO parents (
            school_id, first_name, last_name, email, phone, occupation, address, city, is_active
        ) VALUES (
            student_rec.school_id,
            'Parent of ' || student_rec.first_name,
            student_rec.last_name,
            'parent' || i || '@demo.com',
            '+92-300-' || LPAD(i::text, 7, '0'),
            'Business',
            student_rec.address,
            student_rec.city,
            true
        )
        RETURNING id INTO parent_id;
        
        -- Link to student
        INSERT INTO student_parents (student_id, parent_id, relation, is_primary_contact, can_pickup)
        VALUES (student_rec.id, parent_id, 'father', true, true);
    END LOOP;
END $$;
