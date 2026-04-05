-- =====================================================
-- Finance Module Schema Migration
-- Complete institutional financial management
-- =====================================================

-- ============================================
-- 1. Fee Categories
-- Master list of fee types
-- ============================================
CREATE TABLE fee_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES schools(id),
    
    name VARCHAR(100) NOT NULL,
    code VARCHAR(20) UNIQUE,
    description TEXT,
    
    -- Fee type classification
    category_type VARCHAR(50) NOT NULL, -- 'tuition', 'admission', 'registration', 'exam', 'library', 'transport', 'hostel', 'activity', 'miscellaneous'
    
    -- Frequency
    frequency VARCHAR(20) NOT NULL, -- 'one_time', 'monthly', 'term', 'annual', 'custom'
    
    -- Default amount (can be overridden)
    default_amount DECIMAL(12,2),
    currency VARCHAR(3) DEFAULT 'USD',
    
    -- Tax settings
    is_taxable BOOLEAN DEFAULT false,
    tax_rate DECIMAL(5,2) DEFAULT 0,
    
    -- Status
    is_active BOOLEAN DEFAULT true,
    is_mandatory BOOLEAN DEFAULT false,
    
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, name)
);

CREATE INDEX idx_fee_categories_school ON fee_categories(school_id);
CREATE INDEX idx_fee_categories_type ON fee_categories(category_type);

-- ============================================
-- 2. Fee Structures
-- Grade/Campus/Program specific fee configurations
-- ============================================
CREATE TABLE fee_structures (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES schools(id),
    
    name VARCHAR(100) NOT NULL,
    description TEXT,
    
    -- Applicability
    academic_year_id UUID REFERENCES academic_years(id),
    grade_id UUID REFERENCES grades(id),
    campus_id UUID REFERENCES campuses(id),
    program_id UUID REFERENCES programs(id),
    
    -- Validity period
    effective_from DATE NOT NULL,
    effective_to DATE,
    
    -- Status
    is_active BOOLEAN DEFAULT true,
    
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_fee_structures_school ON fee_structures(school_id);
CREATE INDEX idx_fee_structures_grade ON fee_structures(grade_id);

-- ============================================
-- 3. Fee Structure Items
-- Individual fees within a structure
-- ============================================
CREATE TABLE fee_structure_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    fee_structure_id UUID NOT NULL REFERENCES fee_structures(id) ON DELETE CASCADE,
    
    fee_category_id UUID NOT NULL REFERENCES fee_categories(id),
    
    -- Amount configuration
    amount DECIMAL(12,2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'USD',
    
    -- Optional services
    is_optional BOOLEAN DEFAULT false,
    is_discountable BOOLEAN DEFAULT true,
    
    -- Due date calculation
    due_day INTEGER, -- Day of month for monthly fees
    due_month INTEGER, -- Month for annual fees
    
    -- Late fee settings
    late_fee_amount DECIMAL(12,2) DEFAULT 0,
    late_fee_percentage DECIMAL(5,2) DEFAULT 0,
    grace_period_days INTEGER DEFAULT 0,
    
    display_order INTEGER DEFAULT 0,
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_fee_structure_items_structure ON fee_structure_items(fee_structure_id);

-- ============================================
-- 4. Student Fee Profiles
-- Assigned fees for each student
-- ============================================
CREATE TABLE student_fee_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES schools(id),
    student_id UUID NOT NULL REFERENCES students(id),
    
    fee_structure_id UUID REFERENCES fee_structures(id),
    academic_year_id UUID REFERENCES academic_years(id),
    
    -- Total calculations
    total_fees DECIMAL(12,2) DEFAULT 0,
    total_discounts DECIMAL(12,2) DEFAULT 0,
    total_paid DECIMAL(12,2) DEFAULT 0,
    total_refunded DECIMAL(12,2) DEFAULT 0,
    outstanding_balance DECIMAL(12,2) DEFAULT 0,
    
    -- Status
    status VARCHAR(20) DEFAULT 'active', -- 'active', 'completed', 'withdrawn', 'transferred'
    
    -- Auto-generated schedule
    schedule_generated BOOLEAN DEFAULT false,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(student_id, academic_year_id)
);

CREATE INDEX idx_student_fee_profiles_student ON student_fee_profiles(student_id);
CREATE INDEX idx_student_fee_profiles_school ON student_fee_profiles(school_id);
CREATE INDEX idx_student_fee_profiles_status ON student_fee_profiles(status);

-- ============================================
-- 5. Fee Schedule (Individual fee instances)
-- ============================================
CREATE TABLE fee_schedules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_fee_profile_id UUID NOT NULL REFERENCES student_fee_profiles(id) ON DELETE CASCADE,
    
    fee_category_id UUID NOT NULL REFERENCES fee_categories(id),
    
    -- Amount details
    fee_amount DECIMAL(12,2) NOT NULL,
    discount_amount DECIMAL(12,2) DEFAULT 0,
    net_amount DECIMAL(12,2) NOT NULL,
    
    -- Payment tracking
    paid_amount DECIMAL(12,2) DEFAULT 0,
    balance_amount DECIMAL(12,2) NOT NULL,
    
    -- Due date
    due_date DATE NOT NULL,
    
    -- Status
    status VARCHAR(20) DEFAULT 'pending', -- 'pending', 'partial', 'paid', 'overdue', 'waived', 'cancelled'
    
    -- Late fee tracking
    late_fee_applied DECIMAL(12,2) DEFAULT 0,
    
    -- References
    invoice_id UUID,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_fee_schedules_profile ON fee_schedules(student_fee_profile_id);
CREATE INDEX idx_fee_schedules_status ON fee_schedules(status);
CREATE INDEX idx_fee_schedules_due_date ON fee_schedules(due_date);

-- ============================================
-- 6. Payments
-- ============================================
CREATE TABLE payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES schools(id),
    
    -- Payer information
    student_id UUID REFERENCES students(id),
    payer_name VARCHAR(200),
    payer_email VARCHAR(255),
    payer_phone VARCHAR(20),
    
    -- Payment details
    amount DECIMAL(12,2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'USD',
    
    payment_method VARCHAR(50) NOT NULL, -- 'cash', 'bank_transfer', 'online_gateway', 'card', 'mobile_wallet', 'cheque'
    payment_gateway VARCHAR(50), -- 'stripe', 'paypal', etc.
    
    -- Transaction details
    transaction_reference VARCHAR(100),
    gateway_transaction_id VARCHAR(100),
    
    -- Status
    status VARCHAR(20) DEFAULT 'pending', -- 'pending', 'completed', 'failed', 'refunded', 'cancelled'
    
    -- Receipt
    receipt_number VARCHAR(50) UNIQUE,
    receipt_url TEXT,
    
    -- Metadata
    notes TEXT,
    
    -- Audit
    collected_by UUID REFERENCES users(id),
    collected_at TIMESTAMPTZ,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_payments_school ON payments(school_id);
CREATE INDEX idx_payments_student ON payments(student_id);
CREATE INDEX idx_payments_status ON payments(status);
CREATE INDEX idx_payments_receipt ON payments(receipt_number);

-- ============================================
-- 7. Payment Allocations
-- Link payments to specific fee schedules
-- ============================================
CREATE TABLE payment_allocations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    payment_id UUID NOT NULL REFERENCES payments(id) ON DELETE CASCADE,
    fee_schedule_id UUID NOT NULL REFERENCES fee_schedules(id),
    
    allocated_amount DECIMAL(12,2) NOT NULL,
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_payment_allocations_payment ON payment_allocations(payment_id);
CREATE INDEX idx_payment_allocations_schedule ON payment_allocations(fee_schedule_id);

-- ============================================
-- 8. Discounts and Scholarships
-- ============================================
CREATE TABLE discounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES schools(id),
    
    name VARCHAR(100) NOT NULL,
    description TEXT,
    
    -- Discount type
    discount_type VARCHAR(50) NOT NULL, -- 'sibling', 'merit', 'financial_aid', 'staff', 'custom'
    
    -- Amount configuration
    discount_value DECIMAL(12,2) NOT NULL,
    is_percentage BOOLEAN DEFAULT false,
    
    -- Limits
    max_discount_amount DECIMAL(12,2),
    applicable_categories UUID[], -- Array of fee_category_ids
    
    -- Approval
    requires_approval BOOLEAN DEFAULT false,
    approved_by UUID REFERENCES users(id),
    approved_at TIMESTAMPTZ,
    
    -- Status
    is_active BOOLEAN DEFAULT true,
    
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- 9. Student Discounts
-- Applied discounts for students
-- ============================================
CREATE TABLE student_discounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES students(id),
    discount_id UUID REFERENCES discounts(id),
    
    -- Custom discount (if not from master list)
    custom_name VARCHAR(100),
    custom_description TEXT,
    
    discount_amount DECIMAL(12,2) NOT NULL,
    is_percentage BOOLEAN DEFAULT false,
    
    -- Application scope
    applicable_fees UUID[], -- fee_schedule_ids
    
    -- Approval
    status VARCHAR(20) DEFAULT 'active', -- 'pending', 'active', 'rejected', 'expired'
    approved_by UUID REFERENCES users(id),
    approved_at TIMESTAMPTZ,
    
    reason TEXT,
    
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    expires_at TIMESTAMPTZ
);

-- ============================================
-- 10. Refunds
-- ============================================
CREATE TABLE refunds (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES schools(id),
    
    payment_id UUID NOT NULL REFERENCES payments(id),
    student_id UUID REFERENCES students(id),
    
    -- Refund amount
    amount DECIMAL(12,2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'USD',
    
    -- Reason
    reason_category VARCHAR(50) NOT NULL, -- 'overpayment', 'withdrawal', 'duplicate', 'service_cancellation', 'other'
    reason_description TEXT,
    
    -- Status
    status VARCHAR(20) DEFAULT 'pending', -- 'pending', 'approved', 'rejected', 'processed'
    
    -- Approval workflow
    requested_by UUID REFERENCES users(id),
    requested_at TIMESTAMPTZ DEFAULT NOW(),
    
    reviewed_by UUID REFERENCES users(id),
    reviewed_at TIMESTAMPTZ,
    review_note TEXT,
    
    approved_by UUID REFERENCES users(id),
    approved_at TIMESTAMPTZ,
    approval_note TEXT,
    
    -- Processing
    processed_by UUID REFERENCES users(id),
    processed_at TIMESTAMPTZ,
    refund_reference VARCHAR(100),
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_refunds_school ON refunds(school_id);
CREATE INDEX idx_refunds_status ON refunds(status);

-- ============================================
-- 11. Expenses
-- ============================================
CREATE TABLE expenses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES schools(id),
    
    expense_number VARCHAR(50) UNIQUE,
    
    -- Category
    category VARCHAR(50) NOT NULL, -- 'salaries', 'maintenance', 'utilities', 'equipment', 'events', 'transport', 'other'
    sub_category VARCHAR(50),
    
    -- Details
    description TEXT NOT NULL,
    amount DECIMAL(12,2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'USD',
    
    -- Vendor
    vendor_name VARCHAR(200),
    vendor_contact VARCHAR(255),
    
    -- Date
    expense_date DATE NOT NULL,
    
    -- Receipt/Attachment
    receipt_url TEXT,
    attachment_urls TEXT[],
    
    -- Payment method
    payment_method VARCHAR(50),
    paid_by UUID REFERENCES users(id),
    paid_at TIMESTAMPTZ,
    
    -- Status
    status VARCHAR(20) DEFAULT 'pending', -- 'pending', 'approved', 'paid', 'cancelled'
    
    -- Budget reference
    budget_id UUID,
    
    -- Approval
    approved_by UUID REFERENCES users(id),
    approved_at TIMESTAMPTZ,
    
    -- Audit
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_expenses_school ON expenses(school_id);
CREATE INDEX idx_expenses_category ON expenses(category);
CREATE INDEX idx_expenses_date ON expenses(expense_date);

-- ============================================
-- 12. Budgets
-- ============================================
CREATE TABLE budgets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES schools(id),
    
    name VARCHAR(100) NOT NULL,
    description TEXT,
    
    -- Period
    fiscal_year VARCHAR(20) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    
    -- Department/Campus (optional)
    department_id UUID REFERENCES departments(id),
    campus_id UUID REFERENCES campuses(id),
    
    -- Budget amounts
    total_budget DECIMAL(12,2) NOT NULL,
    allocated_amount DECIMAL(12,2) DEFAULT 0,
    spent_amount DECIMAL(12,2) DEFAULT 0,
    remaining_amount DECIMAL(12,2) NOT NULL,
    
    -- Status
    status VARCHAR(20) DEFAULT 'draft', -- 'draft', 'approved', 'active', 'closed'
    
    -- Approval
    approved_by UUID REFERENCES users(id),
    approved_at TIMESTAMPTZ,
    
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_budgets_school ON budgets(school_id);

-- ============================================
-- 13. Budget Items
-- ============================================
CREATE TABLE budget_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    budget_id UUID NOT NULL REFERENCES budgets(id) ON DELETE CASCADE,
    
    category VARCHAR(50) NOT NULL,
    description TEXT,
    
    allocated_amount DECIMAL(12,2) NOT NULL,
    spent_amount DECIMAL(12,2) DEFAULT 0,
    remaining_amount DECIMAL(12,2) NOT NULL,
    
    alert_threshold DECIMAL(5,2) DEFAULT 80, -- Percentage at which to alert
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- 14. Financial Audit Logs
-- Immutable record of all financial actions
-- ============================================
CREATE TABLE financial_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES schools(id),
    
    -- Actor
    actor_id UUID REFERENCES users(id),
    actor_role VARCHAR(50),
    actor_ip INET,
    actor_user_agent TEXT,
    
    -- Action
    action VARCHAR(100) NOT NULL, -- 'fee_assigned', 'payment_recorded', 'discount_applied', 'refund_processed', 'expense_recorded', etc.
    action_category VARCHAR(50) NOT NULL, -- 'fee', 'payment', 'discount', 'refund', 'expense', 'budget'
    
    -- Affected records
    entity_type VARCHAR(50) NOT NULL,
    entity_id UUID,
    
    -- Amount involved
    amount DECIMAL(12,2),
    currency VARCHAR(3),
    
    -- Before/After state
    before_state JSONB,
    after_state JSONB,
    
    -- Approval reference
    approval_request_id UUID,
    
    -- Description
    description TEXT,
    
    -- Timestamp (immutable)
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_financial_audit_logs_school ON financial_audit_logs(school_id);
CREATE INDEX idx_financial_audit_logs_action ON financial_audit_logs(action);
CREATE INDEX idx_financial_audit_logs_created ON financial_audit_logs(created_at);

-- ============================================
-- 15. Financial Approval Requests
-- For large expenses, refunds, etc.
-- ============================================
CREATE TABLE financial_approval_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES schools(id),
    
    request_type VARCHAR(50) NOT NULL, -- 'large_expense', 'refund', 'budget_override', 'discount', 'scholarship'
    
    -- Requester
    requested_by UUID REFERENCES users(id),
    requester_role VARCHAR(50),
    
    -- Target
    target_type VARCHAR(50) NOT NULL,
    target_id UUID,
    
    -- Amount
    amount DECIMAL(12,2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'USD',
    
    -- Reason
    reason TEXT NOT NULL,
    supporting_documents TEXT[],
    
    -- Status
    status VARCHAR(20) DEFAULT 'pending', -- 'pending', 'approved', 'rejected', 'cancelled'
    
    -- Review
    reviewed_by UUID REFERENCES users(id),
    review_note TEXT,
    reviewed_at TIMESTAMPTZ,
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- 16. Financial Reports Cache
-- For analytics dashboards
-- ============================================
CREATE TABLE financial_report_snapshots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES schools(id),
    
    report_type VARCHAR(50) NOT NULL, -- 'daily', 'monthly', 'term', 'annual'
    snapshot_date DATE NOT NULL,
    
    -- Metrics
    total_revenue DECIMAL(15,2) DEFAULT 0,
    total_expenses DECIMAL(15,2) DEFAULT 0,
    net_income DECIMAL(15,2) DEFAULT 0,
    
    total_fees_assigned DECIMAL(15,2) DEFAULT 0,
    total_fees_collected DECIMAL(15,2) DEFAULT 0,
    total_outstanding DECIMAL(15,2) DEFAULT 0,
    collection_rate DECIMAL(5,2) DEFAULT 0,
    
    total_refunds DECIMAL(15,2) DEFAULT 0,
    total_discounts DECIMAL(15,2) DEFAULT 0,
    
    -- Payment methods breakdown
    payment_methods JSONB DEFAULT '{}',
    
    -- Campus breakdown (for multi-campus)
    campus_breakdown JSONB DEFAULT '{}',
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, report_type, snapshot_date)
);

-- ============================================
-- Views for Common Queries
-- ============================================

-- View: Outstanding Fees Summary
CREATE VIEW outstanding_fees_summary AS
SELECT 
    s.school_id,
    s.id as student_id,
    st.first_name || ' ' || st.last_name as student_name,
    st.student_id as student_number,
    g.name as grade_name,
    SUM(fs.balance_amount) as total_outstanding,
    COUNT(*) as pending_items,
    MIN(fs.due_date) as earliest_due_date,
    SUM(CASE WHEN fs.due_date < CURRENT_DATE THEN fs.balance_amount ELSE 0 END) as overdue_amount
FROM fee_schedules fs
JOIN student_fee_profiles sfp ON fs.student_fee_profile_id = sfp.id
JOIN students s ON sfp.student_id = s.id
JOIN users st ON s.user_id = st.id
LEFT JOIN grades g ON s.grade_id = g.id
WHERE fs.status IN ('pending', 'partial', 'overdue')
GROUP BY s.school_id, s.id, st.first_name, st.last_name, st.student_id, g.name;

-- View: Daily Revenue
CREATE VIEW daily_revenue AS
SELECT 
    school_id,
    DATE(created_at) as payment_date,
    COUNT(*) as transaction_count,
    SUM(amount) as total_revenue,
    payment_method,
    status
FROM payments
WHERE status = 'completed'
GROUP BY school_id, DATE(created_at), payment_method, status;

-- Insert default fee categories
INSERT INTO fee_categories (school_id, name, code, category_type, frequency, description, is_mandatory) 
SELECT 
    s.id,
    cat.name,
    cat.code,
    cat.category_type,
    cat.frequency,
    cat.description,
    cat.is_mandatory
FROM schools s
CROSS JOIN (VALUES
    ('Tuition Fee', 'TUITION', 'tuition', 'monthly', 'Monthly tuition fee', true),
    ('Admission Fee', 'ADMISSION', 'admission', 'one_time', 'One-time admission fee', true),
    ('Registration Fee', 'REGISTRATION', 'registration', 'annual', 'Annual registration fee', true),
    ('Exam Fee', 'EXAM', 'exam', 'term', 'Examination fee per term', true),
    ('Library Fee', 'LIBRARY', 'library', 'annual', 'Annual library access fee', false),
    ('Transport Fee', 'TRANSPORT', 'transport', 'monthly', 'Monthly transportation fee', false),
    ('Activity Fee', 'ACTIVITY', 'activity', 'term', 'Extracurricular activities fee', false),
    ('Technology Fee', 'TECH', 'miscellaneous', 'annual', 'Technology and lab fee', true)
) AS cat(name, code, category_type, frequency, description, is_mandatory)
ON CONFLICT DO NOTHING;
