-- School Website and Public Admission Portal System
-- Migration: 20260320000000_school_website.sql

-- Website addon subscription tracking
CREATE TABLE school_website_subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id),
    addon_name VARCHAR(100) NOT NULL DEFAULT 'school_website',
    subscribed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT true,
    payment_amount DECIMAL(12,2),
    payment_currency VARCHAR(3),
    payment_method VARCHAR(50),
    transaction_id VARCHAR(255),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Website pages (home, about, admissions, contact, etc.)
CREATE TABLE school_website_pages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id),
    page_slug VARCHAR(100) NOT NULL, -- 'home', 'about', 'admissions', 'contact', 'gallery', 'events', 'news', 'staff', etc.
    page_title VARCHAR(255) NOT NULL,
    is_published BOOLEAN NOT NULL DEFAULT false,
    published_at TIMESTAMPTZ,
    display_order INTEGER NOT NULL DEFAULT 0,
    meta_title VARCHAR(255),
    meta_description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(school_id, page_slug)
);

-- Page sections (hero, features, testimonials, etc.)
CREATE TABLE school_website_sections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    page_id UUID NOT NULL REFERENCES school_website_pages(id) ON DELETE CASCADE,
    section_type VARCHAR(50) NOT NULL, -- 'hero', 'about', 'features', 'gallery', 'contact_form', 'cta', 'footer', 'stats', 'team', 'testimonials', 'faq'
    section_title VARCHAR(255),
    section_content JSONB NOT NULL DEFAULT '{}', -- {heading, subheading, description, image_url, cta_text, cta_link, items: [...]}
    display_order INTEGER NOT NULL DEFAULT 0,
    is_enabled BOOLEAN NOT NULL DEFAULT true,
    background_color VARCHAR(20),
    text_color VARCHAR(20),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Website media gallery
CREATE TABLE school_website_media (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id),
    file_name VARCHAR(255) NOT NULL,
    file_url TEXT NOT NULL,
    file_type VARCHAR(50) NOT NULL, -- 'image', 'video', 'document'
    file_size INTEGER,
    alt_text VARCHAR(255),
    caption TEXT,
    gallery_category VARCHAR(100), -- 'gallery', 'events', 'news', 'campus'
    is_active BOOLEAN NOT NULL DEFAULT true,
    uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Website themes/templates
CREATE TABLE school_website_themes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id),
    theme_name VARCHAR(100) NOT NULL DEFAULT 'default',
    primary_color VARCHAR(20) DEFAULT '#1e40af', -- deep blue
    secondary_color VARCHAR(20) DEFAULT '#64748b', -- slate gray  
    accent_color VARCHAR(20) DEFAULT '#3b82f6', -- soft blue
    logo_url TEXT,
    favicon_url TEXT,
    school_name VARCHAR(255),
    tagline VARCHAR(255),
    address TEXT,
    phone VARCHAR(50),
    email VARCHAR(255),
    facebook_url VARCHAR(255),
    instagram_url VARCHAR(255),
    youtube_url VARCHAR(255),
    twitter_url VARCHAR(255),
    is_live BOOLEAN NOT NULL DEFAULT false,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(school_id)
);

-- Public admission applications (for the website portal)
CREATE TABLE public_admission_applications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id),
    application_number VARCHAR(50) NOT NULL UNIQUE,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    date_of_birth DATE NOT NULL,
    gender VARCHAR(20) NOT NULL,
    email VARCHAR(255),
    phone VARCHAR(50) NOT NULL,
    guardian_name VARCHAR(255) NOT NULL,
    guardian_phone VARCHAR(50) NOT NULL,
    guardian_email VARCHAR(255),
    current_school VARCHAR(255),
    applying_grade VARCHAR(50) NOT NULL,
    message TEXT,
    status VARCHAR(50) NOT NULL DEFAULT 'submitted', -- submitted, under_review, short_listed, rejected, enrolled
    rejection_reason TEXT,
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Add indexes for better query performance
CREATE INDEX idx_school_website_subscriptions_school_id ON school_website_subscriptions(school_id);
CREATE INDEX idx_school_website_subscriptions_is_active ON school_website_subscriptions(is_active);
CREATE INDEX idx_school_website_pages_school_id ON school_website_pages(school_id);
CREATE INDEX idx_school_website_pages_is_published ON school_website_pages(is_published);
CREATE INDEX idx_school_website_sections_page_id ON school_website_sections(page_id);
CREATE INDEX idx_school_website_media_school_id ON school_website_media(school_id);
CREATE INDEX idx_school_website_media_category ON school_website_media(gallery_category);
CREATE INDEX idx_public_admission_applications_school_id ON public_admission_applications(school_id);
CREATE INDEX idx_public_admission_applications_status ON public_admission_applications(status);
CREATE INDEX idx_public_admission_applications_application_number ON public_admission_applications(application_number);

-- Add foreign key constraint for themes
ALTER TABLE school_website_subscriptions 
ADD CONSTRAINT fk_website_subscription_school 
FOREIGN KEY (school_id) REFERENCES saas_schools(id) ON DELETE CASCADE;

-- Add default pages for new schools (will be populated via trigger or application code)
-- Default pages: home, about, admissions, contact, gallery, events, news
