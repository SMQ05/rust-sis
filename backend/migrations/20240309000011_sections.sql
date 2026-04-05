-- Sections Table
CREATE TABLE IF NOT EXISTS sections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    class_id UUID NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    
    name VARCHAR(50) NOT NULL, -- A, B, C, etc.
    capacity INTEGER DEFAULT 30,
    
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create index
CREATE INDEX IF NOT EXISTS idx_sections_class ON sections(class_id);
CREATE INDEX IF NOT EXISTS idx_sections_school ON sections(school_id);

-- Create trigger
CREATE TRIGGER update_sections_updated_at BEFORE UPDATE ON sections
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert sample sections for each class
INSERT INTO sections (school_id, class_id, name, capacity, is_active)
SELECT 
    c.school_id,
    c.id,
    section_data.name,
    30,
    true
FROM classes c
CROSS JOIN (VALUES ('A'), ('B'), ('C')) AS section_data(name)
WHERE c.school_id IN (SELECT id FROM saas_schools WHERE subdomain = 'demo')
ON CONFLICT DO NOTHING;
