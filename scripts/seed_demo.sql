-- Seed Demo Data for SIS
-- Password for all accounts: Demo123!

-- Create demo tenant
INSERT INTO tenants (id, name, subdomain, subscription_plan_id, is_active)
VALUES ('d2a34458-6750-4da6-9cc0-bbb37a1d80b2', 'Demo School', 'demo', (SELECT id FROM subscription_plans WHERE tier = 'enterprise' LIMIT 1), true)
ON CONFLICT (subdomain) DO UPDATE SET is_active = true;

-- Create demo users (password: Demo123!)
-- bcrypt hash for "Demo123!": $2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi
INSERT INTO users (tenant_id, email, password_hash, role, first_name, last_name, is_active)
VALUES 
    ('d2a34458-6750-4da6-9cc0-bbb37a1d80b2', 'admin@demo.school', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'admin', 'Admin', 'User', true),
    ('d2a34458-6750-4da6-9cc0-bbb37a1d80b2', 'teacher@demo.school', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'teacher', 'John', 'Smith', true),
    ('d2a34458-6750-4da6-9cc0-bbb37a1d80b2', 'parent@demo.school', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'parent', 'Jane', 'Doe', true),
    ('d2a34458-6750-4da6-9cc0-bbb37a1d80b2', 'student@demo.school', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student', 'Alice', 'Johnson', true),
    ('d2a34458-6750-4da6-9cc0-bbb37a1d80b2', 'owner@demo.school', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'institute_owner', 'Michael', 'Brown', true)
ON CONFLICT (email, tenant_id) DO UPDATE SET is_active = true;
