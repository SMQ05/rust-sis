-- Visitor Management System
-- Track all visitors to the school

CREATE TABLE IF NOT EXISTS visitors (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES saas_schools(id),
    
    -- Visitor Information
    name VARCHAR(200) NOT NULL,
    email VARCHAR(255),
    phone VARCHAR(20),
    id_card_type VARCHAR(50), -- passport, driver's license, etc.
    id_card_number VARCHAR(100),
    address TEXT,
    organization VARCHAR(200),
    
    -- Visit Details
    purpose VARCHAR(200) NOT NULL,
    purpose_category VARCHAR(100), -- meeting, enquiry, delivery, etc.
    meet_with_id UUID REFERENCES staff(id), -- staff member to meet
    meet_with_name VARCHAR(200), -- name if external
    
    -- Timing
    visit_date DATE NOT NULL DEFAULT CURRENT_DATE,
    check_in_time TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    check_out_time TIMESTAMP WITH TIME ZONE,
    expected_duration INTEGER, -- in minutes
    
    -- Vehicle Information
    vehicle_number VARCHAR(50),
    vehicle_type VARCHAR(50),
    
    -- Belongings (for security)
    belongings JSONB, -- [{"item": "Laptop", "serial": "ABC123"}]
    
    -- Document/Image
    id_card_image_id UUID,
    visitor_photo_id UUID,
    
    -- Status
    status VARCHAR(50) DEFAULT 'in' CHECK (status IN ('in', 'out', 'overstayed', 'blacklisted')),
    
    -- Remarks
    remarks TEXT,
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_visitors_school ON visitors(school_id);
CREATE INDEX idx_visitors_status ON visitors(status);
CREATE INDEX idx_visitors_date ON visitors(visit_date);
CREATE INDEX idx_visitors_phone ON visitors(phone);
CREATE INDEX idx_visitors_checkin ON visitors(check_in_time);
CREATE INDEX idx_visitors_meet_with ON visitors(meet_with_id);

-- Visitor Purpose Categories
CREATE TABLE IF NOT EXISTS visitor_purposes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES saas_schools(id),
    purpose_name VARCHAR(100) NOT NULL,
    description TEXT,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX idx_visitor_purposes_name ON visitor_purposes(school_id, purpose_name);

-- Blacklisted Visitors
CREATE TABLE IF NOT EXISTS visitor_blacklist (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES saas_schools(id),
    name VARCHAR(200) NOT NULL,
    email VARCHAR(255),
    phone VARCHAR(20),
    id_card_number VARCHAR(100),
    reason TEXT NOT NULL,
    blacklisted_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    blacklisted_by UUID NOT NULL REFERENCES users(id),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_visitor_blacklist_school ON visitor_blacklist(school_id);
CREATE INDEX idx_visitor_blacklist_phone ON visitor_blacklist(phone);

-- Pre-approved Visitors (Expected Visitors)
CREATE TABLE IF NOT EXISTS pre_approved_visitors (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES saas_schools(id),
    
    name VARCHAR(200) NOT NULL,
    email VARCHAR(255),
    phone VARCHAR(20),
    organization VARCHAR(200),
    
    -- Visit Details
    purpose TEXT NOT NULL,
    meet_with_id UUID NOT NULL REFERENCES staff(id),
    expected_date DATE NOT NULL,
    expected_time TIME,
    
    -- Status
    status VARCHAR(50) DEFAULT 'approved' CHECK (status IN ('pending', 'approved', 'rejected', 'completed', 'cancelled')),
    
    -- Requested By
    requested_by UUID NOT NULL REFERENCES users(id),
    approved_by UUID REFERENCES users(id),
    approved_at TIMESTAMP WITH TIME ZONE,
    
    -- Remarks
    remarks TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_pre_approved_visitors_school ON pre_approved_visitors(school_id);
CREATE INDEX idx_pre_approved_visitors_date ON pre_approved_visitors(expected_date);
CREATE INDEX idx_pre_approved_visitors_status ON pre_approved_visitors(status);
