-- ============================================================================
-- Exam Planning Module - Admit Cards and Seat Plans
-- ============================================================================

-- ============================================================================
-- Admit Card Templates
-- ============================================================================
CREATE TABLE IF NOT EXISTS admit_card_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    exam_id UUID REFERENCES exams(id) ON DELETE SET NULL,
    layout VARCHAR(50) NOT NULL DEFAULT 'portrait', -- 'portrait', 'landscape'
    header_text TEXT,
    footer_text TEXT,
    show_photo BOOLEAN NOT NULL DEFAULT true,
    show_signature BOOLEAN NOT NULL DEFAULT true,
    background_image VARCHAR(500),
    custom_fields JSONB NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_admit_card_templates_school ON admit_card_templates(school_id);
CREATE INDEX idx_admit_card_templates_exam ON admit_card_templates(exam_id);

-- ============================================================================
-- Admit Cards
-- ============================================================================
CREATE TABLE IF NOT EXISTS admit_cards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    exam_id UUID NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
    template_id UUID REFERENCES admit_card_templates(id) ON DELETE SET NULL,
    card_number VARCHAR(100) NOT NULL,
    issue_date DATE NOT NULL DEFAULT CURRENT_DATE,
    valid_until DATE,
    venue VARCHAR(255),
    seat_number VARCHAR(50),
    status VARCHAR(50) NOT NULL DEFAULT 'active', -- 'active', 'cancelled', 'expired'
    file_url VARCHAR(500),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(student_id, exam_id)
);

CREATE INDEX idx_admit_cards_school ON admit_cards(school_id);
CREATE INDEX idx_admit_cards_student ON admit_cards(student_id);
CREATE INDEX idx_admit_cards_exam ON admit_cards(exam_id);
CREATE INDEX idx_admit_cards_template ON admit_cards(template_id);
CREATE INDEX idx_admit_cards_status ON admit_cards(status);
CREATE INDEX idx_admit_cards_card_number ON admit_cards(card_number);

-- ============================================================================
-- Exam Rooms
-- ============================================================================
CREATE TABLE IF NOT EXISTS exam_rooms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    room_number VARCHAR(100) NOT NULL,
    building VARCHAR(255),
    floor INTEGER,
    capacity INTEGER NOT NULL DEFAULT 0,
    rows INTEGER,
    columns INTEGER,
    exam_seating_capacity INTEGER,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(school_id, room_number)
);

CREATE INDEX idx_exam_rooms_school ON exam_rooms(school_id);
CREATE INDEX idx_exam_rooms_building ON exam_rooms(building);

-- ============================================================================
-- Exam Seat Plans
-- ============================================================================
CREATE TABLE IF NOT EXISTS exam_seat_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    exam_id UUID NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
    exam_schedule_id UUID REFERENCES exam_schedules(id) ON DELETE SET NULL,
    name VARCHAR(255) NOT NULL,
    generation_method VARCHAR(50) NOT NULL, -- 'roll_wise', 'random', 'alternate', 'custom'
    status VARCHAR(50) NOT NULL DEFAULT 'active', -- 'active', 'cancelled'
    total_students INTEGER NOT NULL DEFAULT 0,
    total_rooms INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_exam_seat_plans_school ON exam_seat_plans(school_id);
CREATE INDEX idx_exam_seat_plans_exam ON exam_seat_plans(exam_id);
CREATE INDEX idx_exam_seat_plans_schedule ON exam_seat_plans(exam_schedule_id);

-- ============================================================================
-- Exam Seat Allocations
-- ============================================================================
CREATE TABLE IF NOT EXISTS exam_seat_allocations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    seat_plan_id UUID NOT NULL REFERENCES exam_seat_plans(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    room_id UUID NOT NULL REFERENCES exam_rooms(id) ON DELETE CASCADE,
    seat_number VARCHAR(50) NOT NULL,
    row_number INTEGER,
    column_number INTEGER,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(seat_plan_id, student_id),
    UNIQUE(seat_plan_id, room_id, seat_number)
);

CREATE INDEX idx_exam_seat_allocations_plan ON exam_seat_allocations(seat_plan_id);
CREATE INDEX idx_exam_seat_allocations_student ON exam_seat_allocations(student_id);
CREATE INDEX idx_exam_seat_allocations_room ON exam_seat_allocations(room_id);
CREATE INDEX idx_exam_seat_allocations_seat ON exam_seat_allocations(seat_number);

-- ============================================================================
-- Triggers for updated_at
-- ============================================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_admit_card_templates_updated_at
    BEFORE UPDATE ON admit_card_templates
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_admit_cards_updated_at
    BEFORE UPDATE ON admit_cards
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_exam_rooms_updated_at
    BEFORE UPDATE ON exam_rooms
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_exam_seat_plans_updated_at
    BEFORE UPDATE ON exam_seat_plans
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_exam_seat_allocations_updated_at
    BEFORE UPDATE ON exam_seat_allocations
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
