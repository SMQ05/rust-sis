-- Fee Management Module
-- Complete fee collection system for schools

-- Fee Groups (Tuition, Transport, Hostel, Library, etc.)
CREATE TABLE IF NOT EXISTS fee_groups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    name VARCHAR(100) NOT NULL,
    code VARCHAR(20) NOT NULL,
    description TEXT,
    
    -- Display order
    display_order INTEGER DEFAULT 0,
    
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, code)
);

-- Fee Types (One-time, recurring, installment-based)
CREATE TABLE IF NOT EXISTS fee_types (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    fee_group_id UUID REFERENCES fee_groups(id) ON DELETE SET NULL,
    
    name VARCHAR(100) NOT NULL,
    code VARCHAR(20) NOT NULL,
    description TEXT,
    
    -- Fee calculation type
    fee_type VARCHAR(20) NOT NULL CHECK (fee_type IN ('fixed', 'variable', 'percentage')),
    
    -- Amount (for fixed type)
    amount DECIMAL(10,2) DEFAULT 0.00,
    
    -- For percentage-based fees
    percentage_of VARCHAR(50), -- e.g., 'tuition_fee'
    percentage_value DECIMAL(5,2),
    
    -- Recurrence
    recurrence VARCHAR(20) CHECK (recurrence IN ('one_time', 'monthly', 'quarterly', 'half_yearly', 'yearly')),
    
    -- Due day of month (for recurring fees)
    due_day INTEGER CHECK (due_day >= 1 AND due_day <= 31),
    
    -- Is this a mandatory fee?
    is_mandatory BOOLEAN DEFAULT true,
    
    -- Applicable to
    applicable_to VARCHAR(20) CHECK (applicable_to IN ('all', 'new_admission', 'existing', 'transfer')),
    
    display_order INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, code)
);

-- Fee Master - Assign fees to classes/sections
CREATE TABLE IF NOT EXISTS fee_master (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    fee_type_id UUID NOT NULL REFERENCES fee_types(id) ON DELETE CASCADE,
    academic_year_id UUID REFERENCES academic_years(id) ON DELETE CASCADE,
    
    -- Applicable classes/sections (NULL = all)
    class_id UUID REFERENCES classes(id) ON DELETE CASCADE,
    section_id UUID REFERENCES sections(id) ON DELETE CASCADE,
    
    -- Override amount for this assignment
    amount DECIMAL(10,2),
    
    -- Effective dates
    effective_from DATE,
    effective_to DATE,
    
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, fee_type_id, academic_year_id, class_id, section_id)
);

-- Student Fee Records (Generated fees for each student)
CREATE TABLE IF NOT EXISTS student_fees (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    fee_type_id UUID NOT NULL REFERENCES fee_types(id) ON DELETE CASCADE,
    academic_year_id UUID REFERENCES academic_years(id),
    
    -- Fee amount
    amount DECIMAL(10,2) NOT NULL,
    
    -- Payment tracking
    paid_amount DECIMAL(10,2) DEFAULT 0.00,
    due_amount DECIMAL(10,2) GENERATED ALWAYS AS (amount - paid_amount) STORED,
    
    -- Due date
    due_date DATE NOT NULL,
    
    -- Status
    status VARCHAR(20) DEFAULT 'unpaid' CHECK (status IN ('unpaid', 'partial', 'paid', 'waived', 'cancelled')),
    
    -- Fee period (for recurring fees)
    fee_month INTEGER CHECK (fee_month >= 1 AND fee_month <= 12),
    fee_year INTEGER,
    
    -- Remarks
    remarks TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Fee Collections (Payments received)
CREATE TABLE IF NOT EXISTS fee_collections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    receipt_no VARCHAR(50) NOT NULL,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    
    -- Payment details
    payment_date DATE NOT NULL,
    payment_mode VARCHAR(20) CHECK (payment_mode IN ('cash', 'cheque', 'bank_transfer', 'online', 'wallet')),
    
    -- Amount
    total_amount DECIMAL(10,2) NOT NULL,
    
    -- Bank details (for cheque/bank transfer)
    bank_name VARCHAR(100),
    cheque_no VARCHAR(50),
    cheque_date DATE,
    
    -- Online payment reference
    transaction_id VARCHAR(100),
    gateway_name VARCHAR(50),
    
    -- Received by
    collected_by UUID REFERENCES staff(id),
    
    -- Remarks
    remarks TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, receipt_no)
);

-- Fee Collection Details (Individual fee items in a collection)
CREATE TABLE IF NOT EXISTS fee_collection_details (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    collection_id UUID NOT NULL REFERENCES fee_collections(id) ON DELETE CASCADE,
    student_fee_id UUID NOT NULL REFERENCES student_fees(id) ON DELETE CASCADE,
    
    amount DECIMAL(10,2) NOT NULL,
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Fee Discounts
CREATE TABLE IF NOT EXISTS fee_discounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    name VARCHAR(100) NOT NULL,
    code VARCHAR(20) NOT NULL,
    description TEXT,
    
    -- Discount type
    discount_type VARCHAR(20) CHECK (discount_type IN ('percentage', 'fixed_amount', 'sibling', 'staff_child', 'scholarship')),
    
    -- Discount value
    percentage DECIMAL(5,2),
    amount DECIMAL(10,2),
    
    -- For sibling discount
    sibling_number INTEGER, -- 2nd, 3rd child etc.
    
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, code)
);

-- Student Fee Discounts (Applied discounts)
CREATE TABLE IF NOT EXISTS student_fee_discounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    discount_id UUID NOT NULL REFERENCES fee_discounts(id) ON DELETE CASCADE,
    
    -- Discount amount applied
    amount DECIMAL(10,2) NOT NULL,
    
    -- Academic year
    academic_year_id UUID REFERENCES academic_years(id),
    
    -- Approved by
    approved_by UUID REFERENCES staff(id),
    approved_at TIMESTAMPTZ,
    
    remarks TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Bank Payments (For manual verification)
CREATE TABLE IF NOT EXISTS bank_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    
    -- Bank details
    bank_name VARCHAR(100) NOT NULL,
    branch_name VARCHAR(100),
    account_no VARCHAR(50),
    
    -- Payment details
    deposit_date DATE NOT NULL,
    deposit_slip_no VARCHAR(50),
    amount DECIMAL(10,2) NOT NULL,
    
    -- Slip upload
    slip_image_url VARCHAR(500),
    
    -- Verification status
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'rejected')),
    verified_by UUID REFERENCES staff(id),
    verified_at TIMESTAMPTZ,
    rejection_reason TEXT,
    
    -- Linked collection (after verification)
    collection_id UUID REFERENCES fee_collections(id),
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Fee Carry Forward (Unpaid dues from previous year)
CREATE TABLE IF NOT EXISTS fee_carry_forward (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    from_academic_year_id UUID REFERENCES academic_years(id),
    to_academic_year_id UUID REFERENCES academic_years(id),
    
    amount DECIMAL(10,2) NOT NULL,
    
    -- Linked to new fee record
    new_student_fee_id UUID REFERENCES student_fees(id),
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes
CREATE INDEX idx_fee_groups_school ON fee_groups(school_id);
CREATE INDEX idx_fee_types_school ON fee_types(school_id);
CREATE INDEX idx_fee_types_group ON fee_types(fee_group_id);
CREATE INDEX idx_fee_master_school ON fee_master(school_id);
CREATE INDEX idx_fee_master_type ON fee_master(fee_type_id);
CREATE INDEX idx_fee_master_class ON fee_master(class_id);
CREATE INDEX idx_student_fees_school ON student_fees(school_id);
CREATE INDEX idx_student_fees_student ON student_fees(student_id);
CREATE INDEX idx_student_fees_status ON student_fees(status);
CREATE INDEX idx_student_fees_due_date ON student_fees(due_date);
CREATE INDEX idx_fee_collections_school ON fee_collections(school_id);
CREATE INDEX idx_fee_collections_student ON fee_collections(student_id);
CREATE INDEX idx_fee_collections_date ON fee_collections(payment_date);
CREATE INDEX idx_fee_collection_details_collection ON fee_collection_details(collection_id);
CREATE INDEX idx_fee_discounts_school ON fee_discounts(school_id);
CREATE INDEX idx_bank_payments_school ON bank_payments(school_id);
CREATE INDEX idx_bank_payments_status ON bank_payments(status);

-- Create triggers
CREATE TRIGGER update_fee_groups_updated_at BEFORE UPDATE ON fee_groups
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_fee_types_updated_at BEFORE UPDATE ON fee_types
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_fee_master_updated_at BEFORE UPDATE ON fee_master
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_student_fees_updated_at BEFORE UPDATE ON student_fees
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_fee_collections_updated_at BEFORE UPDATE ON fee_collections
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_fee_discounts_updated_at BEFORE UPDATE ON fee_discounts
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_student_fee_discounts_updated_at BEFORE UPDATE ON student_fee_discounts
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_bank_payments_updated_at BEFORE UPDATE ON bank_payments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert default fee groups
INSERT INTO fee_groups (school_id, name, code, description, display_order) 
SELECT id, 'Tuition Fee', 'TUITION', 'Regular tuition fees', 1 FROM saas_schools WHERE subdomain = 'demo'
ON CONFLICT DO NOTHING;

INSERT INTO fee_groups (school_id, name, code, description, display_order) 
SELECT id, 'Transport Fee', 'TRANSPORT', 'Transportation charges', 2 FROM saas_schools WHERE subdomain = 'demo'
ON CONFLICT DO NOTHING;

INSERT INTO fee_groups (school_id, name, code, description, display_order) 
SELECT id, 'Hostel Fee', 'HOSTEL', 'Hostel accommodation charges', 3 FROM saas_schools WHERE subdomain = 'demo'
ON CONFLICT DO NOTHING;

INSERT INTO fee_groups (school_id, name, code, description, display_order) 
SELECT id, 'Library Fee', 'LIBRARY', 'Library membership and fines', 4 FROM saas_schools WHERE subdomain = 'demo'
ON CONFLICT DO NOTHING;

INSERT INTO fee_groups (school_id, name, code, description, display_order) 
SELECT id, 'Examination Fee', 'EXAM', 'Examination related charges', 5 FROM saas_schools WHERE subdomain = 'demo'
ON CONFLICT DO NOTHING;
