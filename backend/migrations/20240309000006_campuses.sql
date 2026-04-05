-- Campuses Table (Multi-campus support)
CREATE TABLE IF NOT EXISTS campuses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    name VARCHAR(200) NOT NULL,
    code VARCHAR(50),
    address TEXT,
    city VARCHAR(50),
    state VARCHAR(50),
    country VARCHAR(50),
    phone VARCHAR(20),
    email VARCHAR(100),
    
    -- Campus Admin
    admin_id UUID, -- References users.id
    
    is_active BOOLEAN DEFAULT true,
    is_main_campus BOOLEAN DEFAULT false,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, code)
);

-- Create indexes
CREATE INDEX idx_campuses_school ON campuses(school_id);
CREATE INDEX idx_campuses_active ON campuses(is_active);

-- Create updated_at trigger
CREATE TRIGGER update_campuses_updated_at BEFORE UPDATE ON campuses
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
