-- SIS Demo Seed Data
-- Run after initial migration: psql $DATABASE_URL < scripts/seed_demo.sql

-- Insert demo tenant
INSERT INTO tenants (id, name, slug, domain, subscription_tier) VALUES
  ('a0000000-0000-0000-0000-000000000001', 'Lahore Grammar School', 'lgs', 'lgs.sis.app', 'professional'),
  ('a0000000-0000-0000-0000-000000000002', 'Beaconhouse School', 'bhs', 'bhs.sis.app', 'enterprise');

-- Insert demo users (password: "Password123!" - generate proper Argon2 hashes in production)
INSERT INTO users (id, tenant_id, email, password_hash, first_name, last_name, role) VALUES
  ('b0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'admin@lgs.edu', '$argon2id$v=19$m=19456,t=2,p=1$placeholder$placeholder', 'Admin', 'User', 'admin'),
  ('b0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 'teacher@lgs.edu', '$argon2id$v=19$m=19456,t=2,p=1$placeholder$placeholder', 'Sarah', 'Khan', 'teacher'),
  ('b0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 'student@lgs.edu', '$argon2id$v=19$m=19456,t=2,p=1$placeholder$placeholder', 'Ali', 'Ahmed', 'student'),
  ('b0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000001', 'parent@lgs.edu', '$argon2id$v=19$m=19456,t=2,p=1$placeholder$placeholder', 'Fatima', 'Ahmed', 'parent'),
  ('b0000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000001', 'registrar@lgs.edu', '$argon2id$v=19$m=19456,t=2,p=1$placeholder$placeholder', 'Registrar', 'Staff', 'registrar'),
  ('b0000000-0000-0000-0000-000000000006', 'a0000000-0000-0000-0000-000000000001', 'bursar@lgs.edu', '$argon2id$v=19$m=19456,t=2,p=1$placeholder$placeholder', 'Bursar', 'Staff', 'bursar'),
  ('b0000000-0000-0000-0000-000000000007', 'a0000000-0000-0000-0000-000000000001', 'nurse@lgs.edu', '$argon2id$v=19$m=19456,t=2,p=1$placeholder$placeholder', 'Nurse', 'Staff', 'nurse'),
  ('b0000000-0000-0000-0000-000000000008', 'a0000000-0000-0000-0000-000000000001', 'librarian@lgs.edu', '$argon2id$v=19$m=19456,t=2,p=1$placeholder$placeholder', 'Librarian', 'Staff', 'librarian');

-- Insert demo students
INSERT INTO students (id, tenant_id, user_id, student_number, first_name, last_name, date_of_birth, gender, grade_level, section) VALUES
  ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000003', 'STU-001', 'Ali', 'Ahmed', '2010-05-15', 'male', '8', 'A'),
  ('c0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', NULL, 'STU-002', 'Ayesha', 'Khan', '2010-08-20', 'female', '8', 'A'),
  ('c0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', NULL, 'STU-003', 'Hassan', 'Malik', '2010-03-10', 'male', '8', 'B'),
  ('c0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000001', NULL, 'STU-004', 'Zainab', 'Raza', '2010-11-25', 'female', '8', 'A'),
  ('c0000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000001', NULL, 'STU-005', 'Omar', 'Siddiqui', '2010-07-02', 'male', '9', 'A');

-- Insert demo courses
INSERT INTO courses (id, tenant_id, code, name, teacher_id, grade_level, subject, credits, max_students, schedule, room) VALUES
  ('d0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'MATH-101', 'Mathematics 101', 'b0000000-0000-0000-0000-000000000002', '8', 'Mathematics', 1.0, 30, 'MWF 8:00-9:00', 'Room 201'),
  ('d0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 'PHY-201', 'Physics Advanced', 'b0000000-0000-0000-0000-000000000002', '8', 'Physics', 1.0, 25, 'TTh 9:30-11:00', 'Lab 3'),
  ('d0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 'ENG-101', 'English Literature', NULL, '8', 'English', 1.0, 30, 'MWF 10:00-11:00', 'Room 105');

-- Insert demo library books
INSERT INTO library_books (id, tenant_id, isbn, title, author, category, copies_total, copies_available, location) VALUES
  ('e0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '978-0-13-468599-1', 'Introduction to Algorithms', 'Thomas H. Cormen', 'Computer Science', 5, 3, 'Shelf A-1'),
  ('e0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', '978-0-06-112008-4', 'To Kill a Mockingbird', 'Harper Lee', 'Literature', 8, 6, 'Shelf B-3'),
  ('e0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', '978-0-321-12521-7', 'Domain-Driven Design', 'Eric Evans', 'Computer Science', 3, 2, 'Shelf A-2');
