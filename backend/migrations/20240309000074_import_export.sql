-- Migration: Data Import/Export Module
-- Created: 2024-03-09
-- Description: Creates tables for data import/export functionality, bulk operations, 
--              validation rules, and API integrations

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================================
-- TABLE: import_jobs
-- Description: Tracks data import operations with progress and status
-- ============================================================================
CREATE TABLE import_jobs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    job_name VARCHAR(255) NOT NULL,
    import_type VARCHAR(50) NOT NULL CHECK (import_type IN ('students', 'staff', 'fee_payments', 'marks', 'attendance')),
    file_url TEXT NOT NULL,
    file_format VARCHAR(20) NOT NULL CHECK (file_format IN ('csv', 'excel', 'json')),
    file_size_bytes BIGINT NOT NULL DEFAULT 0,
    total_rows INTEGER NOT NULL DEFAULT 0,
    processed_rows INTEGER NOT NULL DEFAULT 0,
    success_rows INTEGER NOT NULL DEFAULT 0,
    failed_rows INTEGER NOT NULL DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed', 'cancelled')),
    error_log JSONB DEFAULT '[]'::jsonb,
    mapping_config JSONB DEFAULT '{}'::jsonb,
    validation_rules JSONB DEFAULT '{}'::jsonb,
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    initiated_by UUID NOT NULL REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    -- Constraints
    CONSTRAINT chk_processed_rows CHECK (processed_rows <= total_rows),
    CONSTRAINT chk_success_failed_rows CHECK (success_rows + failed_rows <= processed_rows),
    CONSTRAINT chk_file_size CHECK (file_size_bytes >= 0)
);

-- Comments
COMMENT ON TABLE import_jobs IS 'Tracks data import operations with progress tracking and error logging';
COMMENT ON COLUMN import_jobs.import_type IS 'Type of data being imported: students, staff, fee_payments, marks, attendance';
COMMENT ON COLUMN import_jobs.file_format IS 'Format of the import file: csv, excel, json';
COMMENT ON COLUMN import_jobs.status IS 'Current status: pending, processing, completed, failed, cancelled';
COMMENT ON COLUMN import_jobs.mapping_config IS 'JSON configuration for field-to-column mappings';
COMMENT ON COLUMN import_jobs.validation_rules IS 'JSON configuration for validation rules applied during import';
COMMENT ON COLUMN import_jobs.error_log IS 'JSON array of general errors encountered during import';

-- Indexes
CREATE INDEX idx_import_jobs_status ON import_jobs(status);
CREATE INDEX idx_import_jobs_import_type ON import_jobs(import_type);
CREATE INDEX idx_import_jobs_initiated_by ON import_jobs(initiated_by);
CREATE INDEX idx_import_jobs_created_at ON import_jobs(created_at DESC);
CREATE INDEX idx_import_jobs_status_created_at ON import_jobs(status, created_at DESC);

-- ============================================================================
-- TABLE: import_error_logs
-- Description: Detailed error logs for individual rows in import jobs
-- ============================================================================
CREATE TABLE import_error_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    import_job_id UUID NOT NULL REFERENCES import_jobs(id) ON DELETE CASCADE,
    row_number INTEGER NOT NULL,
    error_type VARCHAR(50) NOT NULL CHECK (error_type IN ('validation', 'duplicate', 'missing_field', 'format_error')),
    error_message TEXT NOT NULL,
    raw_data JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_resolved BOOLEAN NOT NULL DEFAULT FALSE,
    resolved_by UUID REFERENCES users(id) ON DELETE SET NULL,
    resolved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    -- Constraints
    CONSTRAINT chk_row_number CHECK (row_number > 0)
);

-- Comments
COMMENT ON TABLE import_error_logs IS 'Detailed error logs for individual rows that failed during import';
COMMENT ON COLUMN import_error_logs.error_type IS 'Type of error: validation, duplicate, missing_field, format_error';
COMMENT ON COLUMN import_error_logs.raw_data IS 'JSON representation of the raw data that caused the error';
COMMENT ON COLUMN import_error_logs.is_resolved IS 'Whether the error has been manually resolved';

-- Indexes
CREATE INDEX idx_import_error_logs_job_id ON import_error_logs(import_job_id);
CREATE INDEX idx_import_error_logs_error_type ON import_error_logs(error_type);
CREATE INDEX idx_import_error_logs_is_resolved ON import_error_logs(is_resolved);
CREATE INDEX idx_import_error_logs_job_resolved ON import_error_logs(import_job_id, is_resolved);
CREATE INDEX idx_import_error_logs_row_number ON import_error_logs(import_job_id, row_number);

-- ============================================================================
-- TABLE: export_jobs
-- Description: Tracks data export operations with download management
-- ============================================================================
CREATE TABLE export_jobs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    job_name VARCHAR(255) NOT NULL,
    export_type VARCHAR(50) NOT NULL,
    filter_criteria JSONB NOT NULL DEFAULT '{}'::jsonb,
    file_url TEXT,
    file_format VARCHAR(20) NOT NULL CHECK (file_format IN ('csv', 'excel', 'json', 'pdf')),
    file_size_bytes BIGINT DEFAULT 0,
    total_records INTEGER NOT NULL DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed', 'expired')),
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ,
    download_count INTEGER NOT NULL DEFAULT 0,
    last_downloaded_at TIMESTAMPTZ,
    initiated_by UUID NOT NULL REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    -- Constraints
    CONSTRAINT chk_file_size_export CHECK (file_size_bytes >= 0),
    CONSTRAINT chk_download_count CHECK (download_count >= 0),
    CONSTRAINT chk_total_records CHECK (total_records >= 0)
);

-- Comments
COMMENT ON TABLE export_jobs IS 'Tracks data export operations with file generation and download tracking';
COMMENT ON COLUMN export_jobs.filter_criteria IS 'JSON filters applied to the export query';
COMMENT ON COLUMN export_jobs.file_format IS 'Export format: csv, excel, json, pdf';
COMMENT ON COLUMN export_jobs.expires_at IS 'When the export file should be considered expired/deleted';
COMMENT ON COLUMN export_jobs.download_count IS 'Number of times the export has been downloaded';

-- Indexes
CREATE INDEX idx_export_jobs_status ON export_jobs(status);
CREATE INDEX idx_export_jobs_export_type ON export_jobs(export_type);
CREATE INDEX idx_export_jobs_initiated_by ON export_jobs(initiated_by);
CREATE INDEX idx_export_jobs_expires_at ON export_jobs(expires_at);
CREATE INDEX idx_export_jobs_created_at ON export_jobs(created_at DESC);
CREATE INDEX idx_export_jobs_status_created ON export_jobs(status, created_at DESC);

-- ============================================================================
-- TABLE: data_templates
-- Description: Predefined templates for data import with column mappings
-- ============================================================================
CREATE TABLE data_templates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    template_name VARCHAR(255) NOT NULL,
    entity_type VARCHAR(50) NOT NULL CHECK (entity_type IN ('student', 'staff', 'fee', 'mark', 'attendance')),
    column_mappings JSONB NOT NULL DEFAULT '{}'::jsonb,
    sample_file_url TEXT,
    description TEXT,
    is_system BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    -- Constraints
    CONSTRAINT uq_template_name_entity UNIQUE (template_name, entity_type)
);

-- Comments
COMMENT ON TABLE data_templates IS 'Predefined templates for data import with column mappings and samples';
COMMENT ON COLUMN data_templates.entity_type IS 'Type of entity: student, staff, fee, mark, attendance';
COMMENT ON COLUMN data_templates.column_mappings IS 'JSON mapping of template columns to system fields';
COMMENT ON COLUMN data_templates.is_system IS 'Whether this is a system-provided template (cannot be deleted)';
COMMENT ON COLUMN data_templates.is_active IS 'Whether the template is currently active/available';

-- Indexes
CREATE INDEX idx_data_templates_entity_type ON data_templates(entity_type);
CREATE INDEX idx_data_templates_is_active ON data_templates(is_active);
CREATE INDEX idx_data_templates_is_system ON data_templates(is_system);
CREATE INDEX idx_data_templates_created_by ON data_templates(created_by);

-- ============================================================================
-- TABLE: bulk_operations
-- Description: Tracks bulk operations like promote, transfer, graduate, delete
-- ============================================================================
CREATE TABLE bulk_operations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    operation_type VARCHAR(50) NOT NULL CHECK (operation_type IN ('promote', 'transfer', 'graduate', 'delete')),
    target_entity VARCHAR(50) NOT NULL CHECK (target_entity IN ('student', 'class', 'staff')),
    selection_criteria JSONB NOT NULL DEFAULT '{}'::jsonb,
    affected_count INTEGER NOT NULL DEFAULT 0,
    preview_results JSONB DEFAULT '{}'::jsonb,
    execution_status VARCHAR(20) NOT NULL DEFAULT 'preview' CHECK (execution_status IN ('preview', 'confirmed', 'completed', 'failed', 'rolled_back')),
    executed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    executed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    -- Constraints
    CONSTRAINT chk_affected_count CHECK (affected_count >= 0)
);

-- Comments
COMMENT ON TABLE bulk_operations IS 'Tracks bulk operations like student promotion, transfers, graduation, and deletion';
COMMENT ON COLUMN bulk_operations.operation_type IS 'Type of operation: promote, transfer, graduate, delete';
COMMENT ON COLUMN bulk_operations.target_entity IS 'Entity type affected: student, class, staff';
COMMENT ON COLUMN bulk_operations.selection_criteria IS 'JSON criteria used to select records for the operation';
COMMENT ON COLUMN bulk_operations.preview_results IS 'JSON results from the preview phase before execution';
COMMENT ON COLUMN bulk_operations.execution_status IS 'Current execution status: preview, confirmed, completed, failed, rolled_back';

-- Indexes
CREATE INDEX idx_bulk_operations_operation_type ON bulk_operations(operation_type);
CREATE INDEX idx_bulk_operations_target_entity ON bulk_operations(target_entity);
CREATE INDEX idx_bulk_operations_execution_status ON bulk_operations(execution_status);
CREATE INDEX idx_bulk_operations_executed_by ON bulk_operations(executed_by);
CREATE INDEX idx_bulk_operations_created_at ON bulk_operations(created_at DESC);
CREATE INDEX idx_bulk_operations_status_created ON bulk_operations(execution_status, created_at DESC);

-- ============================================================================
-- TABLE: data_validation_rules
-- Description: Custom validation rules for data fields
-- ============================================================================
CREATE TABLE data_validation_rules (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    entity_type VARCHAR(50) NOT NULL,
    field_name VARCHAR(100) NOT NULL,
    rule_type VARCHAR(50) NOT NULL CHECK (rule_type IN ('required', 'unique', 'format', 'range', 'custom')),
    rule_config JSONB NOT NULL DEFAULT '{}'::jsonb,
    error_message VARCHAR(500) NOT NULL,
    severity VARCHAR(20) NOT NULL DEFAULT 'error' CHECK (severity IN ('error', 'warning')),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    -- Constraints
    CONSTRAINT uq_entity_field_rule UNIQUE (entity_type, field_name, rule_type)
);

-- Comments
COMMENT ON TABLE data_validation_rules IS 'Custom validation rules for data fields during import';
COMMENT ON COLUMN data_validation_rules.entity_type IS 'Type of entity this rule applies to';
COMMENT ON COLUMN data_validation_rules.field_name IS 'Name of the field being validated';
COMMENT ON COLUMN data_validation_rules.rule_type IS 'Type of rule: required, unique, format, range, custom';
COMMENT ON COLUMN data_validation_rules.rule_config IS 'JSON configuration specific to the rule type';
COMMENT ON COLUMN data_validation_rules.severity IS 'Severity level: error (blocks import) or warning (allows import)';

-- Indexes
CREATE INDEX idx_data_validation_rules_entity_type ON data_validation_rules(entity_type);
CREATE INDEX idx_data_validation_rules_field_name ON data_validation_rules(field_name);
CREATE INDEX idx_data_validation_rules_rule_type ON data_validation_rules(rule_type);
CREATE INDEX idx_data_validation_rules_is_active ON data_validation_rules(is_active);
CREATE INDEX idx_data_validation_rules_severity ON data_validation_rules(severity);
CREATE INDEX idx_data_validation_rules_entity_field ON data_validation_rules(entity_type, field_name);

-- ============================================================================
-- TABLE: api_integrations
-- Description: External API integrations configuration
-- ============================================================================
CREATE TABLE api_integrations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    integration_name VARCHAR(255) NOT NULL UNIQUE,
    provider_type VARCHAR(50) NOT NULL CHECK (provider_type IN ('payment_gateway', 'sms', 'email', 'storage', 'analytics')),
    provider_name VARCHAR(100) NOT NULL,
    config JSONB NOT NULL DEFAULT '{}'::jsonb,
    credentials TEXT, -- Encrypted JSON string
    webhook_url TEXT,
    rate_limit INTEGER DEFAULT 100,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    last_sync_at TIMESTAMPTZ,
    sync_status VARCHAR(20) DEFAULT 'never_synced' CHECK (sync_status IN ('never_synced', 'syncing', 'success', 'failed', 'error')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    -- Constraints
    CONSTRAINT chk_rate_limit CHECK (rate_limit > 0)
);

-- Comments
COMMENT ON TABLE api_integrations IS 'Configuration for external API integrations';
COMMENT ON COLUMN api_integrations.provider_type IS 'Category: payment_gateway, sms, email, storage, analytics';
COMMENT ON COLUMN api_integrations.provider_name IS 'Specific provider name (e.g., Stripe, Twilio, AWS S3)';
COMMENT ON COLUMN api_integrations.config IS 'JSON configuration for the integration (non-sensitive)';
COMMENT ON COLUMN api_integrations.credentials IS 'Encrypted JSON string containing API keys and secrets';
COMMENT ON COLUMN api_integrations.rate_limit IS 'Maximum API calls per minute';
COMMENT ON COLUMN api_integrations.sync_status IS 'Last synchronization status';

-- Indexes
CREATE INDEX idx_api_integrations_provider_type ON api_integrations(provider_type);
CREATE INDEX idx_api_integrations_provider_name ON api_integrations(provider_name);
CREATE INDEX idx_api_integrations_is_active ON api_integrations(is_active);
CREATE INDEX idx_api_integrations_sync_status ON api_integrations(sync_status);
CREATE INDEX idx_api_integrations_last_sync ON api_integrations(last_sync_at);

-- ============================================================================
-- TABLE: sync_logs
-- Description: Logs for API integration synchronization operations
-- ============================================================================
CREATE TABLE sync_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    api_integration_id UUID NOT NULL REFERENCES api_integrations(id) ON DELETE CASCADE,
    sync_type VARCHAR(20) NOT NULL CHECK (sync_type IN ('push', 'pull', 'bidirectional')),
    entity_type VARCHAR(50) NOT NULL,
    records_synced INTEGER NOT NULL DEFAULT 0,
    records_failed INTEGER NOT NULL DEFAULT 0,
    error_details JSONB DEFAULT '[]'::jsonb,
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    duration_seconds INTEGER,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    -- Constraints
    CONSTRAINT chk_records_synced CHECK (records_synced >= 0),
    CONSTRAINT chk_records_failed CHECK (records_failed >= 0),
    CONSTRAINT chk_duration CHECK (duration_seconds IS NULL OR duration_seconds >= 0)
);

-- Comments
COMMENT ON TABLE sync_logs IS 'Logs for API integration synchronization operations';
COMMENT ON COLUMN sync_logs.sync_type IS 'Direction of sync: push (outbound), pull (inbound), bidirectional';
COMMENT ON COLUMN sync_logs.entity_type IS 'Type of entity being synchronized';
COMMENT ON COLUMN sync_logs.error_details IS 'JSON array of detailed error information';
COMMENT ON COLUMN sync_logs.duration_seconds IS 'Duration of the sync operation in seconds';

-- Indexes
CREATE INDEX idx_sync_logs_integration_id ON sync_logs(api_integration_id);
CREATE INDEX idx_sync_logs_sync_type ON sync_logs(sync_type);
CREATE INDEX idx_sync_logs_entity_type ON sync_logs(entity_type);
CREATE INDEX idx_sync_logs_started_at ON sync_logs(started_at DESC);
CREATE INDEX idx_sync_logs_integration_started ON sync_logs(api_integration_id, started_at DESC);

-- ============================================================================
-- TRIGGERS: Auto-update updated_at timestamp
-- ============================================================================

-- Create or replace the trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create triggers for each table with updated_at
CREATE TRIGGER update_import_jobs_updated_at
    BEFORE UPDATE ON import_jobs
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_export_jobs_updated_at
    BEFORE UPDATE ON export_jobs
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_data_templates_updated_at
    BEFORE UPDATE ON data_templates
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_bulk_operations_updated_at
    BEFORE UPDATE ON bulk_operations
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_data_validation_rules_updated_at
    BEFORE UPDATE ON data_validation_rules
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_api_integrations_updated_at
    BEFORE UPDATE ON api_integrations
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- VIEWS: Convenience views for common queries
-- ============================================================================

-- View for import job summary with error counts
CREATE VIEW import_job_summary AS
SELECT 
    ij.*,
    COUNT(iel.id) FILTER (WHERE iel.is_resolved = FALSE) AS unresolved_errors
FROM import_jobs ij
LEFT JOIN import_error_logs iel ON ij.id = iel.import_job_id
GROUP BY ij.id;

COMMENT ON VIEW import_job_summary IS 'Import jobs with count of unresolved errors';

-- View for active API integrations with last sync info
CREATE VIEW api_integration_status AS
SELECT 
    ai.*,
    sl.records_synced AS last_sync_records,
    sl.records_failed AS last_sync_failed,
    sl.error_details AS last_sync_errors
FROM api_integrations ai
LEFT JOIN LATERAL (
    SELECT * FROM sync_logs 
    WHERE api_integration_id = ai.id 
    ORDER BY started_at DESC 
    LIMIT 1
) sl ON TRUE
WHERE ai.is_active = TRUE;

COMMENT ON VIEW api_integration_status IS 'Active API integrations with their last sync information';

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) Policies (optional, enable if needed)
-- ============================================================================

-- Enable RLS on tables (commented out by default - uncomment if needed)
-- ALTER TABLE import_jobs ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE export_jobs ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE bulk_operations ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE api_integrations ENABLE ROW LEVEL SECURITY;

-- Example policies (customize based on your auth system)
-- CREATE POLICY import_jobs_owner_policy ON import_jobs
--     FOR ALL USING (initiated_by = current_setting('app.current_user_id')::UUID);

-- ============================================================================
-- INSERT DEFAULT DATA: System templates and validation rules
-- ============================================================================

-- Default validation rules for students
INSERT INTO data_validation_rules (entity_type, field_name, rule_type, rule_config, error_message, severity) VALUES
('student', 'email', 'required', '{"allow_empty": false}', 'Email address is required', 'error'),
('student', 'email', 'format', '{"pattern": "^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}$"}', 'Invalid email format', 'error'),
('student', 'student_id', 'required', '{"allow_empty": false}', 'Student ID is required', 'error'),
('student', 'first_name', 'required', '{"allow_empty": false}', 'First name is required', 'error'),
('student', 'date_of_birth', 'format', '{"type": "date", "format": "YYYY-MM-DD"}', 'Date of birth must be in YYYY-MM-DD format', 'error'),
('student', 'phone', 'format', '{"pattern": "^[0-9+\\-\\s()]{10,20}$"}', 'Invalid phone number format', 'warning');

-- Default validation rules for staff
INSERT INTO data_validation_rules (entity_type, field_name, rule_type, rule_config, error_message, severity) VALUES
('staff', 'email', 'required', '{"allow_empty": false}', 'Email address is required', 'error'),
('staff', 'email', 'format', '{"pattern": "^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}$"}', 'Invalid email format', 'error'),
('staff', 'employee_id', 'required', '{"allow_empty": false}', 'Employee ID is required', 'error'),
('staff', 'first_name', 'required', '{"allow_empty": false}', 'First name is required', 'error');

-- Default system templates
INSERT INTO data_templates (template_name, entity_type, column_mappings, description, is_system, is_active) VALUES
('Student Import Template', 'student', '{
    "student_id": "Student ID",
    "first_name": "First Name", 
    "last_name": "Last Name",
    "email": "Email",
    "phone": "Phone Number",
    "date_of_birth": "Date of Birth",
    "gender": "Gender",
    "address": "Address",
    "emergency_contact": "Emergency Contact"
}', 'Standard template for importing student records', TRUE, TRUE),

('Staff Import Template', 'staff', '{
    "employee_id": "Employee ID",
    "first_name": "First Name",
    "last_name": "Last Name", 
    "email": "Email",
    "phone": "Phone Number",
    "department": "Department",
    "designation": "Designation",
    "joining_date": "Joining Date"
}', 'Standard template for importing staff records', TRUE, TRUE),

('Fee Payment Import Template', 'fee', '{
    "student_id": "Student ID",
    "fee_type": "Fee Type",
    "amount": "Amount",
    "payment_date": "Payment Date",
    "payment_method": "Payment Method",
    "transaction_id": "Transaction ID",
    "remarks": "Remarks"
}', 'Standard template for importing fee payment records', TRUE, TRUE),

('Marks Import Template', 'mark', '{
    "student_id": "Student ID",
    "subject_code": "Subject Code",
    "exam_type": "Exam Type",
    "marks_obtained": "Marks Obtained",
    "max_marks": "Maximum Marks",
    "exam_date": "Exam Date"
}', 'Standard template for importing student marks', TRUE, TRUE),

('Attendance Import Template', 'attendance', '{
    "student_id": "Student ID",
    "date": "Date",
    "status": "Status (Present/Absent/Late)",
    "subject_code": "Subject Code (optional)",
    "remarks": "Remarks"
}', 'Standard template for importing attendance records', TRUE, TRUE);

-- ============================================================================
-- MIGRATION COMPLETE
-- ============================================================================
