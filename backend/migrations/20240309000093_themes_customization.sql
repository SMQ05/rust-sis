-- Migration: Themes and Customization
-- Created: 2024-03-09
-- Description: Creates tables for theme management, school-specific theme settings, and custom menu items

-- ============================================
-- Table: themes
-- Description: Available themes for schools
-- ============================================
CREATE TABLE themes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    theme_name VARCHAR(100) NOT NULL,
    theme_code VARCHAR(50) NOT NULL,
    is_default BOOLEAN NOT NULL DEFAULT false,
    is_active BOOLEAN NOT NULL DEFAULT true,
    preview_image VARCHAR(500),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT uq_themes_code UNIQUE (theme_code),
    CONSTRAINT uq_themes_name UNIQUE (theme_name)
);

COMMENT ON TABLE themes IS 'Available themes for school websites and portals';
COMMENT ON COLUMN themes.theme_code IS 'Unique code identifier for the theme';
COMMENT ON COLUMN themes.preview_image IS 'URL to theme preview screenshot';

-- Indexes for themes
CREATE INDEX idx_themes_active ON themes(is_active);
CREATE INDEX idx_themes_default ON themes(is_default);

-- ============================================
-- Table: theme_settings
-- Description: School-specific theme customizations
-- ============================================
CREATE TABLE theme_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL,
    theme_id UUID NOT NULL,
    primary_color VARCHAR(7) DEFAULT '#3B82F6',
    secondary_color VARCHAR(7) DEFAULT '#10B981',
    accent_color VARCHAR(7) DEFAULT '#F59E0B',
    logo_url VARCHAR(500),
    favicon_url VARCHAR(500),
    custom_css TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_theme_settings_school 
        FOREIGN KEY (school_id) REFERENCES saas_schools(id) ON DELETE CASCADE,
    CONSTRAINT fk_theme_settings_theme 
        FOREIGN KEY (theme_id) REFERENCES themes(id) ON DELETE RESTRICT,
    CONSTRAINT uq_theme_settings_school 
        UNIQUE (school_id),
    CONSTRAINT chk_primary_color 
        CHECK (primary_color ~ '^#[A-Fa-f0-9]{6}$'),
    CONSTRAINT chk_secondary_color 
        CHECK (secondary_color ~ '^#[A-Fa-f0-9]{6}$'),
    CONSTRAINT chk_accent_color 
        CHECK (accent_color ~ '^#[A-Fa-f0-9]{6}$')
);

COMMENT ON TABLE theme_settings IS 'School-specific theme customization settings';
COMMENT ON COLUMN theme_settings.primary_color IS 'Primary brand color in hex format';
COMMENT ON COLUMN theme_settings.secondary_color IS 'Secondary brand color in hex format';
COMMENT ON COLUMN theme_settings.accent_color IS 'Accent color for highlights in hex format';
COMMENT ON COLUMN theme_settings.custom_css IS 'Custom CSS overrides for the theme';

-- Indexes for theme_settings
CREATE INDEX idx_theme_settings_school ON theme_settings(school_id);
CREATE INDEX idx_theme_settings_theme ON theme_settings(theme_id);

-- ============================================
-- Table: menu_items
-- Description: Custom navigation menu items
-- ============================================
CREATE TABLE menu_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL,
    menu_location VARCHAR(50) NOT NULL CHECK (menu_location IN ('header', 'footer', 'sidebar', 'mobile', 'dashboard', 'student_portal', 'parent_portal', 'teacher_portal')),
    label VARCHAR(100) NOT NULL,
    url VARCHAR(500) NOT NULL,
    icon VARCHAR(50),
    parent_id UUID,
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_visible BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_menu_items_school 
        FOREIGN KEY (school_id) REFERENCES saas_schools(id) ON DELETE CASCADE,
    CONSTRAINT fk_menu_items_parent 
        FOREIGN KEY (parent_id) REFERENCES menu_items(id) ON DELETE CASCADE
);

COMMENT ON TABLE menu_items IS 'Custom navigation menu items for school portals';
COMMENT ON COLUMN menu_items.menu_location IS 'Where the menu appears';
COMMENT ON COLUMN menu_items.icon IS 'Icon class or name';
COMMENT ON COLUMN menu_items.parent_id IS 'Parent menu item for nested menus';

-- Indexes for menu_items
CREATE INDEX idx_menu_items_school ON menu_items(school_id);
CREATE INDEX idx_menu_items_location ON menu_items(school_id, menu_location);
CREATE INDEX idx_menu_items_parent ON menu_items(parent_id);
CREATE INDEX idx_menu_items_sort ON menu_items(school_id, menu_location, sort_order);
CREATE INDEX idx_menu_items_visible ON menu_items(is_visible);

-- ============================================
-- Triggers for updated_at
-- ============================================
CREATE TRIGGER update_theme_settings_updated_at
    BEFORE UPDATE ON theme_settings
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_menu_items_updated_at
    BEFORE UPDATE ON menu_items
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
