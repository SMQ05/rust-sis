-- Migration: Multi-Campus Head Module Support Tables
-- Created: 2026-03-14
-- Description: Creates tables for organization policies, audit logging, and fee refunds needed by multi-campus head module

-- ============================================
-- Table: organization_policies
-- Description: Organization-wide policies that apply to multiple campuses
-- ============================================
CREATE TABLE IF NOT EXISTS organization_policies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    title VARCHAR(255) NOT NULL,
    description TEXT,
    policy_type VARCHAR(50) NOT NULL, -- 'academic', 'disciplinary', 'financial', 'operational', etc.
    
    -- Which campuses this applies to
    applies_to_campuses TEXT[] DEFAULT ARRAY['all']::TEXT[],
    
    -- Status
    is_active BOOLEAN DEFAULT true,
    
    -- Effective period
    effective_from DATE,
    effective_until DATE,
    
    -- Audit
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

COMMENT ON TABLE organization_policies IS 'Organization-wide policies managed by Multi-Campus Head';
COMMENT ON COLUMN organization_policies.applies_to_campuses IS 'Array of campus codes this policy applies to, or ["all"] for all campuses';

-- Indexes for organization_policies
CREATE INDEX IF NOT EXISTS idx_org_policies_school ON organization_policies(school_id);
CREATE INDEX IF NOT EXISTS idx_org_policies_type ON organization_policies(policy_type);
CREATE INDEX IF NOT EXISTS idx_org_policies_active ON organization_policies(is_active);
CREATE INDEX IF NOT EXISTS idx_org_policies_dates ON organization_policies(effective_from, effective_until);

-- Trigger for updated_at
DROP TRIGGER IF EXISTS update_org_policies_updated_at ON organization_policies;
CREATE TRIGGER update_org_policies_updated_at
    BEFORE UPDATE ON organization_policies
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- Table: audit_logs
-- Description: Comprehensive audit logging for organization-level actions
-- ============================================
CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID REFERENCES saas_schools(id) ON DELETE CASCADE,
    campus_id UUID REFERENCES campuses(id) ON DELETE SET NULL,
    
    -- Action details
    action VARCHAR(100) NOT NULL, -- 'create', 'update', 'delete', 'suspend', 'freeze_financial', etc.
    entity_type VARCHAR(50) NOT NULL, -- 'campus', 'policy', 'user', 'emergency_action', etc.
    entity_id UUID NOT NULL,
    
    -- Who performed the action
    performed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    performed_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- IP address and user agent for security
    ip_address INET,
    user_agent TEXT,
    
    -- Additional details
    details JSONB DEFAULT '{}',
    
    -- Old and new values for updates
    old_values JSONB,
    new_values JSONB,
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);

COMMENT ON TABLE audit_logs IS 'Audit trail for all organization-level actions';

-- Indexes for audit_logs
CREATE INDEX IF NOT EXISTS idx_audit_logs_school ON audit_logs(school_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_campus ON audit_logs(campus_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs(action);
CREATE INDEX IF EXISTS idx_audit_logs_entity ON audit_logs(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_performed_by ON audit_logs(performed_by);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_details ON audit_logs USING GIN(details);

-- ============================================
-- Table: fee_refunds
-- Description: Fee refund records for financial tracking
-- ============================================
CREATE TABLE IF NOT EXISTS fee_refunds (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    campus_id UUID REFERENCES campuses(id) ON DELETE SET NULL,
    
    -- Reference to original collection
    collection_id UUID REFERENCES fee_collections(id),
    student_id UUID NOT NULL REFERENCES students(id),
    
    -- Refund details
    amount DECIMAL(10,2) NOT NULL,
    reason TEXT NOT NULL,
    refund_type VARCHAR(50) DEFAULT 'withdrawal', -- 'withdrawal', 'duplicate_payment', 'excess_payment', 'other'
    
    -- Refund method
    refund_method VARCHAR(50) NOT NULL, -- 'cash', 'bank_transfer', 'cheque', 'original_payment_method'
    bank_name VARCHAR(100),
    bank_account_no VARCHAR(50),
    cheque_no VARCHAR(50),
    transaction_id VARCHAR(100),
    
    -- Status
    status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'processed', 'failed')),
    
    -- Approval workflow
    requested_by UUID REFERENCES staff(id),
    requested_at TIMESTAMPTZ DEFAULT NOW(),
    approved_by UUID REFERENCES staff(id),
    approved_at TIMESTAMPTZ,
    processed_by UUID REFERENCES staff(id),
    processed_at TIMESTAMPTZ,
    processed_date DATE,
    
    -- Rejection reason
    rejection_reason TEXT,
    
    -- Notes
    notes TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

COMMENT ON TABLE fee_refunds IS 'Records of fee refunds processed by the finance module';

-- Indexes for fee_refunds
CREATE INDEX IF NOT EXISTS idx_fee_refunds_school ON fee_refunds(school_id);
CREATE INDEX IF NOT EXISTS idx_fee_refunds_campus ON fee_refunds(campus_id);
CREATE INDEX IF NOT EXISTS idx_fee_refunds_student ON fee_refunds(student_id);
CREATE INDEX IF NOT EXISTS idx_fee_refunds_status ON fee_refunds(status);
CREATE INDEX IF NOT EXISTS idx_fee_refunds_date ON fee_refunds(processed_date);
CREATE INDEX IF NOT EXISTS idx_fee_refunds_requested_at ON fee_refunds(requested_at);

-- Trigger for updated_at
DROP TRIGGER IF EXISTS update_fee_refunds_updated_at ON fee_refunds;
CREATE TRIGGER update_fee_refunds_updated_at
    BEFORE UPDATE ON fee_refunds
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- Add notification columns for multi-campus targeting
-- ============================================

-- Add target_campuses column to notifications if not exists
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'notifications' AND column_name = 'target_campuses') THEN
        ALTER TABLE notifications ADD COLUMN target_campuses TEXT[] DEFAULT ARRAY['all']::TEXT[];
    END IF;
END $$;

-- Add sender_id column to notifications if not exists
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'notifications' AND column_name = 'sender_id') THEN
        ALTER TABLE notifications ADD COLUMN sender_id UUID REFERENCES users(id);
    END IF;
END $$;

-- Add school_id column to notifications if not exists
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'notifications' AND column_name = 'school_id') THEN
        ALTER TABLE notifications ADD COLUMN school_id UUID REFERENCES saas_schools(id);
    END IF;
END $$;

-- Add unique constraint to system_settings if not exists
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints 
                   WHERE table_name = 'system_settings' AND constraint_name = 'uq_system_settings_school_key') THEN
        ALTER TABLE system_settings ADD CONSTRAINT uq_system_settings_school_key UNIQUE (school_id, setting_key);
    END IF;
END $$;

-- ============================================
-- Add school_id to campus_settings if not exists
-- ============================================
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'campus_settings' AND column_name = 'school_id') THEN
        ALTER TABLE campus_settings ADD COLUMN school_id UUID REFERENCES saas_schools(id);
    END IF;
END $$;

-- Add unique constraint to campus_settings if not exists
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints 
                   WHERE table_name = 'campus_settings' AND constraint_name = 'uq_campus_settings_campus_key') THEN
        ALTER TABLE campus_settings ADD CONSTRAINT uq_campus_settings_campus_key UNIQUE (campus_id, setting_key);
    END IF;
END $$;
