-- To-Do List System
-- Personal and assigned tasks for users

CREATE TABLE IF NOT EXISTS todo_lists (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES saas_schools(id),
    
    -- Task Details
    title VARCHAR(200) NOT NULL,
    description TEXT,
    
    -- Assignment
    assigned_to UUID NOT NULL REFERENCES users(id),
    assigned_by UUID REFERENCES users(id),
    
    -- Categorization
    category VARCHAR(100), -- academic, administrative, personal, etc.
    priority VARCHAR(20) DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
    
    -- Related Records
    related_type VARCHAR(100), -- student, admission_query, etc.
    related_id UUID, -- foreign key to related record
    
    -- Timing
    due_date DATE,
    due_time TIME,
    completed_at TIMESTAMP WITH TIME ZONE,
    
    -- Reminders
    reminder_at TIMESTAMP WITH TIME ZONE,
    reminder_sent BOOLEAN DEFAULT false,
    
    -- Status
    status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed', 'cancelled', 'overdue')),
    
    -- Notes/Comments
    completion_notes TEXT,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_todo_lists_school ON todo_lists(school_id);
CREATE INDEX idx_todo_lists_assigned_to ON todo_lists(assigned_to);
CREATE INDEX idx_todo_lists_status ON todo_lists(status);
CREATE INDEX idx_todo_lists_due_date ON todo_lists(due_date);
CREATE INDEX idx_todo_lists_priority ON todo_lists(priority);
CREATE INDEX idx_todo_lists_related ON todo_lists(related_type, related_id);

-- To-Do List Categories (Customizable per school)
CREATE TABLE IF NOT EXISTS todo_categories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES saas_schools(id),
    category_name VARCHAR(100) NOT NULL,
    color VARCHAR(20) DEFAULT '#3498db',
    icon VARCHAR(50),
    description TEXT,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX idx_todo_categories_name ON todo_categories(school_id, category_name);

-- Default categories insert (can be done via seed data)
-- Academic, Administrative, Personal, Follow-up, Urgent, etc.

-- Todo Attachments
CREATE TABLE IF NOT EXISTS todo_attachments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    todo_id UUID NOT NULL REFERENCES todo_lists(id) ON DELETE CASCADE,
    document_id UUID NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    file_type VARCHAR(100),
    uploaded_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_todo_attachments_todo ON todo_attachments(todo_id);
