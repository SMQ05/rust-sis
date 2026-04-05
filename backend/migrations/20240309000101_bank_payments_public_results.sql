-- Migration: Bank Payments and Public Results Support Tables
-- Created: 2024-03-09

-- ============================================================================
-- Bank Payments Table
-- ============================================================================
CREATE TABLE IF NOT EXISTS bank_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id),
    student_id UUID NOT NULL REFERENCES students(id),
    invoice_id UUID NOT NULL REFERENCES saas_invoices(id),
    amount NUMERIC(12, 2) NOT NULL,
    bank_name VARCHAR(255) NOT NULL,
    branch_name VARCHAR(255),
    transaction_date DATE NOT NULL,
    transaction_reference VARCHAR(255) NOT NULL,
    receipt_image_url TEXT,
    status VARCHAR(50) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'rejected')),
    verified_by UUID REFERENCES users(id),
    verified_at TIMESTAMP WITH TIME ZONE,
    remarks TEXT,
    rejection_reason TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for bank_payments
CREATE INDEX IF NOT EXISTS idx_bank_payments_student_id ON bank_payments(student_id);
CREATE INDEX IF NOT EXISTS idx_bank_payments_invoice_id ON bank_payments(invoice_id);
CREATE INDEX IF NOT EXISTS idx_bank_payments_status ON bank_payments(status);
CREATE INDEX IF NOT EXISTS idx_bank_payments_transaction_reference ON bank_payments(transaction_reference);
CREATE INDEX IF NOT EXISTS idx_bank_payments_created_at ON bank_payments(created_at);

-- ============================================================================
-- Exam Admit Cards Table (for public result verification)
-- ============================================================================
CREATE TABLE IF NOT EXISTS exam_admit_cards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id),
    exam_id UUID NOT NULL REFERENCES exams(id),
    student_id UUID NOT NULL REFERENCES students(id),
    admit_card_number VARCHAR(100) NOT NULL UNIQUE,
    roll_number VARCHAR(50),
    exam_room_id UUID,
    seat_number VARCHAR(50),
    issue_date DATE NOT NULL DEFAULT CURRENT_DATE,
    expiry_date DATE,
    is_downloaded BOOLEAN DEFAULT FALSE,
    downloaded_at TIMESTAMP WITH TIME ZONE,
    downloaded_by UUID REFERENCES users(id),
    is_cancelled BOOLEAN DEFAULT FALSE,
    cancelled_at TIMESTAMP WITH TIME ZONE,
    cancellation_reason TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(exam_id, student_id)
);

-- Indexes for exam_admit_cards
CREATE INDEX IF NOT EXISTS idx_exam_admit_cards_exam_id ON exam_admit_cards(exam_id);
CREATE INDEX IF NOT EXISTS idx_exam_admit_cards_student_id ON exam_admit_cards(student_id);
CREATE INDEX IF NOT EXISTS idx_exam_admit_cards_number ON exam_admit_cards(admit_card_number);
CREATE INDEX IF NOT EXISTS idx_exam_admit_cards_exam_student ON exam_admit_cards(exam_id, student_id);

-- ============================================================================
-- Result Certificates Table (for authenticity verification)
-- ============================================================================
CREATE TABLE IF NOT EXISTS result_certificates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id),
    report_card_id UUID NOT NULL REFERENCES report_cards(id),
    student_id UUID NOT NULL REFERENCES students(id),
    exam_id UUID NOT NULL REFERENCES exams(id),
    certificate_number VARCHAR(100) NOT NULL UNIQUE,
    issue_date DATE NOT NULL DEFAULT CURRENT_DATE,
    verification_code VARCHAR(100),
    qr_code_data TEXT,
    is_revoked BOOLEAN DEFAULT FALSE,
    revoked_at TIMESTAMP WITH TIME ZONE,
    revocation_reason TEXT,
    issued_by UUID REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for result_certificates
CREATE INDEX IF NOT EXISTS idx_result_certificates_report_card ON result_certificates(report_card_id);
CREATE INDEX IF NOT EXISTS idx_result_certificates_number ON result_certificates(certificate_number);
CREATE INDEX IF NOT EXISTS idx_result_certificates_student ON result_certificates(student_id);
CREATE INDEX IF NOT EXISTS idx_result_certificates_exam ON result_certificates(exam_id);

-- ============================================================================
-- Update triggers for timestamps
-- ============================================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_bank_payments_updated_at BEFORE UPDATE ON bank_payments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_exam_admit_cards_updated_at BEFORE UPDATE ON exam_admit_cards
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_result_certificates_updated_at BEFORE UPDATE ON result_certificates
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
