-- Subjects Table
CREATE TABLE IF NOT EXISTS subjects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    name VARCHAR(100) NOT NULL,
    code VARCHAR(20),
    type VARCHAR(20) DEFAULT 'theory' CHECK (type IN ('theory', 'practical', 'both')),
    credit_hours DECIMAL(3,1) DEFAULT 1,
    
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, code)
);

-- Create index
CREATE INDEX IF NOT EXISTS idx_subjects_school ON subjects(school_id);

-- Create trigger
CREATE TRIGGER update_subjects_updated_at BEFORE UPDATE ON subjects
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert sample subjects
INSERT INTO subjects (school_id, name, code, type, credit_hours, is_active)
SELECT 
    s.id,
    subject_data.name,
    subject_data.code,
    subject_data.type,
    subject_data.credit_hours,
    true
FROM saas_schools s
CROSS JOIN (VALUES 
    ('English', 'ENG', 'theory', 3.0),
    ('Mathematics', 'MATH', 'theory', 4.0),
    ('Science', 'SCI', 'both', 3.0),
    ('Physics', 'PHY', 'both', 2.0),
    ('Chemistry', 'CHEM', 'both', 2.0),
    ('Biology', 'BIO', 'both', 2.0),
    ('History', 'HIST', 'theory', 2.0),
    ('Geography', 'GEO', 'theory', 2.0),
    ('Computer Science', 'CS', 'practical', 2.0),
    ('Physical Education', 'PE', 'practical', 1.0),
    ('Art', 'ART', 'practical', 1.0),
    ('Music', 'MUS', 'practical', 1.0)
) AS subject_data(name, code, type, credit_hours)
WHERE s.subdomain = 'demo'
ON CONFLICT DO NOTHING;
