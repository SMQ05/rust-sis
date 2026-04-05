# Kynex SIS - Database Schema Design

## SaaS Infrastructure Tables

### 1. saas_plans (Subscription Plans)
```sql
CREATE TABLE saas_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    billing_type VARCHAR(20) NOT NULL CHECK (billing_type IN ('per_student', 'per_school', 'hybrid')),
    base_price DECIMAL(10,2) DEFAULT 0,
    per_student_price DECIMAL(10,2) DEFAULT 0,
    billing_cycle VARCHAR(20) NOT NULL CHECK (billing_cycle IN ('monthly', 'quarterly', 'yearly')),
    max_students INTEGER, -- NULL means unlimited
    max_campuses INTEGER DEFAULT 1,
    max_staff INTEGER,
    features JSONB NOT NULL DEFAULT '{}', -- Feature flags
    modules JSONB NOT NULL DEFAULT '[]', -- Enabled modules
    is_active BOOLEAN DEFAULT true,
    is_featured BOOLEAN DEFAULT false,
    trial_days INTEGER DEFAULT 14,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 2. saas_schools (Schools/Tenants)
```sql
CREATE TABLE saas_schools (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    subdomain VARCHAR(100) UNIQUE NOT NULL,
    name VARCHAR(200) NOT NULL,
    code VARCHAR(50) UNIQUE,
    email VARCHAR(100) NOT NULL,
    phone VARCHAR(20),
    address TEXT,
    city VARCHAR(50),
    state VARCHAR(50),
    country VARCHAR(50),
    postal_code VARCHAR(20),
    website VARCHAR(100),
    logo_url VARCHAR(500),
    favicon_url VARCHAR(500),
    
    -- Subscription Info
    plan_id UUID REFERENCES saas_plans(id),
    subscription_status VARCHAR(20) NOT NULL DEFAULT 'trial' 
        CHECK (subscription_status IN ('trial', 'active', 'expired', 'suspended', 'cancelled')),
    subscription_start_date DATE,
    subscription_end_date DATE,
    trial_ends_at TIMESTAMPTZ,
    
    -- Billing Info
    billing_email VARCHAR(100),
    billing_address TEXT,
    billing_cycle VARCHAR(20),
    next_billing_date DATE,
    
    -- Settings
    timezone VARCHAR(50) DEFAULT 'UTC',
    currency VARCHAR(10) DEFAULT 'USD',
    date_format VARCHAR(20) DEFAULT 'YYYY-MM-DD',
    language VARCHAR(10) DEFAULT 'en',
    
    -- Status
    is_active BOOLEAN DEFAULT true,
    is_verified BOOLEAN DEFAULT false,
    maintenance_mode BOOLEAN DEFAULT false,
    
    -- Metadata
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 3. saas_subscriptions
```sql
CREATE TABLE saas_subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    plan_id UUID NOT NULL REFERENCES saas_plans(id),
    
    -- Subscription Details
    status VARCHAR(20) NOT NULL CHECK (status IN ('active', 'cancelled', 'expired', 'past_due')),
    current_period_start TIMESTAMPTZ NOT NULL,
    current_period_end TIMESTAMPTZ NOT NULL,
    
    -- Pricing
    billing_type VARCHAR(20) NOT NULL,
    base_amount DECIMAL(10,2) NOT NULL,
    per_student_amount DECIMAL(10,2),
    student_count_at_billing INTEGER,
    total_amount DECIMAL(10,2) NOT NULL,
    
    -- Cancellation
    cancelled_at TIMESTAMPTZ,
    cancellation_reason TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 4. saas_invoices
```sql
CREATE TABLE saas_invoices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    subscription_id UUID REFERENCES saas_subscriptions(id),
    
    invoice_number VARCHAR(50) UNIQUE NOT NULL,
    invoice_date DATE NOT NULL,
    due_date DATE NOT NULL,
    
    -- Amounts
    subtotal DECIMAL(10,2) NOT NULL,
    tax_amount DECIMAL(10,2) DEFAULT 0,
    discount_amount DECIMAL(10,2) DEFAULT 0,
    total_amount DECIMAL(10,2) NOT NULL,
    paid_amount DECIMAL(10,2) DEFAULT 0,
    balance_due DECIMAL(10,2) NOT NULL,
    
    -- Status
    status VARCHAR(20) NOT NULL DEFAULT 'pending' 
        CHECK (status IN ('pending', 'paid', 'overdue', 'cancelled', 'refunded')),
    
    -- Metadata
    description TEXT,
    line_items JSONB NOT NULL DEFAULT '[]',
    metadata JSONB DEFAULT '{}',
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 5. saas_payments
```sql
CREATE TABLE saas_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    invoice_id UUID REFERENCES saas_invoices(id),
    
    amount DECIMAL(10,2) NOT NULL,
    currency VARCHAR(10) NOT NULL DEFAULT 'USD',
    payment_method VARCHAR(50) NOT NULL, -- 'stripe', 'paypal', 'bank_transfer', etc.
    
    -- Gateway Info
    gateway_transaction_id VARCHAR(200),
    gateway_response JSONB,
    
    status VARCHAR(20) NOT NULL CHECK (status IN ('pending', 'completed', 'failed', 'refunded')),
    
    paid_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 6. campuses
```sql
CREATE TABLE campuses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    name VARCHAR(200) NOT NULL,
    code VARCHAR(50),
    address TEXT,
    city VARCHAR(50),
    state VARCHAR(50),
    country VARCHAR(50),
    phone VARCHAR(20),
    email VARCHAR(100),
    
    -- Campus Admin
    admin_id UUID, -- References users.id
    
    is_active BOOLEAN DEFAULT true,
    is_main_campus BOOLEAN DEFAULT false,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, code)
);
```

---

## School Management Tables

### 7. academic_years
```sql
CREATE TABLE academic_years (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    campus_id UUID REFERENCES campuses(id) ON DELETE SET NULL,
    
    title VARCHAR(100) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    
    is_current BOOLEAN DEFAULT false,
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 8. classes
```sql
CREATE TABLE classes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    campus_id UUID REFERENCES campuses(id) ON DELETE SET NULL,
    
    name VARCHAR(100) NOT NULL,
    code VARCHAR(20),
    level INTEGER, -- 1, 2, 3, etc.
    
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 9. sections
```sql
CREATE TABLE sections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    class_id UUID NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    
    name VARCHAR(50) NOT NULL, -- A, B, C, etc.
    capacity INTEGER DEFAULT 30,
    
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 10. subjects
```sql
CREATE TABLE subjects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    name VARCHAR(100) NOT NULL,
    code VARCHAR(20),
    type VARCHAR(20) DEFAULT 'theory' CHECK (type IN ('theory', 'practical', 'both')),
    credit_hours DECIMAL(3,1) DEFAULT 1,
    
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 11. class_subjects (Assign subjects to classes)
```sql
CREATE TABLE class_subjects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    class_id UUID NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    subject_id UUID NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    
    teacher_id UUID, -- References users.id
    
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(class_id, subject_id)
);
```

### 12. users (Unified user table for all roles)
```sql
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    email VARCHAR(100) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    
    first_name VARCHAR(50) NOT NULL,
    last_name VARCHAR(50) NOT NULL,
    full_name VARCHAR(100) GENERATED ALWAYS AS (first_name || ' ' || last_name) STORED,
    
    phone VARCHAR(20),
    avatar_url VARCHAR(500),
    
    -- Role
    role VARCHAR(30) NOT NULL CHECK (role IN (
        'super_admin', 'school_admin', 'campus_admin', 
        'teacher', 'student', 'parent', 
        'accountant', 'librarian', 'receptionist', 'hr_manager'
    )),
    
    -- Status
    is_active BOOLEAN DEFAULT true,
    email_verified_at TIMESTAMPTZ,
    last_login_at TIMESTAMPTZ,
    last_login_ip INET,
    
    -- 2FA
    two_factor_enabled BOOLEAN DEFAULT false,
    two_factor_secret VARCHAR(32),
    
    -- Metadata
    preferences JSONB DEFAULT '{}',
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, email)
);
```

### 13. students (Student-specific data)
```sql
CREATE TABLE students (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    campus_id UUID REFERENCES campuses(id) ON DELETE SET NULL,
    
    -- Student ID/Admission Number
    admission_number VARCHAR(50) NOT NULL,
    roll_number VARCHAR(50),
    
    -- Admission Info
    admission_date DATE NOT NULL,
    admission_class_id UUID REFERENCES classes(id),
    
    -- Current Academic Info
    class_id UUID REFERENCES classes(id),
    section_id UUID REFERENCES sections(id),
    academic_year_id UUID REFERENCES academic_years(id),
    
    -- Personal Info
    date_of_birth DATE,
    gender VARCHAR(10) CHECK (gender IN ('male', 'female', 'other')),
    blood_group VARCHAR(5),
    religion VARCHAR(30),
    nationality VARCHAR(50),
    
    -- Address
    address TEXT,
    city VARCHAR(50),
    state VARCHAR(50),
    country VARCHAR(50),
    postal_code VARCHAR(20),
    
    -- Transport
    transport_route_id UUID,
    vehicle_id UUID,
    
    -- Hostel
    dormitory_id UUID,
    room_id UUID,
    
    -- Emergency Contact
    emergency_contact_name VARCHAR(100),
    emergency_contact_phone VARCHAR(20),
    emergency_contact_relation VARCHAR(30),
    
    -- Documents
    documents JSONB DEFAULT '[]',
    
    -- Status
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'transferred', 'graduated', 'dropped')),
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, admission_number)
);
```

### 14. parents (Parent-specific data)
```sql
CREATE TABLE parents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    occupation VARCHAR(100),
    company_name VARCHAR(100),
    annual_income DECIMAL(12,2),
    
    -- Address (if different from student)
    address TEXT,
    city VARCHAR(50),
    state VARCHAR(50),
    country VARCHAR(50),
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 15. student_parents (Link students to parents)
```sql
CREATE TABLE student_parents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    parent_id UUID NOT NULL REFERENCES parents(id) ON DELETE CASCADE,
    
    relation VARCHAR(30) NOT NULL, -- father, mother, guardian
    is_primary_contact BOOLEAN DEFAULT false,
    can_pickup BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(student_id, parent_id)
);
```

### 16. teachers (Teacher-specific data)
```sql
CREATE TABLE teachers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    campus_id UUID REFERENCES campuses(id) ON DELETE SET NULL,
    
    employee_id VARCHAR(50) NOT NULL,
    
    -- Professional Info
    qualification TEXT,
    specialization VARCHAR(100),
    experience_years INTEGER,
    
    -- Joining Info
    joining_date DATE,
    designation_id UUID,
    department_id UUID,
    
    -- Salary
    basic_salary DECIMAL(10,2),
    
    -- Documents
    documents JSONB DEFAULT '[]',
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, employee_id)
);
```

### 17. attendance (Unified attendance table)
```sql
CREATE TABLE attendance (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    campus_id UUID REFERENCES campuses(id) ON DELETE SET NULL,
    
    attendance_date DATE NOT NULL,
    
    -- For student attendance
    student_id UUID REFERENCES students(id) ON DELETE CASCADE,
    class_id UUID REFERENCES classes(id),
    section_id UUID REFERENCES sections(id),
    
    -- For staff attendance
    staff_id UUID REFERENCES users(id) ON DELETE CASCADE,
    
    -- Common fields
    status VARCHAR(20) NOT NULL CHECK (status IN ('present', 'absent', 'late', 'half_day', 'on_leave')),
    note TEXT,
    marked_by UUID REFERENCES users(id),
    
    -- Biometric/Qr data
    check_in_time TIMESTAMPTZ,
    check_out_time TIMESTAMPTZ,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 18. examinations
```sql
CREATE TABLE examinations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    campus_id UUID REFERENCES campuses(id) ON DELETE SET NULL,
    academic_year_id UUID NOT NULL REFERENCES academic_years(id),
    
    name VARCHAR(100) NOT NULL,
    exam_type VARCHAR(30) CHECK (exam_type IN ('mid_term', 'final', 'quiz', 'practical', 'assignment')),
    
    start_date DATE,
    end_date DATE,
    
    publish_result BOOLEAN DEFAULT false,
    result_publish_date TIMESTAMPTZ,
    
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 19. exam_schedules
```sql
CREATE TABLE exam_schedules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    exam_id UUID NOT NULL REFERENCES examinations(id) ON DELETE CASCADE,
    class_id UUID NOT NULL REFERENCES classes(id),
    subject_id UUID NOT NULL REFERENCES subjects(id),
    
    exam_date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    
    room_id UUID,
    max_marks DECIMAL(5,2) NOT NULL DEFAULT 100,
    pass_marks DECIMAL(5,2) NOT NULL DEFAULT 40,
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 20. exam_results
```sql
CREATE TABLE exam_results (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    exam_schedule_id UUID NOT NULL REFERENCES exam_schedules(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    
    marks_obtained DECIMAL(5,2),
    is_absent BOOLEAN DEFAULT false,
    
    -- For practical/theory split
    theory_marks DECIMAL(5,2),
    practical_marks DECIMAL(5,2),
    
    grade VARCHAR(5),
    gpa DECIMAL(3,2),
    
    notes TEXT,
    
    recorded_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(exam_schedule_id, student_id)
);
```

### 21. fee_groups
```sql
CREATE TABLE fee_groups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    name VARCHAR(100) NOT NULL,
    description TEXT,
    
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 22. fee_types
```sql
CREATE TABLE fee_types (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    fee_group_id UUID NOT NULL REFERENCES fee_groups(id) ON DELETE CASCADE,
    
    name VARCHAR(100) NOT NULL,
    description TEXT,
    
    is_recurring BOOLEAN DEFAULT false,
    recurrence_frequency VARCHAR(20), -- monthly, quarterly, yearly
    
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 23. fee_masters
```sql
CREATE TABLE fee_masters (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    academic_year_id UUID NOT NULL REFERENCES academic_years(id),
    
    fee_group_id UUID NOT NULL REFERENCES fee_groups(id),
    fee_type_id UUID NOT NULL REFERENCES fee_types(id),
    
    class_id UUID NOT NULL REFERENCES classes(id),
    
    amount DECIMAL(10,2) NOT NULL,
    due_date DATE,
    
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 24. student_fees
```sql
CREATE TABLE student_fees (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    fee_master_id UUID NOT NULL REFERENCES fee_masters(id),
    
    amount DECIMAL(10,2) NOT NULL,
    discount_amount DECIMAL(10,2) DEFAULT 0,
    fine_amount DECIMAL(10,2) DEFAULT 0,
    payable_amount DECIMAL(10,2) NOT NULL,
    paid_amount DECIMAL(10,2) DEFAULT 0,
    balance DECIMAL(10,2) NOT NULL,
    
    due_date DATE NOT NULL,
    status VARCHAR(20) DEFAULT 'unpaid' CHECK (status IN ('unpaid', 'partial', 'paid', 'waived')),
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 25. fee_payments
```sql
CREATE TABLE fee_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_fee_id UUID NOT NULL REFERENCES student_fees(id),
    student_id UUID NOT NULL REFERENCES students(id),
    
    amount DECIMAL(10,2) NOT NULL,
    payment_method VARCHAR(30) NOT NULL, -- cash, bank_transfer, online, wallet
    
    -- For online payments
    transaction_id VARCHAR(100),
    gateway_response JSONB,
    
    payment_date DATE NOT NULL,
    received_by UUID REFERENCES users(id),
    
    notes TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 26. payroll
```sql
CREATE TABLE payroll (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    staff_id UUID NOT NULL REFERENCES users(id),
    
    payroll_month INTEGER NOT NULL,
    payroll_year INTEGER NOT NULL,
    
    -- Earnings
    basic_salary DECIMAL(10,2) NOT NULL,
    allowances JSONB DEFAULT '[]', -- [{name: "HRA", amount: 5000}, ...]
    total_earnings DECIMAL(10,2) NOT NULL,
    
    -- Deductions
    deductions JSONB DEFAULT '[]', -- [{name: "Tax", amount: 1000}, ...]
    total_deductions DECIMAL(10,2) NOT NULL,
    
    net_salary DECIMAL(10,2) NOT NULL,
    
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'processed', 'paid')),
    paid_at TIMESTAMPTZ,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, staff_id, payroll_month, payroll_year)
);
```

### 27. leaves
```sql
CREATE TABLE leaves (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    user_id UUID NOT NULL REFERENCES users(id),
    leave_type VARCHAR(30) NOT NULL, -- casual, sick, annual, maternity, etc.
    
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    days_count INTEGER NOT NULL,
    
    reason TEXT NOT NULL,
    attachment_url VARCHAR(500),
    
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    approved_by UUID REFERENCES users(id),
    approved_at TIMESTAMPTZ,
    rejection_reason TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 28. notices
```sql
CREATE TABLE notices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    campus_id UUID REFERENCES campuses(id),
    
    title VARCHAR(200) NOT NULL,
    content TEXT NOT NULL,
    
    -- Audience
    for_all BOOLEAN DEFAULT true,
    for_roles JSONB DEFAULT '[]', -- ['student', 'parent', 'teacher']
    for_classes JSONB DEFAULT '[]', -- [class_id1, class_id2]
    
    publish_date DATE NOT NULL,
    expiry_date DATE,
    
    attachment_url VARCHAR(500),
    
    is_pinned BOOLEAN DEFAULT false,
    is_active BOOLEAN DEFAULT true,
    
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 29. events
```sql
CREATE TABLE events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    campus_id UUID REFERENCES campuses(id),
    
    title VARCHAR(200) NOT NULL,
    description TEXT,
    
    event_type VARCHAR(30), -- holiday, exam, meeting, celebration
    
    start_date DATE NOT NULL,
    end_date DATE,
    
    is_holiday BOOLEAN DEFAULT false,
    for_whom VARCHAR(20) DEFAULT 'all' CHECK (for_whom IN ('all', 'students', 'staff')),
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 30. library_books
```sql
CREATE TABLE library_books (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    isbn VARCHAR(20),
    title VARCHAR(200) NOT NULL,
    author VARCHAR(100),
    publisher VARCHAR(100),
    publication_year INTEGER,
    edition VARCHAR(50),
    
    category_id UUID,
    
    quantity INTEGER DEFAULT 1,
    available_quantity INTEGER DEFAULT 1,
    
    rack_number VARCHAR(20),
    price DECIMAL(10,2),
    
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 31. library_book_issues
```sql
CREATE TABLE library_book_issues (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    book_id UUID NOT NULL REFERENCES library_books(id),
    
    issued_to_type VARCHAR(20) NOT NULL CHECK (issued_to_type IN ('student', 'staff')),
    student_id UUID REFERENCES students(id),
    staff_id UUID REFERENCES users(id),
    
    issue_date DATE NOT NULL,
    due_date DATE NOT NULL,
    return_date DATE,
    
    fine_amount DECIMAL(10,2) DEFAULT 0,
    fine_paid BOOLEAN DEFAULT false,
    
    issued_by UUID REFERENCES users(id),
    
    status VARCHAR(20) DEFAULT 'issued' CHECK (status IN ('issued', 'returned', 'lost')),
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 32. homework
```sql
CREATE TABLE homework (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    class_id UUID NOT NULL REFERENCES classes(id),
    section_id UUID REFERENCES sections(id),
    subject_id UUID NOT NULL REFERENCES subjects(id),
    
    title VARCHAR(200) NOT NULL,
    description TEXT,
    
    assigned_by UUID NOT NULL REFERENCES users(id),
    
    assigned_date DATE NOT NULL,
    submission_date DATE NOT NULL,
    
    attachment_url VARCHAR(500),
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 33. homework_submissions
```sql
CREATE TABLE homework_submissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    homework_id UUID NOT NULL REFERENCES homework(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    
    submission_text TEXT,
    attachment_url VARCHAR(500),
    
    submitted_at TIMESTAMPTZ DEFAULT NOW(),
    
    marks DECIMAL(5,2),
    feedback TEXT,
    graded_by UUID REFERENCES users(id),
    graded_at TIMESTAMPTZ,
    
    status VARCHAR(20) DEFAULT 'submitted' CHECK (status IN ('submitted', 'graded', 'late')),
    
    UNIQUE(homework_id, student_id)
);
```

### 34. online_exams
```sql
CREATE TABLE online_exams (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    title VARCHAR(200) NOT NULL,
    class_id UUID NOT NULL REFERENCES classes(id),
    section_id UUID REFERENCES sections(id),
    subject_id UUID NOT NULL REFERENCES subjects(id),
    
    duration_minutes INTEGER NOT NULL, -- Exam duration
    total_marks DECIMAL(5,2) NOT NULL,
    pass_percentage DECIMAL(5,2) DEFAULT 40,
    
    start_time TIMESTAMPTZ NOT NULL,
    end_time TIMESTAMPTZ NOT NULL,
    
    shuffle_questions BOOLEAN DEFAULT false,
    show_result_immediately BOOLEAN DEFAULT true,
    
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 35. online_exam_questions
```sql
CREATE TABLE online_exam_questions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    exam_id UUID NOT NULL REFERENCES online_exams(id) ON DELETE CASCADE,
    
    question_text TEXT NOT NULL,
    question_type VARCHAR(20) NOT NULL CHECK (question_type IN ('mcq', 'true_false', 'fill_blank', 'short_answer')),
    
    options JSONB, -- For MCQ: [{option: "A", text: "Option 1", is_correct: true}, ...]
    correct_answer TEXT, -- For true_false, fill_blank
    marks DECIMAL(5,2) NOT NULL DEFAULT 1,
    
    order_index INTEGER,
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 36. online_exam_attempts
```sql
CREATE TABLE online_exam_attempts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    exam_id UUID NOT NULL REFERENCES online_exams(id),
    student_id UUID NOT NULL REFERENCES students(id),
    
    started_at TIMESTAMPTZ NOT NULL,
    submitted_at TIMESTAMPTZ,
    
    total_marks DECIMAL(5,2),
    obtained_marks DECIMAL(5,2),
    percentage DECIMAL(5,2),
    status VARCHAR(20) DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'completed', 'timeout')),
    
    answers JSONB DEFAULT '{}', -- {question_id: selected_answer, ...}
    
    UNIQUE(exam_id, student_id)
);
```

### 37. transport_routes
```sql
CREATE TABLE transport_routes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    name VARCHAR(100) NOT NULL,
    start_location VARCHAR(100),
    end_location VARCHAR(100),
    
    distance_km DECIMAL(5,2),
    fare DECIMAL(10,2),
    
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 38. transport_vehicles
```sql
CREATE TABLE transport_vehicles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    vehicle_number VARCHAR(50) NOT NULL,
    vehicle_type VARCHAR(30), -- bus, van, etc.
    model VARCHAR(50),
    capacity INTEGER,
    
    driver_id UUID REFERENCES users(id),
    route_id UUID REFERENCES transport_routes(id),
    
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 39. chat_rooms
```sql
CREATE TABLE chat_rooms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    name VARCHAR(100),
    room_type VARCHAR(20) NOT NULL CHECK (room_type IN ('direct', 'group')),
    
    -- For group chats
    created_by UUID REFERENCES users(id),
    avatar_url VARCHAR(500),
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 40. chat_room_members
```sql
CREATE TABLE chat_room_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id UUID NOT NULL REFERENCES chat_rooms(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    
    joined_at TIMESTAMPTZ DEFAULT NOW(),
    last_read_at TIMESTAMPTZ,
    
    is_admin BOOLEAN DEFAULT false,
    
    UNIQUE(room_id, user_id)
);
```

### 41. chat_messages
```sql
CREATE TABLE chat_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id UUID NOT NULL REFERENCES chat_rooms(id) ON DELETE CASCADE,
    sender_id UUID NOT NULL REFERENCES users(id),
    
    message_text TEXT,
    attachment_url VARCHAR(500),
    attachment_type VARCHAR(20), -- image, file, audio
    
    is_deleted BOOLEAN DEFAULT false,
    deleted_at TIMESTAMPTZ,
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 42. activity_logs (Audit trail)
```sql
CREATE TABLE activity_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    user_id UUID REFERENCES users(id),
    action VARCHAR(50) NOT NULL, -- create, update, delete, login, etc.
    entity_type VARCHAR(50) NOT NULL, -- student, fee, exam, etc.
    entity_id UUID,
    
    old_values JSONB,
    new_values JSONB,
    
    ip_address INET,
    user_agent TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 43. settings
```sql
CREATE TABLE settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    setting_key VARCHAR(100) NOT NULL,
    setting_value TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, setting_key)
);
```

---

## Row Level Security (RLS) Policies

### Enable RLS on all tables
```sql
ALTER TABLE saas_schools ENABLE ROW LEVEL SECURITY;
ALTER TABLE campuses ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
-- ... enable on all tables
```

### Example RLS Policy for multi-tenancy
```sql
-- Schools can only see their own data
CREATE POLICY school_isolation ON students
    USING (school_id = current_setting('app.current_school_id')::UUID);

-- Super admin can see all
CREATE POLICY super_admin_all ON students
    USING (current_setting('app.current_role') = 'super_admin');
```

---

## Indexes for Performance

```sql
-- For tenant lookups
CREATE INDEX idx_users_school ON users(school_id);
CREATE INDEX idx_students_school ON students(school_id);

-- For attendance queries
CREATE INDEX idx_attendance_date ON attendance(attendance_date);
CREATE INDEX idx_attendance_student ON attendance(student_id, attendance_date);

-- For fee queries
CREATE INDEX idx_student_fees_status ON student_fees(status);
CREATE INDEX idx_student_fees_student ON student_fees(student_id);

-- For exam results
CREATE INDEX idx_exam_results_student ON exam_results(student_id);
CREATE INDEX idx_exam_results_schedule ON exam_results(exam_schedule_id);

-- For notifications
CREATE INDEX idx_notices_school ON notices(school_id, is_active, publish_date);

-- For chat
CREATE INDEX idx_chat_messages_room ON chat_messages(room_id, created_at);
```
