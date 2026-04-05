-- Payroll Management Module
-- Complete payroll and salary processing system

-- Leave Types Configuration
CREATE TABLE IF NOT EXISTS leave_types (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    name VARCHAR(100) NOT NULL,
    code VARCHAR(20) NOT NULL,
    description TEXT,
    
    -- Leave category
    category VARCHAR(20) CHECK (category IN ('paid', 'unpaid', 'sick', 'casual', 'annual', 'maternity', 'paternity', 'bereavement', 'study', 'other')),
    
    -- Annual allocation (days per year)
    days_per_year INTEGER DEFAULT 0,
    
    -- Can this leave be carried forward?
    is_carry_forward_allowed BOOLEAN DEFAULT false,
    max_carry_forward_days INTEGER DEFAULT 0,
    
    -- Gender restriction (if any)
    applicable_gender VARCHAR(10) CHECK (applicable_gender IN ('all', 'male', 'female')),
    
    -- Requires approval
    requires_approval BOOLEAN DEFAULT true,
    
    -- Document required
    document_required BOOLEAN DEFAULT false,
    document_description TEXT,
    
    display_order INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, code)
);

-- Leave Allocations (Annual leave balance per employee)
CREATE TABLE IF NOT EXISTS leave_allocations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    staff_id UUID NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
    leave_type_id UUID NOT NULL REFERENCES leave_types(id) ON DELETE CASCADE,
    academic_year_id UUID REFERENCES academic_years(id),
    
    -- Allocated days
    allocated_days INTEGER NOT NULL DEFAULT 0,
    
    -- Used days
    used_days INTEGER DEFAULT 0,
    
    -- Carried forward from previous year
    carried_forward_days INTEGER DEFAULT 0,
    
    -- Remaining days (calculated)
    remaining_days INTEGER GENERATED ALWAYS AS (
        allocated_days + carried_forward_days - used_days
    ) STORED,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, staff_id, leave_type_id, academic_year_id)
);

-- Leave Applications
CREATE TABLE IF NOT EXISTS leave_applications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    staff_id UUID NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
    leave_type_id UUID NOT NULL REFERENCES leave_types(id) ON DELETE CASCADE,
    
    -- Application number
    application_no VARCHAR(50) NOT NULL,
    
    -- Leave dates
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    days_requested INTEGER NOT NULL,
    
    -- Reason
    reason TEXT NOT NULL,
    
    -- Document (if required)
    document_url VARCHAR(500),
    
    -- Status workflow
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
    
    -- Approval workflow
    applied_at TIMESTAMPTZ DEFAULT NOW(),
    applied_by UUID REFERENCES staff(id),
    
    approved_by UUID REFERENCES staff(id),
    approved_at TIMESTAMPTZ,
    approval_remarks TEXT,
    
    rejected_by UUID REFERENCES staff(id),
    rejected_at TIMESTAMPTZ,
    rejection_reason TEXT,
    
    -- For partial days
    is_half_day BOOLEAN DEFAULT false,
    half_day_type VARCHAR(10) CHECK (half_day_type IN ('first_half', 'second_half')),
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, application_no)
);

-- Salary Templates (Pay structures)
CREATE TABLE IF NOT EXISTS salary_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    name VARCHAR(100) NOT NULL,
    code VARCHAR(20) NOT NULL,
    description TEXT,
    
    -- Basic salary
    basic_salary DECIMAL(12,2) NOT NULL,
    
    -- Allowances (stored as JSON for flexibility)
    allowances JSONB DEFAULT '[]',
    -- Example: [{"name": "House Rent", "amount": 5000, "type": "fixed"}, {"name": "DA", "amount": 10, "type": "percentage_of_basic"}]
    
    -- Deductions
    deductions JSONB DEFAULT '[]',
    -- Example: [{"name": "Income Tax", "amount": 500, "type": "fixed"}, {"name": "PF", "amount": 12, "type": "percentage_of_basic"}]
    
    -- Total calculation
    total_allowances DECIMAL(12,2) DEFAULT 0,
    total_deductions DECIMAL(12,2) DEFAULT 0,
    net_salary DECIMAL(12,2) GENERATED ALWAYS AS (
        basic_salary + total_allowances - total_deductions
    ) STORED,
    
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, code)
);

-- Staff Salary Assignment
CREATE TABLE IF NOT EXISTS staff_salaries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    staff_id UUID NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
    salary_template_id UUID REFERENCES salary_templates(id) ON DELETE SET NULL,
    
    -- Custom salary (if not using template)
    basic_salary DECIMAL(12,2),
    allowances JSONB DEFAULT '[]',
    deductions JSONB DEFAULT '[]',
    
    -- Bank details for salary deposit
    bank_name VARCHAR(100),
    account_holder_name VARCHAR(200),
    account_number VARCHAR(50),
    ifsc_code VARCHAR(20),
    branch_name VARCHAR(100),
    
    -- Effective dates
    effective_from DATE NOT NULL,
    effective_to DATE,
    
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, staff_id, effective_from)
);

-- Payroll Periods (Monthly)
CREATE TABLE IF NOT EXISTS payroll_periods (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    year INTEGER NOT NULL,
    month INTEGER NOT NULL CHECK (month >= 1 AND month <= 12),
    
    -- Period dates
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    
    -- Pay date
    pay_date DATE,
    
    -- Status
    status VARCHAR(20) DEFAULT 'draft' CHECK (status IN ('draft', 'processing', 'completed', 'closed')),
    
    -- Working days in month
    working_days INTEGER DEFAULT 22,
    
    -- Remarks
    remarks TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, year, month)
);

-- Payroll Entries (Individual staff payroll)
CREATE TABLE IF NOT EXISTS payroll_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    payroll_period_id UUID NOT NULL REFERENCES payroll_periods(id) ON DELETE CASCADE,
    staff_id UUID NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
    staff_salary_id UUID REFERENCES staff_salaries(id),
    
    -- Attendance summary
    working_days INTEGER DEFAULT 0,
    present_days INTEGER DEFAULT 0,
    absent_days INTEGER DEFAULT 0,
    leave_days INTEGER DEFAULT 0,
    
    -- Salary components
    basic_salary DECIMAL(12,2) NOT NULL,
    total_allowances DECIMAL(12,2) DEFAULT 0,
    gross_salary DECIMAL(12,2) GENERATED ALWAYS AS (
        basic_salary + total_allowances
    ) STORED,
    
    -- Deductions
    total_deductions DECIMAL(12,2) DEFAULT 0,
    
    -- Net calculation
    net_salary DECIMAL(12,2) GENERATED ALWAYS AS (
        basic_salary + total_allowances - total_deductions
    ) STORED,
    
    -- Detailed breakdown (JSON)
    allowance_details JSONB DEFAULT '[]',
    deduction_details JSONB DEFAULT '[]',
    
    -- Status
    status VARCHAR(20) DEFAULT 'draft' CHECK (status IN ('draft', 'approved', 'paid', 'hold')),
    
    -- Approved by
    approved_by UUID REFERENCES staff(id),
    approved_at TIMESTAMPTZ,
    
    -- Payment reference
    paid_at TIMESTAMPTZ,
    payment_reference VARCHAR(100),
    
    -- Remarks
    remarks TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(payroll_period_id, staff_id)
);

-- Payslips (Generated PDF records)
CREATE TABLE IF NOT EXISTS payslips (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    payroll_entry_id UUID NOT NULL REFERENCES payroll_entries(id) ON DELETE CASCADE,
    staff_id UUID NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
    
    -- Payslip details
    payslip_no VARCHAR(50) NOT NULL,
    year INTEGER NOT NULL,
    month INTEGER NOT NULL,
    
    -- PDF file
    file_url VARCHAR(500),
    file_name VARCHAR(200),
    
    -- Generation info
    generated_at TIMESTAMPTZ DEFAULT NOW(),
    generated_by UUID REFERENCES staff(id),
    
    -- View/Download tracking
    viewed_at TIMESTAMPTZ,
    downloaded_at TIMESTAMPTZ,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, payslip_no)
);

-- Staff Documents
CREATE TABLE IF NOT EXISTS staff_documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    staff_id UUID NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
    
    -- Document details
    document_type VARCHAR(50) NOT NULL, -- 'contract', 'certificate', 'id_proof', 'resume', 'other'
    title VARCHAR(200) NOT NULL,
    description TEXT,
    
    -- File
    file_url VARCHAR(500) NOT NULL,
    file_name VARCHAR(200),
    file_size INTEGER,
    file_type VARCHAR(50),
    
    -- Verification
    is_verified BOOLEAN DEFAULT false,
    verified_by UUID REFERENCES staff(id),
    verified_at TIMESTAMPTZ,
    
    -- Expiry (for certificates/licenses)
    expiry_date DATE,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes
CREATE INDEX idx_leave_types_school ON leave_types(school_id);
CREATE INDEX idx_leave_allocations_staff ON leave_allocations(staff_id);
CREATE INDEX idx_leave_allocations_type ON leave_allocations(leave_type_id);
CREATE INDEX idx_leave_applications_school ON leave_applications(school_id);
CREATE INDEX idx_leave_applications_staff ON leave_applications(staff_id);
CREATE INDEX idx_leave_applications_status ON leave_applications(status);
CREATE INDEX idx_leave_applications_dates ON leave_applications(start_date, end_date);
CREATE INDEX idx_salary_templates_school ON salary_templates(school_id);
CREATE INDEX idx_staff_salaries_staff ON staff_salaries(staff_id);
CREATE INDEX idx_staff_salaries_template ON staff_salaries(salary_template_id);
CREATE INDEX idx_payroll_periods_school ON payroll_periods(school_id);
CREATE INDEX idx_payroll_periods_status ON payroll_periods(status);
CREATE INDEX idx_payroll_entries_period ON payroll_entries(payroll_period_id);
CREATE INDEX idx_payroll_entries_staff ON payroll_entries(staff_id);
CREATE INDEX idx_payroll_entries_status ON payroll_entries(status);
CREATE INDEX idx_payslips_staff ON payslips(staff_id);
CREATE INDEX idx_payslips_period ON payslips(year, month);
CREATE INDEX idx_staff_documents_staff ON staff_documents(staff_id);
CREATE INDEX idx_staff_documents_type ON staff_documents(document_type);

-- Create triggers
CREATE TRIGGER update_leave_types_updated_at BEFORE UPDATE ON leave_types
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_leave_allocations_updated_at BEFORE UPDATE ON leave_allocations
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_leave_applications_updated_at BEFORE UPDATE ON leave_applications
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_salary_templates_updated_at BEFORE UPDATE ON salary_templates
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_staff_salaries_updated_at BEFORE UPDATE ON staff_salaries
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_payroll_periods_updated_at BEFORE UPDATE ON payroll_periods
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_payroll_entries_updated_at BEFORE UPDATE ON payroll_entries
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_staff_documents_updated_at BEFORE UPDATE ON staff_documents
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert default leave types
INSERT INTO leave_types (school_id, name, code, category, days_per_year, requires_approval, applicable_gender, is_active) 
SELECT 
    s.id, 
    type.name, 
    type.code, 
    type.category, 
    type.days, 
    true, 
    'all', 
    true
FROM saas_schools s
CROSS JOIN (VALUES 
    ('Casual Leave', 'CL', 'casual', 12),
    ('Sick Leave', 'SL', 'sick', 10),
    ('Paid Leave', 'PL', 'paid', 15),
    ('Maternity Leave', 'ML', 'maternity', 90),
    ('Paternity Leave', 'PLP', 'paternity', 7),
    ('Bereavement Leave', 'BL', 'bereavement', 5),
    ('Study Leave', 'STL', 'study', 10)
) AS type(name, code, category, days)
WHERE s.subdomain = 'demo'
ON CONFLICT DO NOTHING;
