-- Migration: Fix missing columns in departments and custom_roles tables
-- Applied manually on 2026-03-21 to fix HTTP 500 errors in admin portal

-- Add missing contact columns to departments table
ALTER TABLE departments 
  ADD COLUMN IF NOT EXISTS email VARCHAR(255),
  ADD COLUMN IF NOT EXISTS phone VARCHAR(50);

-- Add missing columns to custom_roles table
-- The backend struct expects name/description/is_protected/is_active
-- but the table was created with role_name/role_description and no status columns
ALTER TABLE custom_roles
  ADD COLUMN IF NOT EXISTS name VARCHAR(100),
  ADD COLUMN IF NOT EXISTS description TEXT,
  ADD COLUMN IF NOT EXISTS is_protected BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true;

-- Migrate existing data from old column names to new ones
UPDATE custom_roles 
  SET name = role_name 
  WHERE name IS NULL AND role_name IS NOT NULL;

UPDATE custom_roles 
  SET description = role_description 
  WHERE description IS NULL AND role_description IS NOT NULL;
