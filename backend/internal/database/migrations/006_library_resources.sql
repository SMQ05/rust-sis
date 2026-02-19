-- Library and Resource Booking Module Migration
-- Creates tables for library management and resource booking

-- Enable extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- LIBRARY MODULE TABLES
-- ============================================

-- Library Items (catalog)
CREATE TABLE IF NOT EXISTS library_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    
    -- Item Identification
    isbn VARCHAR(20),
    issn VARCHAR(20),
    barcode VARCHAR(50),
    call_number VARCHAR(100) NOT NULL,
    item_type VARCHAR(30) NOT NULL CHECK (item_type IN ('book', 'ebook', 'audiobook', 'journal', 'magazine', 'dvd', 'equipment', 'digital_resource')),
    
    -- Bibliographic Information
    title VARCHAR(500) NOT NULL,
    subtitle VARCHAR(500),
    authors TEXT[],
    editors TEXT[],
    illustrators TEXT[],
    publisher VARCHAR(255),
    publication_year INTEGER,
    edition VARCHAR(100),
    volume VARCHAR(50),
    series VARCHAR(255),
    
    -- Physical Description
    description TEXT,
    pages INTEGER,
    language VARCHAR(50) DEFAULT 'en',
    dimensions VARCHAR(100),
    
    -- Classification
    subjects TEXT[],
    genres TEXT[],
    keywords TEXT[],
    dewey_decimal VARCHAR(20),
    lexile_score VARCHAR(20),
    reading_level VARCHAR(20),
    grade_level VARCHAR(50),
    
    -- Media/Digital Specific
    cover_image_url TEXT,
    digital_url TEXT,
    digital_file_size VARCHAR(50),
    digital_format VARCHAR(50),
    license_expiry_date DATE,
    concurrent_users INTEGER,
    
    -- Acquisition
    purchase_price DECIMAL(10,2),
    purchase_date DATE,
    vendor VARCHAR(255),
    invoice_number VARCHAR(100),
    donation_info TEXT,
    condition_notes TEXT,
    
    -- Status
    is_active BOOLEAN DEFAULT TRUE,
    is_reference_only BOOLEAN DEFAULT FALSE,
    is_restricted BOOLEAN DEFAULT FALSE,
    restriction_reason TEXT,
    
    -- Statistics
    total_copies INTEGER DEFAULT 0,
    available_copies INTEGER DEFAULT 0,
    times_circulated INTEGER DEFAULT 0,
    last_circulated_at TIMESTAMPTZ,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID
);

CREATE INDEX idx_library_items_tenant ON library_items(tenant_id);
CREATE INDEX idx_library_items_school ON library_items(school_id);
CREATE INDEX idx_library_items_isbn ON library_items(isbn);
CREATE INDEX idx_library_items_barcode ON library_items(barcode);
CREATE INDEX idx_library_items_call_number ON library_items(call_number);
CREATE INDEX idx_library_items_title ON library_items(title);
CREATE INDEX idx_library_items_type ON library_items(item_type);
CREATE INDEX idx_library_items_active ON library_items(tenant_id, is_active) WHERE is_active = TRUE;
CREATE INDEX idx_library_items_available ON library_items(tenant_id, available_copies) WHERE available_copies > 0;
CREATE INDEX idx_library_items_deleted ON library_items(deleted_at) WHERE deleted_at IS NULL;

-- Full-text search index for library catalog
CREATE INDEX idx_library_items_search ON library_items USING gin(
    to_tsvector('english', COALESCE(title,'') || ' ' || COALESCE(subtitle,'') || ' ' || 
    COALESCE(array_to_string(authors, ' '), '') || ' ' || COALESCE(array_to_string(subjects, ' '), ''))
);

-- Book Copies (individual copies)
CREATE TABLE IF NOT EXISTS book_copies (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    library_item_id UUID NOT NULL REFERENCES library_items(id) ON DELETE CASCADE,
    
    -- Copy Identification
    copy_number INTEGER NOT NULL,
    barcode VARCHAR(50) UNIQUE NOT NULL,
    rfid_tag VARCHAR(100),
    
    -- Location
    location_code VARCHAR(50) NOT NULL,
    shelf_location VARCHAR(100) NOT NULL,
    current_location VARCHAR(100) DEFAULT 'shelves',
    
    -- Status
    status VARCHAR(20) DEFAULT 'available' CHECK (status IN ('available', 'checked_out', 'in_repair', 'lost', 'withdrawn')),
    condition VARCHAR(20) DEFAULT 'good' CHECK (condition IN ('new', 'good', 'fair', 'poor', 'damaged')),
    is_circulating BOOLEAN DEFAULT TRUE,
    is_reserved BOOLEAN DEFAULT FALSE,
    
    -- Acquisition
    purchase_price DECIMAL(10,2),
    purchase_date DATE,
    replacement_cost DECIMAL(10,2) DEFAULT 0,
    
    -- Circulation
    times_circulated INTEGER DEFAULT 0,
    last_checked_out TIMESTAMPTZ,
    last_checked_in TIMESTAMPTZ,
    
    -- Current Loan
    current_loan_id UUID,
    
    -- Notes
    notes TEXT,
    
    -- Withdrawal
    withdrawn_at TIMESTAMPTZ,
    withdrawn_reason TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    
    UNIQUE(library_item_id, copy_number)
);

CREATE INDEX idx_book_copies_tenant ON book_copies(tenant_id);
CREATE INDEX idx_book_copies_item ON book_copies(library_item_id);
CREATE INDEX idx_book_copies_barcode ON book_copies(barcode);
CREATE INDEX idx_book_copies_rfid ON book_copies(rfid_tag);
CREATE INDEX idx_book_copies_status ON book_copies(status);
CREATE INDEX idx_book_copies_current_loan ON book_copies(current_loan_id);
CREATE INDEX idx_book_copies_deleted ON book_copies(deleted_at) WHERE deleted_at IS NULL;

-- Library Patrons
CREATE TABLE IF NOT EXISTS library_patrons (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    
    -- Link to User
    user_id UUID,
    
    -- Patron Identification
    patron_number VARCHAR(50) UNIQUE NOT NULL,
    patron_type VARCHAR(20) NOT NULL CHECK (patron_type IN ('student', 'teacher', 'staff', 'parent', 'community')),
    
    -- Personal Information
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    email VARCHAR(255),
    phone VARCHAR(50),
    
    -- Student/Staff Specific
    grade_level VARCHAR(50),
    class_id UUID,
    employee_id VARCHAR(50),
    
    -- Address
    address TEXT,
    city VARCHAR(100),
    state VARCHAR(100),
    postal_code VARCHAR(20),
    
    -- Emergency Contact
    emergency_contact_name VARCHAR(255),
    emergency_contact_phone VARCHAR(50),
    
    -- Library Settings
    max_items_allowed INTEGER DEFAULT 5,
    loan_period_days INTEGER DEFAULT 14,
    renewals_allowed INTEGER DEFAULT 2,
    can_place_holds BOOLEAN DEFAULT TRUE,
    can_access_digital BOOLEAN DEFAULT TRUE,
    
    -- Status
    is_active BOOLEAN DEFAULT TRUE,
    registration_date TIMESTAMPTZ DEFAULT NOW(),
    expiry_date DATE,
    is_blocked BOOLEAN DEFAULT FALSE,
    block_reason TEXT,
    blocked_at TIMESTAMPTZ,
    
    -- Statistics
    total_checkouts INTEGER DEFAULT 0,
    total_holds_placed INTEGER DEFAULT 0,
    current_checkouts INTEGER DEFAULT 0,
    current_holds INTEGER DEFAULT 0,
    total_fines_paid DECIMAL(10,2) DEFAULT 0,
    outstanding_fines DECIMAL(10,2) DEFAULT 0,
    
    -- Preferences
    notification_preference VARCHAR(20) DEFAULT 'email',
    preferred_pickup_location VARCHAR(100),
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID
);

CREATE INDEX idx_library_patrons_tenant ON library_patrons(tenant_id);
CREATE INDEX idx_library_patrons_school ON library_patrons(school_id);
CREATE INDEX idx_library_patrons_user ON library_patrons(user_id);
CREATE INDEX idx_library_patrons_number ON library_patrons(patron_number);
CREATE INDEX idx_library_patrons_email ON library_patrons(email);
CREATE INDEX idx_library_patrons_type ON library_patrons(patron_type);
CREATE INDEX idx_library_patrons_blocked ON library_patrons(tenant_id, is_blocked) WHERE is_blocked = TRUE;
CREATE INDEX idx_library_patrons_deleted ON library_patrons(deleted_at) WHERE deleted_at IS NULL;

-- Loans (checkouts)
CREATE TABLE IF NOT EXISTS loans (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    
    -- Item Reference
    library_item_id UUID NOT NULL REFERENCES library_items(id),
    book_copy_id UUID NOT NULL REFERENCES book_copies(id),
    
    -- Patron Reference
    patron_id UUID NOT NULL REFERENCES library_patrons(id),
    
    -- Checkout Details
    checked_out_at TIMESTAMPTZ NOT NULL,
    checked_out_by UUID NOT NULL,
    checkout_location VARCHAR(100),
    
    -- Due Date
    due_date TIMESTAMPTZ NOT NULL,
    loan_period_days INTEGER NOT NULL,
    
    -- Return Details
    returned_at TIMESTAMPTZ,
    returned_by UUID,
    return_location VARCHAR(100),
    
    -- Status
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'returned', 'overdue', 'lost', 'damaged', 'renewed')),
    
    -- Renewals
    renewal_count INTEGER DEFAULT 0,
    max_renewals INTEGER DEFAULT 2,
    last_renewed_at TIMESTAMPTZ,
    
    -- Overdue Tracking
    overdue_notice_sent_at TIMESTAMPTZ,
    overdue_notice_count INTEGER DEFAULT 0,
    
    -- Condition
    condition_out VARCHAR(20) DEFAULT 'good',
    condition_in VARCHAR(20),
    damage_notes TEXT,
    
    -- Related Hold
    fulfilled_hold_id UUID,
    
    -- Notes
    notes TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID
);

CREATE INDEX idx_loans_tenant ON loans(tenant_id);
CREATE INDEX idx_loans_school ON loans(school_id);
CREATE INDEX idx_loans_item ON loans(library_item_id);
CREATE INDEX idx_loans_copy ON loans(book_copy_id);
CREATE INDEX idx_loans_patron ON loans(patron_id);
CREATE INDEX idx_loans_due_date ON loans(due_date);
CREATE INDEX idx_loans_status ON loans(status);
CREATE INDEX idx_loans_active ON loans(patron_id, status) WHERE status = 'active';
CREATE INDEX idx_loans_overdue ON loans(status, due_date) WHERE status = 'active' AND due_date < NOW();
CREATE INDEX idx_loans_deleted ON loans(deleted_at) WHERE deleted_at IS NULL;

-- Holds (reservations)
CREATE TABLE IF NOT EXISTS holds (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    
    -- Item Reference
    library_item_id UUID NOT NULL REFERENCES library_items(id),
    
    -- Patron Reference
    patron_id UUID NOT NULL REFERENCES library_patrons(id),
    
    -- Request Details
    requested_at TIMESTAMPTZ DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL,
    queue_position INTEGER NOT NULL,
    
    -- Status
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'available', 'fulfilled', 'cancelled', 'expired')),
    
    -- Fulfillment
    notified_at TIMESTAMPTZ,
    available_from TIMESTAMPTZ,
    available_until TIMESTAMPTZ,
    fulfilled_at TIMESTAMPTZ,
    fulfilled_by UUID,
    
    -- Pickup Details
    pickup_location VARCHAR(100) NOT NULL,
    pickup_by_date DATE,
    
    -- Cancellation
    cancelled_at TIMESTAMPTZ,
    cancelled_by UUID,
    cancel_reason TEXT,
    
    -- Related Loan
    resulting_loan_id UUID,
    
    -- Notes
    notes TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID
);

CREATE INDEX idx_holds_tenant ON holds(tenant_id);
CREATE INDEX idx_holds_school ON holds(school_id);
CREATE INDEX idx_holds_item ON holds(library_item_id);
CREATE INDEX idx_holds_patron ON holds(patron_id);
CREATE INDEX idx_holds_status ON holds(status);
CREATE INDEX idx_holds_expires ON holds(expires_at);
CREATE INDEX idx_holds_pending ON holds(library_item_id, status, queue_position) WHERE status = 'pending';
CREATE INDEX idx_holds_deleted ON holds(deleted_at) WHERE deleted_at IS NULL;

-- Fines
CREATE TABLE IF NOT EXISTS fines (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    
    -- Related Records
    loan_id UUID NOT NULL REFERENCES loans(id),
    patron_id UUID NOT NULL REFERENCES library_patrons(id),
    
    -- Fine Details
    fine_type VARCHAR(50) NOT NULL,
    description TEXT NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    
    -- Calculation
    days_overdue INTEGER,
    daily_rate DECIMAL(6,2),
    damage_percent INTEGER,
    
    -- Status
    status VARCHAR(20) DEFAULT 'unpaid' CHECK (status IN ('unpaid', 'partial', 'paid', 'waived', 'disputed')),
    amount_paid DECIMAL(10,2) DEFAULT 0,
    amount_waived DECIMAL(10,2) DEFAULT 0,
    balance_due DECIMAL(10,2) NOT NULL,
    
    -- Payment Integration
    invoice_id UUID,
    payment_id UUID,
    
    -- Waive Information
    waived_at TIMESTAMPTZ,
    waived_by UUID,
    waive_reason TEXT,
    
    -- Payment History
    payments JSONB DEFAULT '[]',
    
    -- Restrictions
    blocks_checkout BOOLEAN DEFAULT TRUE,
    
    -- Notes
    notes TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID
);

CREATE INDEX idx_fines_tenant ON fines(tenant_id);
CREATE INDEX idx_fines_school ON fines(school_id);
CREATE INDEX idx_fines_loan ON fines(loan_id);
CREATE INDEX idx_fines_patron ON fines(patron_id);
CREATE INDEX idx_fines_status ON fines(status);
CREATE INDEX idx_fines_outstanding ON fines(patron_id, status) WHERE status IN ('unpaid', 'partial');
CREATE INDEX idx_fines_deleted ON fines(deleted_at) WHERE deleted_at IS NULL;

-- Reading Lists
CREATE TABLE IF NOT EXISTS reading_lists (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    
    -- List Details
    name VARCHAR(255) NOT NULL,
    description TEXT,
    cover_image_url TEXT,
    
    -- Categorization
    category VARCHAR(100),
    tags TEXT[],
    grade_levels TEXT[],
    subjects TEXT[],
    
    -- Visibility
    is_public BOOLEAN DEFAULT FALSE,
    is_featured BOOLEAN DEFAULT FALSE,
    featured_order INTEGER DEFAULT 0,
    
    -- Creator
    created_by UUID NOT NULL REFERENCES users(id),
    
    -- Status
    is_active BOOLEAN DEFAULT TRUE,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID
);

CREATE INDEX idx_reading_lists_tenant ON reading_lists(tenant_id);
CREATE INDEX idx_reading_lists_school ON reading_lists(school_id);
CREATE INDEX idx_reading_lists_featured ON reading_lists(tenant_id, is_featured) WHERE is_featured = TRUE;
CREATE INDEX idx_reading_lists_public ON reading_lists(tenant_id, is_public) WHERE is_public = TRUE;

-- Reading List Items
CREATE TABLE IF NOT EXISTS reading_list_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    reading_list_id UUID NOT NULL REFERENCES reading_lists(id) ON DELETE CASCADE,
    library_item_id UUID NOT NULL REFERENCES library_items(id),
    
    -- Display Order
    display_order INTEGER DEFAULT 0,
    
    -- Notes
    notes TEXT,
    recommended BOOLEAN DEFAULT FALSE,
    
    -- Required For
    course_id UUID,
    is_required BOOLEAN DEFAULT FALSE,
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_reading_list_items_list ON reading_list_items(reading_list_id);
CREATE INDEX idx_reading_list_items_item ON reading_list_items(library_item_id);

-- Digital Resources
CREATE TABLE IF NOT EXISTS digital_resources (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    
    -- Resource Details
    name VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    provider VARCHAR(255) NOT NULL,
    
    -- Access
    access_url TEXT NOT NULL,
    access_type VARCHAR(50) NOT NULL,
    credentials TEXT, -- Encrypted
    
    -- Authentication
    sso_enabled BOOLEAN DEFAULT FALSE,
    ip_restriction TEXT,
    
    -- License
    license_type VARCHAR(50),
    max_users INTEGER,
    license_start DATE,
    license_expiry DATE,
    
    -- Categorization
    resource_type VARCHAR(50) NOT NULL,
    subjects TEXT[],
    grade_levels TEXT[],
    
    -- Features
    mobile_friendly BOOLEAN DEFAULT TRUE,
    offline_access BOOLEAN DEFAULT FALSE,
    download_allowed BOOLEAN DEFAULT FALSE,
    
    -- Status
    is_active BOOLEAN DEFAULT TRUE,
    maintenance_mode BOOLEAN DEFAULT FALSE,
    maintenance_message TEXT,
    
    -- Statistics
    usage_count INTEGER DEFAULT 0,
    last_accessed_at TIMESTAMPTZ,
    
    -- Icon/Logo
    logo_url TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID
);

CREATE INDEX idx_digital_resources_tenant ON digital_resources(tenant_id);
CREATE INDEX idx_digital_resources_school ON digital_resources(school_id);
CREATE INDEX idx_digital_resources_type ON digital_resources(resource_type);
CREATE INDEX idx_digital_resources_active ON digital_resources(tenant_id, is_active) WHERE is_active = TRUE;

-- Digital Resource Access Log
CREATE TABLE IF NOT EXISTS digital_resource_access_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    digital_resource_id UUID NOT NULL REFERENCES digital_resources(id),
    patron_id UUID,
    user_id UUID,
    
    -- Access Details
    accessed_at TIMESTAMPTZ DEFAULT NOW(),
    ip_address INET,
    user_agent TEXT,
    session_duration_seconds INTEGER,
    
    -- Action
    action VARCHAR(50) NOT NULL,
    search_query TEXT,
    resource_viewed VARCHAR(255),
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_digital_access_logs_resource ON digital_resource_access_logs(digital_resource_id);
CREATE INDEX idx_digital_access_logs_patron ON digital_resource_access_logs(patron_id);
CREATE INDEX idx_digital_access_logs_user ON digital_resource_access_logs(user_id);
CREATE INDEX idx_digital_access_logs_time ON digital_resource_access_logs(accessed_at);

-- Library Settings
CREATE TABLE IF NOT EXISTS library_settings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    
    -- Loan Policies
    default_loan_days INTEGER DEFAULT 14,
    max_renewals INTEGER DEFAULT 2,
    max_items_per_patron INTEGER DEFAULT 10,
    max_holds_per_patron INTEGER DEFAULT 5,
    
    -- Fine Policies
    overdue_fine_daily_rate DECIMAL(6,2) DEFAULT 0.25,
    max_fine_amount DECIMAL(10,2) DEFAULT 10.00,
    grace_period_days INTEGER DEFAULT 1,
    fine_blocks_checkout BOOLEAN DEFAULT TRUE,
    fine_threshold_for_block DECIMAL(10,2) DEFAULT 5.00,
    
    -- Hold Policies
    hold_expiry_days INTEGER DEFAULT 7,
    max_hold_queue_length INTEGER DEFAULT 20,
    
    -- Notifications
    overdue_notice_days INTEGER[] DEFAULT ARRAY[3, 7, 14],
    pre_due_reminder_days INTEGER DEFAULT 2,
    
    -- Hours
    opening_hours JSONB,
    
    -- Barcode Settings
    barcode_prefix VARCHAR(10),
    barcode_starting_number BIGINT DEFAULT 100000,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(tenant_id, school_id)
);

CREATE INDEX idx_library_settings_tenant ON library_settings(tenant_id);

-- ============================================
-- RESOURCE BOOKING MODULE TABLES
-- ============================================

-- Bookable Resources
CREATE TABLE IF NOT EXISTS bookable_resources (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    
    -- Resource Identification
    resource_code VARCHAR(50) UNIQUE NOT NULL,
    resource_type VARCHAR(30) NOT NULL CHECK (resource_type IN ('room', 'equipment', 'vehicle', 'bus', 'lab', 'facility', 'sports')),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    
    -- Location
    building VARCHAR(100),
    floor VARCHAR(50),
    room_number VARCHAR(50),
    location_details TEXT,
    
    -- Capacity & Specifications
    capacity INTEGER,
    square_footage INTEGER,
    specifications JSONB,
    
    -- Features & Amenities
    features TEXT[],
    accessibility TEXT[],
    
    -- Images
    primary_image_url TEXT,
    image_gallery JSONB,
    
    -- Booking Configuration
    min_advance_booking_hours INTEGER DEFAULT 24,
    max_advance_booking_days INTEGER DEFAULT 90,
    min_booking_duration_minutes INTEGER DEFAULT 30,
    max_booking_duration_hours INTEGER DEFAULT 4,
    booking_increment_minutes INTEGER DEFAULT 30,
    
    -- Usage Restrictions
    requires_approval BOOLEAN DEFAULT FALSE,
    approval_roles TEXT[],
    allowed_user_types TEXT[],
    allowed_grade_levels TEXT[],
    restrict_to_departments TEXT[],
    
    -- Pricing
    is_paid_resource BOOLEAN DEFAULT FALSE,
    hourly_rate DECIMAL(10,2) DEFAULT 0,
    half_day_rate DECIMAL(10,2) DEFAULT 0,
    full_day_rate DECIMAL(10,2) DEFAULT 0,
    cleaning_fee DECIMAL(10,2) DEFAULT 0,
    cancellation_fee DECIMAL(10,2) DEFAULT 0,
    cancellation_fee_window_hours INTEGER DEFAULT 24,
    
    -- Availability
    is_active BOOLEAN DEFAULT TRUE,
    is_available_for_booking BOOLEAN DEFAULT TRUE,
    unavailable_reason TEXT,
    unavailable_until TIMESTAMPTZ,
    
    -- Maintenance
    last_maintenance_at TIMESTAMPTZ,
    next_scheduled_maintenance TIMESTAMPTZ,
    maintenance_frequency_days INTEGER,
    
    -- Statistics
    total_bookings INTEGER DEFAULT 0,
    total_booking_hours DECIMAL(10,2) DEFAULT 0,
    last_booked_at TIMESTAMPTZ,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID
);

CREATE INDEX idx_bookable_resources_tenant ON bookable_resources(tenant_id);
CREATE INDEX idx_bookable_resources_school ON bookable_resources(school_id);
CREATE INDEX idx_bookable_resources_code ON bookable_resources(resource_code);
CREATE INDEX idx_bookable_resources_type ON bookable_resources(resource_type);
CREATE INDEX idx_bookable_resources_active ON bookable_resources(tenant_id, is_active, is_available_for_booking) WHERE is_active = TRUE AND is_available_for_booking = TRUE;
CREATE INDEX idx_bookable_resources_building ON bookable_resources(building);
CREATE INDEX idx_bookable_resources_features ON bookable_resources USING gin(features);
CREATE INDEX idx_bookable_resources_deleted ON bookable_resources(deleted_at) WHERE deleted_at IS NULL;

-- Resource Bookings
CREATE TABLE IF NOT EXISTS resource_bookings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    
    -- Resource Reference
    resource_id UUID NOT NULL REFERENCES bookable_resources(id),
    
    -- Booker Information
    booked_by UUID NOT NULL REFERENCES users(id),
    booker_type VARCHAR(50) NOT NULL,
    
    -- Booking Details
    booking_type VARCHAR(20) DEFAULT 'one_time' CHECK (booking_type IN ('one_time', 'recurring', 'block')),
    purpose TEXT NOT NULL,
    event_title VARCHAR(255),
    attendees INTEGER,
    
    -- Timing
    start_time TIMESTAMPTZ NOT NULL,
    end_time TIMESTAMPTZ NOT NULL,
    duration_minutes INTEGER NOT NULL,
    setup_time_minutes INTEGER DEFAULT 0,
    cleanup_time_minutes INTEGER DEFAULT 0,
    
    -- Recurrence
    recurrence_rule TEXT,
    recurrence_end_date DATE,
    parent_booking_id UUID,
    
    -- Status
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'denied', 'cancelled', 'confirmed', 'in_progress', 'completed', 'no_show')),
    status_reason TEXT,
    
    -- Approval Workflow
    submitted_at TIMESTAMPTZ DEFAULT NOW(),
    approved_by UUID REFERENCES users(id),
    approved_at TIMESTAMPTZ,
    approval_notes TEXT,
    
    -- Cancellation
    cancelled_by UUID,
    cancelled_at TIMESTAMPTZ,
    cancellation_reason TEXT,
    
    -- Check-in/Check-out
    checked_in_at TIMESTAMPTZ,
    checked_in_by UUID,
    checked_out_at TIMESTAMPTZ,
    checked_out_by UUID,
    
    -- Requirements
    setup_requirements TEXT,
    av_requirements TEXT,
    catering_required BOOLEAN DEFAULT FALSE,
    catering_details TEXT,
    
    -- Billing
    is_billable BOOLEAN DEFAULT FALSE,
    billing_status VARCHAR(20) DEFAULT 'pending',
    subtotal DECIMAL(10,2) DEFAULT 0,
    discount_amount DECIMAL(10,2) DEFAULT 0,
    tax_amount DECIMAL(10,2) DEFAULT 0,
    total_amount DECIMAL(10,2) DEFAULT 0,
    currency VARCHAR(3) DEFAULT 'USD',
    invoice_id UUID,
    payment_status VARCHAR(20),
    
    -- Conflicts
    has_conflicts BOOLEAN DEFAULT FALSE,
    conflict_details TEXT,
    
    -- Notes
    internal_notes TEXT,
    public_notes TEXT,
    
    -- Feedback
    feedback_submitted BOOLEAN DEFAULT FALSE,
    feedback_rating INTEGER,
    feedback_comments TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID
);

CREATE INDEX idx_resource_bookings_tenant ON resource_bookings(tenant_id);
CREATE INDEX idx_resource_bookings_school ON resource_bookings(school_id);
CREATE INDEX idx_resource_bookings_resource ON resource_bookings(resource_id);
CREATE INDEX idx_resource_bookings_booker ON resource_bookings(booked_by);
CREATE INDEX idx_resource_bookings_start_time ON resource_bookings(start_time);
CREATE INDEX idx_resource_bookings_status ON resource_bookings(status);
CREATE INDEX idx_resource_bookings_pending ON resource_bookings(tenant_id, status) WHERE status = 'pending';
CREATE INDEX idx_resource_bookings_date_range ON resource_bookings(resource_id, start_time, end_time);
CREATE INDEX idx_resource_bookings_deleted ON resource_bookings(deleted_at) WHERE deleted_at IS NULL;

-- Booking Attendees
CREATE TABLE IF NOT EXISTS booking_attendees (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    booking_id UUID NOT NULL REFERENCES resource_bookings(id) ON DELETE CASCADE,
    
    -- Attendee Info
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255),
    user_id UUID REFERENCES users(id),
    
    -- Status
    is_optional BOOLEAN DEFAULT FALSE,
    rsvp_status VARCHAR(20) DEFAULT 'pending',
    rsvped_at TIMESTAMPTZ,
    
    -- Check-in
    checked_in_at TIMESTAMPTZ,
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_booking_attendees_booking ON booking_attendees(booking_id);
CREATE INDEX idx_booking_attendees_user ON booking_attendees(user_id);

-- Resource Schedules (availability patterns)
CREATE TABLE IF NOT EXISTS resource_schedules (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    
    -- Resource Reference
    resource_id UUID NOT NULL REFERENCES bookable_resources(id) ON DELETE CASCADE,
    
    -- Schedule Details
    name VARCHAR(255) NOT NULL,
    schedule_type VARCHAR(50) NOT NULL,
    
    -- Timing
    start_date DATE NOT NULL,
    end_date DATE,
    start_time VARCHAR(10) NOT NULL,
    end_time VARCHAR(10) NOT NULL,
    
    -- Recurrence
    day_of_week INTEGER CHECK (day_of_week >= 0 AND day_of_week <= 6),
    is_recurring BOOLEAN DEFAULT FALSE,
    
    -- Availability
    is_available BOOLEAN DEFAULT TRUE,
    reason TEXT,
    
    -- Created By
    created_by UUID NOT NULL REFERENCES users(id),
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID
);

CREATE INDEX idx_resource_schedules_tenant ON resource_schedules(tenant_id);
CREATE INDEX idx_resource_schedules_resource ON resource_schedules(resource_id);
CREATE INDEX idx_resource_schedules_dates ON resource_schedules(start_date, end_date);

-- Resource Maintenance
CREATE TABLE IF NOT EXISTS resource_maintenance (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    
    -- Resource Reference
    resource_id UUID NOT NULL REFERENCES bookable_resources(id),
    
    -- Maintenance Details
    maintenance_type VARCHAR(50) NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    status VARCHAR(20) DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'in_progress', 'completed', 'cancelled')),
    
    -- Scheduling
    scheduled_start TIMESTAMPTZ NOT NULL,
    scheduled_end TIMESTAMPTZ NOT NULL,
    actual_start TIMESTAMPTZ,
    actual_end TIMESTAMPTZ,
    
    -- Impact on Bookings
    affects_bookings BOOLEAN DEFAULT TRUE,
    cancelled_bookings_count INTEGER DEFAULT 0,
    
    -- Personnel
    assigned_to UUID REFERENCES users(id),
    vendor_name VARCHAR(255),
    vendor_contact VARCHAR(255),
    
    -- Costs
    estimated_cost DECIMAL(10,2) DEFAULT 0,
    actual_cost DECIMAL(10,2) DEFAULT 0,
    currency VARCHAR(3) DEFAULT 'USD',
    
    -- Parts & Materials
    parts_used JSONB DEFAULT '[]',
    
    -- Checklist
    checklist_items JSONB DEFAULT '[]',
    
    -- Completion
    completed_by UUID,
    completion_notes TEXT,
    
    -- Follow-up
    follow_up_required BOOLEAN DEFAULT FALSE,
    follow_up_date DATE,
    next_maintenance_date DATE,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID
);

CREATE INDEX idx_resource_maintenance_tenant ON resource_maintenance(tenant_id);
CREATE INDEX idx_resource_maintenance_resource ON resource_maintenance(resource_id);
CREATE INDEX idx_resource_maintenance_status ON resource_maintenance(status);
CREATE INDEX idx_resource_maintenance_dates ON resource_maintenance(scheduled_start, scheduled_end);

-- Resource Categories
CREATE TABLE IF NOT EXISTS resource_categories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    
    -- Category Details
    name VARCHAR(255) NOT NULL,
    description TEXT,
    resource_type VARCHAR(30) NOT NULL,
    
    -- Display
    color VARCHAR(7) DEFAULT '#1976d2',
    icon VARCHAR(50),
    display_order INTEGER DEFAULT 0,
    
    -- Default Settings
    default_settings JSONB,
    
    -- Status
    is_active BOOLEAN DEFAULT TRUE,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID
);

CREATE INDEX idx_resource_categories_tenant ON resource_categories(tenant_id);

-- Resource Settings
CREATE TABLE IF NOT EXISTS resource_settings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    
    -- General Settings
    default_booking_duration_minutes INTEGER DEFAULT 60,
    max_advance_booking_days INTEGER DEFAULT 90,
    min_advance_booking_hours INTEGER DEFAULT 2,
    
    -- Approval Settings
    require_approval_for_paid BOOLEAN DEFAULT TRUE,
    require_approval_for_large_rooms BOOLEAN DEFAULT TRUE,
    large_room_capacity_threshold INTEGER DEFAULT 50,
    
    -- Cancellation Settings
    cancellation_window_hours INTEGER DEFAULT 24,
    allow_self_cancellation BOOLEAN DEFAULT TRUE,
    cancellation_fee_percent DECIMAL(5,2) DEFAULT 0,
    
    -- No-show Settings
    track_no_shows BOOLEAN DEFAULT TRUE,
    no_show_threshold_minutes INTEGER DEFAULT 15,
    max_no_shows_before_block INTEGER DEFAULT 3,
    no_show_block_duration_days INTEGER DEFAULT 30,
    
    -- Notifications
    send_reminder_hours_before INTEGER[] DEFAULT ARRAY[24, 2],
    send_confirmation_on_book BOOLEAN DEFAULT TRUE,
    send_notification_on_approval BOOLEAN DEFAULT TRUE,
    
    -- Business Hours
    business_hours JSONB,
    holidays JSONB DEFAULT '[]',
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(tenant_id, school_id)
);

CREATE INDEX idx_resource_settings_tenant ON resource_settings(tenant_id);

-- Booking Conflicts
CREATE TABLE IF NOT EXISTS booking_conflicts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    
    -- Conflicting Bookings
    original_booking_id UUID NOT NULL REFERENCES resource_bookings(id),
    conflicting_booking_id UUID NOT NULL REFERENCES resource_bookings(id),
    
    -- Conflict Details
    conflict_type VARCHAR(50) NOT NULL,
    conflict_start TIMESTAMPTZ NOT NULL,
    conflict_end TIMESTAMPTZ NOT NULL,
    
    -- Resolution
    detected_at TIMESTAMPTZ DEFAULT NOW(),
    resolved_at TIMESTAMPTZ,
    resolved_by UUID,
    resolution_type VARCHAR(50),
    resolution_notes TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_booking_conflicts_tenant ON booking_conflicts(tenant_id);
CREATE INDEX idx_booking_conflicts_original ON booking_conflicts(original_booking_id);
CREATE INDEX idx_booking_conflicts_conflicting ON booking_conflicts(conflicting_booking_id);

-- ============================================
-- ROW LEVEL SECURITY POLICIES
-- ============================================

-- Enable RLS on all tables
ALTER TABLE library_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE book_copies ENABLE ROW LEVEL SECURITY;
ALTER TABLE library_patrons ENABLE ROW LEVEL SECURITY;
ALTER TABLE loans ENABLE ROW LEVEL SECURITY;
ALTER TABLE holds ENABLE ROW LEVEL SECURITY;
ALTER TABLE fines ENABLE ROW LEVEL SECURITY;
ALTER TABLE reading_lists ENABLE ROW LEVEL SECURITY;
ALTER TABLE reading_list_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE digital_resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE digital_resource_access_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE library_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookable_resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE resource_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE booking_attendees ENABLE ROW LEVEL SECURITY;
ALTER TABLE resource_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE resource_maintenance ENABLE ROW LEVEL SECURITY;
ALTER TABLE resource_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE resource_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE booking_conflicts ENABLE ROW LEVEL SECURITY;

-- Tenant isolation policies
CREATE POLICY tenant_isolation_library_items ON library_items 
    USING (tenant_id = current_setting('app.current_tenant_id', true)::UUID);
    
CREATE POLICY tenant_isolation_book_copies ON book_copies 
    USING (tenant_id = current_setting('app.current_tenant_id', true)::UUID);
    
CREATE POLICY tenant_isolation_library_patrons ON library_patrons 
    USING (tenant_id = current_setting('app.current_tenant_id', true)::UUID);
    
CREATE POLICY tenant_isolation_loans ON loans 
    USING (tenant_id = current_setting('app.current_tenant_id', true)::UUID);
    
CREATE POLICY tenant_isolation_holds ON holds 
    USING (tenant_id = current_setting('app.current_tenant_id', true)::UUID);
    
CREATE POLICY tenant_isolation_fines ON fines 
    USING (tenant_id = current_setting('app.current_tenant_id', true)::UUID);
    
CREATE POLICY tenant_isolation_reading_lists ON reading_lists 
    USING (tenant_id = current_setting('app.current_tenant_id', true)::UUID);
    
CREATE POLICY tenant_isolation_digital_resources ON digital_resources 
    USING (tenant_id = current_setting('app.current_tenant_id', true)::UUID);
    
CREATE POLICY tenant_isolation_digital_access_logs ON digital_resource_access_logs 
    USING (tenant_id = current_setting('app.current_tenant_id', true)::UUID);
    
CREATE POLICY tenant_isolation_bookable_resources ON bookable_resources 
    USING (tenant_id = current_setting('app.current_tenant_id', true)::UUID);
    
CREATE POLICY tenant_isolation_resource_bookings ON resource_bookings 
    USING (tenant_id = current_setting('app.current_tenant_id', true)::UUID);
    
CREATE POLICY tenant_isolation_resource_schedules ON resource_schedules 
    USING (tenant_id = current_setting('app.current_tenant_id', true)::UUID);
    
CREATE POLICY tenant_isolation_resource_maintenance ON resource_maintenance 
    USING (tenant_id = current_setting('app.current_tenant_id', true)::UUID);

-- User-specific policies for patron data
CREATE POLICY patron_own_data ON library_patrons
    FOR ALL TO PUBLIC
    USING (
        user_id = current_setting('app.current_user_id', true)::UUID
        OR EXISTS (
            SELECT 1 FROM users u 
            WHERE u.id = current_setting('app.current_user_id', true)::UUID 
            AND u.role IN ('admin', 'institute_owner', 'librarian')
        )
    );

-- Write protection for library management
CREATE POLICY library_write_protection ON library_items
    FOR ALL TO PUBLIC
    USING (
        EXISTS (
            SELECT 1 FROM users u 
            WHERE u.id = current_setting('app.current_user_id', true)::UUID 
            AND u.role IN ('admin', 'institute_owner', 'librarian')
        )
    );

-- ============================================
-- TRIGGERS
-- ============================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Library triggers
CREATE TRIGGER update_library_items_updated_at BEFORE UPDATE ON library_items 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_book_copies_updated_at BEFORE UPDATE ON book_copies 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_library_patrons_updated_at BEFORE UPDATE ON library_patrons 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_loans_updated_at BEFORE UPDATE ON loans 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_holds_updated_at BEFORE UPDATE ON holds 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_fines_updated_at BEFORE UPDATE ON fines 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_digital_resources_updated_at BEFORE UPDATE ON digital_resources 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_bookable_resources_updated_at BEFORE UPDATE ON bookable_resources 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_resource_bookings_updated_at BEFORE UPDATE ON resource_bookings 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_resource_maintenance_updated_at BEFORE UPDATE ON resource_maintenance 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- NOTIFICATION FUNCTION FOR OVERDUE ITEMS
-- ============================================

CREATE OR REPLACE FUNCTION check_overdue_items()
RETURNS void AS $$
DECLARE
    overdue_loan RECORD;
BEGIN
    FOR overdue_loan IN 
        SELECT l.id, l.patron_id, l.due_date, p.notification_preference, p.email, p.phone
        FROM loans l
        JOIN library_patrons p ON l.patron_id = p.id
        WHERE l.status = 'active'
        AND l.due_date < NOW()
        AND (l.overdue_notice_sent_at IS NULL OR l.overdue_notice_sent_at < NOW() - INTERVAL '1 day')
    LOOP
        -- Update loan
        UPDATE loans 
        SET overdue_notice_sent_at = NOW(),
            overdue_notice_count = overdue_notice_count + 1,
            status = 'overdue'
        WHERE id = overdue_loan.id;
        
        -- Notification would be sent via application layer
        -- This function just updates the tracking fields
    END LOOP;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- CONFLICT DETECTION FUNCTION
-- ============================================

CREATE OR REPLACE FUNCTION check_booking_conflict()
RETURNS TRIGGER AS $$
DECLARE
    conflict_count INTEGER;
BEGIN
    -- Check for overlapping bookings
    SELECT COUNT(*) INTO conflict_count
    FROM resource_bookings
    WHERE resource_id = NEW.resource_id
    AND id != NEW.id
    AND status IN ('pending', 'approved', 'confirmed', 'in_progress')
    AND (
        (NEW.start_time, NEW.end_time) OVERLAPS (start_time, end_time)
    );
    
    IF conflict_count > 0 THEN
        NEW.has_conflicts := TRUE;
        NEW.conflict_details := 'Time slot conflicts with existing booking';
    END IF;
    
    -- Check for maintenance
    SELECT COUNT(*) INTO conflict_count
    FROM resource_maintenance
    WHERE resource_id = NEW.resource_id
    AND affects_bookings = TRUE
    AND status IN ('scheduled', 'in_progress')
    AND (
        (NEW.start_time, NEW.end_time) OVERLAPS (scheduled_start, scheduled_end)
    );
    
    IF conflict_count > 0 THEN
        NEW.has_conflicts := TRUE;
        NEW.conflict_details := COALESCE(NEW.conflict_details || '; ', '') || 'Time slot conflicts with scheduled maintenance';
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER check_booking_conflict_trigger
    BEFORE INSERT OR UPDATE ON resource_bookings
    FOR EACH ROW
    EXECUTE FUNCTION check_booking_conflict();
