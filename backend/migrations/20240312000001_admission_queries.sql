-- Admission Query Management System
-- Pre-admission inquiry and follow-up tracking

CREATE TABLE IF NOT EXISTS admission_queries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES saas_schools(id),
    academic_year_id UUID NOT NULL REFERENCES academic_years(id),
    
    -- Personal Information
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    email VARCHAR(255),
    phone VARCHAR(20) NOT NULL,
    alternative_phone VARCHAR(20),
    address TEXT,
    city VARCHAR(100),
    state VARCHAR(100),
    country VARCHAR(100),
    
    -- Admission Details
    student_name VARCHAR(200) NOT NULL,
    student_dob DATE,
    gender VARCHAR(10) CHECK (gender IN ('male', 'female', 'other')),
    blood_group VARCHAR(5),
    
    -- Academic Background
    current_school VARCHAR(200),
    current_class VARCHAR(50),
    previous_marks_percentage DECIMAL(5,2),
    
    -- Interested Admission
    interested_class_id UUID REFERENCES classes(id),
    interested_stream VARCHAR(100), -- for higher secondary
    interested_academic_year_id UUID REFERENCES academic_years(id),
    
    -- Source/Referral
    source VARCHAR(100), -- website, referral, advertisement, etc.
    referred_by VARCHAR(200),
    
    -- Status Tracking
    status VARCHAR(50) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'follow_up', 'converted', 'rejected', 'on_hold', 'cancelled')),
    priority VARCHAR(20) DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
    
    -- Query Details
    query TEXT,
    notes TEXT,
    
    -- Assigned To
    assigned_to UUID REFERENCES staff(id),
    
    -- Follow-up Date
    follow_up_date DATE,
    
    -- Document
    document_id UUID, -- reference to uploaded documents
    
    -- Conversion Details (if converted to admission)
    converted_to_student_id UUID REFERENCES students(id),
    converted_at TIMESTAMP WITH TIME ZONE,
    
    -- Created/Updated
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_admission_queries_school ON admission_queries(school_id);
CREATE INDEX idx_admission_queries_status ON admission_queries(status);
CREATE INDEX idx_admission_queries_assigned ON admission_queries(assigned_to);
CREATE INDEX idx_admission_queries_follow_up ON admission_queries(follow_up_date);
CREATE INDEX idx_admission_queries_class ON admission_queries(interested_class_id);
CREATE INDEX idx_admission_queries_phone ON admission_queries(phone);
CREATE INDEX idx_admission_queries_created ON admission_queries(created_at);

-- Admission Query Follow-ups
CREATE TABLE IF NOT EXISTS admission_query_followups (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES saas_schools(id),
    query_id UUID NOT NULL REFERENCES admission_queries(id) ON DELETE CASCADE,
    follow_up_date DATE NOT NULL,
    follow_up_time TIME,
    notes TEXT,
    response TEXT,
    next_follow_up_date DATE,
    status VARCHAR(50) DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'completed', 'no_response', 'rescheduled', 'cancelled')),
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_admission_query_followups_query ON admission_query_followups(query_id);
CREATE INDEX idx_admission_query_followups_date ON admission_query_followups(follow_up_date);
CREATE INDEX idx_admission_query_followups_status ON admission_query_followups(status);

-- Query Status History
CREATE TABLE IF NOT EXISTS admission_query_status_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES saas_schools(id),
    query_id UUID NOT NULL REFERENCES admission_queries(id) ON DELETE CASCADE,
    old_status VARCHAR(50),
    new_status VARCHAR(50),
    changed_by UUID NOT NULL REFERENCES users(id),
    reason TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_admission_query_status_history_query ON admission_query_status_history(query_id);

-- Query Source Options (for dropdown)
CREATE TABLE IF NOT EXISTS admission_query_sources (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES saas_schools(id),
    source_name VARCHAR(100) NOT NULL,
    description TEXT,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_admission_query_sources_school ON admission_query_sources(school_id);
CREATE UNIQUE INDEX idx_admission_query_sources_name ON admission_query_sources(school_id, source_name);
