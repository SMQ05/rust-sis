-- Classes Table
CREATE TABLE IF NOT EXISTS classes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    campus_id UUID REFERENCES campuses(id) ON DELETE SET NULL,
    
    name VARCHAR(100) NOT NULL,
    code VARCHAR(20),
    level INTEGER, -- 1, 2, 3, etc. for sorting
    
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, code)
);

-- Create index
CREATE INDEX IF NOT EXISTS idx_classes_school ON classes(school_id);

-- Create trigger
CREATE TRIGGER update_classes_updated_at BEFORE UPDATE ON classes
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert sample classes
INSERT INTO classes (school_id, name, code, level, is_active)
SELECT 
    s.id,
    class_data.name,
    class_data.code,
    class_data.level,
    true
FROM saas_schools s
CROSS JOIN (VALUES 
    ('Class 1', 'C1', 1),
    ('Class 2', 'C2', 2),
    ('Class 3', 'C3', 3),
    ('Class 4', 'C4', 4),
    ('Class 5', 'C5', 5),
    ('Class 6', 'C6', 6),
    ('Class 7', 'C7', 7),
    ('Class 8', 'C8', 8),
    ('Class 9', 'C9', 9),
    ('Class 10', 'C10', 10),
    ('Class 11', 'C11', 11),
    ('Class 12', 'C12', 12)
) AS class_data(name, code, level)
WHERE s.subdomain = 'demo'
ON CONFLICT DO NOTHING;
