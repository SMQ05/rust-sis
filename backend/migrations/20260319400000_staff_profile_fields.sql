-- Add missing staff profile fields: employment_type and emergency_contact
ALTER TABLE staff ADD COLUMN IF NOT EXISTS employment_type VARCHAR(50) DEFAULT 'full_time' 
    CHECK (employment_type IN ('full_time', 'part_time', 'contract', 'intern', 'volunteer'));
ALTER TABLE staff ADD COLUMN IF NOT EXISTS emergency_contact_name VARCHAR(255);
ALTER TABLE staff ADD COLUMN IF NOT EXISTS emergency_contact_phone VARCHAR(50);
ALTER TABLE staff ADD COLUMN IF NOT EXISTS emergency_contact_relationship VARCHAR(100);
