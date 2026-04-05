-- Analytics & Reporting Module Migration
-- Created: 2024-03-09
-- Description: Complete analytics, reporting, dashboard, and KPI management system

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================
-- Table: report_templates
-- Stores report template definitions with SQL queries and parameters
-- ============================================
CREATE TABLE IF NOT EXISTS report_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- Basic Information
    name VARCHAR(200) NOT NULL,
    description TEXT,
    
    -- Report Classification
    report_type VARCHAR(30) NOT NULL CHECK (report_type IN ('academic', 'financial', 'attendance', 'custom')),
    category VARCHAR(100),
    
    -- Query Configuration
    sql_query TEXT NOT NULL,
    parameters JSONB DEFAULT '[]'::jsonb,
    -- Example: [{"name": "start_date", "type": "date", "required": true, "label": "Start Date"}]
    
    -- Output Configuration
    output_format VARCHAR(20) NOT NULL DEFAULT 'pdf' CHECK (output_format IN ('pdf', 'excel', 'csv', 'html')),
    chart_type VARCHAR(20) DEFAULT 'none' CHECK (chart_type IN ('bar', 'line', 'pie', 'none')),
    
    -- Status Flags
    is_system BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    
    -- Metadata
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    
    UNIQUE(school_id, name)
);

-- Indexes for report_templates
CREATE INDEX idx_report_templates_school_id ON report_templates(school_id);
CREATE INDEX idx_report_templates_type ON report_templates(report_type);
CREATE INDEX idx_report_templates_category ON report_templates(category);
CREATE INDEX idx_report_templates_active ON report_templates(is_active) WHERE is_active = TRUE;
CREATE INDEX idx_report_templates_system ON report_templates(is_system) WHERE is_system = TRUE;

COMMENT ON TABLE report_templates IS 'Stores report template definitions with SQL queries and parameter configurations';
COMMENT ON COLUMN report_templates.report_type IS 'Type of report: academic, financial, attendance, or custom';
COMMENT ON COLUMN report_templates.parameters IS 'JSON array defining report parameters: name, type, required, label, default_value';
COMMENT ON COLUMN report_templates.output_format IS 'Output format: pdf, excel, csv, or html';
COMMENT ON COLUMN report_templates.chart_type IS 'Chart visualization type: bar, line, pie, or none';
COMMENT ON COLUMN report_templates.is_system IS 'True for system-defined templates that cannot be deleted';

-- ============================================
-- Table: saved_reports
-- Stores generated report outputs and history
-- ============================================
CREATE TABLE IF NOT EXISTS saved_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- Template Reference
    template_id UUID NOT NULL REFERENCES report_templates(id) ON DELETE RESTRICT,
    
    -- Report Instance Details
    name VARCHAR(200) NOT NULL,
    parameters_used JSONB DEFAULT '{}'::jsonb,
    -- Stores actual parameter values used for this report instance
    
    -- Output Details
    output_url VARCHAR(500),
    file_size BIGINT CHECK (file_size >= 0),
    
    -- Generation Info
    generated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    generated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    
    -- Expiry and Downloads
    expiry_date DATE,
    download_count INTEGER DEFAULT 0 CHECK (download_count >= 0),
    
    -- Scheduling Flag
    is_scheduled BOOLEAN DEFAULT FALSE,
    
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT valid_expiry_date CHECK (expiry_date IS NULL OR expiry_date >= generated_at::DATE)
);

-- Indexes for saved_reports
CREATE INDEX idx_saved_reports_template_id ON saved_reports(template_id);
CREATE INDEX idx_saved_reports_generated_by ON saved_reports(generated_by);
CREATE INDEX idx_saved_reports_generated_at ON saved_reports(generated_at);
CREATE INDEX idx_saved_reports_expiry_date ON saved_reports(expiry_date);
CREATE INDEX idx_saved_reports_scheduled ON saved_reports(is_scheduled) WHERE is_scheduled = TRUE;
CREATE INDEX idx_saved_reports_name ON saved_reports(name);

COMMENT ON TABLE saved_reports IS 'Stores generated report outputs with metadata and download tracking';
COMMENT ON COLUMN saved_reports.parameters_used IS 'JSON object with actual parameter values used for generation';
COMMENT ON COLUMN saved_reports.output_url IS 'URL/path to the generated report file';
COMMENT ON COLUMN saved_reports.expiry_date IS 'Date when the report should be auto-deleted';

-- ============================================
-- Table: scheduled_reports
-- Configures automated report generation schedules
-- ============================================
CREATE TABLE IF NOT EXISTS scheduled_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- Template Reference
    template_id UUID NOT NULL REFERENCES report_templates(id) ON DELETE CASCADE,
    
    -- Schedule Details
    name VARCHAR(200) NOT NULL,
    schedule_type VARCHAR(20) NOT NULL CHECK (schedule_type IN ('daily', 'weekly', 'monthly')),
    schedule_cron VARCHAR(100) NOT NULL,
    -- Example: '0 9 * * 1' for every Monday at 9 AM
    
    -- Recipients Configuration
    recipients JSONB DEFAULT '[]'::jsonb,
    -- Example: [{"type": "email", "value": "admin@school.com"}, {"type": "user", "id": "uuid"}]
    
    -- Execution Tracking
    last_run_at TIMESTAMPTZ,
    next_run_at TIMESTAMPTZ NOT NULL,
    
    -- Status
    is_active BOOLEAN DEFAULT TRUE,
    
    -- Metadata
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT valid_next_run CHECK (next_run_at > created_at),
    CONSTRAINT valid_schedule_cron CHECK (LENGTH(schedule_cron) > 0)
);

-- Indexes for scheduled_reports
CREATE INDEX idx_scheduled_reports_template_id ON scheduled_reports(template_id);
CREATE INDEX idx_scheduled_reports_type ON scheduled_reports(schedule_type);
CREATE INDEX idx_scheduled_reports_next_run ON scheduled_reports(next_run_at);
CREATE INDEX idx_scheduled_reports_active ON scheduled_reports(is_active) WHERE is_active = TRUE;
CREATE INDEX idx_scheduled_reports_created_by ON scheduled_reports(created_by);

COMMENT ON TABLE scheduled_reports IS 'Configures automated report generation and distribution schedules';
COMMENT ON COLUMN scheduled_reports.schedule_cron IS 'Cron expression defining when the report should run';
COMMENT ON COLUMN scheduled_reports.recipients IS 'JSON array of recipients: email addresses or user references';
COMMENT ON COLUMN scheduled_reports.last_run_at IS 'Timestamp of the last successful execution';
COMMENT ON COLUMN scheduled_reports.next_run_at IS 'Timestamp of the next scheduled execution';

-- ============================================
-- Table: dashboard_widgets
-- Defines reusable dashboard widget components
-- ============================================
CREATE TABLE IF NOT EXISTS dashboard_widgets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- Widget Details
    name VARCHAR(200) NOT NULL,
    widget_type VARCHAR(30) NOT NULL CHECK (widget_type IN ('stat', 'chart', 'table', 'list')),
    
    -- Data Source Configuration
    data_source VARCHAR(20) NOT NULL CHECK (data_source IN ('sql', 'api')),
    configuration JSONB NOT NULL DEFAULT '{}'::jsonb,
    -- Example for SQL: {"query": "SELECT COUNT(*) FROM students", "refresh": 300}
    -- Example for API: {"endpoint": "/api/stats/enrollment", "method": "GET"}
    
    -- Refresh Configuration
    refresh_interval_seconds INTEGER DEFAULT 300 CHECK (refresh_interval_seconds >= 0),
    -- 0 means no auto-refresh
    
    -- Default Layout (for new dashboards)
    position_x INTEGER DEFAULT 0 CHECK (position_x >= 0),
    position_y INTEGER DEFAULT 0 CHECK (position_y >= 0),
    width INTEGER DEFAULT 4 CHECK (width >= 1 AND width <= 12),
    height INTEGER DEFAULT 4 CHECK (height >= 1 AND height <= 12),
    
    -- Default Flag
    is_default BOOLEAN DEFAULT FALSE,
    
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    
    UNIQUE(school_id, name)
);

-- Indexes for dashboard_widgets
CREATE INDEX idx_dashboard_widgets_school_id ON dashboard_widgets(school_id);
CREATE INDEX idx_dashboard_widgets_type ON dashboard_widgets(widget_type);
CREATE INDEX idx_dashboard_widgets_data_source ON dashboard_widgets(data_source);
CREATE INDEX idx_dashboard_widgets_default ON dashboard_widgets(is_default) WHERE is_default = TRUE;

COMMENT ON TABLE dashboard_widgets IS 'Defines reusable dashboard widget components with data source configurations';
COMMENT ON COLUMN dashboard_widgets.widget_type IS 'Widget visualization type: stat (single value), chart, table, or list';
COMMENT ON COLUMN dashboard_widgets.data_source IS 'Source type: sql for database queries or api for external endpoints';
COMMENT ON COLUMN dashboard_widgets.configuration IS 'JSON configuration: query/endpoint, styling, labels, formatting options';
COMMENT ON COLUMN dashboard_widgets.refresh_interval_seconds IS 'Auto-refresh interval in seconds (0 = disabled)';
COMMENT ON COLUMN dashboard_widgets.position_x IS 'Default horizontal grid position (0-11)';
COMMENT ON COLUMN dashboard_widgets.position_y IS 'Default vertical grid position';
COMMENT ON COLUMN dashboard_widgets.width IS 'Default width in grid columns (1-12)';
COMMENT ON COLUMN dashboard_widgets.height IS 'Default height in grid rows (1-12)';

-- ============================================
-- Table: user_dashboards
-- Stores personalized dashboard layouts for users
-- ============================================
CREATE TABLE IF NOT EXISTS user_dashboards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- User Reference
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    
    -- Dashboard Details
    name VARCHAR(200) NOT NULL,
    layout JSONB NOT NULL DEFAULT '[]'::jsonb,
    -- Example: [{"widget_id": "uuid", "x": 0, "y": 0, "w": 4, "h": 3}]
    
    -- Default Flag (one per user)
    is_default BOOLEAN DEFAULT FALSE,
    
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    
    UNIQUE(user_id, name)
);

-- Indexes for user_dashboards
CREATE INDEX idx_user_dashboards_user_id ON user_dashboards(user_id);
CREATE INDEX idx_user_dashboards_default ON user_dashboards(is_default) WHERE is_default = TRUE;

-- Ensure only one default dashboard per user
CREATE UNIQUE INDEX idx_user_dashboards_one_default ON user_dashboards(user_id, is_default) 
    WHERE is_default = TRUE;

COMMENT ON TABLE user_dashboards IS 'Stores personalized dashboard layouts and widget configurations for users';
COMMENT ON COLUMN user_dashboards.layout IS 'JSON array of widget placements: widget_id, position (x,y), size (w,h)';
COMMENT ON COLUMN user_dashboards.is_default IS 'True if this is the users default dashboard view';

-- ============================================
-- Table: analytics_snapshots
-- Stores historical analytics data for trend analysis
-- ============================================
CREATE TABLE IF NOT EXISTS analytics_snapshots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- Snapshot Details
    snapshot_date DATE NOT NULL,
    snapshot_type VARCHAR(20) NOT NULL CHECK (snapshot_type IN ('daily', 'weekly', 'monthly')),
    
    -- Metric Data
    metric_category VARCHAR(50) NOT NULL,
    -- Examples: 'enrollment', 'attendance', 'finance', 'academics'
    
    metrics_data JSONB NOT NULL DEFAULT '{}'::jsonb,
    -- Example: {"total_students": 500, "new_admissions": 25, "withdrawals": 3}
    
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    
    UNIQUE(school_id, snapshot_date, snapshot_type, metric_category)
);

-- Indexes for analytics_snapshots
CREATE INDEX idx_analytics_snapshots_school_id ON analytics_snapshots(school_id);
CREATE INDEX idx_analytics_snapshots_date ON analytics_snapshots(snapshot_date);
CREATE INDEX idx_analytics_snapshots_type ON analytics_snapshots(snapshot_type);
CREATE INDEX idx_analytics_snapshots_category ON analytics_snapshots(metric_category);
CREATE INDEX idx_analytics_snapshots_date_type ON analytics_snapshots(snapshot_date, snapshot_type);

-- Partial indexes for common queries
CREATE INDEX idx_analytics_snapshots_daily ON analytics_snapshots(snapshot_date) 
    WHERE snapshot_type = 'daily';
CREATE INDEX idx_analytics_snapshots_monthly ON analytics_snapshots(snapshot_date, metric_category) 
    WHERE snapshot_type = 'monthly';

COMMENT ON TABLE analytics_snapshots IS 'Stores historical analytics snapshots for trend analysis and reporting';
COMMENT ON COLUMN analytics_snapshots.snapshot_date IS 'Date of the snapshot (daily), week start (weekly), or month start (monthly)';
COMMENT ON COLUMN analytics_snapshots.snapshot_type IS 'Frequency: daily, weekly, or monthly aggregation';
COMMENT ON COLUMN analytics_snapshots.metric_category IS 'Category of metrics: enrollment, attendance, finance, academics, etc.';
COMMENT ON COLUMN analytics_snapshots.metrics_data IS 'JSON object containing all metrics for this snapshot';

-- ============================================
-- Table: kpi_definitions
-- Defines Key Performance Indicators with calculation formulas
-- ============================================
CREATE TABLE IF NOT EXISTS kpi_definitions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- Basic Information
    name VARCHAR(200) NOT NULL,
    description TEXT,
    
    -- KPI Classification
    kpi_type VARCHAR(30) NOT NULL CHECK (kpi_type IN ('academic', 'financial', 'operational')),
    
    -- Calculation Configuration
    calculation_formula TEXT NOT NULL,
    -- SQL expression or formula definition
    -- Example: "(SELECT COUNT(*) FROM students WHERE status = 'active') / 
    --          (SELECT COUNT(*) FROM students) * 100"
    
    -- Target Configuration
    target_value DECIMAL(15, 4),
    warning_threshold DECIMAL(5, 2),
    -- Percentage (e.g., 90 means alert if below 90% of target)
    critical_threshold DECIMAL(5, 2),
    -- Percentage (e.g., 75 means critical if below 75% of target)
    
    -- Unit and Formatting
    unit VARCHAR(50),
    -- Examples: '%', 'students', 'USD', 'days'
    
    -- Status
    is_active BOOLEAN DEFAULT TRUE,
    
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    
    UNIQUE(school_id, name)
);

-- Indexes for kpi_definitions
CREATE INDEX idx_kpi_definitions_school_id ON kpi_definitions(school_id);
CREATE INDEX idx_kpi_definitions_type ON kpi_definitions(kpi_type);
CREATE INDEX idx_kpi_definitions_active ON kpi_definitions(is_active) WHERE is_active = TRUE;

COMMENT ON TABLE kpi_definitions IS 'Defines Key Performance Indicators with calculation formulas and thresholds';
COMMENT ON COLUMN kpi_definitions.kpi_type IS 'KPI category: academic, financial, or operational';
COMMENT ON COLUMN kpi_definitions.calculation_formula IS 'SQL expression or formula for calculating the KPI value';
COMMENT ON COLUMN kpi_definitions.target_value IS 'Target value to achieve';
COMMENT ON COLUMN kpi_definitions.warning_threshold IS 'Percentage of target that triggers warning status (e.g., 90%)';
COMMENT ON COLUMN kpi_definitions.critical_threshold IS 'Percentage of target that triggers critical status (e.g., 75%)';
COMMENT ON COLUMN kpi_definitions.unit IS 'Unit of measurement for display purposes';

-- ============================================
-- Table: kpi_values
-- Stores calculated KPI values for specific time periods
-- ============================================
CREATE TABLE IF NOT EXISTS kpi_values (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- KPI Reference
    kpi_id UUID NOT NULL REFERENCES kpi_definitions(id) ON DELETE CASCADE,
    
    -- Period Definition
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,
    
    -- Values
    actual_value DECIMAL(15, 4) NOT NULL,
    target_value DECIMAL(15, 4),
    
    -- Status Calculation
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('met', 'at_risk', 'critical', 'pending')),
    
    -- Additional Info
    notes TEXT,
    
    -- Calculation Metadata
    calculated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT valid_period_dates CHECK (period_end >= period_start),
    UNIQUE(kpi_id, period_start, period_end)
);

-- Indexes for kpi_values
CREATE INDEX idx_kpi_values_kpi_id ON kpi_values(kpi_id);
CREATE INDEX idx_kpi_values_period_start ON kpi_values(period_start);
CREATE INDEX idx_kpi_values_period_end ON kpi_values(period_end);
CREATE INDEX idx_kpi_values_period_range ON kpi_values(period_start, period_end);
CREATE INDEX idx_kpi_values_status ON kpi_values(status);
CREATE INDEX idx_kpi_values_calculated_at ON kpi_values(calculated_at);

-- Partial indexes for status-based queries
CREATE INDEX idx_kpi_values_at_risk ON kpi_values(kpi_id, period_start) 
    WHERE status = 'at_risk';
CREATE INDEX idx_kpi_values_critical ON kpi_values(kpi_id, period_start) 
    WHERE status = 'critical';

COMMENT ON TABLE kpi_values IS 'Stores calculated KPI values for specific time periods with status tracking';
COMMENT ON COLUMN kpi_values.actual_value IS 'The calculated actual value for the period';
COMMENT ON COLUMN kpi_values.target_value IS 'Target value applicable for this period (may differ from definition)';
COMMENT ON COLUMN kpi_values.status IS 'Performance status: met, at_risk, critical, or pending';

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

-- Triggers for report_templates
CREATE TRIGGER update_report_templates_updated_at
    BEFORE UPDATE ON report_templates
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Triggers for scheduled_reports
CREATE TRIGGER update_scheduled_reports_updated_at
    BEFORE UPDATE ON scheduled_reports
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Triggers for dashboard_widgets
CREATE TRIGGER update_dashboard_widgets_updated_at
    BEFORE UPDATE ON dashboard_widgets
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Triggers for user_dashboards
CREATE TRIGGER update_user_dashboards_updated_at
    BEFORE UPDATE ON user_dashboards
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Triggers for kpi_definitions
CREATE TRIGGER update_kpi_definitions_updated_at
    BEFORE UPDATE ON kpi_definitions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- Helper Functions
-- ============================================

-- Function to calculate KPI status based on thresholds
CREATE OR REPLACE FUNCTION calculate_kpi_status(
    p_actual DECIMAL(15,4),
    p_target DECIMAL(15,4),
    p_warning_threshold DECIMAL(5,2),
    p_critical_threshold DECIMAL(5,2)
) RETURNS VARCHAR(20) AS $$
DECLARE
    v_percentage DECIMAL(5,2);
BEGIN
    -- If no target, status is pending
    IF p_target IS NULL OR p_target = 0 THEN
        RETURN 'pending';
    END IF;
    
    -- Calculate percentage of target achieved
    v_percentage := (p_actual / p_target) * 100;
    
    -- Determine status based on thresholds
    IF v_percentage >= 100 THEN
        RETURN 'met';
    ELSIF v_percentage >= COALESCE(p_warning_threshold, 90) THEN
        RETURN 'met';
    ELSIF v_percentage >= COALESCE(p_critical_threshold, 75) THEN
        RETURN 'at_risk';
    ELSE
        RETURN 'critical';
    END IF;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION calculate_kpi_status IS 'Calculates KPI status based on actual value, target, and thresholds';

-- Function to auto-update KPI status on insert/update
CREATE OR REPLACE FUNCTION update_kpi_status()
RETURNS TRIGGER AS $$
DECLARE
    v_warning DECIMAL(5,2);
    v_critical DECIMAL(5,2);
BEGIN
    -- Get thresholds from KPI definition
    SELECT warning_threshold, critical_threshold 
    INTO v_warning, v_critical
    FROM kpi_definitions 
    WHERE id = NEW.kpi_id;
    
    -- Calculate and set status
    NEW.status := calculate_kpi_status(
        NEW.actual_value,
        NEW.target_value,
        v_warning,
        v_critical
    );
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to auto-calculate KPI status
CREATE TRIGGER trigger_update_kpi_status
    BEFORE INSERT OR UPDATE ON kpi_values
    FOR EACH ROW EXECUTE FUNCTION update_kpi_status();

-- Function to increment download count for saved reports
CREATE OR REPLACE FUNCTION increment_report_download_count(p_report_id UUID)
RETURNS VOID AS $$
BEGIN
    UPDATE saved_reports 
    SET download_count = download_count + 1 
    WHERE id = p_report_id;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION increment_report_download_count IS 'Increments the download counter for a saved report';

-- Function to clean up expired saved reports
CREATE OR REPLACE FUNCTION cleanup_expired_reports()
RETURNS INTEGER AS $$
DECLARE
    v_deleted_count INTEGER;
BEGIN
    DELETE FROM saved_reports 
    WHERE expiry_date IS NOT NULL 
      AND expiry_date < CURRENT_DATE;
    
    GET DIAGNOSTICS v_deleted_count = ROW_COUNT;
    RETURN v_deleted_count;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION cleanup_expired_reports IS 'Deletes saved reports that have passed their expiry date';

-- ============================================
-- Views for Common Queries
-- ============================================

-- View: Active KPI Summary
CREATE OR REPLACE VIEW v_kpi_summary AS
SELECT 
    kd.id AS kpi_id,
    kd.school_id,
    kd.name AS kpi_name,
    kd.kpi_type,
    kd.unit,
    kd.target_value AS definition_target,
    kv.actual_value,
    kv.target_value AS period_target,
    kv.status,
    kv.period_start,
    kv.period_end,
    kv.calculated_at,
    CASE 
        WHEN kv.target_value > 0 THEN 
            ROUND((kv.actual_value / kv.target_value) * 100, 2)
        ELSE NULL
    END AS achievement_percentage
FROM kpi_definitions kd
LEFT JOIN LATERAL (
    SELECT * FROM kpi_values 
    WHERE kpi_id = kd.id 
    ORDER BY period_end DESC 
    LIMIT 1
) kv ON TRUE
WHERE kd.is_active = TRUE;

COMMENT ON VIEW v_kpi_summary IS 'Latest KPI values with achievement percentages for all active KPIs';

-- View: Dashboard with Widget Details
CREATE OR REPLACE VIEW v_user_dashboard_details AS
SELECT 
    ud.id AS dashboard_id,
    ud.user_id,
    ud.name AS dashboard_name,
    ud.is_default,
    jsonb_agg(
        jsonb_build_object(
            'widget_id', dw.id,
            'widget_name', dw.name,
            'widget_type', dw.widget_type,
            'data_source', dw.data_source,
            'configuration', dw.configuration,
            'refresh_interval', dw.refresh_interval_seconds,
            'position', jsonb_build_object('x', (elem->>'x')::int, 'y', (elem->>'y')::int),
            'size', jsonb_build_object('w', (elem->>'w')::int, 'h', (elem->>'h')::int)
        )
    ) FILTER (WHERE dw.id IS NOT NULL) AS widgets
FROM user_dashboards ud
LEFT JOIN LATERAL jsonb_array_elements(ud.layout) AS elem ON TRUE
LEFT JOIN dashboard_widgets dw ON dw.id = (elem->>'widget_id')::UUID
GROUP BY ud.id, ud.user_id, ud.name, ud.is_default;

COMMENT ON VIEW v_user_dashboard_details IS 'User dashboards with fully resolved widget configurations';

-- View: Report Template Statistics
CREATE OR REPLACE VIEW v_report_template_stats AS
SELECT 
    rt.id,
    rt.school_id,
    rt.name,
    rt.report_type,
    rt.is_system,
    rt.is_active,
    COUNT(DISTINCT sr.id) AS total_generations,
    COUNT(DISTINCT CASE WHEN sr.generated_at >= CURRENT_DATE - INTERVAL '30 days' THEN sr.id END) AS generations_last_30_days,
    COUNT(DISTINCT sch.id) AS active_schedules,
    MAX(sr.generated_at) AS last_generated_at
FROM report_templates rt
LEFT JOIN saved_reports sr ON sr.template_id = rt.id
LEFT JOIN scheduled_reports sch ON sch.template_id = rt.id AND sch.is_active = TRUE
GROUP BY rt.id, rt.school_id, rt.name, rt.report_type, rt.is_system, rt.is_active;

COMMENT ON VIEW v_report_template_stats IS 'Statistics on report template usage including generation counts and schedules';

-- View: Expiring Saved Reports
CREATE OR REPLACE VIEW v_expiring_reports AS
SELECT 
    sr.*,
    rt.name AS template_name,
    rt.report_type,
    CURRENT_DATE - sr.expiry_date AS days_until_expiry
FROM saved_reports sr
JOIN report_templates rt ON rt.id = sr.template_id
WHERE sr.expiry_date IS NOT NULL 
  AND sr.expiry_date <= CURRENT_DATE + INTERVAL '7 days'
ORDER BY sr.expiry_date;

COMMENT ON VIEW v_expiring_reports IS 'Saved reports expiring within the next 7 days';

-- ============================================
-- Insert Sample Data for Demo School
-- ============================================
DO $$
DECLARE
    v_school_id UUID;
    v_demo_user_id UUID;
    v_template_id UUID;
    v_widget_id UUID;
    v_kpi_id UUID;
    v_dashboard_id UUID;
BEGIN
    -- Get the demo school ID
    SELECT id INTO v_school_id FROM saas_schools WHERE subdomain = 'demo' LIMIT 1;
    
    -- Get a demo user (first super admin or staff)
    SELECT id INTO v_demo_user_id 
    FROM users 
    WHERE role IN ('super_admin', 'admin') 
    LIMIT 1;
    
    IF v_school_id IS NOT NULL THEN
        -- Insert sample report templates
        INSERT INTO report_templates (
            school_id, name, description, report_type, category,
            sql_query, parameters, output_format, chart_type, 
            is_system, is_active, created_by
        ) VALUES (
            v_school_id,
            'Student Enrollment Report',
            'Comprehensive report of student enrollment by class and section',
            'academic',
            'enrollment',
            'SELECT c.class_name, s.section_name, COUNT(st.id) as student_count 
             FROM classes c 
             JOIN sections s ON s.class_id = c.id 
             LEFT JOIN students st ON st.section_id = s.id AND st.status = ''active''
             WHERE c.school_id = :school_id
             GROUP BY c.class_name, s.section_name 
             ORDER BY c.class_name, s.section_name',
            '[{"name": "school_id", "type": "uuid", "required": true, "label": "School ID"}]'::jsonb,
            'pdf',
            'bar',
            TRUE,
            TRUE,
            v_demo_user_id
        ) ON CONFLICT DO NOTHING;
        
        INSERT INTO report_templates (
            school_id, name, description, report_type, category,
            sql_query, parameters, output_format, chart_type, 
            is_system, is_active, created_by
        ) VALUES (
            v_school_id,
            'Monthly Attendance Summary',
            'Attendance statistics for all students in a date range',
            'attendance',
            'attendance',
            'SELECT st.admission_number, st.first_name || '' '' || st.last_name as student_name,
                    COUNT(CASE WHEN a.status = ''present'' THEN 1 END) as present_days,
                    COUNT(CASE WHEN a.status = ''absent'' THEN 1 END) as absent_days,
                    ROUND(COUNT(CASE WHEN a.status = ''present'' THEN 1 END) * 100.0 / COUNT(*), 2) as attendance_percentage
             FROM students st
             JOIN attendance a ON a.student_id = st.id
             WHERE a.attendance_date BETWEEN :start_date AND :end_date
               AND st.school_id = :school_id
             GROUP BY st.id, st.admission_number, st.first_name, st.last_name
             ORDER BY attendance_percentage ASC',
            '[
                {"name": "school_id", "type": "uuid", "required": true, "label": "School ID"},
                {"name": "start_date", "type": "date", "required": true, "label": "Start Date"},
                {"name": "end_date", "type": "date", "required": true, "label": "End Date"}
            ]'::jsonb,
            'excel',
            'none',
            TRUE,
            TRUE,
            v_demo_user_id
        ) ON CONFLICT DO NOTHING;
        
        INSERT INTO report_templates (
            school_id, name, description, report_type, category,
            sql_query, parameters, output_format, chart_type, 
            is_system, is_active, created_by
        ) VALUES (
            v_school_id,
            'Fee Collection Report',
            'Financial report of fee collection by date range',
            'financial',
            'fees',
            'SELECT DATE(p.payment_date) as date, 
                    SUM(p.amount) as total_collected,
                    COUNT(*) as transaction_count
             FROM fee_payments p
             WHERE p.payment_date BETWEEN :start_date AND :end_date
               AND p.status = ''completed''
             GROUP BY DATE(p.payment_date)
             ORDER BY DATE(p.payment_date)',
            '[
                {"name": "start_date", "type": "date", "required": true, "label": "Start Date"},
                {"name": "end_date", "type": "date", "required": true, "label": "End Date"}
            ]'::jsonb,
            'pdf',
            'line',
            TRUE,
            TRUE,
            v_demo_user_id
        ) ON CONFLICT DO NOTHING;
        
        -- Insert sample dashboard widgets
        INSERT INTO dashboard_widgets (
            school_id, name, widget_type, data_source, configuration,
            refresh_interval_seconds, position_x, position_y, width, height,
            is_default
        ) VALUES (
            v_school_id,
            'Total Students',
            'stat',
            'sql',
            '{"query": "SELECT COUNT(*) as value FROM students WHERE status = ''active'' AND school_id = :school_id", "label": "Active Students", "icon": "users", "color": "blue"}'::jsonb,
            300,
            0, 0, 3, 2,
            TRUE
        ) ON CONFLICT DO NOTHING;
        
        INSERT INTO dashboard_widgets (
            school_id, name, widget_type, data_source, configuration,
            refresh_interval_seconds, position_x, position_y, width, height,
            is_default
        ) VALUES (
            v_school_id,
            'Today''s Attendance',
            'stat',
            'sql',
            '{"query": "SELECT ROUND(COUNT(CASE WHEN status = ''present'' THEN 1 END) * 100.0 / COUNT(*), 1) as value FROM attendance WHERE attendance_date = CURRENT_DATE", "label": "Attendance Today", "suffix": "%", "icon": "check-circle", "color": "green"}'::jsonb,
            300,
            3, 0, 3, 2,
            TRUE
        ) ON CONFLICT DO NOTHING;
        
        INSERT INTO dashboard_widgets (
            school_id, name, widget_type, data_source, configuration,
            refresh_interval_seconds, position_x, position_y, width, height,
            is_default
        ) VALUES (
            v_school_id,
            'Monthly Fee Collection',
            'chart',
            'sql',
            '{"query": "SELECT DATE_TRUNC(''day'', payment_date) as label, SUM(amount) as value FROM fee_payments WHERE payment_date >= CURRENT_DATE - INTERVAL ''30 days'' AND status = ''completed'' GROUP BY DATE_TRUNC(''day'', payment_date) ORDER BY label", "chart_type": "line", "label": "Fee Collection (Last 30 Days)"}'::jsonb,
            600,
            6, 0, 6, 4,
            TRUE
        ) ON CONFLICT DO NOTHING;
        
        INSERT INTO dashboard_widgets (
            school_id, name, widget_type, data_source, configuration,
            refresh_interval_seconds, position_x, position_y, width, height,
            is_default
        ) VALUES (
            v_school_id,
            'Recent Notices',
            'list',
            'sql',
            '{"query": "SELECT title, created_at FROM notices WHERE status = ''active'' ORDER BY created_at DESC LIMIT 5", "label": "Recent Notices", "date_field": "created_at"}'::jsonb,
            600,
            0, 2, 6, 4,
            TRUE
        ) ON CONFLICT DO NOTHING;
        
        -- Insert sample KPI definitions
        INSERT INTO kpi_definitions (
            school_id, name, description, kpi_type, calculation_formula,
            target_value, warning_threshold, critical_threshold, unit,
            is_active
        ) VALUES (
            v_school_id,
            'Student Attendance Rate',
            'Percentage of students present on average school days',
            'academic',
            '(SELECT COUNT(*) FROM attendance WHERE status = ''present'' AND attendance_date >= CURRENT_DATE - 30) * 100.0 / (SELECT COUNT(*) FROM attendance WHERE attendance_date >= CURRENT_DATE - 30)',
            95.00,
            90.00,
            85.00,
            '%',
            TRUE
        ) ON CONFLICT DO NOTHING;
        
        INSERT INTO kpi_definitions (
            school_id, name, description, kpi_type, calculation_formula,
            target_value, warning_threshold, critical_threshold, unit,
            is_active
        ) VALUES (
            v_school_id,
            'Fee Collection Rate',
            'Percentage of total fees collected against total fees due',
            'financial',
            '(SELECT COALESCE(SUM(amount), 0) FROM fee_payments WHERE status = ''completed'' AND payment_date >= DATE_TRUNC(''month'', CURRENT_DATE)) * 100.0 / NULLIF((SELECT SUM(amount) FROM fee_invoices WHERE due_date >= DATE_TRUNC(''month'', CURRENT_DATE)), 0)',
            90.00,
            80.00,
            70.00,
            '%',
            TRUE
        ) ON CONFLICT DO NOTHING;
        
        INSERT INTO kpi_definitions (
            school_id, name, description, kpi_type, calculation_formula,
            target_value, warning_threshold, critical_threshold, unit,
            is_active
        ) VALUES (
            v_school_id,
            'Student-Teacher Ratio',
            'Average number of students per teacher',
            'operational',
            '(SELECT COUNT(*) FROM students WHERE status = ''active'')::DECIMAL / NULLIF((SELECT COUNT(*) FROM staff WHERE status = ''active'' AND staff_type = ''teaching''), 0)',
            25.00,
            30.00,
            35.00,
            'students',
            TRUE
        ) ON CONFLICT DO NOTHING;
        
        INSERT INTO kpi_definitions (
            school_id, name, description, kpi_type, calculation_formula,
            target_value, warning_threshold, critical_threshold, unit,
            is_active
        ) VALUES (
            v_school_id,
            'Average Exam Score',
            'Average marks obtained by students across all exams',
            'academic',
            '(SELECT COALESCE(AVG(marks_obtained), 0) FROM marks WHERE exam_id IN (SELECT id FROM exams WHERE academic_year_id = (SELECT id FROM academic_years WHERE is_current = TRUE LIMIT 1)))',
            75.00,
            65.00,
            50.00,
            'marks',
            TRUE
        ) ON CONFLICT DO NOTHING;
        
        -- Create default dashboard for demo user if user exists
        IF v_demo_user_id IS NOT NULL THEN
            INSERT INTO user_dashboards (
                user_id, name, layout, is_default
            ) VALUES (
                v_demo_user_id,
                'Default Dashboard',
                '[]'::jsonb,
                TRUE
            ) ON CONFLICT DO NOTHING;
        END IF;
        
    END IF;
END $$;

-- ============================================
-- Grant Permissions
-- ============================================
-- Note: Adjust according to your application's database user setup
-- GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_user;
-- GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO app_user;
