-- Base Setup / Configuration Tables
-- Standard reference data for the school

-- Blood Groups
CREATE TABLE IF NOT EXISTS blood_groups (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES saas_schools(id),
    blood_group VARCHAR(10) NOT NULL, -- A+, B+, O+, AB+, etc.
    description TEXT,
    is_active BOOLEAN DEFAULT true,
    display_order INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX idx_blood_groups_school ON blood_groups(school_id, blood_group);

-- Religions
CREATE TABLE IF NOT EXISTS religions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES saas_schools(id),
    religion_name VARCHAR(100) NOT NULL,
    description TEXT,
    is_active BOOLEAN DEFAULT true,
    display_order INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX idx_religions_school ON religions(school_id, religion_name);

-- Castes
CREATE TABLE IF NOT EXISTS castes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES saas_schools(id),
    caste_name VARCHAR(100) NOT NULL,
    category VARCHAR(50), -- general, sc, st, obc, etc.
    description TEXT,
    is_active BOOLEAN DEFAULT true,
    display_order INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX idx_castes_school ON castes(school_id, caste_name);

-- Student Categories (General, OBC, SC, ST, etc.)
CREATE TABLE IF NOT EXISTS student_categories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES saas_schools(id),
    category_name VARCHAR(100) NOT NULL,
    category_code VARCHAR(20),
    description TEXT,
    is_active BOOLEAN DEFAULT true,
    display_order INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX idx_student_categories_school ON student_categories(school_id, category_name);

-- Custom Fields (Dynamic fields for students, staff, etc.)
CREATE TABLE IF NOT EXISTS custom_fields (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES saas_schools(id),
    
    -- Field Definition
    field_name VARCHAR(100) NOT NULL,
    field_label VARCHAR(200) NOT NULL,
    field_type VARCHAR(50) NOT NULL CHECK (field_type IN ('text', 'textarea', 'number', 'date', 'select', 'checkbox', 'radio', 'file', 'url')),
    
    -- For select/radio/checkbox types
    field_options JSONB, -- ["Option 1", "Option 2", "Option 3"]
    
    -- Applies To
    applies_to VARCHAR(50) NOT NULL CHECK (applies_to IN ('student', 'staff', 'guardian', 'admission_query')),
    
    -- Validation
    is_required BOOLEAN DEFAULT false,
    validation_rules JSONB, -- {"min_length": 5, "max_length": 100, "pattern": "..."}
    
    -- Display
    display_order INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_custom_fields_school ON custom_fields(school_id);
CREATE INDEX idx_custom_fields_applies_to ON custom_fields(applies_to);

-- Custom Field Values
CREATE TABLE IF NOT EXISTS custom_field_values (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES saas_schools(id),
    custom_field_id UUID NOT NULL REFERENCES custom_fields(id),
    
    -- Reference to the record
    record_type VARCHAR(50) NOT NULL, -- student, staff, guardian, etc.
    record_id UUID NOT NULL,
    
    -- Value
    field_value TEXT,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    UNIQUE(school_id, custom_field_id, record_type, record_id)
);

CREATE INDEX idx_custom_field_values_field ON custom_field_values(custom_field_id);
CREATE INDEX idx_custom_field_values_record ON custom_field_values(record_type, record_id);

-- School Session/Shift Management
CREATE TABLE IF NOT EXISTS school_shifts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES saas_schools(id),
    
    shift_name VARCHAR(100) NOT NULL, -- Morning Shift, Afternoon Shift, etc.
    shift_code VARCHAR(20),
    
    -- Timing
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    
    -- Grace Period
    grace_time INTEGER DEFAULT 15, -- minutes
    
    -- Classes in this shift
    applicable_class_ids UUID[], -- array of class_ids
    
    description TEXT,
    is_active BOOLEAN DEFAULT true,
    
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX idx_school_shifts_school ON school_shifts(school_id, shift_name);

-- Shift-wise Attendance
CREATE TABLE IF NOT EXISTS shift_attendance (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES saas_schools(id),
    academic_year_id UUID NOT NULL REFERENCES academic_years(id),
    shift_id UUID NOT NULL REFERENCES school_shifts(id),
    
    -- Student
    student_id UUID NOT NULL REFERENCES students(id),
    
    -- Date
    attendance_date DATE NOT NULL,
    
    -- Status
    status VARCHAR(20) NOT NULL CHECK (status IN ('present', 'absent', 'late', 'half_day', 'excused')),
    
    -- Time
    check_in_time TIME,
    check_out_time TIME,
    
    -- Late/Early calculation
    is_late BOOLEAN DEFAULT false,
    late_minutes INTEGER DEFAULT 0,
    is_early_leave BOOLEAN DEFAULT false,
    early_minutes INTEGER DEFAULT 0,
    
    remarks TEXT,
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    UNIQUE(school_id, academic_year_id, shift_id, student_id, attendance_date)
);

CREATE INDEX idx_shift_attendance_school ON shift_attendance(school_id);
CREATE INDEX idx_shift_attendance_shift ON shift_attendance(shift_id);
CREATE INDEX idx_shift_attendance_student ON shift_attendance(student_id);
CREATE INDEX idx_shift_attendance_date ON shift_attendance(attendance_date);
