-- Class Room Management System
-- Physical classroom infrastructure management

CREATE TABLE IF NOT EXISTS buildings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES saas_schools(id),
    building_name VARCHAR(100) NOT NULL,
    building_code VARCHAR(20),
    description TEXT,
    floors INTEGER DEFAULT 1,
    address TEXT,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_buildings_school ON buildings(school_id);
CREATE UNIQUE INDEX idx_buildings_name ON buildings(school_id, building_name);

-- Class Rooms
CREATE TABLE IF NOT EXISTS class_rooms (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES saas_schools(id),
    
    -- Room Details
    room_name VARCHAR(100) NOT NULL,
    room_number VARCHAR(20) NOT NULL,
    building_id UUID REFERENCES buildings(id),
    floor INTEGER DEFAULT 1,
    
    -- Capacity
    capacity INTEGER NOT NULL DEFAULT 30,
    
    -- Room Type
    room_type VARCHAR(50) DEFAULT 'classroom' CHECK (room_type IN ('classroom', 'laboratory', 'library', 'computer_lab', 'seminar_hall', 'auditorium', 'staff_room', 'office', 'other')),
    
    -- Amenities
    has_projector BOOLEAN DEFAULT false,
    has_smart_board BOOLEAN DEFAULT false,
    has_ac BOOLEAN DEFAULT false,
    has_internet BOOLEAN DEFAULT false,
    has_audio_system BOOLEAN DEFAULT false,
    has_whiteboard BOOLEAN DEFAULT true,
    
    -- Dimensions
    length DECIMAL(6,2),
    width DECIMAL(6,2),
    area DECIMAL(8,2),
    
    -- Status
    status VARCHAR(50) DEFAULT 'available' CHECK (status IN ('available', 'occupied', 'under_maintenance', 'reserved')),
    
    -- Description
    description TEXT,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    UNIQUE(school_id, building_id, room_number)
);

CREATE INDEX idx_class_rooms_school ON class_rooms(school_id);
CREATE INDEX idx_class_rooms_building ON class_rooms(building_id);
CREATE INDEX idx_class_rooms_status ON class_rooms(status);
CREATE INDEX idx_class_rooms_type ON class_rooms(room_type);

-- Room Allocations (Class-Section to Room)
CREATE TABLE IF NOT EXISTS room_allocations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES saas_schools(id),
    academic_year_id UUID NOT NULL REFERENCES academic_years(id),
    class_id UUID NOT NULL REFERENCES classes(id),
    section_id UUID NOT NULL REFERENCES sections(id),
    room_id UUID NOT NULL REFERENCES class_rooms(id),
    
    -- Allocation Type
    is_primary BOOLEAN DEFAULT true,
    
    -- Timing
    effective_from DATE NOT NULL DEFAULT CURRENT_DATE,
    effective_to DATE,
    
    notes TEXT,
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    UNIQUE(school_id, academic_year_id, class_id, section_id, room_id)
);

CREATE INDEX idx_room_allocations_school ON room_allocations(school_id);
CREATE INDEX idx_room_allocations_room ON room_allocations(room_id);
CREATE INDEX idx_room_allocations_class ON room_allocations(class_id, section_id);

-- Room Booking/Reservation
CREATE TABLE IF NOT EXISTS room_bookings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES saas_schools(id),
    room_id UUID NOT NULL REFERENCES class_rooms(id),
    
    -- Booking Details
    booking_date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    
    -- Purpose
    purpose VARCHAR(200) NOT NULL,
    description TEXT,
    
    -- Booked By
    booked_by UUID NOT NULL REFERENCES users(id),
    booked_for_type VARCHAR(100), -- meeting, event, exam, etc.
    booked_for_id UUID, -- related record id
    
    -- Status
    status VARCHAR(50) DEFAULT 'approved' CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled', 'completed')),
    approved_by UUID REFERENCES users(id),
    approved_at TIMESTAMP WITH TIME ZONE,
    
    -- Notes
    rejection_reason TEXT,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_room_bookings_school ON room_bookings(school_id);
CREATE INDEX idx_room_bookings_room ON room_bookings(room_id);
CREATE INDEX idx_room_bookings_date ON room_bookings(booking_date);
CREATE INDEX idx_room_bookings_status ON room_bookings(status);

-- Room Maintenance Records
CREATE TABLE IF NOT EXISTS room_maintenance (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES saas_schools(id),
    room_id UUID NOT NULL REFERENCES class_rooms(id),
    
    maintenance_type VARCHAR(100) NOT NULL,
    description TEXT NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE,
    
    status VARCHAR(50) DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'in_progress', 'completed', 'cancelled')),
    
    cost DECIMAL(12,2),
    vendor_name VARCHAR(200),
    vendor_contact VARCHAR(100),
    
    notes TEXT,
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_room_maintenance_school ON room_maintenance(school_id);
CREATE INDEX idx_room_maintenance_room ON room_maintenance(room_id);
