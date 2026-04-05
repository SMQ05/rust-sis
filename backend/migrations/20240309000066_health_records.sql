-- Health & Medical Records Module Migration
-- Created: 2024-03-09
-- Description: Creates tables for managing student health records, visits, immunizations, screenings, certificates, and medication logs

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- Table: health_records
-- Description: Stores comprehensive health information for students
-- ============================================
CREATE TABLE health_records (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID NOT NULL,
    
    -- Basic Health Info
    blood_group VARCHAR(10),
    height_cm DECIMAL(5,2),
    weight_kg DECIMAL(5,2),
    
    -- Medical Data (JSON arrays for flexibility)
    allergies JSONB DEFAULT '[]'::jsonb,
    chronic_conditions JSONB DEFAULT '[]'::jsonb,
    medications JSONB DEFAULT '[]'::jsonb,
    
    -- Emergency Contact
    emergency_contact_name VARCHAR(255),
    emergency_contact_phone VARCHAR(50),
    
    -- Insurance Information
    insurance_provider VARCHAR(255),
    insurance_policy_number VARCHAR(255),
    
    -- Medical Notes & History
    medical_notes TEXT,
    last_checkup_date DATE,
    
    -- Metadata
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    -- Constraints
    CONSTRAINT fk_health_records_student FOREIGN KEY (student_id) 
        REFERENCES students(id) ON DELETE CASCADE,
    CONSTRAINT chk_height_cm CHECK (height_cm > 0 AND height_cm <= 300),
    CONSTRAINT chk_weight_kg CHECK (weight_kg > 0 AND weight_kg <= 500),
    CONSTRAINT chk_blood_group CHECK (blood_group IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown', NULL))
);

COMMENT ON TABLE health_records IS 'Stores comprehensive health information and medical history for students';
COMMENT ON COLUMN health_records.allergies IS 'JSON array of allergies: [{"allergen": "string", "severity": "mild|moderate|severe", "notes": "string"}]';
COMMENT ON COLUMN health_records.chronic_conditions IS 'JSON array of chronic conditions: [{"condition": "string", "diagnosed_date": "date", "status": "active|managed|resolved"}]';
COMMENT ON COLUMN health_records.medications IS 'JSON array of current medications: [{"name": "string", "dosage": "string", "frequency": "string"}]';

-- ============================================
-- Table: health_visits
-- Description: Records medical visits and consultations
-- ============================================
CREATE TABLE health_visits (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID NOT NULL,
    
    -- Visit Details
    visit_date TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    visit_type VARCHAR(50) NOT NULL DEFAULT 'routine',
    
    -- Clinical Information
    chief_complaint TEXT,
    diagnosis TEXT,
    treatment_given TEXT,
    medications_prescribed JSONB DEFAULT '[]'::jsonb,
    
    -- Referral Information
    referred_to_hospital BOOLEAN DEFAULT FALSE,
    hospital_name VARCHAR(255),
    
    -- Follow-up
    follow_up_required BOOLEAN DEFAULT FALSE,
    follow_up_date DATE,
    
    -- Attendance
    attended_by UUID,
    notes TEXT,
    
    -- Metadata
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    -- Constraints
    CONSTRAINT fk_health_visits_student FOREIGN KEY (student_id) 
        REFERENCES students(id) ON DELETE CASCADE,
    CONSTRAINT fk_health_visits_attended_by FOREIGN KEY (attended_by) 
        REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT chk_visit_type CHECK (visit_type IN ('scheduled', 'emergency', 'routine', 'follow_up')),
    CONSTRAINT chk_follow_up_date CHECK (follow_up_date IS NULL OR follow_up_date >= visit_date::DATE)
);

COMMENT ON TABLE health_visits IS 'Records all medical visits, consultations, and treatments for students';
COMMENT ON COLUMN health_visits.medications_prescribed IS 'JSON array: [{"name": "string", "dosage": "string", "duration": "string", "instructions": "string"}]';

-- ============================================
-- Table: health_immunizations
-- Description: Tracks vaccination records for students
-- ============================================
CREATE TABLE health_immunizations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID NOT NULL,
    
    -- Vaccine Information
    vaccine_name VARCHAR(255) NOT NULL,
    vaccine_type VARCHAR(100),
    
    -- Dose Tracking
    dose_number INTEGER,
    total_doses_required INTEGER,
    
    -- Administration Details
    administered_date DATE NOT NULL,
    administered_by VARCHAR(255),
    batch_number VARCHAR(100),
    expiry_date DATE,
    side_effects TEXT,
    
    -- Next Dose
    next_due_date DATE,
    
    -- Verification
    verified_by UUID,
    
    -- Metadata
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    -- Constraints
    CONSTRAINT fk_health_immunizations_student FOREIGN KEY (student_id) 
        REFERENCES students(id) ON DELETE CASCADE,
    CONSTRAINT fk_health_immunizations_verified_by FOREIGN KEY (verified_by) 
        REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT chk_dose_number CHECK (dose_number IS NULL OR dose_number > 0),
    CONSTRAINT chk_total_doses CHECK (total_doses_required IS NULL OR total_doses_required > 0),
    CONSTRAINT chk_administered_date CHECK (administered_date <= CURRENT_DATE),
    CONSTRAINT chk_expiry_date CHECK (expiry_date IS NULL OR expiry_date >= administered_date),
    CONSTRAINT chk_next_due_date CHECK (next_due_date IS NULL OR next_due_date >= administered_date)
);

COMMENT ON TABLE health_immunizations IS 'Tracks vaccination records and immunization schedules for students';

-- ============================================
-- Table: health_screenings
-- Description: Stores health screening results (vision, hearing, dental, general)
-- ============================================
CREATE TABLE health_screenings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID NOT NULL,
    
    -- Screening Details
    screening_date DATE NOT NULL,
    screening_type VARCHAR(50) NOT NULL,
    
    -- Results and Recommendations
    results JSONB DEFAULT '{}'::jsonb,
    recommendations TEXT,
    
    -- Follow-up
    follow_up_required BOOLEAN DEFAULT FALSE,
    referred_to_specialist BOOLEAN DEFAULT FALSE,
    
    -- Status
    status VARCHAR(50) DEFAULT 'completed',
    
    -- Conducted By
    conducted_by UUID,
    
    -- Metadata
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    -- Constraints
    CONSTRAINT fk_health_screenings_student FOREIGN KEY (student_id) 
        REFERENCES students(id) ON DELETE CASCADE,
    CONSTRAINT fk_health_screenings_conducted_by FOREIGN KEY (conducted_by) 
        REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT chk_screening_type CHECK (screening_type IN ('vision', 'hearing', 'dental', 'general', 'scoliosis', 'nutrition')),
    CONSTRAINT chk_screening_status CHECK (status IN ('pending', 'completed', 'abnormal', 'referred', 'follow_up_required')),
    CONSTRAINT chk_screening_date CHECK (screening_date <= CURRENT_DATE)
);

COMMENT ON TABLE health_screenings IS 'Stores results of health screenings including vision, hearing, dental, and general checkups';
COMMENT ON COLUMN health_screenings.results IS 'JSON object with screening-specific results structure';

-- ============================================
-- Table: health_certificates
-- Description: Manages medical certificates and fitness documents
-- ============================================
CREATE TABLE health_certificates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID NOT NULL,
    
    -- Certificate Details
    certificate_type VARCHAR(50) NOT NULL,
    issued_date DATE NOT NULL,
    valid_from DATE NOT NULL,
    valid_until DATE,
    
    -- Issuer Information
    issuing_doctor VARCHAR(255),
    hospital_clinic_name VARCHAR(255),
    
    -- Document
    certificate_details TEXT,
    document_url TEXT,
    
    -- Status
    is_active BOOLEAN DEFAULT TRUE,
    
    -- Metadata
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    -- Constraints
    CONSTRAINT fk_health_certificates_student FOREIGN KEY (student_id) 
        REFERENCES students(id) ON DELETE CASCADE,
    CONSTRAINT chk_certificate_type CHECK (certificate_type IN ('fitness', 'medical_leave', 'vaccination', 'disability', 'allergy_alert', 'chronic_condition')),
    CONSTRAINT chk_valid_dates CHECK (valid_from <= valid_until OR valid_until IS NULL),
    CONSTRAINT chk_issued_date CHECK (issued_date <= CURRENT_DATE)
);

COMMENT ON TABLE health_certificates IS 'Stores medical certificates, fitness certificates, and other health-related documents';

-- ============================================
-- Table: health_medication_logs
-- Description: Tracks medication administration logs
-- ============================================
CREATE TABLE health_medication_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID NOT NULL,
    
    -- Medication Details
    medication_name VARCHAR(255) NOT NULL,
    dosage VARCHAR(100),
    frequency VARCHAR(100),
    
    -- Prescription
    prescribed_by VARCHAR(255),
    prescribed_date DATE,
    
    -- Schedule
    start_date DATE,
    end_date DATE,
    
    -- Administration
    administration_time TIMESTAMP WITH TIME ZONE,
    administered_by UUID,
    notes TEXT,
    
    -- Metadata
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    -- Constraints
    CONSTRAINT fk_health_medication_logs_student FOREIGN KEY (student_id) 
        REFERENCES students(id) ON DELETE CASCADE,
    CONSTRAINT fk_health_medication_logs_administered_by FOREIGN KEY (administered_by) 
        REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT chk_date_range CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date),
    CONSTRAINT chk_prescribed_date CHECK (prescribed_date IS NULL OR prescribed_date <= CURRENT_DATE)
);

COMMENT ON TABLE health_medication_logs IS 'Tracks medication administration and prescription details for students';

-- ============================================
-- Indexes for Performance Optimization
-- ============================================

-- health_records indexes
CREATE INDEX idx_health_records_student_id ON health_records(student_id);
CREATE INDEX idx_health_records_blood_group ON health_records(blood_group);
CREATE INDEX idx_health_records_last_checkup ON health_records(last_checkup_date);

-- health_visits indexes
CREATE INDEX idx_health_visits_student_id ON health_visits(student_id);
CREATE INDEX idx_health_visits_visit_date ON health_visits(visit_date);
CREATE INDEX idx_health_visits_visit_type ON health_visits(visit_type);
CREATE INDEX idx_health_visits_follow_up_date ON health_visits(follow_up_date) WHERE follow_up_required = TRUE;

-- health_immunizations indexes
CREATE INDEX idx_health_immunizations_student_id ON health_immunizations(student_id);
CREATE INDEX idx_health_immunizations_vaccine_name ON health_immunizations(vaccine_name);
CREATE INDEX idx_health_immunizations_administered_date ON health_immunizations(administered_date);
CREATE INDEX idx_health_immunizations_next_due_date ON health_immunizations(next_due_date);
CREATE INDEX idx_health_immunizations_batch_number ON health_immunizations(batch_number);

-- health_screenings indexes
CREATE INDEX idx_health_screenings_student_id ON health_screenings(student_id);
CREATE INDEX idx_health_screenings_screening_date ON health_screenings(screening_date);
CREATE INDEX idx_health_screenings_screening_type ON health_screenings(screening_type);
CREATE INDEX idx_health_screenings_status ON health_screenings(status);

-- health_certificates indexes
CREATE INDEX idx_health_certificates_student_id ON health_certificates(student_id);
CREATE INDEX idx_health_certificates_certificate_type ON health_certificates(certificate_type);
CREATE INDEX idx_health_certificates_valid_until ON health_certificates(valid_until);
CREATE INDEX idx_health_certificates_is_active ON health_certificates(is_active) WHERE is_active = TRUE;

-- health_medication_logs indexes
CREATE INDEX idx_health_medication_logs_student_id ON health_medication_logs(student_id);
CREATE INDEX idx_health_medication_logs_medication_name ON health_medication_logs(medication_name);
CREATE INDEX idx_health_medication_logs_administration_time ON health_medication_logs(administration_time);
CREATE INDEX idx_health_medication_logs_date_range ON health_medication_logs(start_date, end_date);

-- ============================================
-- Triggers for updated_at
-- ============================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply trigger to all health tables
CREATE TRIGGER update_health_records_updated_at
    BEFORE UPDATE ON health_records
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_health_visits_updated_at
    BEFORE UPDATE ON health_visits
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_health_immunizations_updated_at
    BEFORE UPDATE ON health_immunizations
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_health_screenings_updated_at
    BEFORE UPDATE ON health_screenings
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_health_certificates_updated_at
    BEFORE UPDATE ON health_certificates
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_health_medication_logs_updated_at
    BEFORE UPDATE ON health_medication_logs
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- Additional Constraints and Validation Triggers
-- ============================================

-- Ensure only one active health record per student
CREATE UNIQUE INDEX idx_health_records_student_unique ON health_records(student_id);

-- Validate JSON structure for allergies
CREATE OR REPLACE FUNCTION validate_allergies_json()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.allergies IS NOT NULL AND jsonb_typeof(NEW.allergies) != 'array' THEN
        RAISE EXCEPTION 'allergies must be a JSON array';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_validate_allergies_json
    BEFORE INSERT OR UPDATE ON health_records
    FOR EACH ROW
    EXECUTE FUNCTION validate_allergies_json();

-- ============================================
-- Views for Common Queries
-- ============================================

-- View: Student Health Summary
CREATE VIEW v_student_health_summary AS
SELECT 
    s.id AS student_id,
    s.admission_number,
    s.first_name || ' ' || s.last_name AS student_name,
    hr.blood_group,
    hr.height_cm,
    hr.weight_kg,
    hr.allergies,
    hr.chronic_conditions,
    hr.emergency_contact_name,
    hr.emergency_contact_phone,
    hr.last_checkup_date,
    hr.insurance_provider,
    (SELECT COUNT(*) FROM health_visits hv WHERE hv.student_id = s.id) AS total_visits,
    (SELECT COUNT(*) FROM health_immunizations hi WHERE hi.student_id = s.id) AS total_immunizations,
    (SELECT MAX(visit_date) FROM health_visits hv WHERE hv.student_id = s.id) AS last_visit_date
FROM students s
LEFT JOIN health_records hr ON s.id = hr.student_id;

COMMENT ON VIEW v_student_health_summary IS 'Comprehensive health summary for each student';

-- View: Upcoming Immunizations
CREATE VIEW v_upcoming_immunizations AS
SELECT 
    hi.*,
    s.admission_number,
    s.first_name || ' ' || s.last_name AS student_name
FROM health_immunizations hi
JOIN students s ON hi.student_id = s.id
WHERE hi.next_due_date IS NOT NULL 
    AND hi.next_due_date <= CURRENT_DATE + INTERVAL '30 days'
ORDER BY hi.next_due_date;

COMMENT ON VIEW v_upcoming_immunizations IS 'Immunizations due within the next 30 days';

-- View: Expiring Certificates
CREATE VIEW v_expiring_certificates AS
SELECT 
    hc.*,
    s.admission_number,
    s.first_name || ' ' || s.last_name AS student_name
FROM health_certificates hc
JOIN students s ON hc.student_id = s.id
WHERE hc.is_active = TRUE 
    AND hc.valid_until IS NOT NULL
    AND hc.valid_until <= CURRENT_DATE + INTERVAL '30 days'
ORDER BY hc.valid_until;

COMMENT ON VIEW v_expiring_certificates IS 'Health certificates expiring within the next 30 days';
