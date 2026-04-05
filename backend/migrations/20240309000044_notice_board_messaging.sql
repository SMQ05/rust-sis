-- Notice Board and Messaging Module

-- Notice Categories
CREATE TABLE IF NOT EXISTS notice_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    name VARCHAR(100) NOT NULL,
    code VARCHAR(20) NOT NULL,
    description TEXT,
    
    color VARCHAR(20), -- For UI display
    icon VARCHAR(50),
    
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, code)
);

-- Notices/Announcements
CREATE TABLE IF NOT EXISTS notices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    title VARCHAR(300) NOT NULL,
    content TEXT NOT NULL,
    summary TEXT, -- Short summary for previews
    
    -- Category
    category_id UUID REFERENCES notice_categories(id),
    
    -- Type
    notice_type VARCHAR(20) CHECK (notice_type IN ('general', 'urgent', 'event', 'holiday', 'exam', 'fee', 'admission', 'other')),
    
    -- Target audience
    target_audience VARCHAR(20) CHECK (target_audience IN ('all', 'students', 'parents', 'staff', 'specific_classes', 'specific_groups')),
    
    -- If targeting specific classes
    target_classes JSONB DEFAULT '[]',
    
    -- If targeting specific sections
    target_sections JSONB DEFAULT '[]',
    
    -- Attachment
    attachment_url VARCHAR(500),
    attachment_name VARCHAR(200),
    
    -- Display settings
    is_featured BOOLEAN DEFAULT false,
    display_order INTEGER DEFAULT 0,
    
    -- Publication dates
    publish_date DATE DEFAULT CURRENT_DATE,
    expiry_date DATE, -- When to stop showing
    
    -- Status
    status VARCHAR(20) DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
    
    -- Published by
    created_by UUID REFERENCES staff(id),
    published_by UUID REFERENCES staff(id),
    published_at TIMESTAMPTZ,
    
    -- View count
    view_count INTEGER DEFAULT 0,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Notice Read Tracking
CREATE TABLE IF NOT EXISTS notice_reads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    notice_id UUID NOT NULL REFERENCES notices(id) ON DELETE CASCADE,
    
    -- Who read it
    user_type VARCHAR(20) NOT NULL CHECK (user_type IN ('student', 'parent', 'staff')),
    student_id UUID REFERENCES students(id),
    parent_id UUID REFERENCES parents(id),
    staff_id UUID REFERENCES staff(id),
    
    read_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(notice_id, user_type, student_id, parent_id, staff_id)
);

-- Events Calendar (School events)
CREATE TABLE IF NOT EXISTS school_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    title VARCHAR(200) NOT NULL,
    description TEXT,
    
    -- Event type
    event_type VARCHAR(50) CHECK (event_type IN ('sports', 'cultural', 'academic', 'meeting', 'competition', 'celebration', 'workshop', 'other')),
    
    -- Date and time
    event_date DATE NOT NULL,
    start_time TIME,
    end_time TIME,
    
    -- Location
    location VARCHAR(200),
    online_link VARCHAR(500),
    
    -- Organizer
    organized_by VARCHAR(200),
    organizer_id UUID REFERENCES staff(id),
    
    -- Target audience
    target_audience VARCHAR(20) CHECK (target_audience IN ('all', 'students', 'parents', 'staff')),
    
    -- For competitions/events
    registration_required BOOLEAN DEFAULT false,
    registration_start_date DATE,
    registration_end_date DATE,
    max_participants INTEGER,
    
    -- Status
    status VARCHAR(20) DEFAULT 'upcoming' CHECK (status IN ('upcoming', 'ongoing', 'completed', 'cancelled')),
    
    -- Banner/image
    banner_image_url VARCHAR(500),
    
    created_by UUID REFERENCES staff(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Event Participants/Registrations
CREATE TABLE IF NOT EXISTS event_participants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES school_events(id) ON DELETE CASCADE,
    
    -- Participant
    participant_type VARCHAR(20) CHECK (participant_type IN ('student', 'staff')),
    student_id UUID REFERENCES students(id),
    staff_id UUID REFERENCES staff(id),
    
    -- Registration
    registered_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Attendance
    attended BOOLEAN,
    attended_at TIMESTAMPTZ,
    
    -- Result (for competitions)
    position INTEGER,
    prize VARCHAR(200),
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Messaging System - Conversations/Threads
CREATE TABLE IF NOT EXISTS message_threads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- Thread info
    subject VARCHAR(300),
    thread_type VARCHAR(20) CHECK (thread_type IN ('individual', 'group', 'announcement')),
    
    -- For group chats
    group_name VARCHAR(200),
    group_icon_url VARCHAR(500),
    
    -- Created by
    created_by UUID REFERENCES staff(id),
    created_by_type VARCHAR(20),
    
    -- Last activity
    last_message_at TIMESTAMPTZ,
    last_message_by UUID,
    last_message_preview TEXT,
    
    -- Status
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Thread Participants
CREATE TABLE IF NOT EXISTS message_thread_participants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    thread_id UUID NOT NULL REFERENCES message_threads(id) ON DELETE CASCADE,
    
    -- Participant
    participant_type VARCHAR(20) NOT NULL CHECK (participant_type IN ('student', 'parent', 'staff')),
    student_id UUID REFERENCES students(id),
    parent_id UUID REFERENCES parents(id),
    staff_id UUID REFERENCES staff(id),
    
    -- Role in group
    role VARCHAR(20) DEFAULT 'member' CHECK (role IN ('admin', 'member')),
    
    -- Notifications
    mute_notifications BOOLEAN DEFAULT false,
    
    -- Read tracking
    last_read_at TIMESTAMPTZ,
    unread_count INTEGER DEFAULT 0,
    
    -- Left group
    left_at TIMESTAMPTZ,
    
    added_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(thread_id, participant_type, student_id, parent_id, staff_id)
);

-- Messages
CREATE TABLE IF NOT EXISTS messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    thread_id UUID NOT NULL REFERENCES message_threads(id) ON DELETE CASCADE,
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- Sender
    sender_type VARCHAR(20) NOT NULL CHECK (sender_type IN ('student', 'parent', 'staff', 'system')),
    student_id UUID REFERENCES students(id),
    parent_id UUID REFERENCES parents(id),
    staff_id UUID REFERENCES staff(id),
    
    -- Message content
    content TEXT,
    
    -- Attachments (JSON array for multiple)
    attachments JSONB DEFAULT '[]',
    -- [{"url": "...", "name": "...", "type": "image/pdf"}]
    
    -- Reply to
    reply_to_message_id UUID REFERENCES messages(id),
    
    -- Status
    is_edited BOOLEAN DEFAULT false,
    edited_at TIMESTAMPTZ,
    
    is_deleted BOOLEAN DEFAULT false,
    deleted_at TIMESTAMPTZ,
    
    -- Timestamps
    sent_at TIMESTAMPTZ DEFAULT NOW(),
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Message Read Receipts
CREATE TABLE IF NOT EXISTS message_read_receipts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    message_id UUID NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
    
    -- Reader
    reader_type VARCHAR(20) NOT NULL CHECK (reader_type IN ('student', 'parent', 'staff')),
    student_id UUID REFERENCES students(id),
    parent_id UUID REFERENCES parents(id),
    staff_id UUID REFERENCES staff(id),
    
    read_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(message_id, reader_type, student_id, parent_id, staff_id)
);

-- Announcement Broadcasting (Mass messaging)
CREATE TABLE IF NOT EXISTS announcement_broadcasts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    title VARCHAR(300) NOT NULL,
    content TEXT NOT NULL,
    
    -- Sender
    sent_by UUID REFERENCES staff(id),
    
    -- Target
    target_type VARCHAR(20) CHECK (target_type IN ('all', 'students', 'parents', 'staff', 'classes', 'sections')),
    target_ids JSONB DEFAULT '[]', -- Array of class/section IDs if applicable
    
    -- Delivery channels
    send_via_app BOOLEAN DEFAULT true,
    send_via_sms BOOLEAN DEFAULT false,
    send_via_email BOOLEAN DEFAULT false,
    
    -- Statistics
    total_recipients INTEGER DEFAULT 0,
    delivered_count INTEGER DEFAULT 0,
    read_count INTEGER DEFAULT 0,
    
    -- Schedule
    scheduled_at TIMESTAMPTZ,
    sent_at TIMESTAMPTZ,
    
    status VARCHAR(20) DEFAULT 'draft' CHECK (status IN ('draft', 'scheduled', 'sending', 'sent', 'failed')),
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes
CREATE INDEX idx_notice_categories_school ON notice_categories(school_id);
CREATE INDEX idx_notices_school ON notices(school_id);
CREATE INDEX idx_notices_status ON notices(status);
CREATE INDEX idx_notices_publish_date ON notices(publish_date);
CREATE INDEX idx_notices_type ON notices(notice_type);
CREATE INDEX idx_notice_reads_notice ON notice_reads(notice_id);
CREATE INDEX idx_school_events_school ON school_events(school_id);
CREATE INDEX idx_school_events_date ON school_events(event_date);
CREATE INDEX idx_school_events_status ON school_events(status);
CREATE INDEX idx_event_participants_event ON event_participants(event_id);
CREATE INDEX idx_message_threads_school ON message_threads(school_id);
CREATE INDEX idx_message_thread_participants_thread ON message_thread_participants(thread_id);
CREATE INDEX idx_messages_thread ON messages(thread_id);
CREATE INDEX idx_messages_sender ON messages(staff_id);
CREATE INDEX idx_messages_sent_at ON messages(sent_at);
CREATE INDEX idx_message_read_receipts_message ON message_read_receipts(message_id);
CREATE INDEX idx_announcement_broadcasts_school ON announcement_broadcasts(school_id);
CREATE INDEX idx_announcement_broadcasts_status ON announcement_broadcasts(status);

-- Create triggers
CREATE TRIGGER update_notice_categories_updated_at BEFORE UPDATE ON notice_categories
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_notices_updated_at BEFORE UPDATE ON notices
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_school_events_updated_at BEFORE UPDATE ON school_events
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_message_threads_updated_at BEFORE UPDATE ON message_threads
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_messages_updated_at BEFORE UPDATE ON messages
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_announcement_broadcasts_updated_at BEFORE UPDATE ON announcement_broadcasts
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert default notice categories
INSERT INTO notice_categories (school_id, name, code, description, color, icon) 
SELECT id, 'General', 'GENERAL', 'General announcements', '#3B82F6', 'info' FROM saas_schools WHERE subdomain = 'demo'
ON CONFLICT DO NOTHING;

INSERT INTO notice_categories (school_id, name, code, description, color, icon) 
SELECT id, 'Academic', 'ACADEMIC', 'Academic related notices', '#10B981', 'book' FROM saas_schools WHERE subdomain = 'demo'
ON CONFLICT DO NOTHING;

INSERT INTO notice_categories (school_id, name, code, description, color, icon) 
SELECT id, 'Events', 'EVENTS', 'School events and activities', '#F59E0B', 'calendar' FROM saas_schools WHERE subdomain = 'demo'
ON CONFLICT DO NOTHING;

INSERT INTO notice_categories (school_id, name, code, description, color, icon) 
SELECT id, 'Urgent', 'URGENT', 'Urgent announcements', '#EF4444', 'alert' FROM saas_schools WHERE subdomain = 'demo'
ON CONFLICT DO NOTHING;
