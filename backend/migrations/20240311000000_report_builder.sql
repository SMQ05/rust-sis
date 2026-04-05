-- Report Builder Module Migration
-- Created: 2024-03-11
-- Description: Visual/JSON-based custom report builder system

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================
-- Table: custom_reports
-- Stores user-defined custom report configurations
-- ============================================
CREATE TABLE IF NOT EXISTS custom_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- Basic Information
    name VARCHAR(200) NOT NULL,
    description TEXT,
    category VARCHAR(50) NOT NULL CHECK (category IN ('student', 'fee', 'exam', 'attendance', 'staff', 'finance', 'custom')),
    
    -- Query Configuration (JSON)
    query_config JSONB NOT NULL DEFAULT '{}'::jsonb,
    -- Stores: { primary_table, joins: [...], conditions: [...] }
    
    -- Report Filters (JSON Array)
    filters JSONB NOT NULL DEFAULT '[]'::jsonb,
    -- Stores: [{ column, operator, value, value_to, logical_operator }]
    
    -- Report Columns (JSON Array)
    columns JSONB NOT NULL DEFAULT '[]'::jsonb,
    -- Stores: [{ id, table, column, alias, display_name, data_type, format, is_visible, width }]
    
    -- Sorting Configuration (JSON Array)
    sorting JSONB NOT NULL DEFAULT '[]'::jsonb,
    -- Stores: [{ column, direction, priority }]
    
    -- Aggregations (JSON Array)
    aggregations JSONB NOT NULL DEFAULT '[]'::jsonb,
    -- Stores: [{ type, column, alias, display_name }]
    
    -- Chart Configuration (JSON)
    chart_config JSONB,
    -- Stores: { chart_type, x_axis_column, y_axis_column, group_by, title, show_legend }
    
    -- Ownership & Sharing
    created_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    is_shared BOOLEAN DEFAULT FALSE,
    
    -- Metadata
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    
    UNIQUE(school_id, name, created_by)
);

-- Indexes for custom_reports
CREATE INDEX idx_custom_reports_school_id ON custom_reports(school_id);
CREATE INDEX idx_custom_reports_created_by ON custom_reports(created_by);
CREATE INDEX idx_custom_reports_category ON custom_reports(category);
CREATE INDEX idx_custom_reports_is_shared ON custom_reports(is_shared) WHERE is_shared = TRUE;
CREATE INDEX idx_custom_reports_updated_at ON custom_reports(updated_at);

COMMENT ON TABLE custom_reports IS 'User-defined custom report configurations with visual/JSON query builder';
COMMENT ON COLUMN custom_reports.query_config IS 'JSON configuration: primary_table, joins, conditions';
COMMENT ON COLUMN custom_reports.filters IS 'JSON array of runtime filter definitions';
COMMENT ON COLUMN custom_reports.columns IS 'JSON array of selected columns with formatting options';
COMMENT ON COLUMN custom_reports.sorting IS 'JSON array of sort configurations';
COMMENT ON COLUMN custom_reports.aggregations IS 'JSON array of aggregation (group_by, sum, avg, etc.) configurations';
COMMENT ON COLUMN custom_reports.chart_config IS 'Optional chart visualization configuration';
COMMENT ON COLUMN custom_reports.is_shared IS 'If true, report is visible to other users in the same school';

-- ============================================
-- Table: custom_report_schedules (Report Builder)
-- Configures automated report delivery schedules for custom reports
-- ============================================
CREATE TABLE IF NOT EXISTS custom_report_schedules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- Report Reference
    report_id UUID NOT NULL REFERENCES custom_reports(id) ON DELETE CASCADE,
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- Schedule Details
    name VARCHAR(200) NOT NULL,
    frequency VARCHAR(20) NOT NULL CHECK (frequency IN ('daily', 'weekly', 'monthly', 'quarterly')),
    day_of_week INTEGER, -- 0-6 for weekly (Sunday = 0)
    day_of_month INTEGER, -- 1-31 for monthly
    time_of_day VARCHAR(5) NOT NULL, -- HH:MM format
    
    -- Delivery Configuration
    email_recipients TEXT[] NOT NULL DEFAULT '{}',
    export_format VARCHAR(10) NOT NULL DEFAULT 'csv' CHECK (export_format IN ('csv', 'excel', 'pdf')),
    include_chart BOOLEAN DEFAULT FALSE,
    
    -- Status
    is_active BOOLEAN DEFAULT TRUE,
    
    -- Execution Tracking
    last_run_at TIMESTAMPTZ,
    next_run_at TIMESTAMPTZ,
    
    -- Metadata
    created_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT valid_day_of_week CHECK (day_of_week IS NULL OR (day_of_week >= 0 AND day_of_week <= 6)),
    CONSTRAINT valid_day_of_month CHECK (day_of_month IS NULL OR (day_of_month >= 1 AND day_of_month <= 31)),
    CONSTRAINT valid_time_format CHECK (time_of_day ~ '^([0-1][0-9]|2[0-3]):[0-5][0-9]$')
);

-- Indexes for custom_report_schedules
CREATE INDEX idx_custom_report_schedules_report_id ON custom_report_schedules(report_id);
CREATE INDEX idx_custom_report_schedules_school_id ON custom_report_schedules(school_id);
CREATE INDEX idx_custom_report_schedules_frequency ON custom_report_schedules(frequency);
CREATE INDEX idx_custom_report_schedules_is_active ON custom_report_schedules(is_active) WHERE is_active = TRUE;
CREATE INDEX idx_custom_report_schedules_next_run_at ON custom_report_schedules(next_run_at) WHERE is_active = TRUE;
CREATE INDEX idx_custom_report_schedules_created_by ON custom_report_schedules(created_by);

COMMENT ON TABLE custom_report_schedules IS 'Automated email delivery schedules for custom reports';
COMMENT ON COLUMN custom_report_schedules.frequency IS 'How often to send: daily, weekly, monthly, or quarterly';
COMMENT ON COLUMN custom_report_schedules.day_of_week IS 'Day of week for weekly reports (0=Sunday, 6=Saturday)';
COMMENT ON COLUMN custom_report_schedules.day_of_month IS 'Day of month for monthly reports (1-31)';
COMMENT ON COLUMN custom_report_schedules.time_of_day IS 'Time to send in 24-hour HH:MM format';
COMMENT ON COLUMN custom_report_schedules.email_recipients IS 'Array of email addresses to receive the report';
COMMENT ON COLUMN custom_report_schedules.export_format IS 'Output format: csv, excel, or pdf';
COMMENT ON COLUMN custom_report_schedules.include_chart IS 'Whether to include chart visualization in the report';
COMMENT ON COLUMN custom_report_schedules.next_run_at IS 'Calculated timestamp of the next scheduled run';

-- ============================================
-- Table: report_execution_logs
-- Tracks report execution history and performance
-- ============================================
CREATE TABLE IF NOT EXISTS report_execution_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    report_id UUID NOT NULL REFERENCES custom_reports(id) ON DELETE CASCADE,
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- Execution Details
    executed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    execution_type VARCHAR(20) NOT NULL DEFAULT 'manual' CHECK (execution_type IN ('manual', 'scheduled', 'api')),
    
    -- Query Information
    sql_query TEXT,
    parameters JSONB DEFAULT '{}'::jsonb,
    
    -- Results
    row_count INTEGER,
    execution_time_ms INTEGER,
    
    -- Status
    status VARCHAR(20) NOT NULL DEFAULT 'success' CHECK (status IN ('success', 'error', 'timeout')),
    error_message TEXT,
    
    -- Export Information
    export_format VARCHAR(10),
    file_url VARCHAR(500),
    file_size_bytes INTEGER,
    
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for report_execution_logs
CREATE INDEX idx_report_execution_logs_report_id ON report_execution_logs(report_id);
CREATE INDEX idx_report_execution_logs_school_id ON report_execution_logs(school_id);
CREATE INDEX idx_report_execution_logs_executed_by ON report_execution_logs(executed_by);
CREATE INDEX idx_report_execution_logs_status ON report_execution_logs(status);
CREATE INDEX idx_report_execution_logs_created_at ON report_execution_logs(created_at);
CREATE INDEX idx_report_execution_logs_execution_type ON report_execution_logs(execution_type);

COMMENT ON TABLE report_execution_logs IS 'Audit log of report executions for debugging and performance monitoring';
COMMENT ON COLUMN report_execution_logs.execution_time_ms IS 'Query execution time in milliseconds';
COMMENT ON COLUMN report_execution_logs.row_count IS 'Number of rows returned by the query';

-- ============================================
-- Triggers for updated_at timestamps
-- ============================================

-- Reuse existing function or create if not exists
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers for custom_reports
CREATE TRIGGER update_custom_reports_updated_at
    BEFORE UPDATE ON custom_reports
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Triggers for custom_report_schedules
CREATE TRIGGER update_custom_report_schedules_updated_at
    BEFORE UPDATE ON custom_report_schedules
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- Helper Functions
-- ============================================

-- Function to calculate next run time for scheduled reports
CREATE OR REPLACE FUNCTION calculate_next_report_run(
    p_frequency VARCHAR,
    p_day_of_week INTEGER,
    p_day_of_month INTEGER,
    p_time_of_day VARCHAR
) RETURNS TIMESTAMPTZ AS $$
DECLARE
    v_now TIMESTAMPTZ := CURRENT_TIMESTAMP;
    v_next_run TIMESTAMPTZ;
    v_target_time TIME;
    v_target_date DATE;
BEGIN
    -- Parse time
    v_target_time := p_time_of_day::TIME;
    
    CASE p_frequency
        WHEN 'daily' THEN
            v_target_date := CURRENT_DATE;
            v_next_run := v_target_date + v_target_time;
            IF v_next_run <= v_now THEN
                v_next_run := v_next_run + INTERVAL '1 day';
            END IF;
            
        WHEN 'weekly' THEN
            v_target_date := CURRENT_DATE + ((p_day_of_week - EXTRACT(DOW FROM CURRENT_DATE)::INTEGER + 7) % 7);
            v_next_run := v_target_date + v_target_time;
            IF v_next_run <= v_now THEN
                v_next_run := v_next_run + INTERVAL '1 week';
            END IF;
            
        WHEN 'monthly' THEN
            v_target_date := DATE_TRUNC('month', CURRENT_DATE)::DATE + (p_day_of_month - 1);
            IF v_target_date < CURRENT_DATE THEN
                v_target_date := (DATE_TRUNC('month', CURRENT_DATE) + INTERVAL '1 month')::DATE + (p_day_of_month - 1);
            END IF;
            v_next_run := v_target_date + v_target_time;
            
        WHEN 'quarterly' THEN
            v_target_date := DATE_TRUNC('quarter', CURRENT_DATE)::DATE + (p_day_of_month - 1);
            IF v_target_date < CURRENT_DATE THEN
                v_target_date := (DATE_TRUNC('quarter', CURRENT_DATE) + INTERVAL '3 months')::DATE + (p_day_of_month - 1);
            END IF;
            v_next_run := v_target_date + v_target_time;
            
        ELSE
            v_next_run := NULL;
    END CASE;
    
    RETURN v_next_run;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION calculate_next_report_run IS 'Calculates the next run timestamp for a scheduled report';

-- Function to update next_run_at when schedule changes
CREATE OR REPLACE FUNCTION update_scheduled_report_next_run()
RETURNS TRIGGER AS $$
BEGIN
    -- Only recalculate if schedule-related fields changed
    IF TG_OP = 'INSERT' OR (
        OLD.frequency IS DISTINCT FROM NEW.frequency OR
        OLD.day_of_week IS DISTINCT FROM NEW.day_of_week OR
        OLD.day_of_month IS DISTINCT FROM NEW.day_of_month OR
        OLD.time_of_day IS DISTINCT FROM NEW.time_of_day
    ) THEN
        NEW.next_run_at := calculate_next_report_run(
            NEW.frequency,
            NEW.day_of_week,
            NEW.day_of_month,
            NEW.time_of_day
        );
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to auto-update next_run_at
CREATE TRIGGER trigger_update_next_run_at
    BEFORE INSERT OR UPDATE ON custom_report_schedules
    FOR EACH ROW EXECUTE FUNCTION update_scheduled_report_next_run();

-- Function to log report execution
CREATE OR REPLACE FUNCTION log_report_execution(
    p_report_id UUID,
    p_school_id UUID,
    p_executed_by UUID,
    p_execution_type VARCHAR,
    p_sql_query TEXT,
    p_parameters JSONB,
    p_row_count INTEGER,
    p_execution_time_ms INTEGER,
    p_status VARCHAR,
    p_error_message TEXT DEFAULT NULL,
    p_export_format VARCHAR DEFAULT NULL,
    p_file_url VARCHAR DEFAULT NULL,
    p_file_size_bytes INTEGER DEFAULT NULL
) RETURNS UUID AS $$
DECLARE
    v_log_id UUID;
BEGIN
    INSERT INTO report_execution_logs (
        report_id,
        school_id,
        executed_by,
        execution_type,
        sql_query,
        parameters,
        row_count,
        execution_time_ms,
        status,
        error_message,
        export_format,
        file_url,
        file_size_bytes
    ) VALUES (
        p_report_id,
        p_school_id,
        p_executed_by,
        p_execution_type,
        p_sql_query,
        p_parameters,
        p_row_count,
        p_execution_time_ms,
        p_status,
        p_error_message,
        p_export_format,
        p_file_url,
        p_file_size_bytes
    )
    RETURNING id INTO v_log_id;
    
    -- Update last_run_at for scheduled reports
    IF p_execution_type = 'scheduled' THEN
        UPDATE custom_report_schedules
        SET last_run_at = CURRENT_TIMESTAMP,
            next_run_at = calculate_next_report_run(
                frequency,
                day_of_week,
                day_of_month,
                time_of_day
            )
        WHERE report_id = p_report_id AND is_active = TRUE;
    END IF;
    
    RETURN v_log_id;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION log_report_execution IS 'Logs a report execution and updates schedule tracking';

-- ============================================
-- Views
-- ============================================

-- View: Custom Reports with Creator Info
CREATE OR REPLACE VIEW v_custom_reports_list AS
SELECT 
    cr.id,
    cr.school_id,
    cr.name,
    cr.description,
    cr.category,
    cr.is_shared,
    cr.created_by,
    u.first_name || ' ' || u.last_name AS created_by_name,
    cr.created_at,
    cr.updated_at,
    (SELECT COUNT(*) FROM custom_report_schedules sr WHERE sr.report_id = cr.id AND sr.is_active = TRUE) AS active_schedules,
    EXISTS(SELECT 1 FROM custom_report_schedules sr WHERE sr.report_id = cr.id AND sr.is_active = TRUE) AS has_schedules
FROM custom_reports cr
LEFT JOIN users u ON u.id = cr.created_by;

COMMENT ON VIEW v_custom_reports_list IS 'Custom reports with creator information and schedule counts';

-- View: Scheduled Reports with Report Info
CREATE OR REPLACE VIEW v_custom_report_schedules_list AS
SELECT 
    sr.id,
    sr.report_id,
    cr.name AS report_name,
    cr.category AS report_category,
    sr.school_id,
    sr.name AS schedule_name,
    sr.frequency,
    sr.day_of_week,
    sr.day_of_month,
    sr.time_of_day,
    sr.email_recipients,
    sr.export_format,
    sr.include_chart,
    sr.is_active,
    sr.last_run_at,
    sr.next_run_at,
    CASE 
        WHEN sr.next_run_at IS NULL THEN 'unknown'
        WHEN sr.next_run_at < CURRENT_TIMESTAMP THEN 'overdue'
        WHEN sr.next_run_at < CURRENT_TIMESTAMP + INTERVAL '1 hour' THEN 'due_soon'
        ELSE 'scheduled'
    END AS schedule_status,
    sr.created_by,
    u.first_name || ' ' || u.last_name AS created_by_name,
    sr.created_at
FROM custom_report_schedules sr
JOIN custom_reports cr ON cr.id = sr.report_id
LEFT JOIN users u ON u.id = sr.created_by;

COMMENT ON VIEW v_custom_report_schedules_list IS 'Scheduled reports with human-readable status and report details';

-- View: Report Execution Statistics
CREATE OR REPLACE VIEW v_report_execution_stats AS
SELECT 
    rel.report_id,
    cr.name AS report_name,
    cr.school_id,
    COUNT(*) AS total_executions,
    COUNT(*) FILTER (WHERE rel.status = 'success') AS successful_executions,
    COUNT(*) FILTER (WHERE rel.status = 'error') AS failed_executions,
    COUNT(*) FILTER (WHERE rel.status = 'timeout') AS timeout_executions,
    AVG(rel.execution_time_ms) AS avg_execution_time_ms,
    MAX(rel.execution_time_ms) AS max_execution_time_ms,
    MAX(rel.created_at) AS last_executed_at,
    SUM(rel.row_count) AS total_rows_returned
FROM report_execution_logs rel
JOIN custom_reports cr ON cr.id = rel.report_id
GROUP BY rel.report_id, cr.name, cr.school_id;

COMMENT ON VIEW v_report_execution_stats IS 'Execution statistics for each custom report';

-- ============================================
-- Grant Permissions
-- ============================================
-- Note: Adjust according to your application's database user setup
-- GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_user;
-- GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO app_user;
