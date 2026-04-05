-- =============================================================================
-- ZKTeco Attendance System Migration
-- Adds: device registry, biometric ID mapping, raw punch log,
--       attendance settings (mode toggle, late threshold),
--       staff monthly report tracking, notification log for SMS/WhatsApp
-- =============================================================================

-- 1. Attendance Mode Settings per school
CREATE TABLE IF NOT EXISTS attendance_settings (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id           UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- Mode: 'manual' | 'device'
    attendance_mode     VARCHAR(20) NOT NULL DEFAULT 'manual'
        CHECK (attendance_mode IN ('manual', 'device')),
    
    -- Late threshold in minutes (device mode: student punch after this = absent notification)
    late_threshold_minutes INTEGER NOT NULL DEFAULT 30,
    
    -- School day start time (local, HH:MM 24h)
    school_start_time   VARCHAR(5) NOT NULL DEFAULT '08:00',
    
    -- Notification channels
    sms_enabled         BOOLEAN NOT NULL DEFAULT FALSE,
    whatsapp_enabled    BOOLEAN NOT NULL DEFAULT FALSE,
    
    -- SMS provider: 'smsgate' | 'twilio' | 'custom'
    sms_provider        VARCHAR(30) DEFAULT 'smsgate',
    sms_api_key         TEXT,
    sms_api_url         TEXT,
    sms_sender_id       VARCHAR(20),
    
    -- WhatsApp provider: 'evolution' | 'whatsapp_official'
    whatsapp_provider   VARCHAR(30) DEFAULT 'evolution',
    whatsapp_api_key    TEXT,
    whatsapp_api_url    TEXT,
    whatsapp_instance   VARCHAR(100),
    
    -- Staff monthly report: day of month to send (1-28)
    staff_report_day    INTEGER NOT NULL DEFAULT 1 CHECK (staff_report_day BETWEEN 1 AND 28),
    staff_report_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    
    updated_by          UUID REFERENCES staff(id),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    CONSTRAINT uq_attendance_settings_school UNIQUE (school_id)
);

CREATE TRIGGER update_attendance_settings_updated_at
    BEFORE UPDATE ON attendance_settings
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

COMMENT ON TABLE attendance_settings IS 'Per-school attendance configuration: mode (manual/device), late threshold, notification channels';

-- 2. ZKTeco Device Registry (extends iot_devices concept with ZKTeco-specific fields)
CREATE TABLE IF NOT EXISTS zkteco_devices (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id       UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    campus_id       UUID REFERENCES campuses(id) ON DELETE SET NULL,
    
    -- Device identification (matches what ZKTeco sends in HTTP headers)
    serial_number   VARCHAR(100) NOT NULL,
    device_alias    VARCHAR(100),               -- Human-friendly name e.g. "Main Gate"
    device_model    VARCHAR(100),               -- e.g. "ZKTeco F22"
    
    -- Network
    ip_address      INET,
    
    -- ADMS (Attendance Data Management System) config
    adms_domain     VARCHAR(255),               -- Configured on the machine
    adms_port       INTEGER DEFAULT 443,
    
    -- Status
    status          VARCHAR(20) NOT NULL DEFAULT 'offline'
        CHECK (status IN ('online', 'offline', 'maintenance')),
    last_heartbeat  TIMESTAMPTZ,
    last_punch_at   TIMESTAMPTZ,
    
    -- Purpose
    device_purpose  VARCHAR(30) NOT NULL DEFAULT 'entry'
        CHECK (device_purpose IN ('entry', 'exit', 'entry_exit', 'classroom')),
    
    -- Firmware
    firmware_version VARCHAR(50),
    
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_by      UUID REFERENCES staff(id),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    CONSTRAINT uq_zkteco_serial_school UNIQUE (school_id, serial_number)
);

CREATE INDEX IF NOT EXISTS idx_zkteco_devices_school ON zkteco_devices(school_id);
CREATE INDEX IF NOT EXISTS idx_zkteco_devices_serial ON zkteco_devices(serial_number);

CREATE TRIGGER update_zkteco_devices_updated_at
    BEFORE UPDATE ON zkteco_devices
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

COMMENT ON TABLE zkteco_devices IS 'ZKTeco biometric device registry. serial_number is used to identify the school when punches arrive.';

-- 3. Biometric ID Mapping (machine user ID ↔ SaaS person UUID)
CREATE TABLE IF NOT EXISTS biometric_id_mappings (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id           UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- The numeric/short ID the machine uses (e.g. "101")
    machine_user_id     VARCHAR(50) NOT NULL,
    
    -- Who this person is in the SaaS
    person_type         VARCHAR(10) NOT NULL CHECK (person_type IN ('student', 'staff')),
    student_id          UUID REFERENCES students(id) ON DELETE CASCADE,
    staff_id            UUID REFERENCES staff(id) ON DELETE CASCADE,
    
    -- Which device enrolled this user (optional, for multi-device schools)
    enrolled_device_id  UUID REFERENCES zkteco_devices(id) ON DELETE SET NULL,
    
    is_active           BOOLEAN NOT NULL DEFAULT TRUE,
    enrolled_by         UUID REFERENCES staff(id),
    enrolled_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    -- Ensure one machine_user_id per school (IDs are unique within a device network)
    CONSTRAINT uq_biometric_mapping UNIQUE (school_id, machine_user_id),
    -- Ensure one mapping per student/staff per school
    CONSTRAINT uq_biometric_student UNIQUE (school_id, student_id),
    CONSTRAINT uq_biometric_staff   UNIQUE (school_id, staff_id),
    -- Exactly one of student_id or staff_id must be set
    CONSTRAINT chk_biometric_person CHECK (
        (student_id IS NOT NULL AND staff_id IS NULL) OR
        (student_id IS NULL AND staff_id IS NOT NULL)
    )
);

CREATE INDEX IF NOT EXISTS idx_biometric_mapping_school ON biometric_id_mappings(school_id);
CREATE INDEX IF NOT EXISTS idx_biometric_mapping_machine_id ON biometric_id_mappings(school_id, machine_user_id);
CREATE INDEX IF NOT EXISTS idx_biometric_mapping_student ON biometric_id_mappings(student_id);
CREATE INDEX IF NOT EXISTS idx_biometric_mapping_staff ON biometric_id_mappings(staff_id);

CREATE TRIGGER update_biometric_mappings_updated_at
    BEFORE UPDATE ON biometric_id_mappings
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

COMMENT ON TABLE biometric_id_mappings IS 'Links ZKTeco machine numeric user IDs to SaaS student/staff UUIDs';

-- 4. Raw ZKTeco Punch Log (stores every punch exactly as received from device)
CREATE TABLE IF NOT EXISTS zkteco_punch_log (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- Device that sent this punch
    device_id       UUID REFERENCES zkteco_devices(id) ON DELETE SET NULL,
    serial_number   VARCHAR(100) NOT NULL,       -- Kept even if device deleted
    school_id       UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- Raw data from the device
    machine_user_id VARCHAR(50) NOT NULL,         -- The "User ID" from ZKTeco
    punch_time      TIMESTAMPTZ NOT NULL,         -- Exact timestamp from device
    verify_type     VARCHAR(20),                  -- 'face', 'fingerprint', 'rfid', 'pin'
    punch_state     VARCHAR(10) DEFAULT '0',      -- '0'=check-in, '1'=check-out (ZKTeco convention)
    work_code       VARCHAR(10),                  -- ZKTeco work code (optional)
    
    -- Processing status
    processed       BOOLEAN NOT NULL DEFAULT FALSE,
    processed_at    TIMESTAMPTZ,
    
    -- Which attendance record was created/updated
    attendance_id   UUID REFERENCES attendance(id) ON DELETE SET NULL,
    mapping_id      UUID REFERENCES biometric_id_mappings(id) ON DELETE SET NULL,
    
    -- Error handling
    error_message   TEXT,
    
    -- Raw payload for debugging
    raw_payload     JSONB,
    
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_punch_log_school ON zkteco_punch_log(school_id);
CREATE INDEX IF NOT EXISTS idx_punch_log_device ON zkteco_punch_log(device_id);
CREATE INDEX IF NOT EXISTS idx_punch_log_processed ON zkteco_punch_log(processed) WHERE processed = FALSE;
CREATE INDEX IF NOT EXISTS idx_punch_log_punch_time ON zkteco_punch_log(punch_time);
CREATE INDEX IF NOT EXISTS idx_punch_log_machine_user ON zkteco_punch_log(school_id, machine_user_id);

COMMENT ON TABLE zkteco_punch_log IS 'Raw punch records received from ZKTeco devices via ADMS protocol. Every punch stored before processing.';

-- 5. Attendance Notification Log (tracks which notifications were sent for each absence)
CREATE TABLE IF NOT EXISTS attendance_notification_log (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id           UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    attendance_id       UUID REFERENCES attendance(id) ON DELETE SET NULL,
    
    -- Who was notified
    student_id          UUID REFERENCES students(id) ON DELETE SET NULL,
    staff_id            UUID REFERENCES staff(id) ON DELETE SET NULL,
    parent_id           UUID REFERENCES parents(id) ON DELETE SET NULL,
    
    -- Notification details
    notification_type   VARCHAR(30) NOT NULL
        CHECK (notification_type IN ('absent', 'late', 'monthly_report')),
    
    -- Channels attempted
    sms_sent            BOOLEAN NOT NULL DEFAULT FALSE,
    sms_sent_at         TIMESTAMPTZ,
    sms_phone           VARCHAR(30),
    sms_error           TEXT,
    
    whatsapp_sent       BOOLEAN NOT NULL DEFAULT FALSE,
    whatsapp_sent_at    TIMESTAMPTZ,
    whatsapp_phone      VARCHAR(30),
    whatsapp_error      TEXT,
    
    -- Message content (for audit)
    message_body        TEXT,
    
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_att_notif_school ON attendance_notification_log(school_id);
CREATE INDEX IF NOT EXISTS idx_att_notif_student ON attendance_notification_log(student_id);
CREATE INDEX IF NOT EXISTS idx_att_notif_attendance ON attendance_notification_log(attendance_id);

COMMENT ON TABLE attendance_notification_log IS 'Audit log of all SMS/WhatsApp notifications sent for attendance events';

-- 6. Staff Monthly Attendance Report Log
CREATE TABLE IF NOT EXISTS staff_attendance_report_log (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id   UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    staff_id    UUID NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
    
    report_month    INTEGER NOT NULL CHECK (report_month BETWEEN 1 AND 12),
    report_year     INTEGER NOT NULL,
    
    total_working_days  INTEGER NOT NULL DEFAULT 0,
    days_present        INTEGER NOT NULL DEFAULT 0,
    days_absent         INTEGER NOT NULL DEFAULT 0,
    days_late           INTEGER NOT NULL DEFAULT 0,
    days_half_day       INTEGER NOT NULL DEFAULT 0,
    days_on_leave       INTEGER NOT NULL DEFAULT 0,
    attendance_percent  NUMERIC(5,2),
    
    -- Delivery
    report_sent         BOOLEAN NOT NULL DEFAULT FALSE,
    sent_at             TIMESTAMPTZ,
    delivery_channel    VARCHAR(20),  -- 'email', 'sms', 'whatsapp', 'in_app'
    
    generated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    CONSTRAINT uq_staff_report UNIQUE (school_id, staff_id, report_month, report_year)
);

CREATE INDEX IF NOT EXISTS idx_staff_report_school ON staff_attendance_report_log(school_id);
CREATE INDEX IF NOT EXISTS idx_staff_report_staff ON staff_attendance_report_log(staff_id);

COMMENT ON TABLE staff_attendance_report_log IS 'Monthly attendance summary reports for staff members';

-- 7. Seed default attendance settings for existing schools
INSERT INTO attendance_settings (school_id, attendance_mode, late_threshold_minutes, school_start_time)
SELECT id, 'manual', 30, '08:00'
FROM saas_schools
ON CONFLICT (school_id) DO NOTHING;
