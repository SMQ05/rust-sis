-- Fees Carry Forward System
-- Carry forward unpaid fees from previous sessions

-- Fee Carry Forward Records
CREATE TABLE IF NOT EXISTS fee_carry_forward (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES saas_schools(id),
    
    -- Student
    student_id UUID NOT NULL REFERENCES students(id),
    
    -- From Session
    from_academic_year_id UUID NOT NULL REFERENCES academic_years(id),
    
    -- To Session
    to_academic_year_id UUID NOT NULL REFERENCES academic_years(id),
    
    -- Amount Details
    total_carry_forward_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    
    -- Status
    status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'partially_paid', 'paid', 'waived')),
    
    -- Waive Details (if waived)
    waived_amount DECIMAL(12,2) DEFAULT 0.00,
    waived_by UUID REFERENCES users(id),
    waived_at TIMESTAMP WITH TIME ZONE,
    waive_reason TEXT,
    
    -- Notes
    notes TEXT,
    
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    UNIQUE(school_id, student_id, from_academic_year_id, to_academic_year_id)
);

CREATE INDEX idx_fee_carry_forward_school ON fee_carry_forward(school_id);
CREATE INDEX idx_fee_carry_forward_student ON fee_carry_forward(student_id);
CREATE INDEX idx_fee_carry_forward_from_year ON fee_carry_forward(from_academic_year_id);
CREATE INDEX idx_fee_carry_forward_status ON fee_carry_forward(status);

-- Fee Carry Forward Details (Breakdown of carried forward fees)
CREATE TABLE IF NOT EXISTS fee_carry_forward_details (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES saas_schools(id),
    carry_forward_id UUID NOT NULL REFERENCES fee_carry_forward(id) ON DELETE CASCADE,
    
    -- Original Fee Installment
    original_fee_installment_id UUID,
    fee_type_id UUID REFERENCES fee_types(id),
    
    -- Amount
    amount DECIMAL(12,2) NOT NULL,
    paid_amount DECIMAL(12,2) DEFAULT 0.00,
    balance_amount DECIMAL(12,2) NOT NULL,
    
    -- Status
    status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'waived')),
    
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_fee_carry_forward_details_carry_id ON fee_carry_forward_details(carry_forward_id);
CREATE INDEX idx_fee_carry_forward_details_status ON fee_carry_forward_details(status);

-- Fine Reports (Late fee fine tracking)
CREATE TABLE IF NOT EXISTS fee_fines (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES saas_schools(id),
    academic_year_id UUID NOT NULL REFERENCES academic_years(id),
    
    -- Related Fee
    fee_installment_id UUID NOT NULL REFERENCES fee_installments(id),
    fee_collection_id UUID REFERENCES fee_collections(id), -- if paid with collection
    
    -- Fine Details
    fine_type VARCHAR(100) NOT NULL, -- late_payment, bounce, etc.
    fine_amount DECIMAL(12,2) NOT NULL,
    
    -- Calculation
    days_late INTEGER,
    fine_rate DECIMAL(12,2), -- per day or fixed
    
    -- Status
    status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'waived')),
    
    -- Payment
    paid_amount DECIMAL(12,2) DEFAULT 0.00,
    paid_at TIMESTAMP WITH TIME ZONE,
    
    -- Waive Details
    waived_amount DECIMAL(12,2) DEFAULT 0.00,
    waived_by UUID REFERENCES users(id),
    waived_at TIMESTAMP WITH TIME ZONE,
    waive_reason TEXT,
    
    -- Remarks
    remarks TEXT,
    
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_fee_fines_school ON fee_fines(school_id);
CREATE INDEX idx_fee_fines_installment ON fee_fines(fee_installment_id);
CREATE INDEX idx_fee_fines_status ON fee_fines(status);
CREATE INDEX idx_fee_fines_type ON fee_fines(fine_type);

-- Fine Report Summary (for quick reporting)
CREATE TABLE IF NOT EXISTS fee_fine_summaries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES saas_schools(id),
    academic_year_id UUID NOT NULL REFERENCES academic_years(id),
    
    report_type VARCHAR(50) NOT NULL, -- daily, monthly, class_wise, etc.
    report_date DATE NOT NULL,
    
    -- Summary
    total_fines DECIMAL(12,2) DEFAULT 0.00,
    total_paid DECIMAL(12,2) DEFAULT 0.00,
    total_waived DECIMAL(12,2) DEFAULT 0.00,
    total_pending DECIMAL(12,2) DEFAULT 0.00,
    
    -- Breakdown (JSONB)
    breakdown JSONB, -- { "late_payment": 5000, "bounce": 2000, ... }
    
    generated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    generated_by UUID REFERENCES users(id),
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    UNIQUE(school_id, academic_year_id, report_type, report_date)
);

CREATE INDEX idx_fee_fine_summaries_school ON fee_fine_summaries(school_id);
CREATE INDEX idx_fee_fine_summaries_date ON fee_fine_summaries(report_date);

-- Trigger to update fine summaries
CREATE OR REPLACE FUNCTION update_fee_fine_summary()
RETURNS TRIGGER AS $$
DECLARE
    v_academic_year_id UUID;
    v_report_date DATE;
BEGIN
    -- Get academic year id from fee installment
    SELECT fi.academic_year_id INTO v_academic_year_id
    FROM fee_installments fi
    WHERE fi.id = NEW.fee_installment_id;
    
    v_report_date := CURRENT_DATE;
    
    -- Update or insert daily summary
    INSERT INTO fee_fine_summaries (
        school_id, academic_year_id, report_type, report_date,
        total_fines, total_paid, total_waived, total_pending
    )
    SELECT 
        school_id,
        academic_year_id,
        'daily',
        v_report_date,
        SUM(fine_amount),
        SUM(CASE WHEN status = 'paid' THEN paid_amount ELSE 0 END),
        SUM(CASE WHEN status = 'waived' THEN waived_amount ELSE 0 END),
        SUM(CASE WHEN status = 'pending' THEN fine_amount ELSE 0 END)
    FROM fee_fines
    WHERE school_id = NEW.school_id 
      AND academic_year_id = v_academic_year_id
      AND DATE(created_at) = v_report_date
    GROUP BY school_id, academic_year_id
    ON CONFLICT (school_id, academic_year_id, report_type, report_date)
    DO UPDATE SET
        total_fines = EXCLUDED.total_fines,
        total_paid = EXCLUDED.total_paid,
        total_waived = EXCLUDED.total_waived,
        total_pending = EXCLUDED.total_pending,
        updated_at = CURRENT_TIMESTAMP;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_fee_fine_summary
AFTER INSERT OR UPDATE ON fee_fines
FOR EACH ROW EXECUTE FUNCTION update_fee_fine_summary();
