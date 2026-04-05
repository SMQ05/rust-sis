-- Bulk Print Module
-- Templates and print jobs for ID cards, certificates, payslips, invoices

-- Print Template Categories
CREATE TABLE IF NOT EXISTS print_template_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    name VARCHAR(100) NOT NULL,
    code VARCHAR(20) NOT NULL,
    description TEXT,
    
    display_order INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, code)
);

-- Print Templates
CREATE TABLE IF NOT EXISTS print_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    category_id UUID REFERENCES print_template_categories(id),
    
    name VARCHAR(200) NOT NULL,
    code VARCHAR(50) NOT NULL,
    description TEXT,
    
    -- Template type
    template_type VARCHAR(50) NOT NULL CHECK (template_type IN (
        'id_card', 'certificate', 'payslip', 'fee_invoice', 'report_card', 
        'admission_form', 'transfer_certificate', 'bonafide_certificate', 
        'character_certificate', 'custom'
    )),
    
    -- Template design
    template_html TEXT, -- HTML template with placeholders
    template_css TEXT,  -- Custom CSS
    
    -- Page settings
    page_size VARCHAR(20) DEFAULT 'A4' CHECK (page_size IN ('A4', 'A5', 'Letter', 'Legal', 'custom')),
    page_orientation VARCHAR(10) DEFAULT 'portrait' CHECK (page_orientation IN ('portrait', 'landscape')),
    page_width_mm DECIMAL(6,2), -- For custom size
    page_height_mm DECIMAL(6,2),
    
    -- Margins (in mm)
    margin_top_mm DECIMAL(5,2) DEFAULT 10.00,
    margin_bottom_mm DECIMAL(5,2) DEFAULT 10.00,
    margin_left_mm DECIMAL(5,2) DEFAULT 10.00,
    margin_right_mm DECIMAL(5,2) DEFAULT 10.00,
    
    -- Background
    background_image_url VARCHAR(500),
    background_color VARCHAR(20) DEFAULT '#FFFFFF',
    
    -- Header/Footer
    header_html TEXT,
    footer_html TEXT,
    show_header_on_first_page BOOLEAN DEFAULT true,
    show_footer BOOLEAN DEFAULT true,
    
    -- Available variables (JSON array of available placeholders)
    available_variables JSONB DEFAULT '[]',
    -- [{"name": "{{student_name}}", "description": "Student full name"}, ...]
    
    -- Default data mapping
    sample_data JSONB DEFAULT '{}', -- Sample data for preview
    
    -- Is this a system template (cannot be deleted)
    is_system_template BOOLEAN DEFAULT false,
    
    -- Is this the default template for its type
    is_default BOOLEAN DEFAULT false,
    
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('draft', 'active', 'archived')),
    
    created_by UUID REFERENCES staff(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, code)
);

-- Bulk Print Jobs
CREATE TABLE IF NOT EXISTS bulk_print_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    job_name VARCHAR(200) NOT NULL,
    job_code VARCHAR(50) NOT NULL,
    
    -- Template used
    template_id UUID NOT NULL REFERENCES print_templates(id),
    
    -- Job type
    print_type VARCHAR(50) NOT NULL CHECK (print_type IN (
        'id_cards', 'certificates', 'payslips', 'fee_invoices', 
        'report_cards', 'transfer_certificates', 'custom'
    )),
    
    -- Target selection
    target_type VARCHAR(30) CHECK (target_type IN ('all', 'specific', 'class', 'section')),
    class_id UUID REFERENCES classes(id),
    section_id UUID REFERENCES sections(id),
    
    -- Specific IDs to print (JSON array)
    target_ids JSONB DEFAULT '[]', -- [student_id1, student_id2, ...]
    
    -- Data source (if not from database)
    data_source_type VARCHAR(20) CHECK (data_source_type IN ('database', 'csv_upload', 'manual')),
    uploaded_csv_url VARCHAR(500),
    
    -- Filters
    filters JSONB DEFAULT '{}', -- {"academic_year_id": "...", "status": "active"}
    
    -- Additional data/variables
    additional_data JSONB DEFAULT '{}', -- Custom variables for this print job
    
    -- Generated files
    generated_pdf_url VARCHAR(500),
    generated_pdf_count INTEGER DEFAULT 0,
    
    -- Individual files (stored as JSON array of file URLs)
    individual_files JSONB DEFAULT '[]',
    -- [{"id": "student_id", "name": "filename.pdf", "url": "..."}]
    
    -- Print settings
    print_quality VARCHAR(20) DEFAULT 'standard' CHECK (print_quality IN ('draft', 'standard', 'high')),
    duplex_printing BOOLEAN DEFAULT false,
    copies_per_record INTEGER DEFAULT 1,
    
    -- Status
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed', 'cancelled')),
    
    -- Progress
    total_records INTEGER DEFAULT 0,
    processed_records INTEGER DEFAULT 0,
    failed_records INTEGER DEFAULT 0,
    
    -- Error info
    error_message TEXT,
    
    -- Created by
    created_by UUID REFERENCES staff(id),
    
    -- Timestamps
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, job_code)
);

-- Print Job Logs (Individual record status)
CREATE TABLE IF NOT EXISTS bulk_print_job_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id UUID NOT NULL REFERENCES bulk_print_jobs(id) ON DELETE CASCADE,
    
    -- Record info
    record_type VARCHAR(30), -- 'student', 'staff', 'custom'
    record_id UUID, -- Student ID or Staff ID
    record_name VARCHAR(200),
    
    -- Status
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
    
    -- Generated file
    generated_file_url VARCHAR(500),
    
    -- Error info
    error_message TEXT,
    
    -- Data used
    record_data JSONB, -- The actual data used for this record
    
    processed_at TIMESTAMPTZ,
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ID Card Print Templates (Specialized for ID cards)
CREATE TABLE IF NOT EXISTS id_card_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    template_id UUID NOT NULL REFERENCES print_templates(id) ON DELETE CASCADE,
    
    -- ID Card specific settings
    card_width_mm DECIMAL(6,2) DEFAULT 85.60, -- Standard ID card width
    card_height_mm DECIMAL(6,2) DEFAULT 53.98, -- Standard ID card height
    
    -- Layout
    layout_type VARCHAR(20) DEFAULT 'single' CHECK (layout_type IN ('single', 'double')),
    
    -- Photo settings
    photo_position VARCHAR(20) DEFAULT 'left' CHECK (photo_position IN ('left', 'right', 'top', 'center')),
    photo_width_mm DECIMAL(5,2) DEFAULT 25.00,
    photo_height_mm DECIMAL(5,2) DEFAULT 30.00,
    
    -- Logo settings
    show_school_logo BOOLEAN DEFAULT true,
    logo_position VARCHAR(20) DEFAULT 'top_left',
    logo_width_mm DECIMAL(5,2) DEFAULT 15.00,
    
    -- QR Code
    show_qr_code BOOLEAN DEFAULT true,
    qr_code_position VARCHAR(20) DEFAULT 'bottom_right',
    qr_code_size_mm DECIMAL(5,2) DEFAULT 15.00,
    qr_code_data_format VARCHAR(100) DEFAULT '{{student_id}}', -- What data to encode
    
    -- Background
    front_background_image_url VARCHAR(500),
    back_background_image_url VARCHAR(500),
    
    -- Back side content
    back_side_html TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Certificate Print Templates (Specialized for certificates)
CREATE TABLE IF NOT EXISTS certificate_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    template_id UUID NOT NULL REFERENCES print_templates(id) ON DELETE CASCADE,
    
    -- Certificate type
    certificate_type VARCHAR(50) CHECK (certificate_type IN (
        'bonafide', 'character', 'course_completion', 'transfer', 
        'merit', 'attendance', 'sports', 'ncc', 'other'
    )),
    
    -- Background
    border_style VARCHAR(30) DEFAULT 'simple' CHECK (border_style IN ('none', 'simple', 'ornate', 'modern')),
    border_image_url VARCHAR(500),
    background_pattern VARCHAR(30),
    
    -- Seals/Signatures
    show_school_seal BOOLEAN DEFAULT true,
    seal_image_url VARCHAR(500),
    seal_position VARCHAR(20) DEFAULT 'bottom_left',
    
    -- Signature positions
    signature_principal_position VARCHAR(20) DEFAULT 'bottom_right',
    signature_hod_position VARCHAR(20) DEFAULT 'bottom_center',
    
    -- Certificate number format
    certificate_number_format VARCHAR(100) DEFAULT 'CERT/{{year}}/{{sequence}}',
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Print Settings (Per school)
CREATE TABLE IF NOT EXISTS print_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- Default settings
    default_page_size VARCHAR(20) DEFAULT 'A4',
    default_orientation VARCHAR(10) DEFAULT 'portrait',
    
    -- ID Card defaults
    default_id_card_template_id UUID REFERENCES print_templates(id),
    
    -- Certificate defaults
    default_certificate_template_id UUID REFERENCES print_templates(id),
    
    -- Payslip defaults
    default_payslip_template_id UUID REFERENCES print_templates(id),
    
    -- Fee Invoice defaults
    default_fee_invoice_template_id UUID REFERENCES print_templates(id),
    
    -- Watermark
    watermark_text VARCHAR(200),
    watermark_enabled BOOLEAN DEFAULT false,
    
    -- Header/Footer defaults
    default_header_text TEXT,
    default_footer_text TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id)
);

-- Create indexes
CREATE INDEX idx_print_template_categories_school ON print_template_categories(school_id);
CREATE INDEX idx_print_templates_school ON print_templates(school_id);
CREATE INDEX idx_print_templates_type ON print_templates(template_type);
CREATE INDEX idx_bulk_print_jobs_school ON bulk_print_jobs(school_id);
CREATE INDEX idx_bulk_print_jobs_template ON bulk_print_jobs(template_id);
CREATE INDEX idx_bulk_print_jobs_status ON bulk_print_jobs(status);
CREATE INDEX idx_bulk_print_job_logs_job ON bulk_print_job_logs(job_id);
CREATE INDEX idx_id_card_templates_template ON id_card_templates(template_id);
CREATE INDEX idx_certificate_templates_template ON certificate_templates(template_id);

-- Create triggers
CREATE TRIGGER update_print_template_categories_updated_at BEFORE UPDATE ON print_template_categories
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_print_templates_updated_at BEFORE UPDATE ON print_templates
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_bulk_print_jobs_updated_at BEFORE UPDATE ON bulk_print_jobs
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_id_card_templates_updated_at BEFORE UPDATE ON id_card_templates
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_certificate_templates_updated_at BEFORE UPDATE ON certificate_templates
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert default template categories
INSERT INTO print_template_categories (school_id, name, code, description, display_order) 
SELECT id, 'ID Cards', 'ID_CARDS', 'Student and staff ID card templates', 1 FROM saas_schools WHERE subdomain = 'demo'
ON CONFLICT DO NOTHING;

INSERT INTO print_template_categories (school_id, name, code, description, display_order) 
SELECT id, 'Certificates', 'CERTIFICATES', 'Certificate templates', 2 FROM saas_schools WHERE subdomain = 'demo'
ON CONFLICT DO NOTHING;

INSERT INTO print_template_categories (school_id, name, code, description, display_order) 
SELECT id, 'Financial', 'FINANCIAL', 'Payslips and invoices', 3 FROM saas_schools WHERE subdomain = 'demo'
ON CONFLICT DO NOTHING;

INSERT INTO print_template_categories (school_id, name, code, description, display_order) 
SELECT id, 'Academic', 'ACADEMIC', 'Report cards and transcripts', 4 FROM saas_schools WHERE subdomain = 'demo'
ON CONFLICT DO NOTHING;
