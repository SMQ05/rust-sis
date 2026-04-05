-- Hostel/Dormitory Management Module

-- Hostel Buildings
CREATE TABLE IF NOT EXISTS hostel_buildings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    name VARCHAR(100) NOT NULL,
    code VARCHAR(20) NOT NULL,
    description TEXT,
    
    -- Address/Location
    address TEXT,
    
    -- Type
    building_type VARCHAR(20) CHECK (building_type IN ('boys', 'girls', 'mixed', 'staff')),
    
    -- Facilities
    has_wifi BOOLEAN DEFAULT false,
    has_ac BOOLEAN DEFAULT false,
    has_mess BOOLEAN DEFAULT false,
    has_gym BOOLEAN DEFAULT false,
    has_common_room BOOLEAN DEFAULT false,
    
    -- Status
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'maintenance', 'closed')),
    
    -- Warden
    warden_id UUID REFERENCES staff(id),
    assistant_warden_id UUID REFERENCES staff(id),
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, code)
);

-- Room Types
CREATE TABLE IF NOT EXISTS hostel_room_types (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    name VARCHAR(100) NOT NULL,
    code VARCHAR(20) NOT NULL,
    
    -- Occupancy
    occupancy_type VARCHAR(20) CHECK (occupancy_type IN ('single', 'double', 'triple', 'quad', 'dormitory')),
    capacity INTEGER NOT NULL,
    
    -- Facilities
    has_attached_bathroom BOOLEAN DEFAULT false,
    has_ac BOOLEAN DEFAULT false,
    has_balcony BOOLEAN DEFAULT false,
    has_study_table BOOLEAN DEFAULT false,
    has_wardrobe BOOLEAN DEFAULT false,
    
    -- Fees
    monthly_rent DECIMAL(10,2) DEFAULT 0.00,
    security_deposit DECIMAL(10,2) DEFAULT 0.00,
    
    description TEXT,
    
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, code)
);

-- Hostel Rooms
CREATE TABLE IF NOT EXISTS hostel_rooms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    building_id UUID NOT NULL REFERENCES hostel_buildings(id) ON DELETE CASCADE,
    room_type_id UUID NOT NULL REFERENCES hostel_room_types(id) ON DELETE CASCADE,
    
    room_no VARCHAR(20) NOT NULL,
    floor INTEGER DEFAULT 1,
    
    -- Capacity
    bed_count INTEGER NOT NULL,
    
    -- Current occupancy
    occupied_beds INTEGER DEFAULT 0,
    available_beds INTEGER GENERATED ALWAYS AS (bed_count - occupied_beds) STORED,
    
    -- Facilities (overrides from room type)
    has_attached_bathroom BOOLEAN DEFAULT false,
    has_ac BOOLEAN DEFAULT false,
    
    -- Status
    status VARCHAR(20) DEFAULT 'available' CHECK (status IN ('available', 'partially_occupied', 'full', 'maintenance', 'closed')),
    
    remarks TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(building_id, room_no)
);

-- Hostel Beds
CREATE TABLE IF NOT EXISTS hostel_beds (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    room_id UUID NOT NULL REFERENCES hostel_rooms(id) ON DELETE CASCADE,
    
    bed_no VARCHAR(20) NOT NULL,
    
    -- Status
    status VARCHAR(20) DEFAULT 'available' CHECK (status IN ('available', 'occupied', 'maintenance', 'reserved')),
    
    -- Current occupant
    current_student_id UUID REFERENCES students(id),
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(room_id, bed_no)
);

-- Student Hostel Allotments
CREATE TABLE IF NOT EXISTS hostel_allotments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    room_id UUID NOT NULL REFERENCES hostel_rooms(id) ON DELETE CASCADE,
    bed_id UUID REFERENCES hostel_beds(id),
    
    -- Allotment details
    allotment_date DATE NOT NULL DEFAULT CURRENT_DATE,
    expected_vacate_date DATE,
    actual_vacate_date DATE,
    
    -- Fees
    monthly_rent DECIMAL(10,2) NOT NULL,
    security_deposit DECIMAL(10,2) DEFAULT 0.00,
    
    -- Status
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'vacated', 'suspended', 'cancelled')),
    
    -- Approved by
    approved_by UUID REFERENCES staff(id),
    
    remarks TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, student_id, status) -- Only one active allotment per student
);

-- Hostel Fee Structure
CREATE TABLE IF NOT EXISTS hostel_fee_structure (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    building_id UUID REFERENCES hostel_buildings(id),
    room_type_id UUID REFERENCES hostel_room_types(id),
    
    -- Fee components
    monthly_rent DECIMAL(10,2) DEFAULT 0.00,
    mess_fee DECIMAL(10,2) DEFAULT 0.00,
    electricity_charge DECIMAL(10,2) DEFAULT 0.00,
    maintenance_charge DECIMAL(10,2) DEFAULT 0.00,
    other_charges DECIMAL(10,2) DEFAULT 0.00,
    
    total_monthly DECIMAL(10,2) GENERATED ALWAYS AS (
        COALESCE(monthly_rent, 0) + COALESCE(mess_fee, 0) + 
        COALESCE(electricity_charge, 0) + COALESCE(maintenance_charge, 0) + 
        COALESCE(other_charges, 0)
    ) STORED,
    
    security_deposit DECIMAL(10,2) DEFAULT 0.00,
    
    effective_from DATE,
    effective_to DATE,
    
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Hostel Fee Collections
CREATE TABLE IF NOT EXISTS hostel_fee_collections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    allotment_id UUID NOT NULL REFERENCES hostel_allotments(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    
    -- Fee period
    fee_month INTEGER NOT NULL,
    fee_year INTEGER NOT NULL,
    
    -- Fee breakdown
    room_rent DECIMAL(10,2) DEFAULT 0.00,
    mess_fee DECIMAL(10,2) DEFAULT 0.00,
    electricity_charge DECIMAL(10,2) DEFAULT 0.00,
    maintenance_charge DECIMAL(10,2) DEFAULT 0.00,
    other_charges DECIMAL(10,2) DEFAULT 0.00,
    late_fee DECIMAL(10,2) DEFAULT 0.00,
    
    total_amount DECIMAL(10,2) NOT NULL,
    
    -- Payment
    paid_amount DECIMAL(10,2) DEFAULT 0.00,
    due_amount DECIMAL(10,2) GENERATED ALWAYS AS (total_amount - paid_amount) STORED,
    
    status VARCHAR(20) DEFAULT 'unpaid' CHECK (status IN ('unpaid', 'partial', 'paid')),
    
    paid_at TIMESTAMPTZ,
    payment_mode VARCHAR(20),
    
    receipt_no VARCHAR(50),
    
    collected_by UUID REFERENCES staff(id),
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, allotment_id, fee_month, fee_year)
);

-- Hostel Visitors
CREATE TABLE IF NOT EXISTS hostel_visitors (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    
    -- Visitor details
    visitor_name VARCHAR(200) NOT NULL,
    relationship VARCHAR(50),
    phone VARCHAR(20),
    address TEXT,
    id_proof_type VARCHAR(50),
    id_proof_no VARCHAR(100),
    
    -- Visit details
    visit_date DATE DEFAULT CURRENT_DATE,
    in_time TIMESTAMPTZ,
    out_time TIMESTAMPTZ,
    
    purpose TEXT,
    
    -- Authorized by
    authorized_by UUID REFERENCES staff(id),
    
    remarks TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Hostel Attendance (Night attendance)
CREATE TABLE IF NOT EXISTS hostel_attendance (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    allotment_id UUID REFERENCES hostel_allotments(id),
    
    attendance_date DATE NOT NULL,
    
    -- Status
    status VARCHAR(20) NOT NULL CHECK (status IN ('present', 'absent', 'leave', 'not_returned')),
    
    -- Timings
    check_in_time TIMESTAMPTZ,
    check_out_time TIMESTAMPTZ,
    
    -- Verified by
    verified_by UUID REFERENCES staff(id),
    
    remarks TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, student_id, attendance_date)
);

-- Create indexes
CREATE INDEX idx_hostel_buildings_school ON hostel_buildings(school_id);
CREATE INDEX idx_hostel_room_types_school ON hostel_room_types(school_id);
CREATE INDEX idx_hostel_rooms_building ON hostel_rooms(building_id);
CREATE INDEX idx_hostel_rooms_type ON hostel_rooms(room_type_id);
CREATE INDEX idx_hostel_beds_room ON hostel_beds(room_id);
CREATE INDEX idx_hostel_beds_status ON hostel_beds(status);
CREATE INDEX idx_hostel_allotments_school ON hostel_allotments(school_id);
CREATE INDEX idx_hostel_allotments_student ON hostel_allotments(student_id);
CREATE INDEX idx_hostel_allotments_room ON hostel_allotments(room_id);
CREATE INDEX idx_hostel_allotments_status ON hostel_allotments(status);
CREATE INDEX idx_hostel_fee_collections_school ON hostel_fee_collections(school_id);
CREATE INDEX idx_hostel_fee_collections_student ON hostel_fee_collections(student_id);
CREATE INDEX idx_hostel_visitors_school ON hostel_visitors(school_id);
CREATE INDEX idx_hostel_visitors_student ON hostel_visitors(student_id);
CREATE INDEX idx_hostel_attendance_school ON hostel_attendance(school_id);
CREATE INDEX idx_hostel_attendance_student ON hostel_attendance(student_id);
CREATE INDEX idx_hostel_attendance_date ON hostel_attendance(attendance_date);

-- Create triggers
CREATE TRIGGER update_hostel_buildings_updated_at BEFORE UPDATE ON hostel_buildings
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_hostel_room_types_updated_at BEFORE UPDATE ON hostel_room_types
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_hostel_rooms_updated_at BEFORE UPDATE ON hostel_rooms
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_hostel_beds_updated_at BEFORE UPDATE ON hostel_beds
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_hostel_allotments_updated_at BEFORE UPDATE ON hostel_allotments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_hostel_fee_structure_updated_at BEFORE UPDATE ON hostel_fee_structure
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_hostel_fee_collections_updated_at BEFORE UPDATE ON hostel_fee_collections
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
