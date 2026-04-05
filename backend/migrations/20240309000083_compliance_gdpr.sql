-- Migration: Compliance, GDPR & Data Retention Module
-- Created: 2024-03-09
-- Description: Creates tables for data retention policies, GDPR compliance, consent management, and audit compliance

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- Table: data_retention_policies
-- Description: Defines data retention policies for different entity types
-- ============================================
CREATE TABLE data_retention_policies (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    policy_name VARCHAR(255) NOT NULL,
    entity_type VARCHAR(100) NOT NULL,
    retention_period_days INTEGER NOT NULL CHECK (retention_period_days > 0),
    auto_delete BOOLEAN NOT NULL DEFAULT false,
    archive_before_delete BOOLEAN NOT NULL DEFAULT false,
    archive_location VARCHAR(500),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_by UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE data_retention_policies IS 'Stores data retention policies for different entity types';
COMMENT ON COLUMN data_retention_policies.entity_type IS 'Type of entity this policy applies to (e.g., user_data, logs, documents)';
COMMENT ON COLUMN data_retention_policies.retention_period_days IS 'Number of days to retain data before action';
COMMENT ON COLUMN data_retention_policies.auto_delete IS 'Whether to automatically delete data after retention period';
COMMENT ON COLUMN data_retention_policies.archive_before_delete IS 'Whether to archive data before deletion';

-- Indexes for data_retention_policies
CREATE INDEX idx_retention_policies_entity_type ON data_retention_policies(entity_type);
CREATE INDEX idx_retention_policies_is_active ON data_retention_policies(is_active);
CREATE INDEX idx_retention_policies_created_by ON data_retention_policies(created_by);

-- ============================================
-- Table: data_subject_requests
-- Description: Tracks GDPR data subject access requests (DSAR)
-- ============================================
CREATE TABLE data_subject_requests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    request_type VARCHAR(50) NOT NULL CHECK (request_type IN ('access', 'deletion', 'portability', 'restriction', 'objection')),
    user_id UUID NOT NULL,
    request_status VARCHAR(50) NOT NULL DEFAULT 'pending' CHECK (request_status IN ('pending', 'in_progress', 'completed', 'rejected')),
    request_details TEXT,
    identity_verified BOOLEAN NOT NULL DEFAULT false,
    verification_method VARCHAR(100),
    completed_at TIMESTAMPTZ,
    response_data_url VARCHAR(1000),
    rejection_reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE data_subject_requests IS 'Tracks GDPR data subject requests (access, deletion, portability, etc.)';
COMMENT ON COLUMN data_subject_requests.request_type IS 'Type of data subject request: access, deletion, portability, restriction, or objection';
COMMENT ON COLUMN data_subject_requests.request_status IS 'Current status: pending, in_progress, completed, or rejected';
COMMENT ON COLUMN data_subject_requests.identity_verified IS 'Whether the requester identity has been verified';

-- Indexes for data_subject_requests
CREATE INDEX idx_dsr_user_id ON data_subject_requests(user_id);
CREATE INDEX idx_dsr_request_type ON data_subject_requests(request_type);
CREATE INDEX idx_dsr_request_status ON data_subject_requests(request_status);
CREATE INDEX idx_dsr_created_at ON data_subject_requests(created_at);
CREATE INDEX idx_dsr_user_type_status ON data_subject_requests(user_id, request_type, request_status);

-- ============================================
-- Table: consent_records
-- Description: Records user consent for various data processing activities
-- ============================================
CREATE TABLE consent_records (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL,
    consent_type VARCHAR(50) NOT NULL CHECK (consent_type IN ('marketing', 'analytics', 'third_party')),
    consent_given BOOLEAN NOT NULL DEFAULT false,
    consent_version VARCHAR(50) NOT NULL,
    ip_address INET,
    user_agent TEXT,
    withdrawn_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE consent_records IS 'Records user consent for marketing, analytics, and third-party data processing';
COMMENT ON COLUMN consent_records.consent_type IS 'Type of consent: marketing, analytics, or third_party';
COMMENT ON COLUMN consent_records.consent_version IS 'Version of consent terms agreed to';
COMMENT ON COLUMN consent_records.withdrawn_at IS 'Timestamp when consent was withdrawn (if applicable)';

-- Indexes for consent_records
CREATE INDEX idx_consent_user_id ON consent_records(user_id);
CREATE INDEX idx_consent_type ON consent_records(consent_type);
CREATE INDEX idx_consent_user_type ON consent_records(user_id, consent_type);
CREATE INDEX idx_consent_withdrawn ON consent_records(withdrawn_at) WHERE withdrawn_at IS NOT NULL;

-- ============================================
-- Table: privacy_impact_assessments
-- Description: Privacy Impact Assessments (PIA/DPIA) for systems and modules
-- ============================================
CREATE TABLE privacy_impact_assessments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    assessment_name VARCHAR(255) NOT NULL,
    system_module VARCHAR(200) NOT NULL,
    data_types JSONB NOT NULL DEFAULT '[]',
    risk_level VARCHAR(20) NOT NULL CHECK (risk_level IN ('low', 'medium', 'high')),
    assessment_findings TEXT,
    mitigation_measures TEXT,
    approved_by UUID,
    approved_at TIMESTAMPTZ,
    review_date DATE NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE privacy_impact_assessments IS 'Privacy Impact Assessments (PIA/DPIA) for systems handling personal data';
COMMENT ON COLUMN privacy_impact_assessments.data_types IS 'JSON array of data types processed by this system';
COMMENT ON COLUMN privacy_impact_assessments.risk_level IS 'Privacy risk level: low, medium, or high';
COMMENT ON COLUMN privacy_impact_assessments.review_date IS 'Date when assessment should be reviewed';

-- Indexes for privacy_impact_assessments
CREATE INDEX idx_pia_system_module ON privacy_impact_assessments(system_module);
CREATE INDEX idx_pia_risk_level ON privacy_impact_assessments(risk_level);
CREATE INDEX idx_pia_review_date ON privacy_impact_assessments(review_date);
CREATE INDEX idx_pia_approved_by ON privacy_impact_assessments(approved_by);

-- ============================================
-- Table: audit_compliance_checks
-- Description: Compliance audit checks and findings
-- ============================================
CREATE TABLE audit_compliance_checks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    check_name VARCHAR(255) NOT NULL,
    compliance_framework VARCHAR(50) NOT NULL CHECK (compliance_framework IN ('GDPR', 'COPPA', 'FERPA', 'PCI_DSS')),
    check_status VARCHAR(20) NOT NULL CHECK (check_status IN ('pass', 'fail', 'warning')),
    findings JSONB DEFAULT '[]',
    remediation_plan TEXT,
    assigned_to UUID,
    due_date DATE,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE audit_compliance_checks IS 'Compliance audit checks for various frameworks (GDPR, COPPA, FERPA, PCI DSS)';
COMMENT ON COLUMN audit_compliance_checks.compliance_framework IS 'Compliance framework: GDPR, COPPA, FERPA, or PCI_DSS';
COMMENT ON COLUMN audit_compliance_checks.check_status IS 'Status: pass, fail, or warning';
COMMENT ON COLUMN audit_compliance_checks.findings IS 'JSON array of audit findings';

-- Indexes for audit_compliance_checks
CREATE INDEX idx_audit_framework ON audit_compliance_checks(compliance_framework);
CREATE INDEX idx_audit_status ON audit_compliance_checks(check_status);
CREATE INDEX idx_audit_assigned_to ON audit_compliance_checks(assigned_to);
CREATE INDEX idx_audit_due_date ON audit_compliance_checks(due_date);
CREATE INDEX idx_audit_framework_status ON audit_compliance_checks(compliance_framework, check_status);

-- ============================================
-- Table: data_breach_records
-- Description: Records of data breach incidents
-- ============================================
CREATE TABLE data_breach_records (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    breach_discovery_date DATE NOT NULL,
    breach_description TEXT NOT NULL,
    affected_data_types JSONB NOT NULL DEFAULT '[]',
    affected_user_count INTEGER CHECK (affected_user_count >= 0),
    severity VARCHAR(20) NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
    containment_measures TEXT,
    notification_sent BOOLEAN NOT NULL DEFAULT false,
    notification_date TIMESTAMPTZ,
    regulatory_notified BOOLEAN NOT NULL DEFAULT false,
    root_cause_analysis TEXT,
    lessons_learned TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE data_breach_records IS 'Records of data breach incidents and responses';
COMMENT ON COLUMN data_breach_records.breach_discovery_date IS 'Date when the breach was discovered';
COMMENT ON COLUMN data_breach_records.affected_data_types IS 'JSON array of data types involved in breach';
COMMENT ON COLUMN data_breach_records.severity IS 'Severity level: low, medium, high, or critical';
COMMENT ON COLUMN data_breach_records.notification_sent IS 'Whether affected users were notified';
COMMENT ON COLUMN data_breach_records.regulatory_notified IS 'Whether regulatory authorities were notified';

-- Indexes for data_breach_records
CREATE INDEX idx_breach_discovery_date ON data_breach_records(breach_discovery_date);
CREATE INDEX idx_breach_severity ON data_breach_records(severity);
CREATE INDEX idx_breach_notification_sent ON data_breach_records(notification_sent);
CREATE INDEX idx_breach_regulatory_notified ON data_breach_records(regulatory_notified);
CREATE INDEX idx_breach_created_at ON data_breach_records(created_at);

-- ============================================
-- Table: legal_holds
-- Description: Legal hold records for litigation and investigations
-- ============================================
CREATE TABLE legal_holds (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    hold_name VARCHAR(255) NOT NULL,
    case_reference VARCHAR(200) NOT NULL,
    description TEXT,
    affected_entities JSONB NOT NULL DEFAULT '[]',
    hold_start_date DATE NOT NULL,
    hold_end_date DATE,
    is_active BOOLEAN NOT NULL DEFAULT true,
    initiated_by UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_hold_dates CHECK (hold_end_date IS NULL OR hold_end_date >= hold_start_date)
);

COMMENT ON TABLE legal_holds IS 'Legal hold records for litigation and investigations';
COMMENT ON COLUMN legal_holds.case_reference IS 'Reference number or name for the legal case';
COMMENT ON COLUMN legal_holds.affected_entities IS 'JSON array of entities/users under legal hold';
COMMENT ON COLUMN legal_holds.hold_start_date IS 'Date when legal hold becomes effective';
COMMENT ON COLUMN legal_holds.hold_end_date IS 'Date when legal hold is lifted (null if ongoing)';

-- Indexes for legal_holds
CREATE INDEX idx_legal_hold_case_reference ON legal_holds(case_reference);
CREATE INDEX idx_legal_hold_is_active ON legal_holds(is_active);
CREATE INDEX idx_legal_hold_start_date ON legal_holds(hold_start_date);
CREATE INDEX idx_legal_hold_initiated_by ON legal_holds(initiated_by);

-- ============================================
-- Table: document_retention_schedules
-- Description: Retention schedules for different document categories
-- ============================================
CREATE TABLE document_retention_schedules (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    document_category VARCHAR(200) NOT NULL,
    retention_years INTEGER NOT NULL CHECK (retention_years >= 0),
    disposition_action VARCHAR(50) NOT NULL CHECK (disposition_action IN ('delete', 'archive', 'permanent')),
    trigger_event VARCHAR(200) NOT NULL,
    legal_basis VARCHAR(500),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE document_retention_schedules IS 'Retention schedules for different document categories';
COMMENT ON COLUMN document_retention_schedules.retention_years IS 'Number of years to retain documents (0 for immediate)';
COMMENT ON COLUMN document_retention_schedules.disposition_action IS 'Action after retention: delete, archive, or permanent';
COMMENT ON COLUMN document_retention_schedules.trigger_event IS 'Event that starts retention period (e.g., contract_end, graduation)';
COMMENT ON COLUMN document_retention_schedules.legal_basis IS 'Legal or regulatory basis for retention period';

-- Indexes for document_retention_schedules
CREATE INDEX idx_doc_retention_category ON document_retention_schedules(document_category);
CREATE INDEX idx_doc_retention_disposition ON document_retention_schedules(disposition_action);

-- ============================================
-- Table: user_data_exports
-- Description: User data export requests and downloads
-- ============================================
CREATE TABLE user_data_exports (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL,
    export_format VARCHAR(20) NOT NULL CHECK (export_format IN ('json', 'csv', 'xml')),
    export_status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (export_status IN ('pending', 'ready', 'expired')),
    export_url VARCHAR(1000),
    file_size_bytes BIGINT CHECK (file_size_bytes >= 0),
    expires_at TIMESTAMPTZ,
    requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE user_data_exports IS 'User data export requests for GDPR portability';
COMMENT ON COLUMN user_data_exports.export_format IS 'Export format: json, csv, or xml';
COMMENT ON COLUMN user_data_exports.export_status IS 'Status: pending, ready, or expired';
COMMENT ON COLUMN user_data_exports.expires_at IS 'When the export link expires';

-- Indexes for user_data_exports
CREATE INDEX idx_data_export_user_id ON user_data_exports(user_id);
CREATE INDEX idx_data_export_status ON user_data_exports(export_status);
CREATE INDEX idx_data_export_expires_at ON user_data_exports(expires_at);
CREATE INDEX idx_data_export_user_status ON user_data_exports(user_id, export_status);

-- ============================================
-- Triggers for updated_at columns
-- ============================================

-- Function to automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create triggers for all tables with updated_at
CREATE TRIGGER trigger_data_retention_policies_updated_at
    BEFORE UPDATE ON data_retention_policies
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_data_subject_requests_updated_at
    BEFORE UPDATE ON data_subject_requests
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_consent_records_updated_at
    BEFORE UPDATE ON consent_records
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_privacy_impact_assessments_updated_at
    BEFORE UPDATE ON privacy_impact_assessments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_audit_compliance_checks_updated_at
    BEFORE UPDATE ON audit_compliance_checks
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_data_breach_records_updated_at
    BEFORE UPDATE ON data_breach_records
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_legal_holds_updated_at
    BEFORE UPDATE ON legal_holds
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_document_retention_schedules_updated_at
    BEFORE UPDATE ON document_retention_schedules
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Note: user_data_exports does not need updated_at trigger as it uses completed_at for status changes

-- ============================================
-- Additional Constraints and Validation
-- ============================================

-- Ensure data_subject_requests completed_at is set when status is completed
CREATE OR REPLACE FUNCTION check_dsr_completion()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.request_status = 'completed' AND NEW.completed_at IS NULL THEN
        NEW.completed_at = NOW();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_check_dsr_completion
    BEFORE INSERT OR UPDATE ON data_subject_requests
    FOR EACH ROW EXECUTE FUNCTION check_dsr_completion();

-- Ensure audit_compliance_checks completed_at is set when status changes
CREATE OR REPLACE FUNCTION check_audit_completion()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.check_status = 'pass' AND NEW.completed_at IS NULL THEN
        NEW.completed_at = NOW();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_check_audit_completion
    BEFORE INSERT OR UPDATE ON audit_compliance_checks
    FOR EACH ROW EXECUTE FUNCTION check_audit_completion();

-- ============================================
-- Row Level Security (RLS) Policies
-- ============================================

-- Enable RLS on tables that may contain sensitive data
ALTER TABLE data_subject_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE consent_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_data_exports ENABLE ROW LEVEL SECURITY;
ALTER TABLE data_breach_records ENABLE ROW LEVEL SECURITY;

-- Note: Actual RLS policies should be defined based on application roles
-- These are placeholder comments for implementation
COMMENT ON TABLE data_subject_requests IS 'RLS: Restrict access based on user role and assigned requests';
COMMENT ON TABLE consent_records IS 'RLS: Users can only view their own consent records';
COMMENT ON TABLE user_data_exports IS 'RLS: Users can only view their own data exports';
COMMENT ON TABLE data_breach_records IS 'RLS: Restrict to compliance officers and admins';
