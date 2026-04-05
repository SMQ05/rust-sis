#!/bin/bash
# SIS Database Seeding Script - Phase 11
# Creates initial admin user, demo school, and sample data

set -e

echo "═══════════════════════════════════════════════════════════════"
echo "  SIS Database Seeding - Phase 11"
echo "═══════════════════════════════════════════════════════════════"
echo ""

export PGPASSWORD=sis_local_password

echo "1. Creating demo school..."
psql -h localhost -p 5432 -U sis_user -d sis_db -q << 'SQL'
INSERT INTO saas_schools (
    id, name, subdomain, address, city, state, country, 
    phone, email, timezone, currency,
    subscription_status, is_active, created_at, updated_at
) 
SELECT 
    gen_random_uuid(),
    'Demo School of Excellence',
    'demo',
    '123 Education Boulevard',
    'Lahore',
    'Punjab',
    'Pakistan',
    '+92-42-12345678',
    'admin@demoschool.edu.pk',
    'Asia/Karachi',
    'PKR',
    'active',
    true,
    NOW(),
    NOW()
WHERE NOT EXISTS (SELECT 1 FROM saas_schools WHERE subdomain = 'demo');
SQL

echo "2. Creating admin user..."
psql -h localhost -p 5432 -U sis_user -d sis_db -q << 'SQL'
INSERT INTO users (
    id, email, password_hash, first_name, last_name, full_name,
    role, is_active, email_verified_at, created_at, updated_at
)
SELECT 
    gen_random_uuid(),
    'admin@sis.local',
    '$2b$12$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW',
    'System',
    'Administrator',
    'System Administrator',
    'super_admin',
    true,
    NOW(),
    NOW(),
    NOW()
WHERE NOT EXISTS (SELECT 1 FROM users WHERE email = 'admin@sis.local');
SQL

echo "3. Creating academic year..."
psql -h localhost -p 5432 -U sis_user -d sis_db -q << 'SQL'
WITH school AS (SELECT id FROM saas_schools WHERE subdomain = 'demo' LIMIT 1)
INSERT INTO academic_years (
    id, school_id, title, start_date, end_date, 
    is_current, is_active, created_at, updated_at
)
SELECT 
    gen_random_uuid(),
    school.id,
    'Academic Year 2025-2026',
    '2025-04-01',
    '2026-03-31',
    true,
    true,
    NOW(),
    NOW()
FROM school
WHERE NOT EXISTS (
    SELECT 1 FROM academic_years ay 
    JOIN saas_schools s ON ay.school_id = s.id 
    WHERE s.subdomain = 'demo'
);
SQL

echo "4. Creating sample classes..."
psql -h localhost -p 5432 -U sis_user -d sis_db -q << 'SQL'
WITH school AS (SELECT id FROM saas_schools WHERE subdomain = 'demo' LIMIT 1)
INSERT INTO classes (id, school_id, name, code, level, is_active, created_at, updated_at)
SELECT gen_random_uuid(), school.id, 'Grade 1', 'G1', 1, true, NOW(), NOW() FROM school
WHERE NOT EXISTS (SELECT 1 FROM classes c JOIN saas_schools s ON c.school_id = s.id WHERE s.subdomain = 'demo' AND c.code = 'G1');

WITH school AS (SELECT id FROM saas_schools WHERE subdomain = 'demo' LIMIT 1)
INSERT INTO classes (id, school_id, name, code, level, is_active, created_at, updated_at)
SELECT gen_random_uuid(), school.id, 'Grade 2', 'G2', 2, true, NOW(), NOW() FROM school
WHERE NOT EXISTS (SELECT 1 FROM classes c JOIN saas_schools s ON c.school_id = s.id WHERE s.subdomain = 'demo' AND c.code = 'G2');

WITH school AS (SELECT id FROM saas_schools WHERE subdomain = 'demo' LIMIT 1)
INSERT INTO classes (id, school_id, name, code, level, is_active, created_at, updated_at)
SELECT gen_random_uuid(), school.id, 'Grade 3', 'G3', 3, true, NOW(), NOW() FROM school
WHERE NOT EXISTS (SELECT 1 FROM classes c JOIN saas_schools s ON c.school_id = s.id WHERE s.subdomain = 'demo' AND c.code = 'G3');
SQL

echo "5. Creating sample subjects..."
psql -h localhost -p 5432 -U sis_user -d sis_db -q << 'SQL'
WITH school AS (SELECT id FROM saas_schools WHERE subdomain = 'demo' LIMIT 1)
INSERT INTO subjects (id, school_id, name, code, type, credit_hours, is_active, created_at, updated_at)
SELECT gen_random_uuid(), school.id, 'English', 'ENG', 'theory', 3.0, true, NOW(), NOW() FROM school
WHERE NOT EXISTS (SELECT 1 FROM subjects sub JOIN saas_schools s ON sub.school_id = s.id WHERE s.subdomain = 'demo' AND sub.code = 'ENG');

WITH school AS (SELECT id FROM saas_schools WHERE subdomain = 'demo' LIMIT 1)
INSERT INTO subjects (id, school_id, name, code, type, credit_hours, is_active, created_at, updated_at)
SELECT gen_random_uuid(), school.id, 'Mathematics', 'MATH', 'theory', 3.0, true, NOW(), NOW() FROM school
WHERE NOT EXISTS (SELECT 1 FROM subjects sub JOIN saas_schools s ON sub.school_id = s.id WHERE s.subdomain = 'demo' AND sub.code = 'MATH');

WITH school AS (SELECT id FROM saas_schools WHERE subdomain = 'demo' LIMIT 1)
INSERT INTO subjects (id, school_id, name, code, type, credit_hours, is_active, created_at, updated_at)
SELECT gen_random_uuid(), school.id, 'Science', 'SCI', 'theory', 3.0, true, NOW(), NOW() FROM school
WHERE NOT EXISTS (SELECT 1 FROM subjects sub JOIN saas_schools s ON sub.school_id = s.id WHERE s.subdomain = 'demo' AND sub.code = 'SCI');
SQL

echo "6. Creating system settings..."
psql -h localhost -p 5432 -U sis_user -d sis_db -q << 'SQL'
INSERT INTO system_settings (category, key, value, data_type, label, description, is_editable, is_visible)
VALUES
    ('general', 'app.name', '"SIS - School Management System"', 'string', 'Application Name', 'System name displayed in UI', true, true),
    ('general', 'app.version', '"1.0.0"', 'string', 'Version', 'Current version', false, true),
    ('general', 'school.name', '"Demo School of Excellence"', 'string', 'School Name', 'Name of the school', true, true),
    ('general', 'school.address', '"123 Education Boulevard, Lahore"', 'string', 'Address', 'School address', true, true),
    ('general', 'school.phone', '"+92-42-12345678"', 'string', 'Phone', 'Contact phone', true, true),
    ('general', 'school.email', '"admin@demoschool.edu.pk"', 'string', 'Email', 'Contact email', true, true),
    ('academic', 'current.year', '"2025-2026"', 'string', 'Current Academic Year', 'Active academic year', true, true)
ON CONFLICT (category, key) DO NOTHING;
SQL

echo ""
echo "═══════════════════════════════════════════════════════════════"
echo "  ✅ Database Seeding Complete!"
echo "═══════════════════════════════════════════════════════════════"
echo ""
echo "Default Login Credentials:"
echo "  Email:    admin@sis.local"
echo "  Password: admin123"
echo ""
echo "Demo School: Demo School of Excellence"
echo "Subdomain:   demo"
echo ""

# Verify data
echo "Seeded Data Summary:"
echo "--------------------"
psql -h localhost -p 5432 -U sis_user -d sis_db -c "
SELECT 'Schools' as table_name, COUNT(*) as count FROM saas_schools
UNION ALL
SELECT 'Users', COUNT(*) FROM users
UNION ALL
SELECT 'Academic Years', COUNT(*) FROM academic_years
UNION ALL
SELECT 'Classes', COUNT(*) FROM classes
UNION ALL
SELECT 'Subjects', COUNT(*) FROM subjects
UNION ALL
SELECT 'System Settings', COUNT(*) FROM system_settings;
" 2>/dev/null

