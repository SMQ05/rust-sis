-- Migration: Library Management System
-- Tables: book_categories, books, book_issuances, book_reservations, library_fines, library_settings
-- Description: Comprehensive library management module with book cataloging, circulation, reservations, and fine management

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- 1. BOOK CATEGORIES
-- ============================================================
CREATE TABLE IF NOT EXISTS book_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- Category details
    name VARCHAR(100) NOT NULL,
    description TEXT,
    
    -- Display order for sorting
    display_order INTEGER DEFAULT 0,
    
    -- Status
    is_active BOOLEAN DEFAULT true,
    
    -- Soft delete
    deleted_at TIMESTAMPTZ,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, name)
);

COMMENT ON TABLE book_categories IS 'Categories for organizing books in the library (e.g., Fiction, Science, Reference)';
COMMENT ON COLUMN book_categories.school_id IS 'Reference to the school/tenant';
COMMENT ON COLUMN book_categories.name IS 'Category name';
COMMENT ON COLUMN book_categories.description IS 'Optional description of the category';
COMMENT ON COLUMN book_categories.display_order IS 'Order for displaying categories';
COMMENT ON COLUMN book_categories.is_active IS 'Whether the category is active';
COMMENT ON COLUMN book_categories.deleted_at IS 'Soft delete timestamp';

-- ============================================================
-- 2. BOOKS
-- ============================================================
CREATE TABLE IF NOT EXISTS books (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    category_id UUID REFERENCES book_categories(id) ON DELETE SET NULL,
    
    -- Book identification
    isbn VARCHAR(20) UNIQUE,
    title VARCHAR(300) NOT NULL,
    author VARCHAR(200) NOT NULL,
    publisher VARCHAR(200),
    
    -- Publication details
    publication_year INTEGER CHECK (publication_year > 1000 AND publication_year <= EXTRACT(YEAR FROM CURRENT_DATE) + 1),
    edition VARCHAR(50),
    
    -- Inventory details
    quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity >= 0),
    available_quantity INTEGER NOT NULL DEFAULT 1 CHECK (available_quantity >= 0 AND available_quantity <= quantity),
    
    -- Pricing
    price DECIMAL(10,2) CHECK (price >= 0),
    
    -- Physical location
    location VARCHAR(100), -- Shelf/Rack location
    
    -- Description and media
    description TEXT,
    cover_image VARCHAR(500), -- URL to cover image
    
    -- Status
    status VARCHAR(20) DEFAULT 'available' CHECK (status IN ('available', 'checked_out', 'reserved', 'lost', 'damaged', 'under_repair')),
    
    -- Soft delete
    deleted_at TIMESTAMPTZ,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Constraint: available quantity cannot exceed total quantity
    CONSTRAINT chk_available_quantity CHECK (available_quantity <= quantity)
);

COMMENT ON TABLE books IS 'Library book catalog with inventory tracking';
COMMENT ON COLUMN books.school_id IS 'Reference to the school/tenant';
COMMENT ON COLUMN books.category_id IS 'Reference to book category';
COMMENT ON COLUMN books.isbn IS 'International Standard Book Number (unique identifier)';
COMMENT ON COLUMN books.title IS 'Book title';
COMMENT ON COLUMN books.author IS 'Book author(s)';
COMMENT ON COLUMN books.publisher IS 'Publishing house';
COMMENT ON COLUMN books.publication_year IS 'Year of publication';
COMMENT ON COLUMN books.edition IS 'Edition information';
COMMENT ON COLUMN books.quantity IS 'Total number of copies';
COMMENT ON COLUMN books.available_quantity IS 'Number of copies currently available for checkout';
COMMENT ON COLUMN books.price IS 'Purchase price of the book';
COMMENT ON COLUMN books.location IS 'Physical location in library (shelf/rack)';
COMMENT ON COLUMN books.description IS 'Book synopsis or notes';
COMMENT ON COLUMN books.cover_image IS 'URL to book cover image';
COMMENT ON COLUMN books.status IS 'Current availability status of the book';
COMMENT ON COLUMN books.deleted_at IS 'Soft delete timestamp';

-- ============================================================
-- 3. BOOK ISSUANCES (Circulation)
-- ============================================================
CREATE TABLE IF NOT EXISTS book_issuances (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    book_id UUID NOT NULL REFERENCES books(id) ON DELETE CASCADE,
    
    -- Polymorphic borrower reference (student OR staff)
    student_id UUID REFERENCES students(id) ON DELETE CASCADE,
    staff_id UUID REFERENCES staff(id) ON DELETE CASCADE,
    borrower_type VARCHAR(10) NOT NULL CHECK (borrower_type IN ('student', 'staff')),
    
    -- Issuance dates
    issued_date DATE NOT NULL DEFAULT CURRENT_DATE,
    due_date DATE NOT NULL,
    return_date DATE,
    
    -- Status of the issuance
    status VARCHAR(20) DEFAULT 'issued' CHECK (status IN ('issued', 'returned', 'overdue', 'lost', 'damaged')),
    
    -- Fine information
    fine_amount DECIMAL(10,2) DEFAULT 0.00 CHECK (fine_amount >= 0),
    fine_paid BOOLEAN DEFAULT false,
    
    -- Staff involved
    issued_by UUID REFERENCES staff(id) ON DELETE SET NULL,
    received_by UUID REFERENCES staff(id) ON DELETE SET NULL,
    
    -- Remarks and condition
    remarks TEXT,
    condition_on_issue VARCHAR(20) DEFAULT 'good' CHECK (condition_on_issue IN ('excellent', 'good', 'fair', 'poor')),
    condition_on_return VARCHAR(20) CHECK (condition_on_return IN ('excellent', 'good', 'fair', 'poor', 'damaged', 'lost')),
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Constraint: exactly one of student_id or staff_id must be set based on borrower_type
    CONSTRAINT chk_borrower_reference CHECK (
        (borrower_type = 'student' AND student_id IS NOT NULL AND staff_id IS NULL) OR
        (borrower_type = 'staff' AND staff_id IS NOT NULL AND student_id IS NULL)
    ),
    
    -- Constraint: return date must be on or after issue date
    CONSTRAINT chk_return_date CHECK (return_date IS NULL OR return_date >= issued_date),
    
    -- Constraint: due date must be after issue date
    CONSTRAINT chk_due_date CHECK (due_date > issued_date)
);

COMMENT ON TABLE book_issuances IS 'Book circulation records - tracks who has borrowed which books';
COMMENT ON COLUMN book_issuances.school_id IS 'Reference to the school/tenant';
COMMENT ON COLUMN book_issuances.book_id IS 'Reference to the borrowed book';
COMMENT ON COLUMN book_issuances.student_id IS 'Reference to student borrower (if borrower is a student)';
COMMENT ON COLUMN book_issuances.staff_id IS 'Reference to staff borrower (if borrower is staff)';
COMMENT ON COLUMN book_issuances.borrower_type IS 'Type of borrower: student or staff';
COMMENT ON COLUMN book_issuances.issued_date IS 'Date when the book was issued';
COMMENT ON COLUMN book_issuances.due_date IS 'Date by which the book must be returned';
COMMENT ON COLUMN book_issuances.return_date IS 'Actual return date (NULL if not yet returned)';
COMMENT ON COLUMN book_issuances.status IS 'Current status of the issuance';
COMMENT ON COLUMN book_issuances.fine_amount IS 'Calculated fine for late return/damage';
COMMENT ON COLUMN book_issuances.fine_paid IS 'Whether the fine has been paid';
COMMENT ON COLUMN book_issuances.issued_by IS 'Staff member who issued the book';
COMMENT ON COLUMN book_issuances.received_by IS 'Staff member who received the returned book';
COMMENT ON COLUMN book_issuances.remarks IS 'Additional notes about this issuance';
COMMENT ON COLUMN book_issuances.condition_on_issue IS 'Book condition when issued';
COMMENT ON COLUMN book_issuances.condition_on_return IS 'Book condition when returned';

-- ============================================================
-- 4. BOOK RESERVATIONS
-- ============================================================
CREATE TABLE IF NOT EXISTS book_reservations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    book_id UUID NOT NULL REFERENCES books(id) ON DELETE CASCADE,
    
    -- Polymorphic reserver reference (student OR staff)
    student_id UUID REFERENCES students(id) ON DELETE CASCADE,
    staff_id UUID REFERENCES staff(id) ON DELETE CASCADE,
    reserver_type VARCHAR(10) NOT NULL CHECK (reserver_type IN ('student', 'staff')),
    
    -- Reservation dates
    reservation_date DATE NOT NULL DEFAULT CURRENT_DATE,
    expiry_date DATE NOT NULL,
    fulfillment_date DATE,
    
    -- Status
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'fulfilled', 'cancelled', 'expired')),
    
    -- Cancellation reason
    cancellation_reason TEXT,
    
    -- Notification tracking
    notification_sent BOOLEAN DEFAULT false,
    notification_sent_at TIMESTAMPTZ,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Constraint: exactly one of student_id or staff_id must be set based on reserver_type
    CONSTRAINT chk_reserver_reference CHECK (
        (reserver_type = 'student' AND student_id IS NOT NULL AND staff_id IS NULL) OR
        (reserver_type = 'staff' AND staff_id IS NOT NULL AND student_id IS NULL)
    ),
    
    -- Constraint: expiry date must be after reservation date
    CONSTRAINT chk_reservation_expiry CHECK (expiry_date > reservation_date),
    
    -- Constraint: fulfillment date must be on or after reservation date
    CONSTRAINT chk_fulfillment_date CHECK (fulfillment_date IS NULL OR fulfillment_date >= reservation_date)
);

COMMENT ON TABLE book_reservations IS 'Book reservations - allows students/staff to reserve books that are currently checked out';
COMMENT ON COLUMN book_reservations.school_id IS 'Reference to the school/tenant';
COMMENT ON COLUMN book_reservations.book_id IS 'Reference to the reserved book';
COMMENT ON COLUMN book_reservations.student_id IS 'Reference to student reserver (if reserver is a student)';
COMMENT ON COLUMN book_reservations.staff_id IS 'Reference to staff reserver (if reserver is staff)';
COMMENT ON COLUMN book_reservations.reserver_type IS 'Type of reserver: student or staff';
COMMENT ON COLUMN book_reservations.reservation_date IS 'Date when the reservation was made';
COMMENT ON COLUMN book_reservations.expiry_date IS 'Date when the reservation expires if not fulfilled';
COMMENT ON COLUMN book_reservations.fulfillment_date IS 'Date when the reservation was fulfilled';
COMMENT ON COLUMN book_reservations.status IS 'Current status of the reservation';
COMMENT ON COLUMN book_reservations.cancellation_reason IS 'Reason for cancellation (if cancelled)';
COMMENT ON COLUMN book_reservations.notification_sent IS 'Whether availability notification was sent';
COMMENT ON COLUMN book_reservations.notification_sent_at IS 'When the notification was sent';

-- ============================================================
-- 5. LIBRARY FINES
-- ============================================================
CREATE TABLE IF NOT EXISTS library_fines (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    issuance_id UUID NOT NULL REFERENCES book_issuances(id) ON DELETE CASCADE,
    
    -- Fine details
    amount DECIMAL(10,2) NOT NULL CHECK (amount >= 0),
    paid_amount DECIMAL(10,2) DEFAULT 0.00 CHECK (paid_amount >= 0 AND paid_amount <= amount),
    
    -- Due and payment dates
    due_date DATE,
    payment_date DATE,
    
    -- Payment status
    payment_status VARCHAR(20) DEFAULT 'pending' CHECK (payment_status IN ('pending', 'partial', 'paid', 'waived')),
    
    -- Payment method
    payment_method VARCHAR(20) CHECK (payment_method IN ('cash', 'card', 'bank_transfer', 'online', 'wallet', 'other')),
    transaction_id VARCHAR(100),
    
    -- Fine reason
    fine_reason VARCHAR(50) DEFAULT 'overdue' CHECK (fine_reason IN ('overdue', 'damage', 'lost', 'other')),
    
    -- Remarks
    remarks TEXT,
    
    -- Waived information
    waived_by UUID REFERENCES staff(id) ON DELETE SET NULL,
    waived_at TIMESTAMPTZ,
    waive_reason TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Constraint: payment date must be on or after issuance fine creation
    CONSTRAINT chk_payment_date CHECK (payment_date IS NULL OR payment_date >= created_at::DATE)
);

COMMENT ON TABLE library_fines IS 'Library fine records - tracks fines for overdue, damaged, or lost books';
COMMENT ON COLUMN library_fines.school_id IS 'Reference to the school/tenant';
COMMENT ON COLUMN library_fines.issuance_id IS 'Reference to the book issuance that generated this fine';
COMMENT ON COLUMN library_fines.amount IS 'Total fine amount';
COMMENT ON COLUMN library_fines.paid_amount IS 'Amount that has been paid';
COMMENT ON COLUMN library_fines.due_date IS 'Date by which the fine must be paid';
COMMENT ON COLUMN library_fines.payment_date IS 'Date when the fine was paid';
COMMENT ON COLUMN library_fines.payment_status IS 'Current payment status';
COMMENT ON COLUMN library_fines.payment_method IS 'Method used for payment';
COMMENT ON COLUMN library_fines.transaction_id IS 'Transaction reference for online payments';
COMMENT ON COLUMN library_fines.fine_reason IS 'Reason for the fine (overdue, damage, lost)';
COMMENT ON COLUMN library_fines.remarks IS 'Additional notes';
COMMENT ON COLUMN library_fines.waived_by IS 'Staff member who waived the fine';
COMMENT ON COLUMN library_fines.waived_at IS 'When the fine was waived';
COMMENT ON COLUMN library_fines.waive_reason IS 'Reason for waiving the fine';

-- ============================================================
-- 6. LIBRARY SETTINGS
-- ============================================================
CREATE TABLE IF NOT EXISTS library_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- Borrowing limits
    max_books_student INTEGER NOT NULL DEFAULT 3 CHECK (max_books_student > 0),
    max_books_staff INTEGER NOT NULL DEFAULT 5 CHECK (max_books_staff > 0),
    
    -- Loan periods (in days)
    max_days_student INTEGER NOT NULL DEFAULT 14 CHECK (max_days_student > 0),
    max_days_staff INTEGER NOT NULL DEFAULT 30 CHECK (max_days_staff > 0),
    
    -- Fine settings
    fine_per_day DECIMAL(6,2) NOT NULL DEFAULT 5.00 CHECK (fine_per_day >= 0),
    max_fine_limit DECIMAL(10,2) DEFAULT 500.00 CHECK (max_fine_limit >= 0),
    fine_for_damage DECIMAL(10,2) DEFAULT 0.00 CHECK (fine_for_damage >= 0),
    fine_for_lost DECIMAL(10,2) DEFAULT 0.00 CHECK (fine_for_lost >= 0),
    
    -- Reservation settings
    max_reservation_days INTEGER DEFAULT 7 CHECK (max_reservation_days > 0),
    max_reservations_per_person INTEGER DEFAULT 3 CHECK (max_reservations_per_person > 0),
    
    -- Operating hours (optional)
    opening_time TIME,
    closing_time TIME,
    
    -- Notification settings
    due_date_reminder_days INTEGER DEFAULT 2 CHECK (due_date_reminder_days >= 0),
    enable_reminders BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id)
);

COMMENT ON TABLE library_settings IS 'Library configuration settings per school';
COMMENT ON COLUMN library_settings.school_id IS 'Reference to the school/tenant';
COMMENT ON COLUMN library_settings.max_books_student IS 'Maximum books a student can borrow at once';
COMMENT ON COLUMN library_settings.max_books_staff IS 'Maximum books a staff member can borrow at once';
COMMENT ON COLUMN library_settings.max_days_student IS 'Loan period for students (in days)';
COMMENT ON COLUMN library_settings.max_days_staff IS 'Loan period for staff (in days)';
COMMENT ON COLUMN library_settings.fine_per_day IS 'Fine amount per day for overdue books';
COMMENT ON COLUMN library_settings.max_fine_limit IS 'Maximum fine that can be charged per book';
COMMENT ON COLUMN library_settings.fine_for_damage IS 'Standard fine for damaged books';
COMMENT ON COLUMN library_settings.fine_for_lost IS 'Fine for lost books (0 = book price)';
COMMENT ON COLUMN library_settings.max_reservation_days IS 'How long a reservation is held before expiring';
COMMENT ON COLUMN library_settings.max_reservations_per_person IS 'Maximum reservations per person';
COMMENT ON COLUMN library_settings.opening_time IS 'Library opening time';
COMMENT ON COLUMN library_settings.closing_time IS 'Library closing time';
COMMENT ON COLUMN library_settings.due_date_reminder_days IS 'Days before due date to send reminder';
COMMENT ON COLUMN library_settings.enable_reminders IS 'Whether to send due date reminders';

-- ============================================================
-- INDEXES
-- ============================================================

-- Book Categories indexes
CREATE INDEX idx_book_categories_school ON book_categories(school_id);
CREATE INDEX idx_book_categories_active ON book_categories(is_active) WHERE deleted_at IS NULL;
CREATE INDEX idx_book_categories_deleted_at ON book_categories(deleted_at) WHERE deleted_at IS NOT NULL;

-- Books indexes
CREATE INDEX idx_books_school ON books(school_id);
CREATE INDEX idx_books_category ON books(category_id);
CREATE INDEX idx_books_isbn ON books(isbn) WHERE isbn IS NOT NULL;
CREATE INDEX idx_books_title ON books(title);
CREATE INDEX idx_books_author ON books(author);
CREATE INDEX idx_books_status ON books(status);
CREATE INDEX idx_books_available ON books(school_id, status) WHERE status = 'available' AND deleted_at IS NULL;
CREATE INDEX idx_books_deleted_at ON books(deleted_at) WHERE deleted_at IS NOT NULL;

-- Book Issuances indexes
CREATE INDEX idx_book_issuances_school ON book_issuances(school_id);
CREATE INDEX idx_book_issuances_book ON book_issuances(book_id);
CREATE INDEX idx_book_issuances_student ON book_issuances(student_id) WHERE student_id IS NOT NULL;
CREATE INDEX idx_book_issuances_staff ON book_issuances(staff_id) WHERE staff_id IS NOT NULL;
CREATE INDEX idx_book_issuances_status ON book_issuances(status);
CREATE INDEX idx_book_issuances_due_date ON book_issuances(due_date);
-- Note: Partial indexes with CURRENT_DATE are not IMMUTABLE
-- Using a simpler index without the date comparison
CREATE INDEX idx_book_issuances_overdue ON book_issuances(school_id, status, due_date) 
    WHERE status = 'issued';
-- Note: Partial indexes with IN clauses require IMMUTABLE functions
-- Using separate indexes for each status instead
CREATE INDEX idx_book_issuances_issued ON book_issuances(school_id, book_id) WHERE status = 'issued';
CREATE INDEX idx_book_issuances_overdue_status ON book_issuances(school_id, book_id) WHERE status = 'overdue';

-- Book Reservations indexes
CREATE INDEX idx_book_reservations_school ON book_reservations(school_id);
CREATE INDEX idx_book_reservations_book ON book_reservations(book_id);
CREATE INDEX idx_book_reservations_student ON book_reservations(student_id) WHERE student_id IS NOT NULL;
CREATE INDEX idx_book_reservations_staff ON book_reservations(staff_id) WHERE staff_id IS NOT NULL;
CREATE INDEX idx_book_reservations_status ON book_reservations(status);
CREATE INDEX idx_book_reservations_expiry ON book_reservations(expiry_date) WHERE status = 'pending';
CREATE INDEX idx_book_reservations_pending ON book_reservations(book_id, status) WHERE status = 'pending';

-- Library Fines indexes
CREATE INDEX idx_library_fines_school ON library_fines(school_id);
CREATE INDEX idx_library_fines_issuance ON library_fines(issuance_id);
CREATE INDEX idx_library_fines_status ON library_fines(payment_status);
-- Note: Partial indexes with IN clauses require IMMUTABLE functions
-- Using separate indexes for each status instead
CREATE INDEX idx_library_fines_due_date_pending ON library_fines(due_date) WHERE payment_status = 'pending';
CREATE INDEX idx_library_fines_due_date_partial ON library_fines(due_date) WHERE payment_status = 'partial';
-- Note: Partial indexes with IN clauses require IMMUTABLE functions
-- Using separate indexes for each status instead
CREATE INDEX idx_library_fines_pending ON library_fines(school_id) WHERE payment_status = 'pending';
CREATE INDEX idx_library_fines_partial ON library_fines(school_id) WHERE payment_status = 'partial';

-- ============================================================
-- TRIGGERS FOR UPDATED_AT
-- ============================================================

CREATE TRIGGER update_book_categories_updated_at BEFORE UPDATE ON book_categories
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_books_updated_at BEFORE UPDATE ON books
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_book_issuances_updated_at BEFORE UPDATE ON book_issuances
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_book_reservations_updated_at BEFORE UPDATE ON book_reservations
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_library_fines_updated_at BEFORE UPDATE ON library_fines
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_library_settings_updated_at BEFORE UPDATE ON library_settings
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================
-- DEFAULT DATA
-- ============================================================

-- Insert default library settings for existing schools
INSERT INTO library_settings (
    school_id, 
    max_books_student, 
    max_books_staff, 
    max_days_student, 
    max_days_staff, 
    fine_per_day,
    max_fine_limit,
    due_date_reminder_days
)
SELECT 
    id,
    3,      -- max_books_student
    5,      -- max_books_staff
    14,     -- max_days_student
    30,     -- max_days_staff
    5.00,   -- fine_per_day
    500.00, -- max_fine_limit
    2       -- due_date_reminder_days
FROM saas_schools
ON CONFLICT (school_id) DO NOTHING;

-- Insert default book categories for demo school
INSERT INTO book_categories (school_id, name, description, display_order, is_active)
SELECT 
    s.id,
    cat.name,
    cat.description,
    cat.display_order,
    true
FROM saas_schools s
CROSS JOIN (VALUES 
    ('Fiction', 'Fictional literature including novels, short stories, and poetry', 1),
    ('Science', 'Science books covering Physics, Chemistry, Biology, and General Science', 2),
    ('Mathematics', 'Mathematics textbooks and reference materials', 3),
    ('History', 'History and social studies books', 4),
    ('Geography', 'Geography books, atlases, and maps', 5),
    ('Computer Science', 'Computer science, programming, and IT books', 6),
    ('Reference', 'Reference materials including encyclopedias and dictionaries', 7),
    ('Magazines', 'Periodicals and magazines', 8),
    ('Newspapers', 'Newspaper archives', 9),
    ('Biography', 'Biographies and autobiographies', 10)
) AS cat(name, description, display_order)
WHERE s.subdomain = 'demo'
ON CONFLICT (school_id, name) DO NOTHING;

-- Insert sample books for demo school
INSERT INTO books (
    school_id, 
    category_id,
    isbn, 
    title, 
    author, 
    publisher, 
    publication_year, 
    edition,
    quantity,
    available_quantity,
    price,
    location,
    description,
    status
)
SELECT 
    s.id,
    (SELECT id FROM book_categories WHERE school_id = s.id AND name = 'Fiction' LIMIT 1),
    '978-0-123456-78-9',
    'The Great Adventure',
    'John Smith',
    'Acme Publishing',
    2020,
    'First Edition',
    5,
    4,
    25.99,
    'Shelf A-1, Row 3',
    'An exciting adventure novel for young readers',
    'available'
FROM saas_schools s
WHERE s.subdomain = 'demo'
ON CONFLICT (isbn) DO NOTHING;
