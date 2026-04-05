-- Migration: System Administration & Maintenance Module
-- Created: 2024-03-09
-- Description: Creates tables for system settings, backups, maintenance, logging, audit trail, security, and monitoring

-- =====================================================
-- 1. system_settings: Application configuration storage
-- NOTE: Table already exists from migration 26, skipping creation
-- =====================================================

-- =====================================================
-- 2. backup_configs: Automated backup configurations
-- =====================================================
CREATE TABLE IF NOT EXISTS backup_configs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    backup_name VARCHAR(255) NOT NULL,
    backup_type VARCHAR(20) NOT NULL CHECK (backup_type IN ('full', 'database', 'files')),
    schedule_cron VARCHAR(100) NOT NULL,
    storage_location VARCHAR(20) NOT NULL CHECK (storage_location IN ('local', 's3', 'gcs')),
    retention_days INTEGER NOT NULL DEFAULT 30 CHECK (retention_days > 0),
    last_backup_at TIMESTAMPTZ,
    last_backup_size BIGINT,
    last_backup_status VARCHAR(20) CHECK (last_backup_status IN ('success', 'failed', 'in_progress', NULL)),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE backup_configs IS 'Configuration for automated backup jobs';
COMMENT ON COLUMN backup_configs.schedule_cron IS 'Cron expression defining backup schedule';
COMMENT ON COLUMN backup_configs.storage_location IS 'Backup storage destination: local, AWS S3, or Google Cloud Storage';
COMMENT ON COLUMN backup_configs.retention_days IS 'Number of days to keep backups before auto-deletion';
COMMENT ON COLUMN backup_configs.last_backup_size IS 'Size of last backup in bytes';

CREATE INDEX idx_backup_configs_active ON backup_configs(is_active) WHERE is_active = true;
CREATE INDEX idx_backup_configs_type ON backup_configs(backup_type);

-- =====================================================
-- 3. backup_logs: Historical backup execution records
-- =====================================================
CREATE TABLE IF NOT EXISTS backup_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    backup_config_id UUID NOT NULL REFERENCES backup_configs(id) ON DELETE CASCADE,
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    backup_size_bytes BIGINT,
    backup_file_url TEXT,
    status VARCHAR(20) NOT NULL CHECK (status IN ('success', 'failed', 'in_progress')),
    error_message TEXT,
    verified_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE backup_logs IS 'Execution history of backup jobs';
COMMENT ON COLUMN backup_logs.backup_file_url IS 'URL/path to the backup file';
COMMENT ON COLUMN backup_logs.verified_at IS 'Timestamp when backup integrity was verified';
COMMENT ON COLUMN backup_logs.error_message IS 'Error details if backup failed';

CREATE INDEX idx_backup_logs_config ON backup_logs(backup_config_id);
CREATE INDEX idx_backup_logs_status ON backup_logs(status);
CREATE INDEX idx_backup_logs_started_at ON backup_logs(started_at DESC);
CREATE INDEX idx_backup_logs_created_at ON backup_logs(created_at DESC);

-- =====================================================
-- 4. maintenance_windows: Scheduled maintenance periods
-- =====================================================
CREATE TABLE IF NOT EXISTS maintenance_windows (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    window_name VARCHAR(255) NOT NULL,
    start_time TIMESTAMPTZ NOT NULL,
    end_time TIMESTAMPTZ NOT NULL,
    recurrence VARCHAR(20) NOT NULL CHECK (recurrence IN ('once', 'daily', 'weekly', 'monthly')),
    description TEXT,
    affected_services JSONB NOT NULL DEFAULT '[]'::jsonb,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_by UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_maintenance_time CHECK (end_time > start_time)
);

COMMENT ON TABLE maintenance_windows IS 'Scheduled maintenance windows for system downtime';
COMMENT ON COLUMN maintenance_windows.recurrence IS 'How often the maintenance window repeats';
COMMENT ON COLUMN maintenance_windows.affected_services IS 'JSON array of service names affected by maintenance';
COMMENT ON COLUMN maintenance_windows.created_by IS 'User ID who created the maintenance window';

CREATE INDEX idx_maintenance_windows_active ON maintenance_windows(is_active) WHERE is_active = true;
CREATE INDEX idx_maintenance_windows_time_range ON maintenance_windows(start_time, end_time);
CREATE INDEX idx_maintenance_windows_recurrence ON maintenance_windows(recurrence);

-- =====================================================
-- 5. system_logs: Application and system logging
-- =====================================================
CREATE TABLE IF NOT EXISTS system_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    log_level VARCHAR(20) NOT NULL CHECK (log_level IN ('debug', 'info', 'warning', 'error', 'critical')),
    component VARCHAR(50) NOT NULL CHECK (component IN ('auth', 'api', 'database', 'cache', 'email', 'queue', 'storage', 'payment', 'notification')),
    message TEXT NOT NULL,
    context JSONB DEFAULT '{}'::jsonb,
    user_id UUID,
    ip_address INET,
    user_agent TEXT,
    request_id VARCHAR(100),
    request_path VARCHAR(500),
    response_time_ms INTEGER CHECK (response_time_ms >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE system_logs IS 'Application and system event logs';
COMMENT ON COLUMN system_logs.log_level IS 'Severity level of the log entry';
COMMENT ON COLUMN system_logs.component IS 'System component that generated the log';
COMMENT ON COLUMN system_logs.context IS 'Additional structured data related to the log event';
COMMENT ON COLUMN system_logs.request_id IS 'Correlation ID for tracing requests across services';
COMMENT ON COLUMN system_logs.response_time_ms IS 'API response time in milliseconds';

CREATE INDEX idx_system_logs_created_at ON system_logs(created_at DESC);
CREATE INDEX idx_system_logs_level ON system_logs(log_level);
CREATE INDEX idx_system_logs_component ON system_logs(component);
CREATE INDEX idx_system_logs_user ON system_logs(user_id) WHERE user_id IS NOT NULL;
CREATE INDEX idx_system_logs_request ON system_logs(request_id) WHERE request_id IS NOT NULL;
CREATE INDEX idx_system_logs_level_component ON system_logs(log_level, component);

-- Partition system_logs by time (optional optimization for high volume)
-- This table may grow very large; consider partitioning by month

-- =====================================================
-- 6. audit_trail: Comprehensive audit logging
-- =====================================================
CREATE TABLE IF NOT EXISTS audit_trail (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    action VARCHAR(50) NOT NULL CHECK (action IN ('create', 'update', 'delete', 'login', 'logout', 'export', 'import', 'view', 'approve', 'reject', 'download', 'share')),
    entity_type VARCHAR(100) NOT NULL,
    entity_id VARCHAR(255),
    old_values JSONB,
    new_values JSONB,
    performed_by UUID,
    performed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ip_address INET,
    user_agent TEXT,
    session_id VARCHAR(255),
    reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE audit_trail IS 'Audit trail for all significant data changes and actions';
COMMENT ON COLUMN audit_trail.action IS 'Type of action performed';
COMMENT ON COLUMN audit_trail.entity_type IS 'Name of the entity/table affected';
COMMENT ON COLUMN audit_trail.entity_id IS 'Primary key of the affected entity';
COMMENT ON COLUMN audit_trail.old_values IS 'Previous values before change (for updates/deletes)';
COMMENT ON COLUMN audit_trail.new_values IS 'New values after change (for creates/updates)';
COMMENT ON COLUMN audit_trail.performed_by IS 'User ID who performed the action';
COMMENT ON COLUMN audit_trail.reason IS 'Optional reason/explanation for the action';

CREATE INDEX idx_audit_trail_performed_at ON audit_trail(performed_at DESC);
CREATE INDEX idx_audit_trail_action ON audit_trail(action);
CREATE INDEX idx_audit_trail_entity ON audit_trail(entity_type, entity_id);
CREATE INDEX idx_audit_trail_performed_by ON audit_trail(performed_by) WHERE performed_by IS NOT NULL;
CREATE INDEX idx_audit_trail_action_entity ON audit_trail(action, entity_type);

-- =====================================================
-- 7. security_incidents: Security event tracking
-- =====================================================
CREATE TABLE IF NOT EXISTS security_incidents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    incident_type VARCHAR(50) NOT NULL CHECK (incident_type IN ('brute_force', 'suspicious_login', 'data_exfiltration', 'unauthorized_access', 'privilege_escalation', 'malware', 'ddos', 'sql_injection', 'xss_attempt')),
    severity VARCHAR(20) NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
    description TEXT NOT NULL,
    source_ip INET,
    affected_user_id UUID,
    detection_time TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    resolution_time TIMESTAMPTZ,
    status VARCHAR(30) NOT NULL DEFAULT 'detected' CHECK (status IN ('detected', 'investigating', 'resolved', 'false_positive', 'mitigated')),
    resolution_notes TEXT,
    reported_by UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_resolution_time CHECK (resolution_time IS NULL OR resolution_time >= detection_time)
);

COMMENT ON TABLE security_incidents IS 'Security incident tracking and management';
COMMENT ON COLUMN security_incidents.incident_type IS 'Category of security incident';
COMMENT ON COLUMN security_incidents.severity IS 'Incident severity level for prioritization';
COMMENT ON COLUMN security_incidents.source_ip IS 'IP address associated with the incident';
COMMENT ON COLUMN security_incidents.detection_time IS 'When the incident was first detected';
COMMENT ON COLUMN security_incidents.resolution_time IS 'When the incident was resolved';
COMMENT ON COLUMN security_incidents.reported_by IS 'User or system that reported the incident';

CREATE INDEX idx_security_incidents_status ON security_incidents(status);
CREATE INDEX idx_security_incidents_severity ON security_incidents(severity);
CREATE INDEX idx_security_incidents_type ON security_incidents(incident_type);
CREATE INDEX idx_security_incidents_detection_time ON security_incidents(detection_time DESC);
CREATE INDEX idx_security_incidents_affected_user ON security_incidents(affected_user_id) WHERE affected_user_id IS NOT NULL;
CREATE INDEX idx_security_incidents_detected ON security_incidents(status, severity) WHERE status = 'detected';
CREATE INDEX idx_security_incidents_investigating ON security_incidents(status, severity) WHERE status = 'investigating';

-- =====================================================
-- 8. performance_metrics: System performance monitoring
-- =====================================================
CREATE TABLE IF NOT EXISTS performance_metrics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    metric_name VARCHAR(100) NOT NULL CHECK (metric_name IN ('cpu', 'memory', 'disk', 'db_connections', 'api_latency', 'request_rate', 'error_rate', 'queue_depth', 'cache_hit_rate')),
    metric_value DECIMAL(18, 6) NOT NULL,
    metric_unit VARCHAR(20) NOT NULL,
    server_instance VARCHAR(100) NOT NULL DEFAULT 'default',
    collected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    alert_threshold DECIMAL(18, 6),
    is_alert BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE performance_metrics IS 'System performance metrics for monitoring and alerting';
COMMENT ON COLUMN performance_metrics.metric_name IS 'Type of metric being collected';
COMMENT ON COLUMN performance_metrics.metric_value IS 'The measured value';
COMMENT ON COLUMN performance_metrics.metric_unit IS 'Unit of measurement (%, ms, MB, count, etc.)';
COMMENT ON COLUMN performance_metrics.server_instance IS 'Identifier for the server/instance reporting the metric';
COMMENT ON COLUMN performance_metrics.alert_threshold IS 'Threshold value that triggers an alert';
COMMENT ON COLUMN performance_metrics.is_alert IS 'Whether this metric reading triggered an alert';

CREATE INDEX idx_performance_metrics_name ON performance_metrics(metric_name);
CREATE INDEX idx_performance_metrics_collected_at ON performance_metrics(collected_at DESC);
CREATE INDEX idx_performance_metrics_server ON performance_metrics(server_instance);
CREATE INDEX idx_performance_metrics_alerts ON performance_metrics(is_alert, collected_at DESC) WHERE is_alert = true;
CREATE INDEX idx_performance_metrics_name_time ON performance_metrics(metric_name, collected_at DESC);

-- =====================================================
-- 9. feature_flags: Feature toggle management
-- =====================================================
CREATE TABLE IF NOT EXISTS feature_flags (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    feature_key VARCHAR(100) NOT NULL UNIQUE,
    feature_name VARCHAR(255) NOT NULL,
    description TEXT,
    enabled_for VARCHAR(20) NOT NULL DEFAULT 'all' CHECK (enabled_for IN ('all', 'tenants', 'users', 'none')),
    enabled_entities JSONB NOT NULL DEFAULT '[]'::jsonb,
    rollout_percentage INTEGER NOT NULL DEFAULT 100 CHECK (rollout_percentage >= 0 AND rollout_percentage <= 100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE feature_flags IS 'Feature toggle/flag management for gradual rollouts';
COMMENT ON COLUMN feature_flags.feature_key IS 'Unique technical identifier for the feature';
COMMENT ON COLUMN feature_flags.feature_name IS 'Human-readable feature name';
COMMENT ON COLUMN feature_flags.enabled_for IS 'Scope of entities the feature is enabled for';
COMMENT ON COLUMN feature_flags.enabled_entities IS 'JSON array of specific tenant/user IDs with access';
COMMENT ON COLUMN feature_flags.rollout_percentage IS 'Percentage of users to enable feature for (0-100)';

CREATE INDEX idx_feature_flags_enabled ON feature_flags(enabled_for) WHERE enabled_for != 'none';

-- =====================================================
-- Triggers for updated_at timestamps
-- =====================================================

-- Create or replace the trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply trigger to tables with updated_at
DROP TRIGGER IF EXISTS update_system_settings_updated_at ON system_settings;
CREATE TRIGGER update_system_settings_updated_at
    BEFORE UPDATE ON system_settings
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_backup_configs_updated_at ON backup_configs;
CREATE TRIGGER update_backup_configs_updated_at
    BEFORE UPDATE ON backup_configs
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_maintenance_windows_updated_at
    BEFORE UPDATE ON maintenance_windows
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_security_incidents_updated_at
    BEFORE UPDATE ON security_incidents
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_feature_flags_updated_at
    BEFORE UPDATE ON feature_flags
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =====================================================
-- Additional Constraints and Indexes
-- =====================================================

-- Partial index for backup logs that need verification
CREATE INDEX idx_backup_logs_needs_verification 
    ON backup_logs(status, verified_at) 
    WHERE status = 'success' AND verified_at IS NULL;

-- Note: Partial indexes with NOW() require IMMUTABLE functions
-- Using regular index on created_at instead
CREATE INDEX idx_system_logs_recent 
    ON system_logs(created_at DESC, log_level);

-- Note: Partial indexes with NOW() require IMMUTABLE functions
-- Using regular index on performed_at instead
CREATE INDEX idx_audit_trail_recent ON audit_trail(performed_at DESC);

-- =====================================================
-- Default Data Insertion (Optional)
-- =====================================================

-- Insert default system settings (using existing schema from migration 26)
INSERT INTO system_settings (category, key, value, data_type, label, description, is_editable, is_visible) VALUES
    ('general', 'app.name', '"SIS System"', 'string', 'Application Name', 'Application name displayed in UI', true, true),
    ('general', 'app.maintenance_mode', 'false', 'boolean', 'Maintenance Mode', 'Enable/disable maintenance mode', true, true),
    ('security', 'security.max_login_attempts', '5', 'number', 'Max Login Attempts', 'Maximum failed login attempts before lockout', true, true),
    ('security', 'security.password_min_length', '8', 'number', 'Min Password Length', 'Minimum password length requirement', true, true),
    ('email', 'email.smtp_enabled', 'false', 'boolean', 'SMTP Enabled', 'Enable SMTP email sending', true, true),
    ('general', 'audit.retention_days', '365', 'number', 'Audit Retention Days', 'Number of days to retain audit logs', true, true)
ON CONFLICT (category, key) DO NOTHING;

-- Insert default feature flags
INSERT INTO feature_flags (feature_key, feature_name, description, enabled_for, rollout_percentage) VALUES
    ('new_dashboard', 'New Dashboard UI', 'Redesigned dashboard interface', 'all', 100),
    ('beta_api', 'Beta API Endpoints', 'Experimental API endpoints for testing', 'none', 0),
    ('advanced_reports', 'Advanced Reporting', 'Enhanced reporting capabilities', 'all', 100)
ON CONFLICT (feature_key) DO NOTHING;

-- =====================================================
-- End of Migration
-- =====================================================
