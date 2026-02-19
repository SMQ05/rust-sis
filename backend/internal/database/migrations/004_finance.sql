-- ============================================
-- FINANCIAL MANAGEMENT MODULE MIGRATION
-- ============================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================
-- ENUMERATION TYPES
-- ============================================

DO $$
BEGIN
    -- Invoice Status
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'invoice_status') THEN
        CREATE TYPE invoice_status AS ENUM ('draft', 'sent', 'viewed', 'partial', 'paid', 'overdue', 'cancelled', 'disputed', 'write_off');
    END IF;

    -- Payment Schedule Type
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'payment_schedule_type') THEN
        CREATE TYPE payment_schedule_type AS ENUM ('monthly', 'quarterly', 'semiannual', 'annual', 'custom');
    END IF;

    -- Financial Aid Status
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'financial_aid_status') THEN
        CREATE TYPE financial_aid_status AS ENUM ('draft', 'submitted', 'under_review', 'approved', 'denied', 'awarded', 'disbursed');
    END IF;

    -- Aid Type
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'aid_type') THEN
        CREATE TYPE aid_type AS ENUM ('scholarship', 'grant', 'work_study', 'loan', 'discount', 'sibling_discount', 'staff_discount');
    END IF;

    -- Ledger Entry Type
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'ledger_entry_type') THEN
        CREATE TYPE ledger_entry_type AS ENUM ('charge', 'payment', 'refund', 'adjustment', 'discount', 'late_fee', 'write_off');
    END IF;

    -- Stored Payment Method Type
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'stored_payment_method_type') THEN
        CREATE TYPE stored_payment_method_type AS ENUM ('card', 'bank_account', 'digital_wallet');
    END IF;

    -- Donation Type
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'donation_type') THEN
        CREATE TYPE donation_type AS ENUM ('one_time', 'recurring', 'in_kind', 'memorial', 'matching');
    END IF;

    -- Campaign Status
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'campaign_status') THEN
        CREATE TYPE campaign_status AS ENUM ('draft', 'active', 'paused', 'completed', 'cancelled');
    END IF;

    -- Campaign Type
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'campaign_type') THEN
        CREATE TYPE campaign_type AS ENUM ('annual_fund', 'capital', 'scholarship', 'event', 'emergency', 'project');
    END IF;
END$$;

-- ============================================
-- FAMILY MANAGEMENT TABLES
-- ============================================

-- Families table
CREATE TABLE IF NOT EXISTS families (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    family_code VARCHAR(50) UNIQUE NOT NULL,
    display_name VARCHAR(255) NOT NULL,
    primary_language VARCHAR(50) DEFAULT 'en',
    primary_contact_id UUID NOT NULL,
    secondary_contact_id UUID,
    billing_address TEXT,
    billing_city VARCHAR(100),
    billing_state VARCHAR(100),
    billing_country VARCHAR(100),
    billing_postal_code VARCHAR(20),
    billing_email VARCHAR(255) NOT NULL,
    billing_phone VARCHAR(50),
    preferred_channel VARCHAR(20) DEFAULT 'email',
    current_balance DECIMAL(12,2) DEFAULT 0,
    total_charges_ytd DECIMAL(12,2) DEFAULT 0,
    total_payments_ytd DECIMAL(12,2) DEFAULT 0,
    last_payment_date TIMESTAMPTZ,
    last_payment_amount DECIMAL(12,2),
    delinquency_status VARCHAR(20) DEFAULT 'current',
    days_past_due INTEGER DEFAULT 0,
    delinquent_since TIMESTAMPTZ,
    delinquency_notices_sent INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    activation_date TIMESTAMPTZ DEFAULT NOW(),
    deactivated_at TIMESTAMPTZ,
    notes JSONB DEFAULT '[]',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID
);

-- Family-Student links table
CREATE TABLE IF NOT EXISTS family_students (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    family_id UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
    student_id UUID NOT NULL,
    enrollment_date TIMESTAMPTZ DEFAULT NOW(),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(family_id, student_id)
);

-- Family Ledger table
CREATE TABLE IF NOT EXISTS family_ledgers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    family_id UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
    entry_type ledger_entry_type NOT NULL,
    entry_date DATE NOT NULL,
    description TEXT NOT NULL,
    amount DECIMAL(12,2) NOT NULL,
    debit DECIMAL(12,2) DEFAULT 0,
    credit DECIMAL(12,2) DEFAULT 0,
    running_balance DECIMAL(12,2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'USD',
    reference_type VARCHAR(50),
    reference_id UUID,
    invoice_number VARCHAR(50),
    payment_id UUID,
    academic_year VARCHAR(20),
    term VARCHAR(20),
    notes TEXT,
    created_by UUID NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- CHARGE & FEE TABLES
-- ============================================

-- Charge Categories table
CREATE TABLE IF NOT EXISTS charge_categories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    code VARCHAR(50) NOT NULL,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    category_type VARCHAR(50) NOT NULL,
    is_required BOOLEAN DEFAULT false,
    is_tax_deductible BOOLEAN DEFAULT false,
    gl_account_code VARCHAR(50),
    gl_account_name VARCHAR(100),
    display_order INTEGER DEFAULT 0,
    color VARCHAR(7) DEFAULT '#000000',
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(tenant_id, school_id, code)
);

-- Fee Structures table
CREATE TABLE IF NOT EXISTS fee_structures (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    code VARCHAR(50) NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    category_id UUID NOT NULL REFERENCES charge_categories(id),
    grade_levels TEXT[],
    programs TEXT[],
    student_types TEXT[],
    fee_type VARCHAR(20) NOT NULL,
    amount DECIMAL(12,2) NOT NULL CHECK (amount >= 0),
    currency VARCHAR(3) DEFAULT 'USD',
    min_amount DECIMAL(12,2),
    max_amount DECIMAL(12,2),
    frequency VARCHAR(20) DEFAULT 'annual',
    proratable BOOLEAN DEFAULT false,
    academic_year VARCHAR(20),
    effective_from DATE NOT NULL,
    effective_to DATE,
    is_active BOOLEAN DEFAULT true,
    is_optional BOOLEAN DEFAULT false,
    is_refundable BOOLEAN DEFAULT true,
    allow_sibling_discount BOOLEAN DEFAULT true,
    allow_early_payment BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(tenant_id, school_id, code)
);

-- Fee Schedules table
CREATE TABLE IF NOT EXISTS fee_schedules (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    family_id UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    schedule_type payment_schedule_type NOT NULL,
    academic_year VARCHAR(20) NOT NULL,
    term VARCHAR(20),
    total_amount DECIMAL(12,2) NOT NULL CHECK (total_amount >= 0),
    discount_amount DECIMAL(12,2) DEFAULT 0,
    net_amount DECIMAL(12,2) NOT NULL CHECK (net_amount >= 0),
    currency VARCHAR(3) DEFAULT 'USD',
    number_of_payments INTEGER NOT NULL CHECK (number_of_payments > 0),
    payment_amount DECIMAL(12,2) NOT NULL CHECK (payment_amount >= 0),
    first_payment_date DATE NOT NULL,
    payment_day_of_month INTEGER DEFAULT 1,
    status VARCHAR(20) DEFAULT 'active',
    activated_at TIMESTAMPTZ DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    cancelled_at TIMESTAMPTZ,
    cancellation_reason TEXT,
    auto_pay_enabled BOOLEAN DEFAULT false,
    auto_pay_method_id UUID,
    auto_pay_reminder_days INTEGER DEFAULT 3,
    fee_structures JSONB DEFAULT '[]',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Fee Schedule Payments table
CREATE TABLE IF NOT EXISTS fee_schedule_payments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    schedule_id UUID NOT NULL REFERENCES fee_schedules(id) ON DELETE CASCADE,
    payment_number INTEGER NOT NULL,
    due_date DATE NOT NULL,
    amount DECIMAL(12,2) NOT NULL CHECK (amount >= 0),
    currency VARCHAR(3) DEFAULT 'USD',
    status VARCHAR(20) DEFAULT 'pending',
    invoice_id UUID,
    payment_id UUID,
    paid_at TIMESTAMPTZ,
    paid_amount DECIMAL(12,2),
    reminder_sent_at TIMESTAMPTZ,
    overdue_notice_sent_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- INVOICE TABLES
-- ============================================

-- Invoices table
CREATE TABLE IF NOT EXISTS invoices (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    family_id UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
    invoice_number VARCHAR(50) UNIQUE NOT NULL,
    reference_number VARCHAR(50),
    invoice_date DATE NOT NULL,
    due_date DATE NOT NULL,
    sent_at TIMESTAMPTZ,
    viewed_at TIMESTAMPTZ,
    paid_at TIMESTAMPTZ,
    subtotal DECIMAL(12,2) NOT NULL CHECK (subtotal >= 0),
    tax_amount DECIMAL(12,2) DEFAULT 0,
    discount_amount DECIMAL(12,2) DEFAULT 0,
    total_amount DECIMAL(12,2) NOT NULL CHECK (total_amount >= 0),
    amount_paid DECIMAL(12,2) DEFAULT 0,
    balance_due DECIMAL(12,2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'USD',
    status invoice_status DEFAULT 'draft',
    status_reason TEXT,
    academic_year VARCHAR(20),
    term VARCHAR(20),
    schedule_id UUID REFERENCES fee_schedules(id),
    public_notes TEXT,
    private_notes TEXT,
    late_fee_applied BOOLEAN DEFAULT false,
    late_fee_amount DECIMAL(12,2) DEFAULT 0,
    late_fee_invoice_id UUID,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID
);

-- Invoice Line Items table
CREATE TABLE IF NOT EXISTS invoice_line_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
    line_number INTEGER NOT NULL,
    description TEXT NOT NULL,
    category_id UUID REFERENCES charge_categories(id),
    fee_structure_id UUID REFERENCES fee_structures(id),
    student_id UUID,
    quantity DECIMAL(10,2) DEFAULT 1,
    unit_price DECIMAL(12,2) NOT NULL CHECK (unit_price >= 0),
    subtotal DECIMAL(12,2) NOT NULL,
    tax_rate DECIMAL(5,2) DEFAULT 0,
    tax_amount DECIMAL(12,2) DEFAULT 0,
    discount_amount DECIMAL(12,2) DEFAULT 0,
    total_amount DECIMAL(12,2) NOT NULL,
    academic_year VARCHAR(20),
    term VARCHAR(20),
    gl_account_code VARCHAR(50),
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- PAYMENT TABLES
-- ============================================

-- Payments table
CREATE TABLE IF NOT EXISTS payments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    family_id UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
    payment_number VARCHAR(50) UNIQUE NOT NULL,
    invoice_id UUID REFERENCES invoices(id),
    is_split_payment BOOLEAN DEFAULT false,
    amount DECIMAL(12,2) NOT NULL CHECK (amount >= 0),
    tip_amount DECIMAL(12,2) DEFAULT 0,
    total_amount DECIMAL(12,2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'USD',
    payment_method VARCHAR(30) NOT NULL,
    payment_method_id UUID,
    provider_transaction_id VARCHAR(255),
    stripe_payment_intent_id VARCHAR(255),
    paypal_order_id VARCHAR(255),
    status VARCHAR(20) DEFAULT 'pending',
    failure_reason TEXT,
    completed_at TIMESTAMPTZ,
    refunded_amount DECIMAL(12,2) DEFAULT 0,
    refunded_at TIMESTAMPTZ,
    payer_name VARCHAR(255),
    payer_email VARCHAR(255),
    payer_phone VARCHAR(50),
    receipt_number VARCHAR(50),
    receipt_url TEXT,
    receipt_sent_at TIMESTAMPTZ,
    notes TEXT,
    metadata JSONB DEFAULT '{}',
    retry_count INTEGER DEFAULT 0,
    next_retry_at TIMESTAMPTZ,
    max_retries INTEGER DEFAULT 3,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID
);

-- Stored Payment Methods table
CREATE TABLE IF NOT EXISTS stored_payment_methods (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    family_id UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
    method_type stored_payment_method_type NOT NULL,
    display_name VARCHAR(100),
    is_default BOOLEAN DEFAULT false,
    provider VARCHAR(30) NOT NULL,
    provider_token TEXT NOT NULL,
    token_last4 VARCHAR(4),
    card_brand VARCHAR(20),
    card_expiry_month INTEGER,
    card_expiry_year INTEGER,
    bank_name VARCHAR(100),
    account_type VARCHAR(20),
    account_last4 VARCHAR(4),
    routing_number VARCHAR(20),
    billing_name VARCHAR(255),
    billing_address TEXT,
    billing_city VARCHAR(100),
    billing_state VARCHAR(100),
    billing_postal VARCHAR(20),
    billing_country VARCHAR(100),
    is_active BOOLEAN DEFAULT true,
    is_verified BOOLEAN DEFAULT false,
    verified_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ,
    last_used_at TIMESTAMPTZ,
    use_count INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Refunds table
CREATE TABLE IF NOT EXISTS refunds (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    family_id UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
    payment_id UUID NOT NULL REFERENCES payments(id),
    invoice_id UUID,
    refund_number VARCHAR(50) UNIQUE NOT NULL,
    amount DECIMAL(12,2) NOT NULL CHECK (amount >= 0),
    currency VARCHAR(3) DEFAULT 'USD',
    reason TEXT NOT NULL,
    reason_category VARCHAR(50),
    status VARCHAR(20) DEFAULT 'pending',
    approved_by UUID,
    approved_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    provider_refund_id VARCHAR(255),
    stripe_refund_id VARCHAR(255),
    paypal_refund_id VARCHAR(255),
    refund_method VARCHAR(30) DEFAULT 'original',
    refund_check_number VARCHAR(50),
    gl_account_code VARCHAR(50),
    notes TEXT,
    internal_notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID
);

-- ============================================
-- FINANCIAL AID TABLES
-- ============================================

-- Financial Aid table
CREATE TABLE IF NOT EXISTS financial_aid (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    family_id UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
    application_number VARCHAR(50) UNIQUE NOT NULL,
    aid_type aid_type NOT NULL,
    status financial_aid_status DEFAULT 'draft',
    academic_year VARCHAR(20) NOT NULL,
    application_data JSONB DEFAULT '{}',
    documents JSONB DEFAULT '[]',
    household_income DECIMAL(12,2),
    household_size INTEGER,
    requested_amount DECIMAL(12,2) DEFAULT 0,
    awarded_amount DECIMAL(12,2) DEFAULT 0,
    currency VARCHAR(3) DEFAULT 'USD',
    award_percentage DECIMAL(5,2),
    award_term VARCHAR(20),
    renewable BOOLEAN DEFAULT false,
    renewal_criteria TEXT,
    submitted_at TIMESTAMPTZ,
    reviewed_by UUID,
    reviewed_at TIMESTAMPTZ,
    review_notes TEXT,
    decision_reason TEXT,
    disbursed_amount DECIMAL(12,2) DEFAULT 0,
    disbursed_at TIMESTAMPTZ,
    status_history JSONB DEFAULT '[]',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID
);

-- ============================================
-- DIGITAL WALLET TABLES
-- ============================================

-- Digital Wallets table
CREATE TABLE IF NOT EXISTS digital_wallets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    family_id UUID NOT NULL UNIQUE REFERENCES families(id) ON DELETE CASCADE,
    balance DECIMAL(12,2) DEFAULT 0,
    currency VARCHAR(3) DEFAULT 'USD',
    min_balance DECIMAL(12,2) DEFAULT 0,
    max_balance DECIMAL(12,2) DEFAULT 1000,
    auto_replenish_enabled BOOLEAN DEFAULT false,
    auto_replenish_threshold DECIMAL(12,2) DEFAULT 20,
    auto_replenish_amount DECIMAL(12,2) DEFAULT 100,
    auto_replenish_method_id UUID,
    low_balance_alert_sent_at TIMESTAMPTZ,
    is_active BOOLEAN DEFAULT true,
    is_frozen BOOLEAN DEFAULT false,
    freeze_reason TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Wallet Transactions table
CREATE TABLE IF NOT EXISTS wallet_transactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    wallet_id UUID NOT NULL REFERENCES digital_wallets(id) ON DELETE CASCADE,
    transaction_type VARCHAR(30) NOT NULL,
    amount DECIMAL(12,2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'USD',
    running_balance DECIMAL(12,2) NOT NULL,
    reference_type VARCHAR(50),
    reference_id UUID,
    student_id UUID,
    description TEXT NOT NULL,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    created_by UUID NOT NULL
);

-- ============================================
-- DELINQUENCY TABLES
-- ============================================

-- Delinquency Rules table
CREATE TABLE IF NOT EXISTS delinquency_rules (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    priority INTEGER DEFAULT 0,
    days_overdue INTEGER NOT NULL,
    min_balance DECIMAL(12,2) DEFAULT 0,
    max_balance DECIMAL(12,2),
    fee_type VARCHAR(20) NOT NULL,
    fee_amount DECIMAL(12,2) DEFAULT 0,
    fee_percentage DECIMAL(5,2) DEFAULT 0,
    max_fee_amount DECIMAL(12,2),
    apply_once BOOLEAN DEFAULT true,
    apply_recurring BOOLEAN DEFAULT false,
    recurring_interval INTEGER DEFAULT 30,
    send_notification BOOLEAN DEFAULT true,
    notification_template VARCHAR(100),
    escalate_to_collections BOOLEAN DEFAULT false,
    collections_after_days INTEGER DEFAULT 90,
    is_active BOOLEAN DEFAULT true,
    valid_from DATE DEFAULT CURRENT_DATE,
    valid_to DATE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Delinquency Actions table
CREATE TABLE IF NOT EXISTS delinquency_actions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    rule_id UUID NOT NULL REFERENCES delinquency_rules(id),
    family_id UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
    invoice_id UUID NOT NULL REFERENCES invoices(id),
    action_type VARCHAR(50) NOT NULL,
    amount DECIMAL(12,2) DEFAULT 0,
    status VARCHAR(20) DEFAULT 'completed',
    error_message TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- DONOR & DONATION TABLES
-- ============================================

-- Donors table
CREATE TABLE IF NOT EXISTS donors (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    donor_number VARCHAR(50) UNIQUE NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    email VARCHAR(255) NOT NULL,
    phone VARCHAR(50),
    date_of_birth DATE,
    address TEXT,
    city VARCHAR(100),
    state VARCHAR(100),
    country VARCHAR(100),
    postal_code VARCHAR(20),
    donor_type VARCHAR(30) DEFAULT 'individual',
    donor_source VARCHAR(50),
    is_alumni BOOLEAN DEFAULT false,
    graduation_year INTEGER,
    employer_name VARCHAR(255),
    employer_matching BOOLEAN DEFAULT false,
    first_donation_date TIMESTAMPTZ,
    last_donation_date TIMESTAMPTZ,
    total_donations DECIMAL(12,2) DEFAULT 0,
    total_donations_count INTEGER DEFAULT 0,
    largest_donation DECIMAL(12,2) DEFAULT 0,
    email_opt_in BOOLEAN DEFAULT true,
    mail_opt_in BOOLEAN DEFAULT true,
    phone_opt_in BOOLEAN DEFAULT false,
    preferred_contact VARCHAR(20) DEFAULT 'email',
    is_active BOOLEAN DEFAULT true,
    deactivated_at TIMESTAMPTZ,
    deactivation_reason TEXT,
    notes TEXT,
    tags TEXT[],
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID
);

-- Donations table
CREATE TABLE IF NOT EXISTS donations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    donor_id UUID NOT NULL REFERENCES donors(id) ON DELETE CASCADE,
    donation_number VARCHAR(50) UNIQUE NOT NULL,
    donation_type donation_type NOT NULL,
    amount DECIMAL(12,2) NOT NULL CHECK (amount >= 0),
    currency VARCHAR(3) DEFAULT 'USD',
    in_kind_description TEXT,
    in_kind_value DECIMAL(12,2),
    campaign_id UUID REFERENCES campaigns(id),
    designation VARCHAR(100),
    restricted_to TEXT,
    payment_method VARCHAR(30) NOT NULL,
    payment_date DATE NOT NULL,
    provider_transaction_id VARCHAR(255),
    is_matching_donation BOOLEAN DEFAULT false,
    matching_employer VARCHAR(255),
    matched_donation_id UUID,
    match_amount DECIMAL(12,2) DEFAULT 0,
    is_recurring BOOLEAN DEFAULT false,
    recurring_frequency VARCHAR(20),
    recurring_end_date DATE,
    acknowledged_at TIMESTAMPTZ,
    acknowledgment_sent BOOLEAN DEFAULT false,
    thank_you_sent BOOLEAN DEFAULT false,
    thank_you_sent_at TIMESTAMPTZ,
    tax_receipt_number VARCHAR(50),
    tax_receipt_sent_at TIMESTAMPTZ,
    tax_receipt_year INTEGER DEFAULT 0,
    tax_deductible_amount DECIMAL(12,2) DEFAULT 0,
    is_dedicated BOOLEAN DEFAULT false,
    dedication_type VARCHAR(20),
    dedicated_to VARCHAR(255),
    notify_name VARCHAR(255),
    notify_address TEXT,
    notify_sent_at TIMESTAMPTZ,
    status VARCHAR(20) DEFAULT 'completed',
    failed_reason TEXT,
    public_note TEXT,
    private_note TEXT,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID
);

-- Campaigns table
CREATE TABLE IF NOT EXISTS campaigns (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    campaign_type campaign_type NOT NULL,
    status campaign_status DEFAULT 'draft',
    start_date DATE NOT NULL,
    end_date DATE,
    launch_date TIMESTAMPTZ,
    close_date TIMESTAMPTZ,
    goal_amount DECIMAL(12,2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'USD',
    minimum_donation DECIMAL(12,2) DEFAULT 0,
    suggested_amounts JSONB DEFAULT '[]',
    raised_amount DECIMAL(12,2) DEFAULT 0,
    donor_count INTEGER DEFAULT 0,
    donation_count INTEGER DEFAULT 0,
    percentage_complete DECIMAL(5,2) DEFAULT 0,
    default_designation VARCHAR(100),
    allow_designation BOOLEAN DEFAULT false,
    designation_options JSONB DEFAULT '[]',
    public_url TEXT,
    cover_image_url TEXT,
    video_url TEXT,
    is_public BOOLEAN DEFAULT true,
    recognition_tiers JSONB DEFAULT '[]',
    campaign_manager_id UUID,
    campaign_team JSONB DEFAULT '[]',
    source_code VARCHAR(50),
    utm_parameters JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID
);

-- Campaign Updates table
CREATE TABLE IF NOT EXISTS campaign_updates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    content TEXT NOT NULL,
    image_url TEXT,
    is_published BOOLEAN DEFAULT false,
    published_at TIMESTAMPTZ,
    view_count INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    created_by UUID NOT NULL
);

-- Tax Receipts table
CREATE TABLE IF NOT EXISTS tax_receipts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    receipt_number VARCHAR(50) UNIQUE NOT NULL,
    tax_year INTEGER NOT NULL,
    donor_id UUID NOT NULL REFERENCES donors(id),
    donor_name VARCHAR(255) NOT NULL,
    donor_address TEXT,
    donor_email VARCHAR(255) NOT NULL,
    organization_name VARCHAR(255) NOT NULL,
    organization_ein VARCHAR(50),
    organization_address TEXT,
    total_donations DECIMAL(12,2) NOT NULL,
    total_tax_deductible DECIMAL(12,2) NOT NULL,
    non_deductible_amount DECIMAL(12,2) DEFAULT 0,
    currency VARCHAR(3) DEFAULT 'USD',
    donation_ids JSONB NOT NULL,
    goods_services_provided BOOLEAN DEFAULT false,
    goods_services_value DECIMAL(12,2) DEFAULT 0,
    goods_services_description TEXT,
    intangible_benefits BOOLEAN DEFAULT false,
    benefits_description TEXT,
    irs_statement_included BOOLEAN DEFAULT true,
    generated_at TIMESTAMPTZ NOT NULL,
    generated_by UUID NOT NULL,
    sent_at TIMESTAMPTZ,
    delivered_at TIMESTAMPTZ,
    opened_at TIMESTAMPTZ,
    pdf_url TEXT,
    pdf_generated_at TIMESTAMPTZ,
    is_void BOOLEAN DEFAULT false,
    voided_at TIMESTAMPTZ,
    void_reason TEXT,
    amends_receipt_id UUID,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- INDEXES
-- ============================================

-- Family indexes
CREATE INDEX IF NOT EXISTS idx_families_tenant_id ON families(tenant_id);
CREATE INDEX IF NOT EXISTS idx_families_school_id ON families(school_id);
CREATE INDEX IF NOT EXISTS idx_families_primary_contact ON families(primary_contact_id);
CREATE INDEX IF NOT EXISTS idx_families_delinquency ON families(delinquency_status) WHERE delinquency_status != 'current';
CREATE INDEX IF NOT EXISTS idx_families_balance ON families(current_balance) WHERE current_balance > 0;

-- Ledger indexes
CREATE INDEX IF NOT EXISTS idx_ledger_family_id ON family_ledgers(family_id);
CREATE INDEX IF NOT EXISTS idx_ledger_entry_date ON family_ledgers(entry_date);
CREATE INDEX IF NOT EXISTS idx_ledger_entry_type ON family_ledgers(entry_type);

-- Invoice indexes
CREATE INDEX IF NOT EXISTS idx_invoices_family_id ON invoices(family_id);
CREATE INDEX IF NOT EXISTS idx_invoices_due_date ON invoices(due_date);
CREATE INDEX IF NOT EXISTS idx_invoices_status ON invoices(status);
CREATE INDEX IF NOT EXISTS idx_invoices_overdue ON invoices(due_date, status) WHERE status NOT IN ('paid', 'cancelled', 'write_off') AND due_date < CURRENT_DATE;
CREATE INDEX IF NOT EXISTS idx_invoices_academic_year ON invoices(academic_year);

-- Payment indexes
CREATE INDEX IF NOT EXISTS idx_payments_family_id ON payments(family_id);
CREATE INDEX IF NOT EXISTS idx_payments_invoice_id ON payments(invoice_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status);
CREATE INDEX IF NOT EXISTS idx_payments_completed ON payments(completed_at) WHERE status = 'completed';

-- Financial aid indexes
CREATE INDEX IF NOT EXISTS idx_financial_aid_family_id ON financial_aid(family_id);
CREATE INDEX IF NOT EXISTS idx_financial_aid_status ON financial_aid(status);
CREATE INDEX IF NOT EXISTS idx_financial_aid_academic_year ON financial_aid(academic_year);

-- Donor indexes
CREATE INDEX IF NOT EXISTS idx_donors_email ON donors(email);
CREATE INDEX IF NOT EXISTS idx_donors_type ON donors(donor_type);
CREATE INDEX IF NOT EXISTS idx_donors_tags ON donors USING GIN(tags);

-- Donation indexes
CREATE INDEX IF NOT EXISTS idx_donations_donor_id ON donations(donor_id);
CREATE INDEX IF NOT EXISTS idx_donations_campaign_id ON donations(campaign_id);
CREATE INDEX IF NOT EXISTS idx_donations_payment_date ON donations(payment_date);
CREATE INDEX IF NOT EXISTS idx_donations_tax_year ON donations(tax_receipt_year);

-- Campaign indexes
CREATE INDEX IF NOT EXISTS idx_campaigns_status ON campaigns(status);
CREATE INDEX IF NOT EXISTS idx_campaigns_dates ON campaigns(start_date, end_date);

-- ============================================
-- ROW LEVEL SECURITY POLICIES
-- ============================================

-- Enable RLS on all tables
ALTER TABLE families ENABLE ROW LEVEL SECURITY;
ALTER TABLE family_students ENABLE ROW LEVEL SECURITY;
ALTER TABLE family_ledgers ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoice_line_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE stored_payment_methods ENABLE ROW LEVEL SECURITY;
ALTER TABLE refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE financial_aid ENABLE ROW LEVEL SECURITY;
ALTER TABLE digital_wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE wallet_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE donors ENABLE ROW LEVEL SECURITY;
ALTER TABLE donations ENABLE ROW LEVEL SECURITY;
ALTER TABLE campaigns ENABLE ROW LEVEL SECURITY;

-- Parents can only see their own family's data
CREATE OR REPLACE FUNCTION get_current_user_family_ids()
RETURNS UUID[] AS $$
DECLARE
    user_id UUID;
    family_ids UUID[];
BEGIN
    user_id := current_setting('app.current_user_id', true)::UUID;
    
    SELECT ARRAY_AGG(id) INTO family_ids
    FROM families
    WHERE primary_contact_id = user_id OR secondary_contact_id = user_id;
    
    RETURN COALESCE(family_ids, ARRAY[]::UUID[]);
END;
$$ LANGUAGE plpgsql;

-- Family RLS policy
DROP POLICY IF EXISTS family_parent_isolation ON families;
CREATE POLICY family_parent_isolation ON families
    FOR ALL
    USING (
        current_setting('app.current_role', true) = 'parent' AND 
        (primary_contact_id = current_setting('app.current_user_id', true)::UUID OR 
         secondary_contact_id = current_setting('app.current_user_id', true)::UUID)
    );

-- Ledger RLS policy
DROP POLICY IF EXISTS ledger_parent_isolation ON family_ledgers;
CREATE POLICY ledger_parent_isolation ON family_ledgers
    FOR ALL
    USING (
        current_setting('app.current_role', true) = 'parent' AND 
        family_id = ANY(get_current_user_family_ids())
    );

-- Invoice RLS policy
DROP POLICY IF EXISTS invoice_parent_isolation ON invoices;
CREATE POLICY invoice_parent_isolation ON invoices
    FOR ALL
    USING (
        current_setting('app.current_role', true) = 'parent' AND 
        family_id = ANY(get_current_user_family_ids())
    );

-- Payment RLS policy
DROP POLICY IF EXISTS payment_parent_isolation ON payments;
CREATE POLICY payment_parent_isolation ON payments
    FOR ALL
    USING (
        current_setting('app.current_role', true) = 'parent' AND 
        family_id = ANY(get_current_user_family_ids())
    );

-- Financial Aid RLS policy
DROP POLICY IF EXISTS aid_parent_isolation ON financial_aid;
CREATE POLICY aid_parent_isolation ON financial_aid
    FOR ALL
    USING (
        current_setting('app.current_role', true) = 'parent' AND 
        family_id = ANY(get_current_user_family_ids())
    );

-- ============================================
-- TRIGGERS AND FUNCTIONS
-- ============================================

-- Update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply trigger to all tables with updated_at
CREATE TRIGGER update_families_updated_at BEFORE UPDATE ON families FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_ledger_updated_at BEFORE UPDATE ON family_ledgers FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_charge_categories_updated_at BEFORE UPDATE ON charge_categories FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_fee_structures_updated_at BEFORE UPDATE ON fee_structures FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_fee_schedules_updated_at BEFORE UPDATE ON fee_schedules FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_invoices_updated_at BEFORE UPDATE ON invoices FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_payments_updated_at BEFORE UPDATE ON payments FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_stored_methods_updated_at BEFORE UPDATE ON stored_payment_methods FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_refunds_updated_at BEFORE UPDATE ON refunds FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_financial_aid_updated_at BEFORE UPDATE ON financial_aid FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_wallets_updated_at BEFORE UPDATE ON digital_wallets FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_delinquency_rules_updated_at BEFORE UPDATE ON delinquency_rules FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_donors_updated_at BEFORE UPDATE ON donors FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_donations_updated_at BEFORE UPDATE ON donations FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_campaigns_updated_at BEFORE UPDATE ON campaigns FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Update family balance on ledger entry
CREATE OR REPLACE FUNCTION update_family_balance()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE families
    SET current_balance = NEW.running_balance,
        updated_at = NOW()
    WHERE id = NEW.family_id;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_family_balance_on_ledger
    AFTER INSERT ON family_ledgers
    FOR EACH ROW
    EXECUTE FUNCTION update_family_balance();

-- ============================================
-- DEFAULT DATA
-- ============================================

-- Insert default charge categories
INSERT INTO charge_categories (tenant_id, school_id, code, name, category_type, is_required, display_order, color)
SELECT 
    t.id,
    s.id,
    'TUITION',
    'Tuition',
    'tuition',
    true,
    1,
    '#2563EB'
FROM tenants t
CROSS JOIN LATERAL (
    SELECT id FROM schools WHERE tenant_id = t.id LIMIT 1
) s
WHERE NOT EXISTS (
    SELECT 1 FROM charge_categories cc 
    WHERE cc.school_id = s.id AND cc.code = 'TUITION'
)
ON CONFLICT DO NOTHING;

INSERT INTO charge_categories (tenant_id, school_id, code, name, category_type, is_required, display_order, color)
SELECT 
    t.id,
    s.id,
    'REGISTRATION',
    'Registration Fee',
    'fee',
    true,
    2,
    '#059669'
FROM tenants t
CROSS JOIN LATERAL (
    SELECT id FROM schools WHERE tenant_id = t.id LIMIT 1
) s
WHERE NOT EXISTS (
    SELECT 1 FROM charge_categories cc 
    WHERE cc.school_id = s.id AND cc.code = 'REGISTRATION'
)
ON CONFLICT DO NOTHING;

INSERT INTO charge_categories (tenant_id, school_id, code, name, category_type, is_required, display_order, color)
SELECT 
    t.id,
    s.id,
    'LATE_FEE',
    'Late Fee',
    'fine',
    false,
    99,
    '#DC2626'
FROM tenants t
CROSS JOIN LATERAL (
    SELECT id FROM schools WHERE tenant_id = t.id LIMIT 1
) s
WHERE NOT EXISTS (
    SELECT 1 FROM charge_categories cc 
    WHERE cc.school_id = s.id AND cc.code = 'LATE_FEE'
)
ON CONFLICT DO NOTHING;

-- Insert default delinquency rules
INSERT INTO delinquency_rules (tenant_id, school_id, name, description, days_overdue, fee_type, fee_amount, send_notification)
SELECT 
    t.id,
    s.id,
    'First Reminder',
    'Send first reminder 7 days after due date',
    7,
    'flat',
    0,
    true
FROM tenants t
CROSS JOIN LATERAL (
    SELECT id FROM schools WHERE tenant_id = t.id LIMIT 1
) s
WHERE NOT EXISTS (
    SELECT 1 FROM delinquency_rules dr 
    WHERE dr.school_id = s.id AND dr.name = 'First Reminder'
)
ON CONFLICT DO NOTHING;

INSERT INTO delinquency_rules (tenant_id, school_id, name, description, days_overdue, fee_type, fee_amount, fee_percentage, max_fee_amount, send_notification)
SELECT 
    t.id,
    s.id,
    'Late Fee - 15 Days',
    'Apply late fee 15 days after due date',
    15,
    'percentage',
    25.00,
    5.00,
    100.00,
    true
FROM tenants t
CROSS JOIN LATERAL (
    SELECT id FROM schools WHERE tenant_id = t.id LIMIT 1
) s
WHERE NOT EXISTS (
    SELECT 1 FROM delinquency_rules dr 
    WHERE dr.school_id = s.id AND dr.name = 'Late Fee - 15 Days'
)
ON CONFLICT DO NOTHING;
