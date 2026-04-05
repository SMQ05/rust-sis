-- Grade Scales Table
CREATE TABLE IF NOT EXISTS grade_scales (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    name VARCHAR(50) NOT NULL, -- A+, A, B, C, etc.
    grade_point DECIMAL(3,2) NOT NULL, -- 4.00, 3.75, 3.50, etc.
    
    -- Percentage range
    min_percentage DECIMAL(5,2) NOT NULL,
    max_percentage DECIMAL(5,2) NOT NULL,
    
    -- Description
    description VARCHAR(100), -- Excellent, Very Good, Good, etc.
    
    -- Status
    is_passing_grade BOOLEAN DEFAULT true,
    is_active BOOLEAN DEFAULT true,
    
    display_order INTEGER DEFAULT 0,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_grade_scales_school ON grade_scales(school_id);
CREATE INDEX IF NOT EXISTS idx_grade_scales_active ON grade_scales(is_active);
CREATE INDEX IF NOT EXISTS idx_grade_scales_range ON grade_scales(min_percentage, max_percentage);

-- Create trigger
CREATE TRIGGER update_grade_scales_updated_at BEFORE UPDATE ON grade_scales
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert default grade scales for demo school
INSERT INTO grade_scales (school_id, name, grade_point, min_percentage, max_percentage, description, is_passing_grade, is_active, display_order)
SELECT 
    s.id,
    grade_data.name,
    grade_data.grade_point,
    grade_data.min_percentage,
    grade_data.max_percentage,
    grade_data.description,
    grade_data.is_passing_grade,
    true,
    grade_data.display_order
FROM saas_schools s
CROSS JOIN (VALUES 
    ('A+', 4.00, 90.00, 100.00, 'Outstanding', true, 1),
    ('A', 3.75, 85.00, 89.99, 'Excellent', true, 2),
    ('A-', 3.50, 80.00, 84.99, 'Very Good', true, 3),
    ('B+', 3.25, 75.00, 79.99, 'Good', true, 4),
    ('B', 3.00, 70.00, 74.99, 'Above Average', true, 5),
    ('B-', 2.75, 65.00, 69.99, 'Average', true, 6),
    ('C+', 2.50, 60.00, 64.99, 'Below Average', true, 7),
    ('C', 2.25, 55.00, 59.99, 'Fair', true, 8),
    ('D', 2.00, 50.00, 54.99, 'Pass', true, 9),
    ('F', 0.00, 0.00, 49.99, 'Fail', false, 10)
) AS grade_data(name, grade_point, min_percentage, max_percentage, description, is_passing_grade, display_order)
WHERE s.subdomain = 'demo'
ON CONFLICT DO NOTHING;
