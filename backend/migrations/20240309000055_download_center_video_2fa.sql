-- Download Center, Video Lessons, and Two-Factor Authentication Module

-- ============================================================
-- DOWNLOAD CENTER
-- ============================================================

-- Download Categories
CREATE TABLE IF NOT EXISTS download_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    name VARCHAR(100) NOT NULL,
    code VARCHAR(20) NOT NULL,
    description TEXT,
    
    icon VARCHAR(50),
    color VARCHAR(20),
    
    parent_category_id UUID REFERENCES download_categories(id),
    
    display_order INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, code)
);

-- Download Items (Study Materials)
CREATE TABLE IF NOT EXISTS download_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    category_id UUID REFERENCES download_categories(id),
    
    title VARCHAR(300) NOT NULL,
    description TEXT,
    
    -- File details
    file_url VARCHAR(500) NOT NULL,
    file_name VARCHAR(200),
    file_size BIGINT, -- In bytes
    file_type VARCHAR(50), -- MIME type or extension
    file_extension VARCHAR(20),
    
    -- Thumbnail (for videos/images)
    thumbnail_url VARCHAR(500),
    
    -- Target audience
    target_audience VARCHAR(20) CHECK (target_audience IN ('all', 'students', 'parents', 'staff')),
    
    -- Class/Subject specific
    class_id UUID REFERENCES classes(id),
    section_id UUID REFERENCES sections(id),
    subject_id UUID REFERENCES subjects(id),
    
    -- Access control
    is_public BOOLEAN DEFAULT true, -- If false, requires login
    allowed_roles JSONB DEFAULT '["student", "parent", "teacher"]', -- Who can download
    
    -- Download stats
    download_count INTEGER DEFAULT 0,
    last_downloaded_at TIMESTAMPTZ,
    
    -- Validity
    valid_from DATE,
    valid_until DATE,
    
    -- Status
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'expired')),
    
    -- Uploaded by
    uploaded_by UUID REFERENCES staff(id),
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Download History (Track who downloaded what)
CREATE TABLE IF NOT EXISTS download_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    item_id UUID NOT NULL REFERENCES download_items(id) ON DELETE CASCADE,
    
    -- Who downloaded
    user_type VARCHAR(20) NOT NULL CHECK (user_type IN ('student', 'parent', 'staff')),
    student_id UUID REFERENCES students(id),
    parent_id UUID REFERENCES parents(id),
    staff_id UUID REFERENCES staff(id),
    
    -- Download details
    downloaded_at TIMESTAMPTZ DEFAULT NOW(),
    ip_address INET,
    user_agent TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- VIDEO LESSONS (Video Watch Module)
-- ============================================================

-- Video Categories
CREATE TABLE IF NOT EXISTS video_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    name VARCHAR(100) NOT NULL,
    code VARCHAR(20) NOT NULL,
    description TEXT,
    
    icon VARCHAR(50),
    thumbnail_url VARCHAR(500),
    
    display_order INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, code)
);

-- Video Lessons
CREATE TABLE IF NOT EXISTS video_lessons (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    category_id UUID REFERENCES video_categories(id),
    
    title VARCHAR(300) NOT NULL,
    description TEXT,
    
    -- Video source
    video_source VARCHAR(30) CHECK (video_source IN ('upload', 'youtube', 'vimeo', 'external')),
    video_url VARCHAR(500) NOT NULL, -- Direct URL or embed URL
    video_embed_code TEXT, -- For YouTube/Vimeo embed
    
    -- Video file details (if uploaded)
    video_file_url VARCHAR(500),
    video_file_name VARCHAR(200),
    video_duration_seconds INTEGER, -- Video length
    video_size_mb DECIMAL(8,2),
    
    -- Thumbnail
    thumbnail_url VARCHAR(500),
    
    -- Subject/Class
    subject_id UUID REFERENCES subjects(id),
    class_id UUID REFERENCES classes(id),
    section_id UUID REFERENCES sections(id),
    
    -- Teacher
    teacher_id UUID REFERENCES staff(id),
    
    -- Access control
    is_public BOOLEAN DEFAULT false,
    allowed_student_ids JSONB DEFAULT '[]', -- Specific students (empty = all)
    
    -- Settings
    allow_download BOOLEAN DEFAULT false,
    allow_speed_control BOOLEAN DEFAULT true,
    require_completion BOOLEAN DEFAULT false, -- Must watch full video
    
    -- Stats
    view_count INTEGER DEFAULT 0,
    total_watch_time_seconds INTEGER DEFAULT 0, -- Aggregate watch time
    average_completion_percentage DECIMAL(5,2) DEFAULT 0.00,
    
    -- Validity
    publish_date DATE DEFAULT CURRENT_DATE,
    expiry_date DATE,
    
    -- Status
    status VARCHAR(20) DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
    
    published_by UUID REFERENCES staff(id),
    published_at TIMESTAMPTZ,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Student Video Progress
CREATE TABLE IF NOT EXISTS student_video_progress (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    video_id UUID NOT NULL REFERENCES video_lessons(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    
    -- Progress
    watched_seconds INTEGER DEFAULT 0,
    total_duration_seconds INTEGER,
    completion_percentage DECIMAL(5,2) DEFAULT 0.00,
    
    -- Watch segments (to track which parts were watched)
    watched_segments JSONB DEFAULT '[]', -- [{"start": 0, "end": 120}, {"start": 300, "end": 450}]
    
    -- Status
    is_completed BOOLEAN DEFAULT false,
    completed_at TIMESTAMPTZ,
    
    -- Last watch
    last_watched_at TIMESTAMPTZ,
    last_position_seconds INTEGER DEFAULT 0, -- Resume position
    
    -- Device info
    device_type VARCHAR(20), -- mobile, tablet, desktop
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(video_id, student_id)
);

-- Video Watch Events (Detailed tracking)
CREATE TABLE IF NOT EXISTS video_watch_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    video_id UUID NOT NULL REFERENCES video_lessons(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    
    event_type VARCHAR(30) NOT NULL CHECK (event_type IN (
        'play', 'pause', 'seek', 'complete', 'buffer', 'error', 'fullscreen', 'exit'
    )),
    
    event_data JSONB, -- {"position": 120, "seek_to": 300}
    
    occurred_at TIMESTAMPTZ DEFAULT NOW(),
    
    ip_address INET,
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Video Comments/Discussions
CREATE TABLE IF NOT EXISTS video_comments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    video_id UUID NOT NULL REFERENCES video_lessons(id) ON DELETE CASCADE,
    
    -- Commenter
    commenter_type VARCHAR(20) NOT NULL CHECK (commenter_type IN ('student', 'teacher')),
    student_id UUID REFERENCES students(id),
    teacher_id UUID REFERENCES staff(id),
    
    -- Comment at specific timestamp
    timestamp_seconds INTEGER, -- Comment at specific video time (null = general)
    
    comment_text TEXT NOT NULL,
    
    -- Parent comment (for replies)
    parent_comment_id UUID REFERENCES video_comments(id),
    
    is_approved BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- TWO-FACTOR AUTHENTICATION (2FA)
-- ============================================================

-- User 2FA Settings
CREATE TABLE IF NOT EXISTS user_2fa_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- User (can be student, parent, or staff)
    user_type VARCHAR(20) NOT NULL CHECK (user_type IN ('student', 'parent', 'staff', 'saas_admin')),
    student_id UUID REFERENCES students(id),
    parent_id UUID REFERENCES parents(id),
    staff_id UUID REFERENCES staff(id),
    super_admin_id UUID REFERENCES saas_super_admins(id),
    
    -- 2FA Method
    method VARCHAR(20) NOT NULL CHECK (method IN ('email', 'sms', 'authenticator_app', 'backup_codes')),
    
    -- For authenticator app
    secret_key VARCHAR(100), -- TOTP secret
    qr_code_url VARCHAR(500),
    
    -- For SMS
    phone_number VARCHAR(20),
    
    -- For Email
    email VARCHAR(100),
    
    -- Backup codes (encrypted or hashed)
    backup_codes JSONB DEFAULT '[]', -- Hashed backup codes
    backup_codes_used JSONB DEFAULT '[]', -- Track used codes
    
    -- Status
    is_enabled BOOLEAN DEFAULT false,
    verified BOOLEAN DEFAULT false,
    
    -- When enabled
    enabled_at TIMESTAMPTZ,
    
    -- Last used
    last_used_at TIMESTAMPTZ,
    
    -- Recovery
    recovery_email VARCHAR(100),
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    CONSTRAINT check_2fa_user_reference CHECK (
        (user_type = 'student' AND student_id IS NOT NULL) OR
        (user_type = 'parent' AND parent_id IS NOT NULL) OR
        (user_type = 'staff' AND staff_id IS NOT NULL) OR
        (user_type = 'saas_admin' AND super_admin_id IS NOT NULL)
    )
);

-- 2FA Verification Codes (Temporary codes)
CREATE TABLE IF NOT EXISTS user_2fa_codes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    user_2fa_id UUID NOT NULL REFERENCES user_2fa_settings(id) ON DELETE CASCADE,
    
    code_hash VARCHAR(255) NOT NULL, -- Hashed code
    
    -- Expiry
    expires_at TIMESTAMPTZ NOT NULL,
    
    -- Usage
    used BOOLEAN DEFAULT false,
    used_at TIMESTAMPTZ,
    
    -- Attempt tracking
    attempt_count INTEGER DEFAULT 0,
    max_attempts INTEGER DEFAULT 3,
    
    -- IP info
    ip_address INET,
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2FA Login Attempts (Audit log)
CREATE TABLE IF NOT EXISTS user_2fa_attempts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    user_2fa_id UUID NOT NULL REFERENCES user_2fa_settings(id) ON DELETE CASCADE,
    
    -- Attempt details
    attempted_at TIMESTAMPTZ DEFAULT NOW(),
    success BOOLEAN NOT NULL,
    
    -- Method used
    method_used VARCHAR(20),
    
    -- IP/Device
    ip_address INET,
    user_agent TEXT,
    device_info JSONB,
    
    -- Failure reason
    failure_reason TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- School 2FA Policy Settings
CREATE TABLE IF NOT EXISTS school_2fa_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- Enforcement
    require_2fa_for_staff BOOLEAN DEFAULT false,
    require_2fa_for_teachers BOOLEAN DEFAULT false,
    require_2fa_for_students BOOLEAN DEFAULT false,
    require_2fa_for_parents BOOLEAN DEFAULT false,
    
    -- Allowed methods
    allow_email_2fa BOOLEAN DEFAULT true,
    allow_sms_2fa BOOLEAN DEFAULT true,
    allow_authenticator_app BOOLEAN DEFAULT true,
    
    -- Settings
    code_validity_minutes INTEGER DEFAULT 10,
    max_failed_attempts INTEGER DEFAULT 5,
    lockout_duration_minutes INTEGER DEFAULT 30,
    
    -- Remember device
    allow_remember_device BOOLEAN DEFAULT true,
    remember_device_days INTEGER DEFAULT 30,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id)
);

-- Create indexes
CREATE INDEX idx_download_categories_school ON download_categories(school_id);
CREATE INDEX idx_download_items_school ON download_items(school_id);
CREATE INDEX idx_download_items_category ON download_items(category_id);
CREATE INDEX idx_download_items_status ON download_items(status);
CREATE INDEX idx_download_history_item ON download_history(item_id);
CREATE INDEX idx_video_categories_school ON video_categories(school_id);
CREATE INDEX idx_video_lessons_school ON video_lessons(school_id);
CREATE INDEX idx_video_lessons_subject ON video_lessons(subject_id);
CREATE INDEX idx_video_lessons_status ON video_lessons(status);
CREATE INDEX idx_student_video_progress_video ON student_video_progress(video_id);
CREATE INDEX idx_student_video_progress_student ON student_video_progress(student_id);
CREATE INDEX idx_video_watch_events_video ON video_watch_events(video_id);
CREATE INDEX idx_video_comments_video ON video_comments(video_id);
CREATE INDEX idx_user_2fa_settings_school ON user_2fa_settings(school_id);
CREATE INDEX idx_user_2fa_settings_enabled ON user_2fa_settings(is_enabled);
CREATE INDEX idx_user_2fa_codes_2fa_id ON user_2fa_codes(user_2fa_id);
CREATE INDEX idx_user_2fa_codes_expires ON user_2fa_codes(expires_at);
CREATE INDEX idx_user_2fa_attempts_2fa_id ON user_2fa_attempts(user_2fa_id);

-- Create triggers
CREATE TRIGGER update_download_categories_updated_at BEFORE UPDATE ON download_categories
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_download_items_updated_at BEFORE UPDATE ON download_items
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_video_categories_updated_at BEFORE UPDATE ON video_categories
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_video_lessons_updated_at BEFORE UPDATE ON video_lessons
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_student_video_progress_updated_at BEFORE UPDATE ON student_video_progress
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_video_comments_updated_at BEFORE UPDATE ON video_comments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_user_2fa_settings_updated_at BEFORE UPDATE ON user_2fa_settings
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_school_2fa_settings_updated_at BEFORE UPDATE ON school_2fa_settings
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert default download categories
INSERT INTO download_categories (school_id, name, code, description, icon, color, display_order) 
SELECT id, 'Syllabus', 'SYLLABUS', 'Subject syllabi', 'book', '#3B82F6', 1 FROM saas_schools WHERE subdomain = 'demo'
ON CONFLICT DO NOTHING;

INSERT INTO download_categories (school_id, name, code, description, icon, color, display_order) 
SELECT id, 'Study Materials', 'STUDY', 'Notes and study materials', 'file-text', '#10B981', 2 FROM saas_schools WHERE subdomain = 'demo'
ON CONFLICT DO NOTHING;

INSERT INTO download_categories (school_id, name, code, description, icon, color, display_order) 
SELECT id, 'Assignments', 'ASSIGNMENTS', 'Assignment sheets', 'clipboard', '#F59E0B', 3 FROM saas_schools WHERE subdomain = 'demo'
ON CONFLICT DO NOTHING;

INSERT INTO download_categories (school_id, name, code, description, icon, color, display_order) 
SELECT id, 'Forms', 'FORMS', 'School forms and documents', 'file', '#6366F1', 4 FROM saas_schools WHERE subdomain = 'demo'
ON CONFLICT DO NOTHING;
