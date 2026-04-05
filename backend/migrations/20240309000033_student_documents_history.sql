-- Student Documents & Academic History Module

-- Student Categories (Regular, Scholarship, Transfer, etc.)
CREATE TABLE IF NOT EXISTS student_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    name VARCHAR(100) NOT NULL,
    code VARCHAR(20) NOT NULL,
    description TEXT,
    
    -- Category type
    category_type VARCHAR(20) CHECK (category_type IN ('regular', 'scholarship', 'transfer', 'foreign', 'sports', 'staff_child', 'other')),
    
    -- Fee discount applicable
    discount_percentage DECIMAL(5,2) DEFAULT 0.00,
    
    display_order INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, code)
);

-- Student Groups (Academic/project groups)
CREATE TABLE IF NOT EXISTS student_groups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    name VARCHAR(100) NOT NULL,
    code VARCHAR(20) NOT NULL,
    description TEXT,
    
    group_type VARCHAR(20) CHECK (group_type IN ('academic', 'project', 'sports', 'cultural', 'house', 'other')),
    
    -- Group leader
    leader_id UUID REFERENCES students(id) ON DELETE SET NULL,
    
    -- In charge teacher
    in_charge_id UUID REFERENCES staff(id) ON DELETE SET NULL,
    
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, code)
);

-- Student Group Members
CREATE TABLE IF NOT EXISTS student_group_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id UUID NOT NULL REFERENCES student_groups(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    
    joined_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(group_id, student_id)
);

-- Student Documents
CREATE TABLE IF NOT EXISTS student_documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    
    -- Document details
    document_type VARCHAR(50) NOT NULL, 
    -- 'birth_certificate', 'transfer_certificate', 'character_certificate', 'mark_sheet', 
    -- 'id_card', 'medical_record', 'achievement_certificate', 'other'
    
    title VARCHAR(200) NOT NULL,
    description TEXT,
    
    -- File
    file_url VARCHAR(500) NOT NULL,
    file_name VARCHAR(200),
    file_size INTEGER,
    file_type VARCHAR(50),
    
    -- For certificates
    certificate_no VARCHAR(100),
    issued_by VARCHAR(200),
    issued_date DATE,
    
    -- Verification
    is_verified BOOLEAN DEFAULT false,
    verified_by UUID REFERENCES staff(id),
    verified_at TIMESTAMPTZ,
    
    -- Expiry (if applicable)
    valid_until DATE,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Student Promotion/Transfer History
CREATE TABLE IF NOT EXISTS student_promotions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    
    -- From
    from_academic_year_id UUID REFERENCES academic_years(id),
    from_class_id UUID REFERENCES classes(id),
    from_section_id UUID REFERENCES sections(id),
    
    -- To
    to_academic_year_id UUID REFERENCES academic_years(id),
    to_class_id UUID REFERENCES classes(id),
    to_section_id UUID REFERENCES sections(id),
    
    -- Promotion type
    promotion_type VARCHAR(20) CHECK (promotion_type IN ('promotion', 'detained', 'transfer_in', 'transfer_out', 'withdrawal')),
    
    -- Result
    result VARCHAR(20) CHECK (result IN ('passed', 'failed', 'promoted', 'detained')),
    
    -- Details
    cgpa DECIMAL(4,2),
    percentage DECIMAL(5,2),
    rank INTEGER,
    
    -- For transfers
    from_school_name VARCHAR(200),
    to_school_name VARCHAR(200),
    transfer_certificate_no VARCHAR(100),
    
    -- Date
    effective_date DATE NOT NULL,
    
    -- Approved by
    approved_by UUID REFERENCES staff(id),
    approval_date DATE,
    
    remarks TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Student Timeline/Activity Log
CREATE TABLE IF NOT EXISTS student_timeline (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    
    -- Event details
    event_type VARCHAR(50) NOT NULL,
    -- 'admission', 'promotion', 'transfer', 'fee_paid', 'exam_result', 'attendance', 
    -- 'discipline', 'achievement', 'document_added', 'note_added', 'other'
    
    event_date DATE NOT NULL,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    
    -- Related records
    related_id UUID, -- ID of related record (exam_id, fee_id, etc.)
    related_type VARCHAR(50), -- Type of related record
    
    -- Created by
    created_by UUID REFERENCES staff(id),
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Student ID Cards
CREATE TABLE IF NOT EXISTS student_id_cards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    academic_year_id UUID REFERENCES academic_years(id),
    
    -- Card details
    card_no VARCHAR(50) NOT NULL,
    
    -- Validity
    valid_from DATE,
    valid_until DATE,
    
    -- Photo (if different from student photo)
    card_photo_url VARCHAR(500),
    
    -- Generated card file
    card_pdf_url VARCHAR(500),
    
    -- Status
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'expired', 'lost', 'replaced')),
    
    -- Replaced card reference
    replaced_by UUID REFERENCES student_id_cards(id),
    
    generated_at TIMESTAMPTZ DEFAULT NOW(),
    generated_by UUID REFERENCES staff(id),
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, card_no)
);

-- Student Certificates (Generated certificates)
CREATE TABLE IF NOT EXISTS student_certificates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    
    -- Certificate details
    certificate_type VARCHAR(50) NOT NULL,
    -- 'bonafide', 'character', 'course_completion', 'transfer', 'tc', 'ncc', 'sports', 'merit', 'other'
    
    certificate_no VARCHAR(50) NOT NULL,
    
    -- Content
    title VARCHAR(200),
    description TEXT,
    
    -- Related records
    academic_year_id UUID REFERENCES academic_years(id),
    class_id UUID REFERENCES classes(id),
    
    -- File
    file_url VARCHAR(500),
    file_name VARCHAR(200),
    
    -- Issue date
    issued_date DATE,
    
    -- Generated by
    generated_by UUID REFERENCES staff(id),
    generated_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Signed by
    signed_by UUID REFERENCES staff(id),
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, certificate_no)
);

-- Create indexes
CREATE INDEX idx_student_categories_school ON student_categories(school_id);
CREATE INDEX idx_student_groups_school ON student_groups(school_id);
CREATE INDEX idx_student_group_members_group ON student_group_members(group_id);
CREATE INDEX idx_student_group_members_student ON student_group_members(student_id);
CREATE INDEX idx_student_documents_school ON student_documents(school_id);
CREATE INDEX idx_student_documents_student ON student_documents(student_id);
CREATE INDEX idx_student_documents_type ON student_documents(document_type);
CREATE INDEX idx_student_promotions_school ON student_promotions(school_id);
CREATE INDEX idx_student_promotions_student ON student_promotions(student_id);
CREATE INDEX idx_student_timeline_school ON student_timeline(school_id);
CREATE INDEX idx_student_timeline_student ON student_timeline(student_id);
CREATE INDEX idx_student_timeline_type ON student_timeline(event_type);
CREATE INDEX idx_student_id_cards_school ON student_id_cards(school_id);
CREATE INDEX idx_student_id_cards_student ON student_id_cards(student_id);
CREATE INDEX idx_student_certificates_school ON student_certificates(school_id);
CREATE INDEX idx_student_certificates_student ON student_certificates(student_id);
CREATE INDEX idx_student_certificates_type ON student_certificates(certificate_type);

-- Create triggers
CREATE TRIGGER update_student_categories_updated_at BEFORE UPDATE ON student_categories
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_student_groups_updated_at BEFORE UPDATE ON student_groups
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_student_documents_updated_at BEFORE UPDATE ON student_documents
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_student_promotions_updated_at BEFORE UPDATE ON student_promotions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_student_id_cards_updated_at BEFORE UPDATE ON student_id_cards
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_student_certificates_updated_at BEFORE UPDATE ON student_certificates
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert default student categories
INSERT INTO student_categories (school_id, name, code, category_type, is_active) 
SELECT id, 'Regular', 'REGULAR', 'regular', true FROM saas_schools WHERE subdomain = 'demo'
ON CONFLICT DO NOTHING;

INSERT INTO student_categories (school_id, name, code, category_type, is_active) 
SELECT id, 'Scholarship', 'SCHOLARSHIP', 'scholarship', true FROM saas_schools WHERE subdomain = 'demo'
ON CONFLICT DO NOTHING;

INSERT INTO student_categories (school_id, name, code, category_type, is_active) 
SELECT id, 'Transfer Student', 'TRANSFER', 'transfer', true FROM saas_schools WHERE subdomain = 'demo'
ON CONFLICT DO NOTHING;

INSERT INTO student_categories (school_id, name, code, category_type, is_active) 
SELECT id, 'Staff Child', 'STAFF_CHILD', 'staff_child', true FROM saas_schools WHERE subdomain = 'demo'
ON CONFLICT DO NOTHING;
