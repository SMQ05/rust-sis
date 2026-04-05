-- =====================================================
-- Admin Portal Missing Tables Migration
-- Adds tables required for full admin portal functionality
-- =====================================================

-- ============================================
-- 1. Student Assignment Submissions
-- Track student submissions for assignments
-- ============================================
CREATE TABLE IF NOT EXISTS student_assignment_submissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    assignment_id UUID NOT NULL REFERENCES subject_assignments(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    
    status VARCHAR(20) DEFAULT 'pending', -- 'pending', 'submitted', 'late', 'graded'
    submission_text TEXT,
    attachments JSONB DEFAULT '[]',
    
    submitted_at TIMESTAMPTZ,
    graded_at TIMESTAMPTZ,
    grade VARCHAR(10),
    feedback TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(assignment_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_student_assignment_submissions_assignment ON student_assignment_submissions(assignment_id);
CREATE INDEX IF NOT EXISTS idx_student_assignment_submissions_student ON student_assignment_submissions(student_id);
CREATE INDEX IF NOT EXISTS idx_student_assignment_submissions_status ON student_assignment_submissions(status);

-- ============================================
-- 2. AI Chatbot Conversations (if not exists)
-- Track AI tool usage for admin analytics
-- ============================================
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'ai_chatbot_conversations') THEN
        CREATE TABLE ai_chatbot_conversations (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            school_id UUID NOT NULL REFERENCES saas_schools(id),
            
            user_id UUID NOT NULL REFERENCES users(id),
            session_id UUID,
            
            query TEXT NOT NULL,
            response TEXT,
            
            -- Categorization for analytics
            tags JSONB DEFAULT '[]', -- ['subject', 'topic', 'question_type']
            subject VARCHAR(100),
            topic VARCHAR(200),
            
            -- Usage metrics
            response_time_ms INTEGER,
            tokens_used INTEGER,
            
            -- Feedback
            helpful BOOLEAN,
            feedback_text TEXT,
            
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW()
        );
        
        CREATE INDEX idx_ai_chatbot_conversations_school ON ai_chatbot_conversations(school_id);
        CREATE INDEX idx_ai_chatbot_conversations_user ON ai_chatbot_conversations(user_id);
        CREATE INDEX idx_ai_chatbot_conversations_created ON ai_chatbot_conversations(created_at DESC);
    END IF;
END $$;

-- ============================================
-- 3. Designations Table (if not exists)
-- Staff designations/positions
-- ============================================
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'designations') THEN
        CREATE TABLE designations (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            school_id UUID NOT NULL REFERENCES saas_schools(id),
            
            name VARCHAR(100) NOT NULL,
            code VARCHAR(20),
            description TEXT,
            
            -- Hierarchy
            parent_designation_id UUID REFERENCES designations(id),
            level INTEGER DEFAULT 1,
            
            is_active BOOLEAN DEFAULT true,
            
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            
            UNIQUE(school_id, name)
        );
        
        CREATE INDEX idx_designations_school ON designations(school_id);
        CREATE INDEX idx_designations_active ON designations(school_id, is_active);
        
        -- Insert default designations
        INSERT INTO designations (school_id, name, code, description, level)
        SELECT id, 'Teacher', 'TCH', 'Teaching Staff', 2 FROM saas_schools;
        
        INSERT INTO designations (school_id, name, code, description, level)
        SELECT id, 'Department Head', 'DHD', 'Head of Department', 3 FROM saas_schools;
        
        INSERT INTO designations (school_id, name, code, description, level)
        SELECT id, 'Admin Staff', 'ADM', 'Administrative Staff', 2 FROM saas_schools;
    END IF;
END $$;

-- ============================================
-- 4. Notifications Table (if not exists with required columns)
-- ============================================
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'notifications') THEN
        CREATE TABLE notifications (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            
            title VARCHAR(200) NOT NULL,
            message TEXT NOT NULL,
            
            category VARCHAR(50) DEFAULT 'general', -- 'general', 'academic', 'fee', 'attendance', 'exam'
            priority VARCHAR(20) DEFAULT 'normal', -- 'low', 'normal', 'high', 'urgent'
            source VARCHAR(50) DEFAULT 'system', -- 'system', 'admin', 'teacher', 'auto'
            
            is_read BOOLEAN DEFAULT false,
            read_at TIMESTAMPTZ,
            
            action_url VARCHAR(500),
            action_type VARCHAR(50),
            
            -- For bulk notifications tracking
            batch_id UUID,
            
            created_at TIMESTAMPTZ DEFAULT NOW(),
            expires_at TIMESTAMPTZ
        );
        
        CREATE INDEX idx_notifications_user ON notifications(user_id);
        CREATE INDEX idx_notifications_unread ON notifications(user_id, is_read);
        CREATE INDEX idx_notifications_created ON notifications(created_at DESC);
    END IF;
END $$;

-- ============================================
-- 5. Add missing columns to existing tables
-- ============================================

-- Add account_status to staff if not exists
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'staff' AND column_name = 'account_status'
    ) THEN
        ALTER TABLE staff ADD COLUMN account_status VARCHAR(20) DEFAULT 'active';
    END IF;
END $$;

-- Add full_name to staff if not exists
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'staff' AND column_name = 'full_name'
    ) THEN
        ALTER TABLE staff ADD COLUMN full_name VARCHAR(201) GENERATED ALWAYS AS (first_name || ' ' || last_name) STORED;
    END IF;
END $$;

-- Add user_id to staff if not exists
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'staff' AND column_name = 'user_id'
    ) THEN
        ALTER TABLE staff ADD COLUMN user_id UUID REFERENCES users(id);
    END IF;
END $$;

-- ============================================
-- 6. Comments for documentation
-- ============================================
COMMENT ON TABLE student_assignment_submissions IS 'Tracks student submissions for homework/assignments';
COMMENT ON TABLE ai_chatbot_conversations IS 'AI tool usage conversations for analytics';
