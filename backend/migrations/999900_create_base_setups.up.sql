-- Create base setups table if not exists
CREATE TABLE IF NOT EXISTS base_setups (
    id SERIAL PRIMARY KEY,
    type VARCHAR(50) NOT NULL,
    name VARCHAR(100) NOT NULL,
    code VARCHAR(50) NOT NULL,
    description TEXT,
    is_active BOOLEAN DEFAULT true,
    sort_order INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(type, code)
);

-- Create index if not exists
CREATE INDEX IF NOT EXISTS idx_base_setups_type ON base_setups(type);

-- Insert data only if table is empty
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM base_setups LIMIT 1) THEN
        INSERT INTO base_setups (type, name, code, sort_order) VALUES
        -- Genders
        ('gender', 'Male', 'male', 1),
        ('gender', 'Female', 'female', 2),
        ('gender', 'Other', 'other', 3),
        -- Blood Groups
        ('blood_group', 'A+', 'a_positive', 1),
        ('blood_group', 'A-', 'a_negative', 2),
        ('blood_group', 'B+', 'b_positive', 3),
        ('blood_group', 'B-', 'b_negative', 4),
        ('blood_group', 'AB+', 'ab_positive', 5),
        ('blood_group', 'AB-', 'ab_negative', 6),
        ('blood_group', 'O+', 'o_positive', 7),
        ('blood_group', 'O-', 'o_negative', 8),
        -- Religions
        ('religion', 'Islam', 'islam', 1),
        ('religion', 'Christianity', 'christianity', 2),
        ('religion', 'Hinduism', 'hinduism', 3),
        ('religion', 'Buddhism', 'buddhism', 4),
        ('religion', 'Sikhism', 'sikhism', 5),
        ('religion', 'Judaism', 'judaism', 6),
        ('religion', 'Other', 'other', 7),
        -- Nationalities
        ('nationality', 'Pakistani', 'pakistani', 1),
        ('nationality', 'Indian', 'indian', 2),
        ('nationality', 'Bangladeshi', 'bangladeshi', 3),
        ('nationality', 'American', 'american', 4),
        ('nationality', 'British', 'british', 5),
        ('nationality', 'Canadian', 'canadian', 6),
        ('nationality', 'Afghan', 'afghan', 7),
        ('nationality', 'Other', 'other', 8),
        -- Marital Statuses
        ('marital_status', 'Married', 'married', 1),
        ('marital_status', 'Unmarried', 'unmarried', 2),
        ('marital_status', 'Divorced', 'divorced', 3),
        ('marital_status', 'Widowed', 'widowed', 4),
        -- Contract Types
        ('contract_type', 'Permanent', 'permanent', 1),
        ('contract_type', 'Contract', 'contract', 2),
        ('contract_type', 'Part-time', 'part_time', 3),
        ('contract_type', 'Internship', 'internship', 4);
    END IF;
END $$;
