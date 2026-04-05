-- IoT & Biometric Integration Module
-- Created: 2024-03-09
-- Description: Creates tables for IoT device management, biometric authentication,
--              access control, smart classroom automation, environmental monitoring, and RFID systems

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- Table: iot_devices
-- Description: IoT devices registered in the school system (attendance terminals,
--              access control devices, cameras, sensors)
-- ============================================================================
CREATE TABLE IF NOT EXISTS iot_devices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL,
    
    -- Device identification
    device_name VARCHAR(100) NOT NULL,
    device_type VARCHAR(30) NOT NULL CHECK (device_type IN ('attendance_terminal', 'access_control', 'camera', 'sensor')),
    device_model VARCHAR(100),
    serial_number VARCHAR(100) NOT NULL,
    
    -- Network information
    mac_address VARCHAR(17),
    ip_address INET,
    
    -- Location
    location_building VARCHAR(100),
    location_room VARCHAR(100),
    
    -- Status and maintenance
    status VARCHAR(20) NOT NULL DEFAULT 'offline' CHECK (status IN ('online', 'offline', 'maintenance')),
    firmware_version VARCHAR(50),
    last_heartbeat TIMESTAMPTZ,
    
    -- Configuration and installation
    configuration JSONB DEFAULT '{}'::jsonb,
    installed_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    -- Constraints
    CONSTRAINT fk_iot_devices_school FOREIGN KEY (school_id) 
        REFERENCES saas_schools(id) ON DELETE CASCADE,
    CONSTRAINT uq_iot_devices_serial UNIQUE (school_id, serial_number),
    CONSTRAINT chk_mac_format CHECK (mac_address IS NULL OR mac_address ~ '^([0-9A-Fa-f]{2}:){5}[0-9A-Fa-f]{2}$')
);

COMMENT ON TABLE iot_devices IS 'IoT devices registered in the school system including attendance terminals, access control, cameras, and sensors';
COMMENT ON COLUMN iot_devices.device_type IS 'Type: attendance_terminal, access_control, camera, or sensor';
COMMENT ON COLUMN iot_devices.status IS 'Device status: online, offline, or maintenance';
COMMENT ON COLUMN iot_devices.configuration IS 'JSON configuration object for device-specific settings';

-- ============================================================================
-- Table: iot_device_logs
-- Description: Logs from IoT devices including heartbeats, attendance events,
--              and error messages
-- ============================================================================
CREATE TABLE IF NOT EXISTS iot_device_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    device_id UUID NOT NULL,
    
    -- Log content
    log_type VARCHAR(20) NOT NULL CHECK (log_type IN ('heartbeat', 'attendance', 'event', 'error')),
    log_data JSONB NOT NULL DEFAULT '{}'::jsonb,
    
    -- Processing status
    processed BOOLEAN NOT NULL DEFAULT FALSE,
    processed_at TIMESTAMPTZ,
    error_message TEXT,
    
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    -- Constraints
    CONSTRAINT fk_device_logs_device FOREIGN KEY (device_id) 
        REFERENCES iot_devices(id) ON DELETE CASCADE
);

COMMENT ON TABLE iot_device_logs IS 'Logs from IoT devices including heartbeats, attendance events, and system errors';
COMMENT ON COLUMN iot_device_logs.log_type IS 'Type: heartbeat, attendance, event, or error';
COMMENT ON COLUMN iot_device_logs.log_data IS 'JSON payload containing log-specific data';
COMMENT ON COLUMN iot_device_logs.processed IS 'Whether the log has been processed by the backend system';

-- ============================================================================
-- Table: biometric_templates
-- Description: Encrypted biometric templates for users (fingerprint, face, iris)
-- ============================================================================
CREATE TABLE IF NOT EXISTS biometric_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- User association
    user_id UUID NOT NULL,
    
    -- Biometric data
    biometric_type VARCHAR(20) NOT NULL CHECK (biometric_type IN ('fingerprint', 'face', 'iris')),
    template_data BYTEA NOT NULL, -- Encrypted biometric template
    template_hash VARCHAR(64) NOT NULL, -- SHA-256 hash for duplicate detection
    
    -- Quality and status
    quality_score DECIMAL(5,2) CHECK (quality_score >= 0 AND quality_score <= 100),
    enrollment_date TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_used TIMESTAMPTZ,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    -- Constraints
    CONSTRAINT fk_biometric_templates_user FOREIGN KEY (user_id) 
        REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT chk_quality_score CHECK (quality_score IS NULL OR (quality_score >= 0 AND quality_score <= 100))
);

COMMENT ON TABLE biometric_templates IS 'Encrypted biometric templates for user authentication (fingerprint, face, iris)';
COMMENT ON COLUMN biometric_templates.biometric_type IS 'Type: fingerprint, face, or iris';
COMMENT ON COLUMN biometric_templates.template_data IS 'Encrypted binary biometric template data';
COMMENT ON COLUMN biometric_templates.template_hash IS 'SHA-256 hash for duplicate template detection';
COMMENT ON COLUMN biometric_templates.quality_score IS 'Enrollment quality score (0-100, higher is better)';

-- ============================================================================
-- Table: biometric_attendance_logs
-- Description: Attendance records captured via biometric devices
-- ============================================================================
CREATE TABLE IF NOT EXISTS biometric_attendance_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    device_id UUID NOT NULL,
    user_id UUID NOT NULL,
    
    -- Verification details
    biometric_type VARCHAR(20) NOT NULL CHECK (biometric_type IN ('fingerprint', 'face', 'iris')),
    verification_method VARCHAR(20) NOT NULL CHECK (verification_method IN ('fingerprint', 'face', 'card')),
    verification_score DECIMAL(5,2) CHECK (verification_score >= 0 AND verification_score <= 100),
    
    -- Attendance timing
    attendance_date DATE NOT NULL,
    check_in_time TIMESTAMPTZ,
    check_out_time TIMESTAMPTZ,
    
    -- Evidence
    photo_capture_url VARCHAR(500),
    
    -- Verification status
    is_verified BOOLEAN NOT NULL DEFAULT TRUE,
    verification_status VARCHAR(20) NOT NULL DEFAULT 'success' CHECK (verification_status IN ('success', 'failed', 'pending_review')),
    
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    -- Constraints
    CONSTRAINT fk_biometric_attendance_device FOREIGN KEY (device_id) 
        REFERENCES iot_devices(id) ON DELETE CASCADE,
    CONSTRAINT fk_biometric_attendance_user FOREIGN KEY (user_id) 
        REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT chk_verification_score CHECK (verification_score IS NULL OR (verification_score >= 0 AND verification_score <= 100)),
    CONSTRAINT chk_checkout_after_checkin CHECK (check_out_time IS NULL OR check_out_time >= check_in_time)
);

COMMENT ON TABLE biometric_attendance_logs IS 'Attendance records captured via biometric verification devices';
COMMENT ON COLUMN biometric_attendance_logs.verification_method IS 'Method used: fingerprint, face, or card';
COMMENT ON COLUMN biometric_attendance_logs.verification_score IS 'Biometric match confidence score (0-100)';
COMMENT ON COLUMN biometric_attendance_logs.photo_capture_url IS 'URL to captured photo during verification (if available)';
COMMENT ON COLUMN biometric_attendance_logs.verification_status IS 'Status: success, failed, or pending_review';

-- ============================================================================
-- Table: access_control_events
-- Description: Access control events including entry, exit, and denied access
-- ============================================================================
CREATE TABLE IF NOT EXISTS access_control_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    device_id UUID NOT NULL,
    user_id UUID,
    
    -- Event details
    event_type VARCHAR(20) NOT NULL CHECK (event_type IN ('entry', 'exit', 'denied', 'tamper')),
    access_method VARCHAR(20) NOT NULL CHECK (access_method IN ('biometric', 'card', 'pin')),
    granted BOOLEAN NOT NULL,
    reason_if_denied VARCHAR(200),
    
    -- Evidence
    photo_evidence VARCHAR(500),
    
    -- Timing
    event_timestamp TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    -- Constraints
    CONSTRAINT fk_access_control_device FOREIGN KEY (device_id) 
        REFERENCES iot_devices(id) ON DELETE CASCADE,
    CONSTRAINT fk_access_control_user FOREIGN KEY (user_id) 
        REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT chk_denied_reason CHECK (granted = TRUE OR reason_if_denied IS NOT NULL)
);

COMMENT ON TABLE access_control_events IS 'Access control events including entry, exit, denied access, and tamper alerts';
COMMENT ON COLUMN access_control_events.event_type IS 'Type: entry, exit, denied, or tamper';
COMMENT ON COLUMN access_control_events.access_method IS 'Method used: biometric, card, or pin';
COMMENT ON COLUMN access_control_events.granted IS 'Whether access was granted or denied';
COMMENT ON COLUMN access_control_events.photo_evidence IS 'URL to photo captured during access attempt';

-- ============================================================================
-- Table: smart_classroom_devices
-- Description: Smart devices in classrooms (projectors, AC, lights, sensors)
-- ============================================================================
CREATE TABLE IF NOT EXISTS smart_classroom_devices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    classroom_id UUID NOT NULL,
    
    -- Device info
    device_type VARCHAR(30) NOT NULL CHECK (device_type IN ('projector', 'ac', 'lights', 'sensors')),
    device_name VARCHAR(100) NOT NULL,
    
    -- Status and state
    status VARCHAR(20) NOT NULL DEFAULT 'offline' CHECK (status IN ('online', 'offline', 'maintenance')),
    current_state JSONB DEFAULT '{}'::jsonb,
    
    -- Automation
    automation_rules JSONB DEFAULT '{}'::jsonb,
    
    -- Command tracking
    last_command VARCHAR(100),
    last_command_at TIMESTAMPTZ,
    
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE smart_classroom_devices IS 'Smart IoT devices in classrooms including projectors, AC units, lights, and environmental sensors';
COMMENT ON COLUMN smart_classroom_devices.device_type IS 'Type: projector, ac, lights, or sensors';
COMMENT ON COLUMN smart_classroom_devices.current_state IS 'JSON object representing current device state (on/off, temperature, brightness, etc.)';
COMMENT ON COLUMN smart_classroom_devices.automation_rules IS 'JSON object containing automation rules and schedules';

-- ============================================================================
-- Table: environmental_sensor_data
-- Description: Environmental readings from IoT sensors (temperature, humidity, etc.)
-- ============================================================================
CREATE TABLE IF NOT EXISTS environmental_sensor_data (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    device_id UUID NOT NULL,
    
    -- Sensor reading
    sensor_type VARCHAR(20) NOT NULL CHECK (sensor_type IN ('temperature', 'humidity', 'air_quality', 'light', 'noise')),
    reading_value DECIMAL(10,2) NOT NULL,
    unit VARCHAR(20) NOT NULL,
    
    -- Alert status
    alert_threshold_breached BOOLEAN NOT NULL DEFAULT FALSE,
    alert_severity VARCHAR(20) CHECK (alert_severity IN ('info', 'warning', 'critical')),
    
    -- Timing
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    -- Constraints
    CONSTRAINT fk_env_sensor_data_device FOREIGN KEY (device_id) 
        REFERENCES iot_devices(id) ON DELETE CASCADE
);

COMMENT ON TABLE environmental_sensor_data IS 'Environmental sensor readings including temperature, humidity, air quality, light, and noise levels';
COMMENT ON COLUMN environmental_sensor_data.sensor_type IS 'Type: temperature, humidity, air_quality, light, or noise';
COMMENT ON COLUMN environmental_sensor_data.alert_threshold_breached IS 'Whether the reading exceeded configured thresholds';
COMMENT ON COLUMN environmental_sensor_data.alert_severity IS 'Alert level: info, warning, or critical';

-- ============================================================================
-- Table: rfid_card_mappings
-- Description: RFID card assignments and mappings to users
-- ============================================================================
CREATE TABLE IF NOT EXISTS rfid_card_mappings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- Card identification
    card_uid VARCHAR(100) NOT NULL,
    card_type VARCHAR(20) NOT NULL CHECK (card_type IN ('student', 'staff', 'visitor')),
    
    -- Assignment
    assigned_to_id UUID,
    
    -- Status
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    
    -- Lifecycle
    issued_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMPTZ,
    last_used TIMESTAMPTZ,
    
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    -- Constraints
    CONSTRAINT uq_rfid_card_uid UNIQUE (card_uid),
    CONSTRAINT chk_expires_after_issued CHECK (expires_at IS NULL OR expires_at >= issued_at)
);

COMMENT ON TABLE rfid_card_mappings IS 'RFID card assignments and mappings for access control and identification';
COMMENT ON COLUMN rfid_card_mappings.card_uid IS 'Unique RFID card identifier (UID)';
COMMENT ON COLUMN rfid_card_mappings.card_type IS 'Card holder type: student, staff, or visitor';
COMMENT ON COLUMN rfid_card_mappings.assigned_to_id IS 'Reference to user ID (student, staff, or visitor)';
COMMENT ON COLUMN rfid_card_mappings.expires_at IS 'Card expiration date/time (NULL for no expiration)';

-- ============================================================================
-- Indexes for Performance Optimization
-- ============================================================================

-- iot_devices indexes
CREATE INDEX idx_iot_devices_school ON iot_devices(school_id);
CREATE INDEX idx_iot_devices_type ON iot_devices(device_type);
CREATE INDEX idx_iot_devices_status ON iot_devices(status);
CREATE INDEX idx_iot_devices_location ON iot_devices(location_building, location_room);
CREATE INDEX idx_iot_devices_online ON iot_devices(status) WHERE status = 'online';
CREATE INDEX idx_iot_devices_last_heartbeat ON iot_devices(last_heartbeat DESC);

-- iot_device_logs indexes
CREATE INDEX idx_device_logs_device ON iot_device_logs(device_id);
CREATE INDEX idx_device_logs_type ON iot_device_logs(log_type);
CREATE INDEX idx_device_logs_processed ON iot_device_logs(processed);
CREATE INDEX idx_device_logs_unprocessed ON iot_device_logs(processed) WHERE processed = FALSE;
CREATE INDEX idx_device_logs_created_at ON iot_device_logs(created_at DESC);

-- biometric_templates indexes
CREATE INDEX idx_biometric_templates_user ON biometric_templates(user_id);
CREATE INDEX idx_biometric_templates_type ON biometric_templates(biometric_type);
CREATE INDEX idx_biometric_templates_active ON biometric_templates(is_active) WHERE is_active = TRUE;
CREATE INDEX idx_biometric_templates_hash ON biometric_templates(template_hash);

-- biometric_attendance_logs indexes
CREATE INDEX idx_biometric_attendance_device ON biometric_attendance_logs(device_id);
CREATE INDEX idx_biometric_attendance_user ON biometric_attendance_logs(user_id);
CREATE INDEX idx_biometric_attendance_date ON biometric_attendance_logs(attendance_date);
CREATE INDEX idx_biometric_attendance_user_date ON biometric_attendance_logs(user_id, attendance_date);
CREATE INDEX idx_biometric_attendance_verified ON biometric_attendance_logs(is_verified);

-- access_control_events indexes
CREATE INDEX idx_access_control_device ON access_control_events(device_id);
CREATE INDEX idx_access_control_user ON access_control_events(user_id);
CREATE INDEX idx_access_control_event_type ON access_control_events(event_type);
CREATE INDEX idx_access_control_granted ON access_control_events(granted);
CREATE INDEX idx_access_control_denied ON access_control_events(granted) WHERE granted = FALSE;
CREATE INDEX idx_access_control_timestamp ON access_control_events(event_timestamp DESC);

-- smart_classroom_devices indexes
CREATE INDEX idx_smart_classroom_classroom ON smart_classroom_devices(classroom_id);
CREATE INDEX idx_smart_classroom_type ON smart_classroom_devices(device_type);
CREATE INDEX idx_smart_classroom_status ON smart_classroom_devices(status);

-- environmental_sensor_data indexes
CREATE INDEX idx_env_sensor_device ON environmental_sensor_data(device_id);
CREATE INDEX idx_env_sensor_type ON environmental_sensor_data(sensor_type);
CREATE INDEX idx_env_sensor_recorded ON environmental_sensor_data(recorded_at DESC);
CREATE INDEX idx_env_sensor_alerts ON environmental_sensor_data(alert_threshold_breached) WHERE alert_threshold_breached = TRUE;

-- rfid_card_mappings indexes
CREATE INDEX idx_rfid_card_uid ON rfid_card_mappings(card_uid);
CREATE INDEX idx_rfid_card_type ON rfid_card_mappings(card_type);
CREATE INDEX idx_rfid_card_assigned ON rfid_card_mappings(assigned_to_id);
CREATE INDEX idx_rfid_card_active ON rfid_card_mappings(is_active) WHERE is_active = TRUE;
CREATE INDEX idx_rfid_card_expires ON rfid_card_mappings(expires_at) WHERE expires_at IS NOT NULL;

-- ============================================================================
-- Triggers for updated_at
-- ============================================================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply triggers to tables with updated_at
CREATE TRIGGER update_iot_devices_updated_at
    BEFORE UPDATE ON iot_devices
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_biometric_templates_updated_at
    BEFORE UPDATE ON biometric_templates
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_smart_classroom_devices_updated_at
    BEFORE UPDATE ON smart_classroom_devices
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_rfid_card_mappings_updated_at
    BEFORE UPDATE ON rfid_card_mappings
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- Additional Utility Functions and Triggers
-- ============================================================================

-- Function to update last_heartbeat on device log heartbeat entries
CREATE OR REPLACE FUNCTION update_device_heartbeat()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.log_type = 'heartbeat' THEN
        UPDATE iot_devices
        SET last_heartbeat = NEW.created_at,
            status = 'online'
        WHERE id = NEW.device_id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_update_device_heartbeat
    AFTER INSERT ON iot_device_logs
    FOR EACH ROW EXECUTE FUNCTION update_device_heartbeat();

-- Function to update last_used timestamp on biometric verification
CREATE OR REPLACE FUNCTION update_biometric_last_used()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE biometric_templates
    SET last_used = NEW.created_at
    WHERE user_id = NEW.user_id
      AND biometric_type = NEW.biometric_type
      AND is_active = TRUE;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_update_biometric_last_used
    AFTER INSERT ON biometric_attendance_logs
    FOR EACH ROW EXECUTE FUNCTION update_biometric_last_used();

-- Function to update RFID card last_used timestamp
CREATE OR REPLACE FUNCTION update_rfid_last_used()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE rfid_card_mappings
    SET last_used = NEW.event_timestamp
    WHERE card_uid = (
        SELECT log_data->>'card_uid' 
        FROM iot_device_logs 
        WHERE id = NEW.id
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- Views for Common Queries
-- ============================================================================

-- View: Online IoT Devices
CREATE OR REPLACE VIEW v_online_iot_devices AS
SELECT 
    d.*,
    s.name AS school_name
FROM iot_devices d
JOIN saas_schools s ON d.school_id = s.id
WHERE d.status = 'online';

COMMENT ON VIEW v_online_iot_devices IS 'Currently online IoT devices with school information';

-- View: Recent Attendance Summary
CREATE OR REPLACE VIEW v_recent_biometric_attendance AS
SELECT 
    bal.*,
    u.first_name || ' ' || u.last_name AS user_name,
    u.email AS user_email,
    d.device_name,
    d.location_building,
    d.location_room
FROM biometric_attendance_logs bal
JOIN users u ON bal.user_id = u.id
JOIN iot_devices d ON bal.device_id = d.id
WHERE bal.attendance_date >= CURRENT_DATE - INTERVAL '7 days';

COMMENT ON VIEW v_recent_biometric_attendance IS 'Biometric attendance records from the last 7 days with user and device details';

-- View: Access Control Denied Events
CREATE OR REPLACE VIEW v_access_control_denied AS
SELECT 
    ace.*,
    u.first_name || ' ' || u.last_name AS user_name,
    d.device_name,
    d.location_building,
    d.location_room
FROM access_control_events ace
LEFT JOIN users u ON ace.user_id = u.id
JOIN iot_devices d ON ace.device_id = d.id
WHERE ace.granted = FALSE;

COMMENT ON VIEW v_access_control_denied IS 'All denied access control events with user and device information';

-- View: Environmental Alerts
CREATE OR REPLACE VIEW v_environmental_alerts AS
SELECT 
    esd.*,
    d.device_name,
    d.location_building,
    d.location_room
FROM environmental_sensor_data esd
JOIN iot_devices d ON esd.device_id = d.id
WHERE esd.alert_threshold_breached = TRUE
ORDER BY esd.recorded_at DESC;

COMMENT ON VIEW v_environmental_alerts IS 'Environmental sensor readings that breached alert thresholds';

-- View: Active RFID Cards
CREATE OR REPLACE VIEW v_active_rfid_cards AS
SELECT 
    rcm.*,
    CASE 
        WHEN rcm.card_type = 'student' THEN s.full_name
        WHEN rcm.card_type = 'staff' THEN st.full_name
        ELSE 'Visitor'
    END AS assigned_to_name,
    CASE 
        WHEN rcm.card_type = 'student' THEN s.email
        WHEN rcm.card_type = 'staff' THEN st.email
        ELSE NULL
    END AS assigned_to_email
FROM rfid_card_mappings rcm
LEFT JOIN students s ON rcm.assigned_to_id = s.user_id AND rcm.card_type = 'student'
LEFT JOIN staff st ON rcm.assigned_to_id = st.user_id AND rcm.card_type = 'staff'
WHERE rcm.is_active = TRUE
  AND (rcm.expires_at IS NULL OR rcm.expires_at > CURRENT_TIMESTAMP);

COMMENT ON VIEW v_active_rfid_cards IS 'Active RFID cards with assigned user information';

-- ============================================================================
-- END OF MIGRATION
-- ============================================================================
