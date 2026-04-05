-- Migration: Fee Installments and Carry Forward
-- Created: 2024-03-09
-- Description: Creates tables for installment plans, individual installments, fee carry forward, and payment reminders

-- ============================================
-- Table: fee_installment_plans
-- Description: Installment plan templates
-- ============================================
CREATE TABLE fee_installment_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL,
    plan_name VARCHAR(255) NOT NULL,
    total_amount DECIMAL(12, 2) NOT NULL CHECK (total_amount > 0),
    number_of_installments INTEGER NOT NULL CHECK (number_of_installments > 1),
    interval_days INTEGER NOT NULL DEFAULT 30 CHECK (interval_days > 0),
    late_fee_per_day DECIMAL(10, 2) NOT NULL DEFAULT 0 CHECK (late_fee_per_day >= 0),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_fee_installment_plans_school 
        FOREIGN KEY (school_id) REFERENCES saas_schools(id) ON DELETE CASCADE
);

COMMENT ON TABLE fee_installment_plans IS 'Templates for fee payment installment plans';
COMMENT ON COLUMN fee_installment_plans.interval_days IS 'Days between each installment due date';
COMMENT ON COLUMN fee_installment_plans.late_fee_per_day IS 'Late fee charged per day after due date';

-- Indexes for fee_installment_plans
CREATE INDEX idx_fee_installment_plans_school ON fee_installment_plans(school_id);

-- ============================================
-- Table: fee_installments
-- Description: Individual installments for a plan
-- ============================================
CREATE TABLE fee_installments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    plan_id UUID NOT NULL,
    installment_number INTEGER NOT NULL CHECK (installment_number > 0),
    amount DECIMAL(12, 2) NOT NULL CHECK (amount > 0),
    due_date DATE NOT NULL,
    paid_amount DECIMAL(12, 2) NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
    paid_date DATE,
    status VARCHAR(50) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'partially_paid', 'paid', 'overdue', 'waived')),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_fee_installments_plan 
        FOREIGN KEY (plan_id) REFERENCES fee_installment_plans(id) ON DELETE CASCADE,
    CONSTRAINT uq_fee_installments_number_plan 
        UNIQUE (plan_id, installment_number)
);

COMMENT ON TABLE fee_installments IS 'Individual installments within a payment plan';
COMMENT ON COLUMN fee_installments.paid_amount IS 'Amount paid so far for this installment';
COMMENT ON COLUMN fee_installments.paid_date IS 'Date when the installment was fully or partially paid';

-- Indexes for fee_installments
CREATE INDEX idx_fee_installments_plan ON fee_installments(plan_id);
CREATE INDEX idx_fee_installments_status ON fee_installments(status);
CREATE INDEX idx_fee_installments_due_date ON fee_installments(due_date);
CREATE INDEX idx_fee_installments_overdue_pending ON fee_installments(status, due_date) WHERE status = 'pending';
CREATE INDEX idx_fee_installments_overdue_partial ON fee_installments(status, due_date) WHERE status = 'partially_paid';

-- ============================================
-- Table: fee_carry_forwards
-- Description: Outstanding fees carried to next academic year
-- ============================================
CREATE TABLE fee_carry_forwards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL,
    student_id UUID NOT NULL,
    from_academic_year_id UUID NOT NULL,
    to_academic_year_id UUID NOT NULL,
    amount DECIMAL(12, 2) NOT NULL CHECK (amount > 0),
    description TEXT,
    is_paid BOOLEAN NOT NULL DEFAULT false,
    paid_date DATE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_fee_carry_forwards_school 
        FOREIGN KEY (school_id) REFERENCES saas_schools(id) ON DELETE CASCADE,
    CONSTRAINT fk_fee_carry_forwards_student 
        FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
    CONSTRAINT fk_fee_carry_forwards_from_year 
        FOREIGN KEY (from_academic_year_id) REFERENCES academic_years(id) ON DELETE RESTRICT,
    CONSTRAINT fk_fee_carry_forwards_to_year 
        FOREIGN KEY (to_academic_year_id) REFERENCES academic_years(id) ON DELETE RESTRICT,
    CONSTRAINT chk_different_years 
        CHECK (from_academic_year_id <> to_academic_year_id)
);

COMMENT ON TABLE fee_carry_forwards IS 'Outstanding fees carried forward to the next academic year';
COMMENT ON COLUMN fee_carry_forwards.amount IS 'Outstanding amount to be paid';

-- Indexes for fee_carry_forwards
CREATE INDEX idx_fee_carry_forwards_school ON fee_carry_forwards(school_id);
CREATE INDEX idx_fee_carry_forwards_student ON fee_carry_forwards(student_id);
CREATE INDEX idx_fee_carry_forwards_paid ON fee_carry_forwards(is_paid);
CREATE INDEX idx_fee_carry_forwards_years ON fee_carry_forwards(from_academic_year_id, to_academic_year_id);

-- ============================================
-- Table: fee_reminders
-- Description: Automated fee payment reminders
-- ============================================
CREATE TABLE fee_reminders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL,
    fee_id UUID NOT NULL,
    reminder_type VARCHAR(50) NOT NULL CHECK (reminder_type IN ('email', 'sms', 'push', 'whatsapp')),
    days_before INTEGER NOT NULL CHECK (days_before >= 0),
    is_sent BOOLEAN NOT NULL DEFAULT false,
    sent_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_fee_reminders_school 
        FOREIGN KEY (school_id) REFERENCES saas_schools(id) ON DELETE CASCADE,
    CONSTRAINT fk_fee_reminders_fee 
        FOREIGN KEY (fee_id) REFERENCES fee_master(id) ON DELETE CASCADE
);

COMMENT ON TABLE fee_reminders IS 'Automated reminders for upcoming fee payments';
COMMENT ON COLUMN fee_reminders.days_before IS 'Number of days before due date to send reminder';
COMMENT ON COLUMN fee_reminders.is_sent IS 'Whether the reminder has been sent';

-- Indexes for fee_reminders
CREATE INDEX idx_fee_reminders_school ON fee_reminders(school_id);
CREATE INDEX idx_fee_reminders_fee ON fee_reminders(fee_id);
CREATE INDEX idx_fee_reminders_sent ON fee_reminders(is_sent);
CREATE INDEX idx_fee_reminders_type ON fee_reminders(reminder_type);
