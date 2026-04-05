-- Exam Types Table
CREATE TABLE IF NOT EXISTS exam_types (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    name VARCHAR(100) NOT NULL, -- Midterm, Final, Quiz, Unit Test, etc.
    code VARCHAR(20),
    description TEXT,
    
    -- Weightage for final result calculation
    weightage DECIMAL(5,2) DEFAULT 0.0, -- e.g., 25.00 for 25%
    
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_exam_types_school ON exam_types(school_id);
CREATE INDEX IF NOT EXISTS idx_exam_types_active ON exam_types(is_active);

-- Create trigger
CREATE TRIGGER update_exam_types_updated_at BEFORE UPDATE ON exam_types
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert default exam types for demo school
INSERT INTO exam_types (school_id, name, code, description, weightage, is_active)
SELECT 
    s.id,
    type_data.name,
    type_data.code,
    type_data.description,
    type_data.weightage,
    true
FROM saas_schools s
CROSS JOIN (VALUES 
    ('First Term', 'FT', 'First terminal examination', 25.00),
    ('Mid Year', 'MY', 'Mid year examination', 25.00),
    ('Second Term', 'ST', 'Second terminal examination', 25.00),
    ('Final Exam', 'FE', 'Final annual examination', 25.00),
    ('Quiz', 'QZ', 'Weekly/Monthly quiz', 0.00),
    ('Unit Test', 'UT', 'Unit/Chapter test', 0.00),
    ('Assignment', 'AS', 'Assignment/Project', 0.00)
) AS type_data(name, code, description, weightage)
WHERE s.subdomain = 'demo'
ON CONFLICT DO NOTHING;
