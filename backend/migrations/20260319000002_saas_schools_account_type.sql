-- Add account_type column to saas_schools for multi-campus support
ALTER TABLE saas_schools ADD COLUMN IF NOT EXISTS account_type VARCHAR(20) NOT NULL DEFAULT 'single_campus';

-- Create index for account_type lookups
CREATE INDEX IF NOT EXISTS idx_saas_schools_account_type ON saas_schools(account_type);
