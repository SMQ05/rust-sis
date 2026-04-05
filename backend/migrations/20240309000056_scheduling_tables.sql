-- Additional Tables for Advanced Scheduling Module
-- Creates missing tables needed by the scheduling handlers

-- ============================================================================
-- Table: rooms
-- Description: Physical rooms/locations in the school
-- ============================================================================
CREATE TABLE IF NOT EXISTS rooms (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL,
    room_number VARCHAR(50) NOT NULL,
    name VARCHAR(100),
    room_type VARCHAR(20) NOT NULL DEFAULT 'classroom' CHECK (room_type IN ('classroom', 'laboratory', 'library', 'auditorium', 'meeting_room', 'sports_facility', 'other')),
    capacity INTEGER DEFAULT 30,
    building VARCHAR(100),
    floor INTEGER,
    facilities JSONB DEFAULT '{}'::jsonb,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE rooms IS 'Physical rooms and locations within the school';

CREATE INDEX IF NOT EXISTS idx_rooms_school ON rooms(school_id);
CREATE INDEX IF NOT EXISTS idx_rooms_type ON rooms(room_type);
CREATE INDEX IF NOT EXISTS idx_rooms_active ON rooms(is_active) WHERE is_active = true;

-- ============================================================================
-- Table: room_bookings
-- Description: Room reservations for classes, meetings, and events
-- ============================================================================
CREATE TABLE IF NOT EXISTS room_bookings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
    booking_date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    booked_for_type VARCHAR(20) NOT NULL DEFAULT 'class' CHECK (booked_for_type IN ('class', 'meeting', 'event', 'exam')),
    booked_for_id UUID,
    booked_by UUID NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled', 'pending')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT valid_booking_time_range CHECK (start_time < end_time)
);

COMMENT ON TABLE room_bookings IS 'Room reservation records for various purposes';

CREATE INDEX IF NOT EXISTS idx_room_bookings_room ON room_bookings(room_id);
CREATE INDEX IF NOT EXISTS idx_room_bookings_date ON room_bookings(booking_date);
CREATE INDEX IF NOT EXISTS idx_room_bookings_status ON room_bookings(status);
CREATE INDEX IF NOT EXISTS idx_room_bookings_room_date ON room_bookings(room_id, booking_date);

-- ============================================================================
-- Table: timetable_generation_configs
-- Description: Configuration for automated timetable generation
-- ============================================================================
CREATE TABLE IF NOT EXISTS timetable_generation_configs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    academic_year_id UUID NOT NULL,
    generation_name VARCHAR(255) NOT NULL,
    algorithm_params JSONB DEFAULT '{}'::jsonb,
    constraints JSONB DEFAULT '{}'::jsonb,
    status VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'generating', 'completed', 'failed')),
    created_by UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE timetable_generation_configs IS 'Configuration for automated timetable generation';

CREATE INDEX IF NOT EXISTS idx_timetable_gen_year ON timetable_generation_configs(academic_year_id);
CREATE INDEX IF NOT EXISTS idx_timetable_gen_status ON timetable_generation_configs(status);

-- ============================================================================
-- Table: teacher_availabilities
-- Description: Teacher availability and preferences
-- ============================================================================
CREATE TABLE IF NOT EXISTS teacher_availabilities (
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

COMMENT ON TABLE teacher_availabilities IS 'Teacher availability slots for scheduling preferences';

CREATE INDEX IF NOT EXISTS idx_teacher_avail_teacher ON teacher_availabilities(teacher_id);
CREATE INDEX IF NOT EXISTS idx_teacher_avail_day ON teacher_availabilities(day_of_week);

-- ============================================================================
-- Table: substitution_requests
-- Description: Teacher substitution requests and approvals
-- ============================================================================
CREATE TABLE IF NOT EXISTS substitution_requests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    requesting_teacher_id UUID NOT NULL,
    substitute_teacher_id UUID,
    class_timetable_id UUID NOT NULL,
    request_date DATE NOT NULL,
    reason TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'completed')),
    approved_by UUID,
    approved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE substitution_requests IS 'Teacher substitution requests and approval workflow';

CREATE INDEX IF NOT EXISTS idx_substitution_req_requester ON substitution_requests(requesting_teacher_id);
CREATE INDEX IF NOT EXISTS idx_substitution_req_substitute ON substitution_requests(substitute_teacher_id);
CREATE INDEX IF NOT EXISTS idx_substitution_req_status ON substitution_requests(status);
CREATE INDEX IF NOT EXISTS idx_substitution_req_date ON substitution_requests(request_date);

-- ============================================================================
-- Table: scheduling_conflicts
-- Description: Tracks scheduling conflicts
-- ============================================================================
CREATE TABLE IF NOT EXISTS scheduling_conflicts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    conflict_type VARCHAR(30) NOT NULL CHECK (conflict_type IN ('teacher_double_booked', 'room_double_booked', 'student_overlap', 'teacher_unavailable', 'room_unavailable')),
    entity_id UUID NOT NULL,
    conflict_details JSONB NOT NULL DEFAULT '{}'::jsonb,
    severity VARCHAR(20) NOT NULL DEFAULT 'warning' CHECK (severity IN ('warning', 'critical')),
    resolution_status VARCHAR(20) NOT NULL DEFAULT 'open' CHECK (resolution_status IN ('open', 'resolved', 'ignored')),
    resolved_by UUID,
    resolved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE scheduling_conflicts IS 'Detected scheduling conflicts and their resolution status';

CREATE INDEX IF NOT EXISTS idx_scheduling_conflicts_type ON scheduling_conflicts(conflict_type);
CREATE INDEX IF NOT EXISTS idx_scheduling_conflicts_entity ON scheduling_conflicts(entity_id);
CREATE INDEX IF NOT EXISTS idx_scheduling_conflicts_resolution ON scheduling_conflicts(resolution_status);

-- ============================================================================
-- Table: exam_timetables (extends exam_schedules)
-- ============================================================================
CREATE TABLE IF NOT EXISTS exam_timetables (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    exam_id UUID NOT NULL,
    exam_date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
    subject_id UUID NOT NULL,
    class_ids JSONB DEFAULT '[]'::jsonb,
    room_ids JSONB DEFAULT '[]'::jsonb,
    invigilator_ids JSONB DEFAULT '[]'::jsonb,
    max_students INTEGER,
    seating_arrangement VARCHAR(50),
    status VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'completed', 'cancelled')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT valid_exam_time_range CHECK (start_time < end_time)
);

COMMENT ON TABLE exam_timetables IS 'Exam schedules with room assignments and invigilation details';

CREATE INDEX IF NOT EXISTS idx_exam_timetables_exam ON exam_timetables(exam_id);
CREATE INDEX IF NOT EXISTS idx_exam_timetables_date ON exam_timetables(exam_date);
CREATE INDEX IF NOT EXISTS idx_exam_timetables_status ON exam_timetables(status);

-- ============================================================================
-- Table: exam_seating_arrangements
-- Description: Student seating arrangements for exams
-- ============================================================================
CREATE TABLE IF NOT EXISTS exam_seating_arrangements (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    exam_timetable_id UUID NOT NULL REFERENCES exam_timetables(id) ON DELETE CASCADE,
    student_id UUID NOT NULL,
    room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
    seat_number VARCHAR(10) NOT NULL,
    row_number INTEGER NOT NULL,
    column_number INTEGER NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE exam_seating_arrangements IS 'Student seating assignments for exams';

CREATE INDEX IF NOT EXISTS idx_exam_seating_timetable ON exam_seating_arrangements(exam_timetable_id);
CREATE INDEX IF NOT EXISTS idx_exam_seating_student ON exam_seating_arrangements(student_id);
CREATE INDEX IF NOT EXISTS idx_exam_seating_room ON exam_seating_arrangements(room_id);

-- ============================================================================
-- Update Triggers
-- ============================================================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply triggers
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_rooms_updated_at') THEN
        CREATE TRIGGER update_rooms_updated_at BEFORE UPDATE ON rooms
            FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_room_bookings_updated_at') THEN
        CREATE TRIGGER update_room_bookings_updated_at BEFORE UPDATE ON room_bookings
            FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_timetable_gen_configs_updated_at') THEN
        CREATE TRIGGER update_timetable_gen_configs_updated_at BEFORE UPDATE ON timetable_generation_configs
            FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_teacher_availabilities_updated_at') THEN
        CREATE TRIGGER update_teacher_availabilities_updated_at BEFORE UPDATE ON teacher_availabilities
            FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_substitution_requests_updated_at') THEN
        CREATE TRIGGER update_substitution_requests_updated_at BEFORE UPDATE ON substitution_requests
            FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_scheduling_conflicts_updated_at') THEN
        CREATE TRIGGER update_scheduling_conflicts_updated_at BEFORE UPDATE ON scheduling_conflicts
            FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_exam_timetables_updated_at') THEN
        CREATE TRIGGER update_exam_timetables_updated_at BEFORE UPDATE ON exam_timetables
            FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
END;
$$;

-- ============================================================================
-- UNIQUE CONSTRAINTS
-- ============================================================================

-- Prevent double booking of rooms at the same time
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_indexes 
        WHERE indexname = 'idx_unique_room_booking'
    ) THEN
        CREATE UNIQUE INDEX idx_unique_room_booking 
            ON room_bookings(room_id, booking_date, start_time) 
            WHERE status != 'cancelled';
    END IF;
END;
$$;

-- ============================================================================
-- END OF MIGRATION
-- ============================================================================
