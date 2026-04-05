-- Academic Years Table
CREATE TABLE IF NOT EXISTS academic_years (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    campus_id UUID REFERENCES campuses(id) ON DELETE SET NULL,
    
    title VARCHAR(100) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    
    is_current BOOLEAN DEFAULT false,
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, title)
);

-- Create index
CREATE INDEX IF NOT EXISTS idx_academic_years_school ON academic_years(school_id);

-- Create trigger
CREATE TRIGGER update_academic_years_updated_at BEFORE UPDATE ON academic_years
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert sample academic year
INSERT INTO academic_years (school_id, title, start_date, end_date, is_current, is_active)
SELECT 
    s.id,
    '2025-2026 Academic Year',
    '2025-04-01',
    '2026-03-31',
    true,
    true
FROM saas_schools s
WHERE s.subdomain = 'demo'
ON CONFLICT DO NOTHING;
