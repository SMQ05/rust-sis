-- Front Office Management Module Migration
-- Created: 2024-03-09

-- ============================================
-- Table: front_office_enquiries
-- Stores all enquiries received by the front office
-- ============================================
CREATE TABLE front_office_enquiries (
    id BIGSERIAL PRIMARY KEY,
    enquiry_number VARCHAR(50) UNIQUE NOT NULL,
    enquiry_date DATE NOT NULL DEFAULT CURRENT_DATE,
    source VARCHAR(20) NOT NULL CHECK (source IN ('walk_in', 'phone', 'email', 'website', 'referral')),
    student_name VARCHAR(255) NOT NULL,
    parent_name VARCHAR(255),
    contact_number VARCHAR(50),
    email VARCHAR(255),
    address TEXT,
    interested_class_id BIGINT,
    interested_academic_year_id BIGINT,
    previous_school VARCHAR(255),
    enquiry_details TEXT,
    follow_up_date DATE,
    assigned_to BIGINT,
    status VARCHAR(20) NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'in_progress', 'converted', 'lost')),
    converted_to_student_id BIGINT,
    remarks TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

COMMENT ON TABLE front_office_enquiries IS 'Stores all enquiries received by the front office for admission and other purposes';
COMMENT ON COLUMN front_office_enquiries.enquiry_number IS 'Auto-generated unique enquiry number';
COMMENT ON COLUMN front_office_enquiries.source IS 'Source of enquiry: walk_in, phone, email, website, referral';
COMMENT ON COLUMN front_office_enquiries.status IS 'Status: new, in_progress, converted, lost';

-- Indexes for front_office_enquiries
CREATE INDEX idx_front_office_enquiries_enquiry_number ON front_office_enquiries(enquiry_number);
CREATE INDEX idx_front_office_enquiries_enquiry_date ON front_office_enquiries(enquiry_date);
CREATE INDEX idx_front_office_enquiries_source ON front_office_enquiries(source);
CREATE INDEX idx_front_office_enquiries_status ON front_office_enquiries(status);
CREATE INDEX idx_front_office_enquiries_assigned_to ON front_office_enquiries(assigned_to);
CREATE INDEX idx_front_office_enquiries_follow_up_date ON front_office_enquiries(follow_up_date);
CREATE INDEX idx_front_office_enquiries_interested_class_id ON front_office_enquiries(interested_class_id);
CREATE INDEX idx_front_office_enquiries_interested_academic_year_id ON front_office_enquiries(interested_academic_year_id);
CREATE INDEX idx_front_office_enquiries_converted_to_student_id ON front_office_enquiries(converted_to_student_id);

-- ============================================
-- Table: front_office_complaints
-- Stores all complaints received by the front office
-- ============================================
CREATE TABLE front_office_complaints (
    id BIGSERIAL PRIMARY KEY,
    complaint_number VARCHAR(50) UNIQUE NOT NULL,
    complaint_date DATE NOT NULL DEFAULT CURRENT_DATE,
    complainant_type VARCHAR(20) NOT NULL CHECK (complainant_type IN ('parent', 'student', 'staff', 'visitor')),
    complainant_name VARCHAR(255) NOT NULL,
    contact_number VARCHAR(50),
    email VARCHAR(255),
    category VARCHAR(20) NOT NULL CHECK (category IN ('academic', 'facilities', 'transport', 'behavior', 'other')),
    description TEXT NOT NULL,
    priority VARCHAR(10) NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'critical')),
    assigned_to BIGINT,
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'resolved', 'escalated')),
    resolution TEXT,
    resolved_at TIMESTAMP WITH TIME ZONE,
    created_by BIGINT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

COMMENT ON TABLE front_office_complaints IS 'Stores all complaints and grievances received by the front office';
COMMENT ON COLUMN front_office_complaints.complaint_number IS 'Auto-generated unique complaint number';
COMMENT ON COLUMN front_office_complaints.complainant_type IS 'Type of complainant: parent, student, staff, visitor';
COMMENT ON COLUMN front_office_complaints.category IS 'Category: academic, facilities, transport, behavior, other';
COMMENT ON COLUMN front_office_complaints.priority IS 'Priority level: low, medium, high, critical';
COMMENT ON COLUMN front_office_complaints.status IS 'Status: pending, in_progress, resolved, escalated';

-- Indexes for front_office_complaints
CREATE INDEX idx_front_office_complaints_complaint_number ON front_office_complaints(complaint_number);
CREATE INDEX idx_front_office_complaints_complaint_date ON front_office_complaints(complaint_date);
CREATE INDEX idx_front_office_complaints_complainant_type ON front_office_complaints(complainant_type);
CREATE INDEX idx_front_office_complaints_category ON front_office_complaints(category);
CREATE INDEX idx_front_office_complaints_priority ON front_office_complaints(priority);
CREATE INDEX idx_front_office_complaints_status ON front_office_complaints(status);
CREATE INDEX idx_front_office_complaints_assigned_to ON front_office_complaints(assigned_to);
CREATE INDEX idx_front_office_complaints_created_by ON front_office_complaints(created_by);
CREATE INDEX idx_front_office_complaints_resolved_at ON front_office_complaints(resolved_at);

-- ============================================
-- Table: front_office_visitor_passes
-- Stores visitor pass records for gate entry/exit
-- ============================================
CREATE TABLE front_office_visitor_passes (
    id BIGSERIAL PRIMARY KEY,
    pass_number VARCHAR(50) UNIQUE NOT NULL,
    visitor_name VARCHAR(255) NOT NULL,
    visitor_type VARCHAR(20) NOT NULL CHECK (visitor_type IN ('parent', 'guardian', 'vendor', 'other')),
    contact_number VARCHAR(50),
    id_proof_type VARCHAR(50),
    id_proof_number VARCHAR(100),
    whom_to_meet VARCHAR(255),
    purpose TEXT NOT NULL,
    entry_time TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    exit_time TIMESTAMP WITH TIME ZONE,
    vehicle_number VARCHAR(50),
    belongings TEXT,
    photo_url VARCHAR(500),
    issued_by BIGINT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

COMMENT ON TABLE front_office_visitor_passes IS 'Stores visitor pass records for gate entry and exit management';
COMMENT ON COLUMN front_office_visitor_passes.pass_number IS 'Auto-generated unique visitor pass number';
COMMENT ON COLUMN front_office_visitor_passes.visitor_type IS 'Type of visitor: parent, guardian, vendor, other';
COMMENT ON COLUMN front_office_visitor_passes.id_proof_type IS 'Type of ID proof provided (Aadhar, Driving License, Passport, etc.)';
COMMENT ON COLUMN front_office_visitor_passes.exit_time IS 'Exit time - NULL means visitor is still inside';

-- Indexes for front_office_visitor_passes
CREATE INDEX idx_front_office_visitor_passes_pass_number ON front_office_visitor_passes(pass_number);
CREATE INDEX idx_front_office_visitor_passes_visitor_name ON front_office_visitor_passes(visitor_name);
CREATE INDEX idx_front_office_visitor_passes_visitor_type ON front_office_visitor_passes(visitor_type);
CREATE INDEX idx_front_office_visitor_passes_entry_time ON front_office_visitor_passes(entry_time);
CREATE INDEX idx_front_office_visitor_passes_exit_time ON front_office_visitor_passes(exit_time);
CREATE INDEX idx_front_office_visitor_passes_issued_by ON front_office_visitor_passes(issued_by);
CREATE INDEX idx_front_office_visitor_passes_id_proof_number ON front_office_visitor_passes(id_proof_number);

-- Partial index for visitors who haven't exited yet
CREATE INDEX idx_front_office_visitor_passes_active ON front_office_visitor_passes(exit_time) WHERE exit_time IS NULL;

-- ============================================
-- Table: front_office_calls
-- Stores incoming and outgoing call records
-- ============================================
CREATE TABLE front_office_calls (
    id BIGSERIAL PRIMARY KEY,
    call_date DATE NOT NULL DEFAULT CURRENT_DATE,
    call_type VARCHAR(10) NOT NULL CHECK (call_type IN ('incoming', 'outgoing')),
    caller_name VARCHAR(255),
    caller_number VARCHAR(50),
    related_to VARCHAR(20) NOT NULL CHECK (related_to IN ('enquiry', 'complaint', 'student', 'staff', 'other')),
    related_id BIGINT,
    subject VARCHAR(255),
    notes TEXT,
    follow_up_required BOOLEAN DEFAULT FALSE,
    follow_up_date DATE,
    handled_by BIGINT,
    duration_minutes INTEGER CHECK (duration_minutes >= 0),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

COMMENT ON TABLE front_office_calls IS 'Stores incoming and outgoing call records for the front office';
COMMENT ON COLUMN front_office_calls.call_type IS 'Type of call: incoming or outgoing';
COMMENT ON COLUMN front_office_calls.related_to IS 'What the call is related to: enquiry, complaint, student, staff, other';
COMMENT ON COLUMN front_office_calls.related_id IS 'ID of the related record (enquiry_id, complaint_id, etc.)';
COMMENT ON COLUMN front_office_calls.follow_up_required IS 'Whether follow-up action is required';

-- Indexes for front_office_calls
CREATE INDEX idx_front_office_calls_call_date ON front_office_calls(call_date);
CREATE INDEX idx_front_office_calls_call_type ON front_office_calls(call_type);
CREATE INDEX idx_front_office_calls_related_to ON front_office_calls(related_to);
CREATE INDEX idx_front_office_calls_related_id ON front_office_calls(related_id);
CREATE INDEX idx_front_office_calls_handled_by ON front_office_calls(handled_by);
CREATE INDEX idx_front_office_calls_follow_up_date ON front_office_calls(follow_up_date);
CREATE INDEX idx_front_office_calls_caller_number ON front_office_calls(caller_number);
CREATE INDEX idx_front_office_calls_follow_up_required ON front_office_calls(follow_up_required) WHERE follow_up_required = TRUE;

-- ============================================
-- Table: front_office_postal_records
-- Stores incoming and outgoing postal/dispatch records
-- ============================================
CREATE TABLE front_office_postal_records (
    id BIGSERIAL PRIMARY KEY,
    record_type VARCHAR(10) NOT NULL CHECK (record_type IN ('incoming', 'outgoing')),
    record_date DATE NOT NULL DEFAULT CURRENT_DATE,
    sender_name VARCHAR(255) NOT NULL,
    recipient_name VARCHAR(255) NOT NULL,
    subject VARCHAR(500),
    reference_number VARCHAR(100),
    dispatch_mode VARCHAR(50),
    tracking_number VARCHAR(100),
    contents_description TEXT,
    handled_by BIGINT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

COMMENT ON TABLE front_office_postal_records IS 'Stores incoming and outgoing postal records including letters, couriers, and parcels';
COMMENT ON COLUMN front_office_postal_records.record_type IS 'Type of record: incoming or outgoing';
COMMENT ON COLUMN front_office_postal_records.dispatch_mode IS 'Mode of dispatch: courier, registered post, speed post, hand delivery, etc.';
COMMENT ON COLUMN front_office_postal_records.handled_by IS 'Staff member who received or dispatched the item';

-- Indexes for front_office_postal_records
CREATE INDEX idx_front_office_postal_records_record_type ON front_office_postal_records(record_type);
CREATE INDEX idx_front_office_postal_records_record_date ON front_office_postal_records(record_date);
CREATE INDEX idx_front_office_postal_records_sender_name ON front_office_postal_records(sender_name);
CREATE INDEX idx_front_office_postal_records_recipient_name ON front_office_postal_records(recipient_name);
CREATE INDEX idx_front_office_postal_records_reference_number ON front_office_postal_records(reference_number);
CREATE INDEX idx_front_office_postal_records_tracking_number ON front_office_postal_records(tracking_number);
CREATE INDEX idx_front_office_postal_records_handled_by ON front_office_postal_records(handled_by);

-- ============================================
-- Table: front_office_settings
-- Stores configuration settings for the front office module
-- ============================================
CREATE TABLE front_office_settings (
    id BIGSERIAL PRIMARY KEY,
    enquiry_auto_number BOOLEAN DEFAULT TRUE,
    enquiry_number_prefix VARCHAR(10) DEFAULT 'ENQ',
    enquiry_number_start INTEGER DEFAULT 1000,
    visitor_pass_prefix VARCHAR(10) DEFAULT 'VP',
    visitor_pass_start INTEGER DEFAULT 1000,
    complaint_auto_number BOOLEAN DEFAULT TRUE,
    complaint_number_prefix VARCHAR(10) DEFAULT 'CMP',
    complaint_number_start INTEGER DEFAULT 1000,
    default_follow_up_days INTEGER DEFAULT 3 CHECK (default_follow_up_days > 0),
    default_enquiry_status VARCHAR(20) DEFAULT 'new',
    default_complaint_priority VARCHAR(10) DEFAULT 'medium',
    organization_name VARCHAR(255),
    organization_address TEXT,
    organization_contact VARCHAR(100),
    organization_email VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

COMMENT ON TABLE front_office_settings IS 'Configuration settings for the front office management module';
COMMENT ON COLUMN front_office_settings.enquiry_auto_number IS 'Whether to auto-generate enquiry numbers';
COMMENT ON COLUMN front_office_settings.visitor_pass_prefix IS 'Prefix for visitor pass numbers';
COMMENT ON COLUMN front_office_settings.complaint_auto_number IS 'Whether to auto-generate complaint numbers';
COMMENT ON COLUMN front_office_settings.default_follow_up_days IS 'Default number of days for follow-up reminders';

-- ============================================
-- Foreign Key Constraints
-- ============================================

-- front_office_enquiries foreign keys
-- Note: Uncomment and modify based on actual table names in your database
-- ALTER TABLE front_office_enquiries
--     ADD CONSTRAINT fk_enquiries_class FOREIGN KEY (interested_class_id) REFERENCES classes(id) ON DELETE SET NULL,
--     ADD CONSTRAINT fk_enquiries_academic_year FOREIGN KEY (interested_academic_year_id) REFERENCES academic_years(id) ON DELETE SET NULL,
--     ADD CONSTRAINT fk_enquiries_assigned_to FOREIGN KEY (assigned_to) REFERENCES users(id) ON DELETE SET NULL,
--     ADD CONSTRAINT fk_enquiries_converted_student FOREIGN KEY (converted_to_student_id) REFERENCES students(id) ON DELETE SET NULL;

-- front_office_complaints foreign keys
-- ALTER TABLE front_office_complaints
--     ADD CONSTRAINT fk_complaints_assigned_to FOREIGN KEY (assigned_to) REFERENCES users(id) ON DELETE SET NULL,
--     ADD CONSTRAINT fk_complaints_created_by FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL;

-- front_office_visitor_passes foreign keys
-- ALTER TABLE front_office_visitor_passes
--     ADD CONSTRAINT fk_visitor_passes_issued_by FOREIGN KEY (issued_by) REFERENCES users(id) ON DELETE SET NULL;

-- front_office_calls foreign keys
-- ALTER TABLE front_office_calls
--     ADD CONSTRAINT fk_calls_handled_by FOREIGN KEY (handled_by) REFERENCES users(id) ON DELETE SET NULL;

-- front_office_postal_records foreign keys
-- ALTER TABLE front_office_postal_records
--     ADD CONSTRAINT fk_postal_handled_by FOREIGN KEY (handled_by) REFERENCES users(id) ON DELETE SET NULL;

-- ============================================
-- Triggers for updated_at
-- ============================================

-- Create or replace the update_updated_at_column function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create triggers for each table
CREATE TRIGGER trigger_front_office_enquiries_updated_at
    BEFORE UPDATE ON front_office_enquiries
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_front_office_complaints_updated_at
    BEFORE UPDATE ON front_office_complaints
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_front_office_visitor_passes_updated_at
    BEFORE UPDATE ON front_office_visitor_passes
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_front_office_calls_updated_at
    BEFORE UPDATE ON front_office_calls
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_front_office_postal_records_updated_at
    BEFORE UPDATE ON front_office_postal_records
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_front_office_settings_updated_at
    BEFORE UPDATE ON front_office_settings
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- Default Settings Record
-- ============================================
INSERT INTO front_office_settings (
    enquiry_auto_number,
    enquiry_number_prefix,
    enquiry_number_start,
    visitor_pass_prefix,
    visitor_pass_start,
    complaint_auto_number,
    complaint_number_prefix,
    complaint_number_start,
    default_follow_up_days,
    default_enquiry_status,
    default_complaint_priority
) VALUES (
    TRUE,
    'ENQ',
    1000,
    'VP',
    1000,
    TRUE,
    'CMP',
    1000,
    3,
    'new',
    'medium'
);

-- ============================================
-- Additional Constraints and Comments
-- ============================================

-- Add check constraint for enquiry_date not in future
ALTER TABLE front_office_enquiries
    ADD CONSTRAINT chk_enquiry_date_not_future CHECK (enquiry_date <= CURRENT_DATE);

-- Add check constraint for complaint_date not in future
ALTER TABLE front_office_complaints
    ADD CONSTRAINT chk_complaint_date_not_future CHECK (complaint_date <= CURRENT_DATE);

-- Add check constraint for call_date not in future
ALTER TABLE front_office_calls
    ADD CONSTRAINT chk_call_date_not_future CHECK (call_date <= CURRENT_DATE);

-- Add check constraint for postal record_date not in future
ALTER TABLE front_office_postal_records
    ADD CONSTRAINT chk_postal_date_not_future CHECK (record_date <= CURRENT_DATE);

-- Add check constraint for exit_time after entry_time
ALTER TABLE front_office_visitor_passes
    ADD CONSTRAINT chk_exit_after_entry CHECK (exit_time IS NULL OR exit_time >= entry_time);

-- Add check constraint for resolved_at after complaint_date
ALTER TABLE front_office_complaints
    ADD CONSTRAINT chk_resolved_after_complaint CHECK (resolved_at IS NULL OR resolved_at >= complaint_date::timestamp WITH TIME ZONE);

-- Add check constraint for follow_up_date not in past for new records
-- Note: This is a business rule that might need to be handled at application level
-- ALTER TABLE front_office_enquiries
--     ADD CONSTRAINT chk_follow_up_not_past CHECK (follow_up_date IS NULL OR follow_up_date >= CURRENT_DATE);

-- ============================================
-- Views for Common Queries
-- ============================================

-- View for pending follow-ups
CREATE VIEW front_office_pending_followups AS
SELECT 
    e.id,
    e.enquiry_number,
    e.student_name,
    e.contact_number,
    e.follow_up_date,
    e.status,
    'enquiry' as type
FROM front_office_enquiries e
WHERE e.follow_up_date <= CURRENT_DATE 
    AND e.follow_up_date IS NOT NULL
    AND e.status NOT IN ('converted', 'lost')
UNION ALL
SELECT 
    c.id,
    NULL as enquiry_number,
    c.caller_name as student_name,
    c.caller_number as contact_number,
    c.follow_up_date,
    NULL as status,
    'call' as type
FROM front_office_calls c
WHERE c.follow_up_required = TRUE 
    AND c.follow_up_date <= CURRENT_DATE
    AND c.follow_up_date IS NOT NULL;

-- View for active visitors (currently inside)
CREATE VIEW front_office_active_visitors AS
SELECT 
    id,
    pass_number,
    visitor_name,
    visitor_type,
    contact_number,
    whom_to_meet,
    purpose,
    entry_time,
    vehicle_number,
    photo_url
FROM front_office_visitor_passes
WHERE exit_time IS NULL;

-- View for complaint summary by status
CREATE VIEW front_office_complaint_summary AS
SELECT 
    status,
    priority,
    category,
    COUNT(*) as count,
    MIN(complaint_date) as oldest_date
FROM front_office_complaints
GROUP BY status, priority, category;

-- ============================================
-- Sequence for Auto-Numbering (Optional)
-- ============================================

-- Sequences for auto-generating numbers if needed at database level
CREATE SEQUENCE IF NOT EXISTS seq_enquiry_number START 1000;
CREATE SEQUENCE IF NOT EXISTS seq_complaint_number START 1000;
CREATE SEQUENCE IF NOT EXISTS seq_visitor_pass_number START 1000;

-- Function to generate enquiry number
CREATE OR REPLACE FUNCTION generate_enquiry_number()
RETURNS TRIGGER AS $$
DECLARE
    prefix VARCHAR(10);
    next_num INTEGER;
BEGIN
    SELECT enquiry_number_prefix INTO prefix FROM front_office_settings LIMIT 1;
    SELECT nextval('seq_enquiry_number') INTO next_num;
    NEW.enquiry_number := prefix || '-' || TO_CHAR(CURRENT_DATE, 'YYYY') || '-' || LPAD(next_num::text, 6, '0');
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Function to generate complaint number
CREATE OR REPLACE FUNCTION generate_complaint_number()
RETURNS TRIGGER AS $$
DECLARE
    prefix VARCHAR(10);
    next_num INTEGER;
BEGIN
    SELECT complaint_number_prefix INTO prefix FROM front_office_settings LIMIT 1;
    SELECT nextval('seq_complaint_number') INTO next_num;
    NEW.complaint_number := prefix || '-' || TO_CHAR(CURRENT_DATE, 'YYYY') || '-' || LPAD(next_num::text, 6, '0');
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Function to generate visitor pass number
CREATE OR REPLACE FUNCTION generate_visitor_pass_number()
RETURNS TRIGGER AS $$
DECLARE
    prefix VARCHAR(10);
    next_num INTEGER;
BEGIN
    SELECT visitor_pass_prefix INTO prefix FROM front_office_settings LIMIT 1;
    SELECT nextval('seq_visitor_pass_number') INTO next_num;
    NEW.pass_number := prefix || '-' || TO_CHAR(CURRENT_DATE, 'YYYYMMDD') || '-' || LPAD(next_num::text, 4, '0');
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers for auto-numbering (uncomment if you want database-level auto-numbering)
-- CREATE TRIGGER trigger_generate_enquiry_number
--     BEFORE INSERT ON front_office_enquiries
--     FOR EACH ROW
--     WHEN (NEW.enquiry_number IS NULL)
--     EXECUTE FUNCTION generate_enquiry_number();

-- CREATE TRIGGER trigger_generate_complaint_number
--     BEFORE INSERT ON front_office_complaints
--     FOR EACH ROW
--     WHEN (NEW.complaint_number IS NULL)
--     EXECUTE FUNCTION generate_complaint_number();

-- CREATE TRIGGER trigger_generate_visitor_pass_number
--     BEFORE INSERT ON front_office_visitor_passes
--     FOR EACH ROW
--     WHEN (NEW.pass_number IS NULL)
--     EXECUTE FUNCTION generate_visitor_pass_number();
