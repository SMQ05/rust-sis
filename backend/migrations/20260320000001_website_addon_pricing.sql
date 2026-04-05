-- Website Addon Pricing Migration
-- Migration: 20260320000001_website_addon_pricing.sql

-- Check if saas_addons table exists and add website addons
-- Note: If saas_addons table doesn't exist, this will fail but that's okay for new installations

-- First check if we're adding to an existing system
DO $$
BEGIN
    -- Try to add the addons if table exists
    IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'saas_addons') THEN
        -- Add website addon
        INSERT INTO saas_addons (id, name, slug, description, monthly_price_pkr, yearly_price_pkr, monthly_price_usd, yearly_price_usd, is_active) 
        VALUES 
        (gen_random_uuid(), 'School Website', 'school_website', 'Public website with admission portal', 2000, 20000, 10, 100, true),
        (gen_random_uuid(), 'Custom Domain', 'custom_domain', 'Use your own domain (abcschool.com)', 500, 5000, 5, 50, true)
        ON CONFLICT (slug) DO NOTHING;
    END IF;
END $$;

-- If saas_addons doesn't exist, create it and add the website addons
CREATE TABLE IF NOT EXISTS saas_addons (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(50) NOT NULL UNIQUE,
    description TEXT,
    monthly_price_pkr DECIMAL(10,2),
    yearly_price_pkr DECIMAL(10,2),
    monthly_price_usd DECIMAL(10,2),
    yearly_price_usd DECIMAL(10,2),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Add the website addons if they don't exist
INSERT INTO saas_addons (id, name, slug, description, monthly_price_pkr, yearly_price_pkr, monthly_price_usd, yearly_price_usd, is_active) 
VALUES 
(gen_random_uuid(), 'School Website', 'school_website', 'Public website with admission portal', 2000, 20000, 10, 100, true),
(gen_random_uuid(), 'Custom Domain', 'custom_domain', 'Use your own domain (abcschool.com)', 500, 5000, 5, 50, true)
ON CONFLICT (slug) DO NOTHING;
