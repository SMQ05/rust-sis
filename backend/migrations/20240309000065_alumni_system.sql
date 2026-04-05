-- Alumni Management Module
-- Complete system for managing alumni profiles, events, donations, and networking

-- ============================================
-- ALUMNI PROFILES
-- Stores professional and contact information for former students
-- ============================================
CREATE TABLE IF NOT EXISTS alumni_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- Link to former student record
    former_student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    
    -- Graduation Information
    graduation_year INTEGER NOT NULL,
    graduation_class_id UUID REFERENCES classes(id) ON DELETE SET NULL,
    
    -- Professional Information
    current_occupation VARCHAR(100),
    company_name VARCHAR(200),
    job_title VARCHAR(100),
    work_location VARCHAR(200),
    linkedin_url VARCHAR(500),
    
    -- Contact Information
    email VARCHAR(100),
    phone VARCHAR(20),
    address TEXT,
    
    -- Profile Information
    bio TEXT,
    achievements JSONB DEFAULT '[]',
    
    -- Profile Settings
    is_active BOOLEAN DEFAULT true,
    profile_visibility VARCHAR(20) DEFAULT 'public' 
        CHECK (profile_visibility IN ('public', 'alumni_only', 'private')),
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, former_student_id)
);

COMMENT ON TABLE alumni_profiles IS 'Stores professional and contact information for alumni/former students';
COMMENT ON COLUMN alumni_profiles.former_student_id IS 'Reference to the students table for graduated students';
COMMENT ON COLUMN alumni_profiles.profile_visibility IS 'Visibility level: public (everyone), alumni_only (verified alumni), private (only self)';

-- ============================================
-- ALUMNI EVENTS
-- Events organized for alumni (reunions, networking, seminars, etc.)
-- ============================================
CREATE TABLE IF NOT EXISTS alumni_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- Event Details
    event_name VARCHAR(200) NOT NULL,
    event_type VARCHAR(20) NOT NULL 
        CHECK (event_type IN ('reunion', 'networking', 'seminar', 'fundraising', 'sports', 'other')),
    description TEXT,
    
    -- Date and Venue
    event_date TIMESTAMPTZ NOT NULL,
    venue VARCHAR(300),
    
    -- Organizer (staff member)
    organizer_id UUID REFERENCES staff(id) ON DELETE SET NULL,
    
    -- Registration Settings
    max_attendees INTEGER,
    registration_fee DECIMAL(10,2) DEFAULT 0.00,
    registration_deadline TIMESTAMPTZ,
    
    -- Event Status
    status VARCHAR(20) DEFAULT 'planned' 
        CHECK (status IN ('planned', 'ongoing', 'completed', 'cancelled')),
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

COMMENT ON TABLE alumni_events IS 'Events organized for alumni including reunions, networking events, and fundraisers';
COMMENT ON COLUMN alumni_events.event_type IS 'Type of event: reunion, networking, seminar, fundraising, sports, or other';
COMMENT ON COLUMN alumni_events.status IS 'Event status: planned, ongoing, completed, or cancelled';

-- ============================================
-- ALUMNI EVENT REGISTRATIONS
-- Tracks registrations and attendance for alumni events
-- ============================================
CREATE TABLE IF NOT EXISTS alumni_event_registrations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- References
    event_id UUID NOT NULL REFERENCES alumni_events(id) ON DELETE CASCADE,
    alumni_id UUID NOT NULL REFERENCES alumni_profiles(id) ON DELETE CASCADE,
    
    -- Registration Details
    registration_date TIMESTAMPTZ DEFAULT NOW(),
    attendees_count INTEGER DEFAULT 1 CHECK (attendees_count > 0),
    
    -- Payment Information
    payment_status VARCHAR(20) DEFAULT 'pending' 
        CHECK (payment_status IN ('pending', 'completed', 'refunded', 'waived')),
    payment_amount DECIMAL(10,2),
    payment_date TIMESTAMPTZ,
    
    -- Attendance Tracking
    attended BOOLEAN DEFAULT false,
    feedback TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(event_id, alumni_id)
);

COMMENT ON TABLE alumni_event_registrations IS 'Tracks registrations, payments, and attendance for alumni events';
COMMENT ON COLUMN alumni_event_registrations.payment_status IS 'Payment status: pending, completed, refunded, or waived';

-- ============================================
-- ALUMNI DONATIONS
-- Records donations made by alumni to the institution
-- ============================================
CREATE TABLE IF NOT EXISTS alumni_donations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- Donation Reference
    donation_number VARCHAR(50) NOT NULL,
    alumni_id UUID NOT NULL REFERENCES alumni_profiles(id) ON DELETE CASCADE,
    
    -- Donation Details
    donation_type VARCHAR(20) NOT NULL 
        CHECK (donation_type IN ('one_time', 'recurring', 'in_kind')),
    amount DECIMAL(12,2) NOT NULL CHECK (amount >= 0),
    currency VARCHAR(3) DEFAULT 'PKR',
    purpose VARCHAR(20) DEFAULT 'general' 
        CHECK (purpose IN ('general', 'infrastructure', 'scholarship', 'event', 'other')),
    
    -- Payment Information
    payment_method VARCHAR(30) CHECK (payment_method IN ('cash', 'bank_transfer', 'cheque', 'credit_card', 'online', 'other')),
    transaction_id VARCHAR(100),
    donation_date DATE NOT NULL DEFAULT CURRENT_DATE,
    
    -- Receipt Information
    receipt_issued BOOLEAN DEFAULT false,
    receipt_number VARCHAR(50),
    tax_deductible BOOLEAN DEFAULT false,
    
    -- Additional Notes
    notes TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, donation_number)
);

COMMENT ON TABLE alumni_donations IS 'Records donations made by alumni to support the institution';
COMMENT ON COLUMN alumni_donations.donation_type IS 'Type of donation: one_time, recurring, or in_kind';
COMMENT ON COLUMN alumni_donations.purpose IS 'Purpose of donation: general, infrastructure, scholarship, event, or other';

-- ============================================
-- ALUMNI CONNECTIONS
-- Manages connection requests between alumni for networking
-- ============================================
CREATE TABLE IF NOT EXISTS alumni_connections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- Connection Parties
    requester_id UUID NOT NULL REFERENCES alumni_profiles(id) ON DELETE CASCADE,
    recipient_id UUID NOT NULL REFERENCES alumni_profiles(id) ON DELETE CASCADE,
    
    -- Connection Status
    status VARCHAR(20) DEFAULT 'pending' 
        CHECK (status IN ('pending', 'accepted', 'rejected', 'blocked')),
    
    -- Dates
    request_date TIMESTAMPTZ DEFAULT NOW(),
    response_date TIMESTAMPTZ,
    
    -- Message
    message TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    CONSTRAINT check_different_alumni CHECK (requester_id != recipient_id),
    UNIQUE(requester_id, recipient_id)
);

COMMENT ON TABLE alumni_connections IS 'Manages networking connection requests between alumni members';
COMMENT ON COLUMN alumni_connections.status IS 'Connection status: pending, accepted, rejected, or blocked';

-- ============================================
-- ALUMNI GROUPS
-- Groups for batch mates, departments, locations, or interests
-- ============================================
CREATE TABLE IF NOT EXISTS alumni_groups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- Group Details
    group_name VARCHAR(150) NOT NULL,
    description TEXT,
    group_type VARCHAR(20) NOT NULL 
        CHECK (group_type IN ('batch', 'department', 'location', 'interest', 'other')),
    
    -- Group Admin
    created_by UUID NOT NULL REFERENCES alumni_profiles(id) ON DELETE CASCADE,
    
    -- Status
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, group_name)
);

COMMENT ON TABLE alumni_groups IS 'Alumni groups for batch mates, departments, locations, or shared interests';
COMMENT ON COLUMN alumni_groups.group_type IS 'Type of group: batch, department, location, interest, or other';

-- ============================================
-- ALUMNI GROUP MEMBERS
-- Junction table for alumni group memberships
-- ============================================
CREATE TABLE IF NOT EXISTS alumni_group_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- References
    group_id UUID NOT NULL REFERENCES alumni_groups(id) ON DELETE CASCADE,
    alumni_id UUID NOT NULL REFERENCES alumni_profiles(id) ON DELETE CASCADE,
    
    -- Membership Details
    joined_at TIMESTAMPTZ DEFAULT NOW(),
    role VARCHAR(20) DEFAULT 'member' CHECK (role IN ('member', 'admin', 'moderator')),
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(group_id, alumni_id)
);

COMMENT ON TABLE alumni_group_members IS 'Junction table linking alumni to their group memberships';
COMMENT ON COLUMN alumni_group_members.role IS 'Member role within the group: member, admin, or moderator';

-- ============================================
-- INDEXES
-- ============================================

-- Alumni Profiles Indexes
CREATE INDEX idx_alumni_profiles_school ON alumni_profiles(school_id);
CREATE INDEX idx_alumni_profiles_student ON alumni_profiles(former_student_id);
CREATE INDEX idx_alumni_profiles_graduation_year ON alumni_profiles(graduation_year);
CREATE INDEX idx_alumni_profiles_class ON alumni_profiles(graduation_class_id);
CREATE INDEX idx_alumni_profiles_active ON alumni_profiles(is_active);
CREATE INDEX idx_alumni_profiles_visibility ON alumni_profiles(profile_visibility);
CREATE INDEX idx_alumni_profiles_company ON alumni_profiles(company_name);
CREATE INDEX idx_alumni_profiles_location ON alumni_profiles(work_location);

-- Alumni Events Indexes
CREATE INDEX idx_alumni_events_school ON alumni_events(school_id);
CREATE INDEX idx_alumni_events_date ON alumni_events(event_date);
CREATE INDEX idx_alumni_events_type ON alumni_events(event_type);
CREATE INDEX idx_alumni_events_status ON alumni_events(status);
CREATE INDEX idx_alumni_events_organizer ON alumni_events(organizer_id);

-- Alumni Event Registrations Indexes
CREATE INDEX idx_alumni_event_registrations_school ON alumni_event_registrations(school_id);
CREATE INDEX idx_alumni_event_registrations_event ON alumni_event_registrations(event_id);
CREATE INDEX idx_alumni_event_registrations_alumni ON alumni_event_registrations(alumni_id);
CREATE INDEX idx_alumni_event_registrations_payment ON alumni_event_registrations(payment_status);
CREATE INDEX idx_alumni_event_registrations_attended ON alumni_event_registrations(attended);

-- Alumni Donations Indexes
CREATE INDEX idx_alumni_donations_school ON alumni_donations(school_id);
CREATE INDEX idx_alumni_donations_alumni ON alumni_donations(alumni_id);
CREATE INDEX idx_alumni_donations_date ON alumni_donations(donation_date);
CREATE INDEX idx_alumni_donations_type ON alumni_donations(donation_type);
CREATE INDEX idx_alumni_donations_purpose ON alumni_donations(purpose);
CREATE INDEX idx_alumni_donations_number ON alumni_donations(donation_number);

-- Alumni Connections Indexes
CREATE INDEX idx_alumni_connections_school ON alumni_connections(school_id);
CREATE INDEX idx_alumni_connections_requester ON alumni_connections(requester_id);
CREATE INDEX idx_alumni_connections_recipient ON alumni_connections(recipient_id);
CREATE INDEX idx_alumni_connections_status ON alumni_connections(status);

-- Alumni Groups Indexes
CREATE INDEX idx_alumni_groups_school ON alumni_groups(school_id);
CREATE INDEX idx_alumni_groups_type ON alumni_groups(group_type);
CREATE INDEX idx_alumni_groups_active ON alumni_groups(is_active);
CREATE INDEX idx_alumni_groups_creator ON alumni_groups(created_by);

-- Alumni Group Members Indexes
CREATE INDEX idx_alumni_group_members_school ON alumni_group_members(school_id);
CREATE INDEX idx_alumni_group_members_group ON alumni_group_members(group_id);
CREATE INDEX idx_alumni_group_members_alumni ON alumni_group_members(alumni_id);
CREATE INDEX idx_alumni_group_members_role ON alumni_group_members(role);

-- ============================================
-- TRIGGERS FOR UPDATED_AT
-- ============================================

CREATE TRIGGER update_alumni_profiles_updated_at BEFORE UPDATE ON alumni_profiles
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_alumni_events_updated_at BEFORE UPDATE ON alumni_events
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_alumni_event_registrations_updated_at BEFORE UPDATE ON alumni_event_registrations
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_alumni_donations_updated_at BEFORE UPDATE ON alumni_donations
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_alumni_connections_updated_at BEFORE UPDATE ON alumni_connections
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_alumni_groups_updated_at BEFORE UPDATE ON alumni_groups
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_alumni_group_members_updated_at BEFORE UPDATE ON alumni_group_members
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- VIEWS FOR COMMON QUERIES
-- ============================================

-- View for active alumni with full details
CREATE OR REPLACE VIEW v_alumni_profiles AS
SELECT 
    ap.*,
    s.first_name,
    s.last_name,
    s.full_name AS student_full_name,
    s.email AS student_email,
    s.phone AS student_phone,
    s.photo_url,
    c.name AS graduation_class_name
FROM alumni_profiles ap
LEFT JOIN students s ON ap.former_student_id = s.id
LEFT JOIN classes c ON ap.graduation_class_id = c.id
WHERE ap.is_active = true;

-- View for event registrations with attendee details
CREATE OR REPLACE VIEW v_alumni_event_registrations AS
SELECT 
    aer.*,
    ae.event_name,
    ae.event_date,
    ae.venue,
    s.first_name || ' ' || s.last_name AS attendee_name,
    s.email AS attendee_email
FROM alumni_event_registrations aer
JOIN alumni_events ae ON aer.event_id = ae.id
JOIN alumni_profiles ap ON aer.alumni_id = ap.id
JOIN students s ON ap.former_student_id = s.id;

-- View for donation statistics by alumni
CREATE OR REPLACE VIEW v_alumni_donation_summary AS
SELECT 
    ap.id AS alumni_id,
    s.first_name || ' ' || s.last_name AS alumni_name,
    s.email AS alumni_email,
    ap.graduation_year,
    COUNT(ad.id) AS total_donations,
    COALESCE(SUM(ad.amount), 0) AS total_amount,
    MAX(ad.donation_date) AS last_donation_date
FROM alumni_profiles ap
JOIN students s ON ap.former_student_id = s.id
LEFT JOIN alumni_donations ad ON ap.id = ad.alumni_id
WHERE ap.is_active = true
GROUP BY ap.id, s.first_name, s.last_name, s.email, ap.graduation_year;

-- ============================================
-- SAMPLE DATA FOR DEMO SCHOOL
-- ============================================

-- Create sample alumni profiles from graduated students
DO $$
DECLARE
    v_school_id UUID;
    v_class_id UUID;
    v_year INTEGER;
    student_rec RECORD;
    i INTEGER := 0;
BEGIN
    -- Get the demo school ID
    SELECT id INTO v_school_id FROM saas_schools WHERE subdomain = 'demo' LIMIT 1;
    
    -- Get a class for graduation reference
    SELECT id INTO v_class_id FROM classes WHERE school_id = v_school_id LIMIT 1;
    
    IF v_school_id IS NULL THEN
        RETURN;
    END IF;
    
    -- Create alumni profiles from graduated students (limit to 10)
    FOR student_rec IN 
        SELECT id, first_name, last_name, email, phone, address
        FROM students 
        WHERE school_id = v_school_id
        LIMIT 10
    LOOP
        i := i + 1;
        v_year := 2010 + (i % 10);
        
        INSERT INTO alumni_profiles (
            school_id,
            former_student_id,
            graduation_year,
            graduation_class_id,
            current_occupation,
            company_name,
            job_title,
            work_location,
            linkedin_url,
            email,
            phone,
            address,
            bio,
            achievements,
            is_active,
            profile_visibility
        ) VALUES (
            v_school_id,
            student_rec.id,
            v_year,
            v_class_id,
            CASE (i % 5)
                WHEN 0 THEN 'Software Engineer'
                WHEN 1 THEN 'Doctor'
                WHEN 2 THEN 'Business Owner'
                WHEN 3 THEN 'Teacher'
                ELSE 'Accountant'
            END,
            CASE (i % 5)
                WHEN 0 THEN 'Tech Solutions Inc.'
                WHEN 1 THEN 'City General Hospital'
                WHEN 2 THEN 'Self Employed'
                WHEN 3 THEN 'City Public School'
                ELSE 'Finance Corp'
            END,
            CASE (i % 5)
                WHEN 0 THEN 'Senior Developer'
                WHEN 1 THEN 'Resident Doctor'
                WHEN 2 THEN 'CEO'
                WHEN 3 THEN 'Math Teacher'
                ELSE 'Financial Analyst'
            END,
            'Karachi, Pakistan',
            'https://linkedin.com/in/alumni' || i,
            COALESCE(student_rec.email, 'alumni' || i || '@demo.edu'),
            COALESCE(student_rec.phone, '+92-300-' || LPAD(i::text, 7, '0')),
            COALESCE(student_rec.address, 'House ' || i || ', Street ' || i),
            'Proud graduate with passion for excellence. Active member of alumni community.',
            '["Academic Excellence Award", "Best Student ' || v_year || '", "Community Service Recognition"]',
            true,
            'public'
        )
        ON CONFLICT DO NOTHING;
    END LOOP;
END $$;

-- Create sample alumni events
DO $$
DECLARE
    v_school_id UUID;
    v_staff_id UUID;
BEGIN
    SELECT id INTO v_school_id FROM saas_schools WHERE subdomain = 'demo' LIMIT 1;
    SELECT id INTO v_staff_id FROM staff WHERE school_id = v_school_id LIMIT 1;
    
    IF v_school_id IS NULL THEN
        RETURN;
    END IF;
    
    INSERT INTO alumni_events (
        school_id, event_name, event_type, description, 
        event_date, venue, organizer_id, max_attendees,
        registration_fee, registration_deadline, status
    ) VALUES
    (
        v_school_id,
        'Class of 2020 Reunion',
        'reunion',
        'A grand reunion for all graduates of 2020. Join us for an evening of memories and networking.',
        NOW() + INTERVAL '30 days',
        'School Auditorium, Main Campus',
        v_staff_id,
        200,
        500.00,
        NOW() + INTERVAL '25 days',
        'planned'
    ),
    (
        v_school_id,
        'Alumni Networking Night',
        'networking',
        'Connect with fellow alumni and expand your professional network.',
        NOW() + INTERVAL '15 days',
        'Grand Hotel Banquet Hall',
        v_staff_id,
        100,
        0.00,
        NOW() + INTERVAL '10 days',
        'planned'
    ),
    (
        v_school_id,
        'Career Guidance Seminar',
        'seminar',
        'Senior alumni sharing career advice and industry insights with recent graduates.',
        NOW() + INTERVAL '45 days',
        'Conference Room B',
        v_staff_id,
        50,
        0.00,
        NOW() + INTERVAL '40 days',
        'planned'
    ),
    (
        v_school_id,
        'Annual Fundraising Gala',
        'fundraising',
        'Annual fundraising event to support scholarships for deserving students.',
        NOW() + INTERVAL '60 days',
        'Luxury Convention Center',
        v_staff_id,
        300,
        5000.00,
        NOW() + INTERVAL '50 days',
        'planned'
    )
    ON CONFLICT DO NOTHING;
END $$;

-- Create sample alumni groups
DO $$
DECLARE
    v_school_id UUID;
    v_alumni_id UUID;
BEGIN
    SELECT id INTO v_school_id FROM saas_schools WHERE subdomain = 'demo' LIMIT 1;
    SELECT id INTO v_alumni_id FROM alumni_profiles WHERE school_id = v_school_id LIMIT 1;
    
    IF v_school_id IS NULL OR v_alumni_id IS NULL THEN
        RETURN;
    END IF;
    
    INSERT INTO alumni_groups (
        school_id, group_name, description, group_type, created_by, is_active
    ) VALUES
    (
        v_school_id,
        'Batch of 2015',
        'Official group for all graduates from the year 2015',
        'batch',
        v_alumni_id,
        true
    ),
    (
        v_school_id,
        'Science Department Alumni',
        'For all alumni who graduated from the Science Department',
        'department',
        v_alumni_id,
        true
    ),
    (
        v_school_id,
        'Karachi Alumni Chapter',
        'Alumni based in Karachi, Pakistan',
        'location',
        v_alumni_id,
        true
    ),
    (
        v_school_id,
        'Entrepreneurs Network',
        'For alumni who have started their own businesses or are interested in entrepreneurship',
        'interest',
        v_alumni_id,
        true
    )
    ON CONFLICT DO NOTHING;
END $$;
