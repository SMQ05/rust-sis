-- Advanced Scheduling & Timetable Module Migration
-- Created: 2024-03-09
-- Description: Creates tables for advanced scheduling, timetable management, and academic calendar

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================================
-- Table: timetable_generation_configs
-- Description: Stores configuration and parameters for automated timetable generation
-- ============================================================================
CREATE TABLE timetable_generation_configs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    academic_year_id UUID NOT NULL,
    term_id UUID,
    generation_name VARCHAR(255) NOT NULL,
    algorithm_params JSONB DEFAULT '{}'::jsonb,
    constraints JSONB DEFAULT '{}'::jsonb,
    status VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'generating', 'completed', 'failed')),
    generated_timetable_id UUID,
    created_by UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE timetable_generation_configs IS 'Configuration and parameters for automated timetable generation runs';
COMMENT ON COLUMN timetable_generation_configs.algorithm_params IS 'JSON configuration for generation algorithm (population size, generations, mutation rate, etc.)';
COMMENT ON COLUMN timetable_generation_configs.constraints IS 'JSON array of hard and soft constraints for scheduling';
COMMENT ON COLUMN timetable_generation_configs.status IS 'Current status: draft, generating, completed, or failed';

-- ============================================================================
-- Table: timetable_slots
-- Description: Defines time slots available for scheduling classes
-- ============================================================================
CREATE TABLE timetable_slots (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    timetable_id UUID NOT NULL,
    day_of_week SMALLINT NOT NULL CHECK (day_of_week BETWEEN 1 AND 7),
    period_number SMALLINT NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    is_break BOOLEAN NOT NULL DEFAULT FALSE,
    break_type VARCHAR(20) CHECK (break_type IN ('lunch', 'short', 'other')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT valid_time_range CHECK (start_time < end_time)
);

COMMENT ON TABLE timetable_slots IS 'Master time slots for timetable templates';
COMMENT ON COLUMN timetable_slots.day_of_week IS 'Day of week: 1=Monday, 7=Sunday';
COMMENT ON COLUMN timetable_slots.period_number IS 'Sequential period number within the day';
COMMENT ON COLUMN timetable_slots.is_break IS 'Whether this slot is a break period';
COMMENT ON COLUMN timetable_slots.break_type IS 'Type of break: lunch, short, or other';

-- ============================================================================
-- Table: class_timetables
-- Description: Links classes to specific timetable slots with subject/teacher assignments
-- ============================================================================
CREATE TABLE class_timetables (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    class_id UUID NOT NULL,
    section_id UUID,
    timetable_slot_id UUID NOT NULL,
    subject_id UUID NOT NULL,
    teacher_id UUID NOT NULL,
    room_id UUID,
    is_substituted BOOLEAN NOT NULL DEFAULT FALSE,
    original_teacher_id UUID,
    substitution_reason TEXT,
    effective_from DATE,
    effective_until DATE,
    is_recurring BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT valid_effective_dates CHECK (effective_from IS NULL OR effective_until IS NULL OR effective_from <= effective_until)
);

COMMENT ON TABLE class_timetables IS 'Actual class schedules linking time slots to subjects, teachers, and rooms';
COMMENT ON COLUMN class_timetables.is_substituted IS 'Whether this slot has a substitute teacher';
COMMENT ON COLUMN class_timetables.original_teacher_id IS 'Original teacher ID when substituted';
COMMENT ON COLUMN class_timetables.is_recurring IS 'Whether this schedule repeats weekly';
COMMENT ON COLUMN class_timetables.effective_from IS 'Date when this schedule entry becomes effective';
COMMENT ON COLUMN class_timetables.effective_until IS 'Date when this schedule entry expires';

-- ============================================================================
-- Table: teacher_availabilities
-- Description: Stores teacher availability preferences and restrictions
-- ============================================================================
CREATE TABLE teacher_availabilities (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    teacher_id UUID NOT NULL,
    day_of_week SMALLINT NOT NULL CHECK (day_of_week BETWEEN 1 AND 7),
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    availability_type VARCHAR(20) NOT NULL DEFAULT 'available' CHECK (availability_type IN ('available', 'unavailable', 'preferred')),
    reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT valid_availability_time_range CHECK (start_time < end_time)
);

COMMENT ON TABLE teacher_availabilities IS 'Teacher availability slots for scheduling preferences and constraints';
COMMENT ON COLUMN teacher_availabilities.availability_type IS 'Type: available (can teach), unavailable (cannot teach), preferred (preferred time)';
COMMENT ON COLUMN teacher_availabilities.reason IS 'Optional reason for unavailability or preference';

-- ============================================================================
-- Table: room_bookings
-- Description: Tracks room reservations for classes, meetings, events, and exams
-- ============================================================================
CREATE TABLE room_bookings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    room_id UUID NOT NULL,
    booking_date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    booked_for_type VARCHAR(20) NOT NULL CHECK (booked_for_type IN ('class', 'meeting', 'event', 'exam')),
    booked_for_id UUID,
    booked_by UUID NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled', 'pending')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT valid_booking_time_range CHECK (start_time < end_time)
);

COMMENT ON TABLE room_bookings IS 'Room reservation records for various purposes';
COMMENT ON COLUMN room_bookings.booked_for_type IS 'Purpose: class, meeting, event, or exam';
COMMENT ON COLUMN room_bookings.booked_for_id IS 'Reference to the specific entity (class_id, meeting_id, etc.)';
COMMENT ON COLUMN room_bookings.status IS 'Booking status: confirmed, cancelled, or pending';

-- ============================================================================
-- Table: substitution_requests
-- Description: Manages teacher substitution requests and approvals
-- ============================================================================
CREATE TABLE substitution_requests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    requesting_teacher_id UUID NOT NULL,
    substitute_teacher_id UUID,
    class_timetable_id UUID NOT NULL,
    request_date DATE NOT NULL,
    reason TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    approved_by UUID,
    approved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT valid_approval CHECK (
        (status IN ('approved', 'rejected') AND approved_by IS NOT NULL AND approved_at IS NOT NULL) OR
        (status = 'pending' AND approved_by IS NULL AND approved_at IS NULL)
    )
);

COMMENT ON TABLE substitution_requests IS 'Teacher substitution requests and approval workflow';
COMMENT ON COLUMN substitution_requests.request_date IS 'Date for which substitution is requested';
COMMENT ON COLUMN substitution_requests.substitute_teacher_id IS 'Proposed or assigned substitute teacher';
COMMENT ON COLUMN substitution_requests.approved_by IS 'User who approved or rejected the request';
COMMENT ON COLUMN substitution_requests.approved_at IS 'Timestamp of approval/rejection decision';

-- ============================================================================
-- Table: scheduling_conflicts
-- Description: Tracks scheduling conflicts detected during generation or operations
-- ============================================================================
CREATE TABLE scheduling_conflicts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    conflict_type VARCHAR(30) NOT NULL CHECK (conflict_type IN ('teacher_double_booked', 'room_double_booked', 'student_overlap', 'teacher_unavailable', 'room_unavailable')),
    entity_id UUID NOT NULL,
    conflict_details JSONB NOT NULL DEFAULT '{}'::jsonb,
    severity VARCHAR(20) NOT NULL DEFAULT 'warning' CHECK (severity IN ('warning', 'critical')),
    resolution_status VARCHAR(20) NOT NULL DEFAULT 'open' CHECK (resolution_status IN ('open', 'resolved', 'ignored')),
    resolved_by UUID,
    resolved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT valid_resolution CHECK (
        (resolution_status IN ('resolved', 'ignored') AND resolved_by IS NOT NULL AND resolved_at IS NOT NULL) OR
        (resolution_status = 'open' AND resolved_by IS NULL AND resolved_at IS NULL)
    )
);

COMMENT ON TABLE scheduling_conflicts IS 'Detected scheduling conflicts and their resolution status';
COMMENT ON COLUMN scheduling_conflicts.conflict_type IS 'Type: teacher_double_booked, room_double_booked, student_overlap, etc.';
COMMENT ON COLUMN scheduling_conflicts.entity_id IS 'ID of the primary entity involved (teacher_id, room_id, etc.)';
COMMENT ON COLUMN scheduling_conflicts.conflict_details IS 'JSON with detailed conflict information';
COMMENT ON COLUMN scheduling_conflicts.severity IS 'Conflict severity: warning or critical';
COMMENT ON COLUMN scheduling_conflicts.resolution_status IS 'Resolution status: open, resolved, or ignored';

-- ============================================================================
-- Table: exam_timetables
-- Description: Comprehensive exam scheduling with seating and invigilation
-- ============================================================================
CREATE TABLE exam_timetables (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    exam_id UUID NOT NULL,
    exam_date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
    subject_id UUID NOT NULL,
    class_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
    room_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
    invigilator_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
    max_students INTEGER CHECK (max_students > 0),
    seating_arrangement VARCHAR(50),
    status VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'completed', 'cancelled')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT valid_exam_time_range CHECK (start_time < end_time)
);

COMMENT ON TABLE exam_timetables IS 'Exam schedules with room assignments and invigilation details';
COMMENT ON COLUMN exam_timetables.class_ids IS 'JSON array of class IDs taking this exam';
COMMENT ON COLUMN exam_timetables.room_ids IS 'JSON array of assigned room IDs';
COMMENT ON COLUMN exam_timetables.invigilator_ids IS 'JSON array of assigned invigilator IDs';
COMMENT ON COLUMN exam_timetables.max_students IS 'Maximum number of students for this exam session';
COMMENT ON COLUMN exam_timetables.seating_arrangement IS 'Seating pattern: alternate, block, row-wise, etc.';

-- ============================================================================
-- Table: academic_calendars
-- Description: Academic year calendar with holidays, exams, and important dates
-- ============================================================================
CREATE TABLE academic_calendars (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    academic_year_id UUID NOT NULL,
    event_type VARCHAR(30) NOT NULL CHECK (event_type IN ('holiday', 'exam', 'admission', 'registration', 'result', 'event', 'other')),
    event_name VARCHAR(255) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE,
    is_public_holiday BOOLEAN NOT NULL DEFAULT FALSE,
    description TEXT,
    applicable_classes JSONB DEFAULT NULL,
    created_by UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT valid_event_dates CHECK (end_date IS NULL OR end_date >= start_date)
);

COMMENT ON TABLE academic_calendars IS 'Academic calendar with holidays, exams, and institutional events';
COMMENT ON COLUMN academic_calendars.event_type IS 'Type: holiday, exam, admission, registration, result, event, or other';
COMMENT ON COLUMN academic_calendars.is_public_holiday IS 'Whether this is a public/national holiday';
COMMENT ON COLUMN academic_calendars.applicable_classes IS 'JSON array of class IDs this event applies to, null for all';

-- ============================================================================
-- INDEXES
-- ============================================================================

-- timetable_generation_configs indexes
CREATE INDEX idx_timetable_gen_configs_academic_year ON timetable_generation_configs(academic_year_id);
CREATE INDEX idx_timetable_gen_configs_term ON timetable_generation_configs(term_id);
CREATE INDEX idx_timetable_gen_configs_status ON timetable_generation_configs(status);
CREATE INDEX idx_timetable_gen_configs_created_by ON timetable_generation_configs(created_by);

-- timetable_slots indexes
CREATE INDEX idx_timetable_slots_timetable_id ON timetable_slots(timetable_id);
CREATE INDEX idx_timetable_slots_day_period ON timetable_slots(day_of_week, period_number);
CREATE INDEX idx_timetable_slots_is_break ON timetable_slots(is_break);

-- class_timetables indexes
CREATE INDEX idx_class_timetables_class ON class_timetables(class_id);
CREATE INDEX idx_class_timetables_section ON class_timetables(section_id);
CREATE INDEX idx_class_timetables_slot ON class_timetables(timetable_slot_id);
CREATE INDEX idx_class_timetables_subject ON class_timetables(subject_id);
CREATE INDEX idx_class_timetables_teacher ON class_timetables(teacher_id);
CREATE INDEX idx_class_timetables_room ON class_timetables(room_id);
CREATE INDEX idx_class_timetables_substituted ON class_timetables(is_substituted) WHERE is_substituted = TRUE;
CREATE INDEX idx_class_timetables_effective_dates ON class_timetables(effective_from, effective_until);

-- teacher_availabilities indexes
CREATE INDEX idx_teacher_avail_teacher ON teacher_availabilities(teacher_id);
CREATE INDEX idx_teacher_avail_day ON teacher_availabilities(day_of_week);
CREATE INDEX idx_teacher_avail_type ON teacher_availabilities(availability_type);
CREATE INDEX idx_teacher_avail_teacher_day ON teacher_availabilities(teacher_id, day_of_week);

-- room_bookings indexes
CREATE INDEX idx_room_bookings_room ON room_bookings(room_id);
CREATE INDEX idx_room_bookings_date ON room_bookings(booking_date);
CREATE INDEX idx_room_bookings_status ON room_bookings(status);
CREATE INDEX idx_room_bookings_booked_by ON room_bookings(booked_by);
CREATE INDEX idx_room_bookings_room_date ON room_bookings(room_id, booking_date);
CREATE INDEX idx_room_bookings_type ON room_bookings(booked_for_type);

-- substitution_requests indexes
CREATE INDEX idx_substitution_req_requester ON substitution_requests(requesting_teacher_id);
CREATE INDEX idx_substitution_req_substitute ON substitution_requests(substitute_teacher_id);
CREATE INDEX idx_substitution_req_status ON substitution_requests(status);
CREATE INDEX idx_substitution_req_timetable ON substitution_requests(class_timetable_id);
CREATE INDEX idx_substitution_req_date ON substitution_requests(request_date);

-- scheduling_conflicts indexes
CREATE INDEX idx_scheduling_conflicts_type ON scheduling_conflicts(conflict_type);
CREATE INDEX idx_scheduling_conflicts_entity ON scheduling_conflicts(entity_id);
CREATE INDEX idx_scheduling_conflicts_severity ON scheduling_conflicts(severity);
CREATE INDEX idx_scheduling_conflicts_resolution ON scheduling_conflicts(resolution_status);
CREATE INDEX idx_scheduling_conflicts_created ON scheduling_conflicts(created_at);

-- exam_timetables indexes
CREATE INDEX idx_exam_timetables_exam ON exam_timetables(exam_id);
CREATE INDEX idx_exam_timetables_date ON exam_timetables(exam_date);
CREATE INDEX idx_exam_timetables_subject ON exam_timetables(subject_id);
CREATE INDEX idx_exam_timetables_status ON exam_timetables(status);
CREATE INDEX idx_exam_timetables_date_time ON exam_timetables(exam_date, start_time);

-- academic_calendars indexes
CREATE INDEX idx_academic_calendars_year ON academic_calendars(academic_year_id);
CREATE INDEX idx_academic_calendars_type ON academic_calendars(event_type);
CREATE INDEX idx_academic_calendars_dates ON academic_calendars(start_date, end_date);
CREATE INDEX idx_academic_calendars_public_holiday ON academic_calendars(is_public_holiday) WHERE is_public_holiday = TRUE;

-- ============================================================================
-- TRIGGERS FOR updated_at
-- ============================================================================

-- Create trigger function if not exists
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply triggers to all tables
CREATE TRIGGER update_timetable_generation_configs_updated_at
    BEFORE UPDATE ON timetable_generation_configs
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_timetable_slots_updated_at
    BEFORE UPDATE ON timetable_slots
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_class_timetables_updated_at
    BEFORE UPDATE ON class_timetables
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_teacher_availabilities_updated_at
    BEFORE UPDATE ON teacher_availabilities
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_room_bookings_updated_at
    BEFORE UPDATE ON room_bookings
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_substitution_requests_updated_at
    BEFORE UPDATE ON substitution_requests
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_scheduling_conflicts_updated_at
    BEFORE UPDATE ON scheduling_conflicts
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_exam_timetables_updated_at
    BEFORE UPDATE ON exam_timetables
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_academic_calendars_updated_at
    BEFORE UPDATE ON academic_calendars
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- FOREIGN KEY CONSTRAINTS (Optional - uncomment and adjust based on existing tables)
-- ============================================================================

-- Note: Foreign keys are commented out as they reference tables that may not exist yet.
-- Uncomment and adjust these based on your actual schema.

/*
ALTER TABLE timetable_generation_configs
    ADD CONSTRAINT fk_timetable_gen_configs_academic_year 
        FOREIGN KEY (academic_year_id) REFERENCES academic_years(id) ON DELETE CASCADE,
    ADD CONSTRAINT fk_timetable_gen_configs_term 
        FOREIGN KEY (term_id) REFERENCES terms(id) ON DELETE SET NULL,
    ADD CONSTRAINT fk_timetable_gen_configs_created_by 
        FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT;

ALTER TABLE timetable_slots
    ADD CONSTRAINT fk_timetable_slots_timetable 
        FOREIGN KEY (timetable_id) REFERENCES timetables(id) ON DELETE CASCADE;

ALTER TABLE class_timetables
    ADD CONSTRAINT fk_class_timetables_class 
        FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
    ADD CONSTRAINT fk_class_timetables_section 
        FOREIGN KEY (section_id) REFERENCES sections(id) ON DELETE CASCADE,
    ADD CONSTRAINT fk_class_timetables_slot 
        FOREIGN KEY (timetable_slot_id) REFERENCES timetable_slots(id) ON DELETE CASCADE,
    ADD CONSTRAINT fk_class_timetables_subject 
        FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE RESTRICT,
    ADD CONSTRAINT fk_class_timetables_teacher 
        FOREIGN KEY (teacher_id) REFERENCES teachers(id) ON DELETE RESTRICT,
    ADD CONSTRAINT fk_class_timetables_room 
        FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE SET NULL,
    ADD CONSTRAINT fk_class_timetables_original_teacher 
        FOREIGN KEY (original_teacher_id) REFERENCES teachers(id) ON DELETE SET NULL;

ALTER TABLE teacher_availabilities
    ADD CONSTRAINT fk_teacher_avail_teacher 
        FOREIGN KEY (teacher_id) REFERENCES teachers(id) ON DELETE CASCADE;

ALTER TABLE room_bookings
    ADD CONSTRAINT fk_room_bookings_room 
        FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE CASCADE,
    ADD CONSTRAINT fk_room_bookings_booked_by 
        FOREIGN KEY (booked_by) REFERENCES users(id) ON DELETE RESTRICT;

ALTER TABLE substitution_requests
    ADD CONSTRAINT fk_substitution_req_requester 
        FOREIGN KEY (requesting_teacher_id) REFERENCES teachers(id) ON DELETE CASCADE,
    ADD CONSTRAINT fk_substitution_req_substitute 
        FOREIGN KEY (substitute_teacher_id) REFERENCES teachers(id) ON DELETE SET NULL,
    ADD CONSTRAINT fk_substitution_req_timetable 
        FOREIGN KEY (class_timetable_id) REFERENCES class_timetables(id) ON DELETE CASCADE,
    ADD CONSTRAINT fk_substitution_req_approved_by 
        FOREIGN KEY (approved_by) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE scheduling_conflicts
    ADD CONSTRAINT fk_scheduling_conflicts_resolved_by 
        FOREIGN KEY (resolved_by) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE exam_timetables
    ADD CONSTRAINT fk_exam_timetables_exam 
        FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE,
    ADD CONSTRAINT fk_exam_timetables_subject 
        FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE RESTRICT;

ALTER TABLE academic_calendars
    ADD CONSTRAINT fk_academic_calendars_year 
        FOREIGN KEY (academic_year_id) REFERENCES academic_years(id) ON DELETE CASCADE,
    ADD CONSTRAINT fk_academic_calendars_created_by 
        FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT;
*/

-- ============================================================================
-- UNIQUE CONSTRAINTS
-- ============================================================================

-- Prevent duplicate slots for the same timetable, day, and period
CREATE UNIQUE INDEX idx_unique_timetable_slot 
    ON timetable_slots(timetable_id, day_of_week, period_number);

-- Prevent double booking of rooms at the same time
CREATE UNIQUE INDEX idx_unique_room_booking 
    ON room_bookings(room_id, booking_date, start_time) 
    WHERE status != 'cancelled';

-- Prevent duplicate exam schedules for the same exam and date
CREATE UNIQUE INDEX idx_unique_exam_schedule 
    ON exam_timetables(exam_id, subject_id, exam_date);

-- ============================================================================
-- ADDITIONAL CHECK CONSTRAINTS
-- ============================================================================

-- Ensure substitution has reason when marked as substituted
ALTER TABLE class_timetables 
    ADD CONSTRAINT chk_substitution_reason 
    CHECK (
        (is_substituted = FALSE) OR 
        (is_substituted = TRUE AND substitution_reason IS NOT NULL)
    );

-- Ensure break type is set when is_break is true
ALTER TABLE timetable_slots 
    ADD CONSTRAINT chk_break_type_required 
    CHECK (
        (is_break = FALSE AND break_type IS NULL) OR 
        (is_break = TRUE AND break_type IS NOT NULL)
    );

-- ============================================================================
-- VIEWS
-- ============================================================================

-- View: Active class schedules with all details
CREATE OR REPLACE VIEW v_active_class_schedules AS
SELECT 
    ct.id,
    ct.class_id,
    ct.section_id,
    ct.timetable_slot_id,
    ts.day_of_week,
    ts.period_number,
    ts.start_time,
    ts.end_time,
    ct.subject_id,
    ct.teacher_id,
    ct.room_id,
    ct.is_substituted,
    ct.original_teacher_id,
    ct.effective_from,
    ct.effective_until,
    ct.is_recurring,
    CASE 
        WHEN ct.effective_from IS NULL AND ct.effective_until IS NULL THEN TRUE
        WHEN ct.effective_from <= CURRENT_DATE AND (ct.effective_until IS NULL OR ct.effective_until >= CURRENT_DATE) THEN TRUE
        ELSE FALSE
    END as is_currently_effective
FROM class_timetables ct
JOIN timetable_slots ts ON ct.timetable_slot_id = ts.id
WHERE ct.is_recurring = TRUE 
   OR (ct.effective_from <= CURRENT_DATE AND (ct.effective_until IS NULL OR ct.effective_until >= CURRENT_DATE));

COMMENT ON VIEW v_active_class_schedules IS 'View of currently active class schedules with resolved time slot details';

-- View: Teacher workload summary
CREATE OR REPLACE VIEW v_teacher_workload AS
SELECT 
    teacher_id,
    COUNT(*) as total_periods,
    COUNT(DISTINCT day_of_week) as days_working,
    COUNT(DISTINCT subject_id) as subjects_teaching,
    COUNT(DISTINCT class_id) as classes_teaching,
    SUM(CASE WHEN is_substituted THEN 1 ELSE 0 END) as substitution_count
FROM class_timetables ct
JOIN timetable_slots ts ON ct.timetable_slot_id = ts.id
WHERE ct.is_recurring = TRUE
GROUP BY teacher_id;

COMMENT ON VIEW v_teacher_workload IS 'Summary of teaching workload per teacher';

-- ============================================================================
-- END OF MIGRATION
-- ============================================================================
