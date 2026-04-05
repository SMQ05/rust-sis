-- Demo Data Seeding Migration
-- Creates initial admin user, demo school, and sample data

-- ============================================
-- Create Demo School
-- ============================================
DO $$
DECLARE
    v_school_id UUID;
    v_admin_user_id UUID;
    v_academic_year_id UUID;
    v_class_id UUID;
    v_section_id UUID;
    v_subject_id UUID;
    v_staff_id UUID;
    v_student_id UUID;
    v_parent_id UUID;
BEGIN
    -- Check if demo data already exists
    IF EXISTS (SELECT 1 FROM saas_schools WHERE subdomain = 'demo') THEN
        RETURN;
    END IF;

    -- Create Demo School
    INSERT INTO saas_schools (
        id, name, subdomain, address, city, state, country, 
        phone, email, website, timezone, currency,
        subscription_status, is_active, created_at, updated_at
    ) VALUES (
        gen_random_uuid(),
        'Demo School',
        'demo',
        '123 Education Street',
        'Lahore',
        'Punjab',
        'Pakistan',
        '+92-300-1234567',
        'admin@demoschool.edu.pk',
        'https://demoschool.edu.pk',
        'Asia/Karachi',
        'PKR',
        'active',
        true,
        NOW(),
        NOW()
    ) RETURNING id INTO v_school_id;

    -- Create Admin User
    INSERT INTO users (
        id, email, password_hash, first_name, last_name, 
        role, is_active, email_verified, created_at, updated_at
    ) VALUES (
        gen_random_uuid(),
        'admin@sis.local',
        '$2b$12$YourHashedPasswordHere', -- Placeholder, should be properly hashed
        'System',
        'Administrator',
        'super_admin',
        true,
        true,
        NOW(),
        NOW()
    ) RETURNING id INTO v_admin_user_id;

    -- Create Academic Year
    INSERT INTO academic_years (
        id, school_id, name, start_date, end_date, 
        is_current, created_at, updated_at
    ) VALUES (
        gen_random_uuid(),
        v_school_id,
        '2025-2026',
        '2025-04-01',
        '2026-03-31',
        true,
        NOW(),
        NOW()
    ) RETURNING id INTO v_academic_year_id;

    -- Create Class (Grade 1)
    INSERT INTO classes (
        id, school_id, name, code, level, is_active, created_at, updated_at
    ) VALUES (
        gen_random_uuid(),
        v_school_id,
        'Grade 1',
        'G1',
        1,
        true,
        NOW(),
        NOW()
    ) RETURNING id INTO v_class_id;

    -- Create Section
    INSERT INTO sections (
        id, school_id, class_id, name, capacity, is_active, created_at, updated_at
    ) VALUES (
        gen_random_uuid(),
        v_school_id,
        v_class_id,
        'A',
        30,
        true,
        NOW(),
        NOW()
    ) RETURNING id INTO v_section_id;

    -- Create Subject (Mathematics)
    INSERT INTO subjects (
        id, school_id, name, code, type, credit_hours, is_active, created_at, updated_at
    ) VALUES (
        gen_random_uuid(),
        v_school_id,
        'Mathematics',
        'MATH101',
        'theory',
        3.0,
        true,
        NOW(),
        NOW()
    ) RETURNING id INTO v_subject_id;

    -- Create Staff (Teacher)
    INSERT INTO staff (
        id, user_id, school_id, employee_id, first_name, last_name,
        email, phone, designation, department, join_date,
        employment_type, status, created_at, updated_at
    ) VALUES (
        gen_random_uuid(),
        NULL,
        v_school_id,
        'EMP001',
        'John',
        'Smith',
        'john.smith@demoschool.edu.pk',
        '+92-300-1111111',
        'Teacher',
        'Mathematics',
        '2024-01-15',
        'full_time',
        'active',
        NOW(),
        NOW()
    ) RETURNING id INTO v_staff_id;

    -- Create Student
    INSERT INTO students (
        id, school_id, admission_number, roll_number,
        first_name, last_name, full_name, date_of_birth, gender,
        class_id, section_id, academic_year_id,
        email, phone, address, city,
        admission_date, status, created_at, updated_at
    ) VALUES (
        gen_random_uuid(),
        v_school_id,
        'ADM001',
        'R001',
        'Ali',
        'Khan',
        'Ali Khan',
        '2015-05-15',
        'male',
        v_class_id,
        v_section_id,
        v_academic_year_id,
        'ali.khan@student.demoschool.edu.pk',
        NULL,
        '123 Student Street',
        'Lahore',
        '2025-04-01',
        'active',
        NOW(),
        NOW()
    ) RETURNING id INTO v_student_id;

    -- Create Parent
    INSERT INTO parents (
        id, user_id, school_id, first_name, last_name,
        email, phone, address, city, occupation,
        is_primary_contact, created_at, updated_at
    ) VALUES (
        gen_random_uuid(),
        NULL,
        v_school_id,
        'Ahmed',
        'Khan',
        'ahmed.khan@parent.demoschool.edu.pk',
        '+92-300-2222222',
        '123 Parent Street',
        'Lahore',
        'Engineer',
        true,
        NOW(),
        NOW()
    ) RETURNING id INTO v_parent_id;

    -- Link Parent to Student
    INSERT INTO parent_students (
        id, parent_id, student_id, relationship, is_primary, is_emergency_contact,
        can_pickup, created_at, updated_at
    ) VALUES (
        gen_random_uuid(),
        v_parent_id,
        v_student_id,
        'father',
        true,
        true,
        true,
        NOW(),
        NOW()
    );

    -- Create Fee Type
    INSERT INTO fee_types (
        id, school_id, name, code, description, is_active, created_at, updated_at
    ) VALUES (
        gen_random_uuid(),
        v_school_id,
        'Tuition Fee',
        'TUITION',
        'Monthly tuition fee',
        true,
        NOW(),
        NOW()
    );

    -- Create System Settings
    INSERT INTO system_settings (category, key, value, data_type, label, description, is_editable, is_visible)
    VALUES
        ('general', 'school.name', '"Demo School"', 'string', 'School Name', 'Name of the school', true, true),
        ('general', 'school.address', '"123 Education Street, Lahore"', 'string', 'Address', 'School address', true, true),
        ('general', 'school.phone', '"+92-300-1234567"', 'string', 'Phone', 'Contact phone', true, true),
        ('general', 'school.email', '"admin@demoschool.edu.pk"', 'string', 'Email', 'Contact email', true, true),
        ('academic', 'current.year', '"2025-2026"', 'string', 'Current Academic Year', 'Active academic year', true, true),
        ('academic', 'session.start', '"2025-04-01"', 'string', 'Session Start', 'Academic session start date', true, true);

END $$;
