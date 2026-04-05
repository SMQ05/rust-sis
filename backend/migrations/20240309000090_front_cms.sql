-- Migration: Front CMS (Website Builder)
-- Created: 2024-03-09
-- Description: Creates tables for content management system including pages, posts, galleries, menus, and templates

-- ============================================
-- Table: cms_pages
-- Description: Website pages managed by CMS
-- ============================================
CREATE TABLE cms_pages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL,
    page_title VARCHAR(255) NOT NULL,
    page_slug VARCHAR(255) NOT NULL,
    page_content TEXT,
    meta_title VARCHAR(255),
    meta_description TEXT,
    is_published BOOLEAN NOT NULL DEFAULT false,
    template VARCHAR(100) DEFAULT 'default',
    sort_order INTEGER NOT NULL DEFAULT 0,
    parent_page_id UUID,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_cms_pages_school 
        FOREIGN KEY (school_id) REFERENCES saas_schools(id) ON DELETE CASCADE,
    CONSTRAINT fk_cms_pages_parent 
        FOREIGN KEY (parent_page_id) REFERENCES cms_pages(id) ON DELETE SET NULL,
    CONSTRAINT uq_cms_pages_slug_school 
        UNIQUE (school_id, page_slug)
);

COMMENT ON TABLE cms_pages IS 'Website pages managed by the CMS';
COMMENT ON COLUMN cms_pages.page_slug IS 'URL-friendly identifier for the page';
COMMENT ON COLUMN cms_pages.template IS 'Template file name used to render the page';
COMMENT ON COLUMN cms_pages.sort_order IS 'Display order for navigation menus';

-- Indexes for cms_pages
CREATE INDEX idx_cms_pages_school ON cms_pages(school_id);
CREATE INDEX idx_cms_pages_slug ON cms_pages(page_slug);
CREATE INDEX idx_cms_pages_published ON cms_pages(school_id, is_published);
CREATE INDEX idx_cms_pages_parent ON cms_pages(parent_page_id);
CREATE INDEX idx_cms_pages_sort ON cms_pages(sort_order);

-- ============================================
-- Table: cms_posts
-- Description: Blog posts and news articles
-- ============================================
CREATE TABLE cms_posts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL,
    post_title VARCHAR(255) NOT NULL,
    post_slug VARCHAR(255) NOT NULL,
    post_content TEXT,
    excerpt TEXT,
    featured_image VARCHAR(500),
    category_id UUID,
    author_id UUID NOT NULL,
    is_published BOOLEAN NOT NULL DEFAULT false,
    published_at TIMESTAMP WITH TIME ZONE,
    views_count INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_cms_posts_school 
        FOREIGN KEY (school_id) REFERENCES saas_schools(id) ON DELETE CASCADE,
    CONSTRAINT fk_cms_posts_author 
        FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE RESTRICT,
    CONSTRAINT uq_cms_posts_slug_school 
        UNIQUE (school_id, post_slug)
);

COMMENT ON TABLE cms_posts IS 'Blog posts, news articles, and announcements';
COMMENT ON COLUMN cms_posts.post_slug IS 'URL-friendly identifier for the post';
COMMENT ON COLUMN cms_posts.excerpt IS 'Short summary for previews';
COMMENT ON COLUMN cms_posts.views_count IS 'Number of times the post has been viewed';

-- Indexes for cms_posts
CREATE INDEX idx_cms_posts_school ON cms_posts(school_id);
CREATE INDEX idx_cms_posts_slug ON cms_posts(post_slug);
CREATE INDEX idx_cms_posts_published ON cms_posts(school_id, is_published, published_at);
CREATE INDEX idx_cms_posts_category ON cms_posts(category_id);
CREATE INDEX idx_cms_posts_author ON cms_posts(author_id);

-- ============================================
-- Table: cms_categories
-- Description: Categories for posts
-- ============================================
CREATE TABLE cms_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL,
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) NOT NULL,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_cms_categories_school 
        FOREIGN KEY (school_id) REFERENCES saas_schools(id) ON DELETE CASCADE,
    CONSTRAINT uq_cms_categories_slug_school 
        UNIQUE (school_id, slug)
);

COMMENT ON TABLE cms_categories IS 'Categories for organizing posts';

-- Indexes for cms_categories
CREATE INDEX idx_cms_categories_school ON cms_categories(school_id);
CREATE INDEX idx_cms_categories_slug ON cms_categories(slug);

-- Add FK from cms_posts to cms_categories (after table creation)
ALTER TABLE cms_posts 
    ADD CONSTRAINT fk_cms_posts_category 
    FOREIGN KEY (category_id) REFERENCES cms_categories(id) ON DELETE SET NULL;

-- ============================================
-- Table: cms_galleries
-- Description: Image/video galleries
-- ============================================
CREATE TABLE cms_galleries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL,
    gallery_name VARCHAR(255) NOT NULL,
    description TEXT,
    cover_image VARCHAR(500),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_cms_galleries_school 
        FOREIGN KEY (school_id) REFERENCES saas_schools(id) ON DELETE CASCADE
);

COMMENT ON TABLE cms_galleries IS 'Photo and video galleries';

-- Indexes for cms_galleries
CREATE INDEX idx_cms_galleries_school ON cms_galleries(school_id);

-- ============================================
-- Table: cms_gallery_items
-- Description: Individual items in galleries
-- ============================================
CREATE TABLE cms_gallery_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    gallery_id UUID NOT NULL,
    file_url VARCHAR(500) NOT NULL,
    file_type VARCHAR(50) NOT NULL CHECK (file_type IN ('image', 'video', 'document')),
    caption TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_gallery_items_gallery 
        FOREIGN KEY (gallery_id) REFERENCES cms_galleries(id) ON DELETE CASCADE
);

COMMENT ON TABLE cms_gallery_items IS 'Individual files within a gallery';
COMMENT ON COLUMN cms_gallery_items.file_type IS 'Type of media: image, video, or document';

-- Indexes for cms_gallery_items
CREATE INDEX idx_gallery_items_gallery ON cms_gallery_items(gallery_id);
CREATE INDEX idx_gallery_items_sort ON cms_gallery_items(gallery_id, sort_order);

-- ============================================
-- Table: cms_menus
-- Description: Navigation menus
-- ============================================
CREATE TABLE cms_menus (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL,
    menu_name VARCHAR(100) NOT NULL,
    menu_location VARCHAR(100) NOT NULL CHECK (menu_location IN ('header', 'footer', 'sidebar', 'mobile')),
    items JSONB NOT NULL DEFAULT '[]',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_cms_menus_school 
        FOREIGN KEY (school_id) REFERENCES saas_schools(id) ON DELETE CASCADE
);

COMMENT ON TABLE cms_menus IS 'Navigation menus for the website';
COMMENT ON COLUMN cms_menus.menu_location IS 'Where the menu appears: header, footer, sidebar, mobile';
COMMENT ON COLUMN cms_menus.items IS 'JSON array of menu items with label, url, children, etc.';

-- Indexes for cms_menus
CREATE INDEX idx_cms_menus_school ON cms_menus(school_id);
CREATE INDEX idx_cms_menus_location ON cms_menus(school_id, menu_location);

-- ============================================
-- Table: cms_templates
-- Description: Page templates
-- ============================================
CREATE TABLE cms_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    template_name VARCHAR(100) NOT NULL,
    template_type VARCHAR(50) NOT NULL CHECK (template_type IN ('page', 'post', 'landing')),
    html_content TEXT,
    css_styles TEXT,
    thumbnail VARCHAR(500),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT uq_cms_templates_name UNIQUE (template_name)
);

COMMENT ON TABLE cms_templates IS 'Reusable page and post templates';
COMMENT ON COLUMN cms_templates.template_type IS 'Type of template: page, post, or landing';
COMMENT ON COLUMN cms_templates.html_content IS 'HTML template with placeholders';

-- Indexes for cms_templates
CREATE INDEX idx_cms_templates_type ON cms_templates(template_type);
CREATE INDEX idx_cms_templates_active ON cms_templates(is_active);

-- ============================================
-- Table: cms_sliders
-- Description: Hero sliders and carousels
-- ============================================
CREATE TABLE cms_sliders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL,
    slider_name VARCHAR(100) NOT NULL,
    slides JSONB NOT NULL DEFAULT '[]',
    settings JSONB NOT NULL DEFAULT '{"autoplay": true, "interval": 5000}',
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_cms_sliders_school 
        FOREIGN KEY (school_id) REFERENCES saas_schools(id) ON DELETE CASCADE
);

COMMENT ON TABLE cms_sliders IS 'Hero sliders and image carousels';
COMMENT ON COLUMN cms_sliders.slides IS 'JSON array of slides with image, title, subtitle, button';
COMMENT ON COLUMN cms_sliders.settings IS 'Slider configuration: autoplay, interval, transition, etc.';

-- Indexes for cms_sliders
CREATE INDEX idx_cms_sliders_school ON cms_sliders(school_id);
CREATE INDEX idx_cms_sliders_active ON cms_sliders(school_id, is_active);

-- ============================================
-- Triggers for updated_at
-- ============================================
CREATE TRIGGER update_cms_pages_updated_at
    BEFORE UPDATE ON cms_pages
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_cms_posts_updated_at
    BEFORE UPDATE ON cms_posts
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_cms_categories_updated_at
    BEFORE UPDATE ON cms_categories
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_cms_galleries_updated_at
    BEFORE UPDATE ON cms_galleries
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_cms_menus_updated_at
    BEFORE UPDATE ON cms_menus
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_cms_sliders_updated_at
    BEFORE UPDATE ON cms_sliders
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
