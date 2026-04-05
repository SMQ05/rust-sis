-- Migration: Multi-Campus Support
-- Created: 2024-03-09
-- Description: Creates tables for managing multiple campus locations, campus admins, transfers, and shared resources

-- ============================================
-- Table: campus_admins
-- Description: Administrators assigned to specific campuses
-- ============================================
CREATE TABLE campus_admins (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campus_id UUID NOT NULL,
    user_id UUID NOT NULL,
    is_primary BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_campus_admins_campus 
        FOREIGN KEY (campus_id) REFERENCES campuses(id) ON DELETE CASCADE,
    CONSTRAINT fk_campus_admins_user 
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT uq_campus_admins_campus_user 
        UNIQUE (campus_id, user_id)
);

COMMENT ON TABLE campus_admins IS 'Administrators assigned to manage specific campuses';
COMMENT ON COLUMN campus_admins.is_primary IS 'Primary admin for the campus with full permissions';

-- Indexes for campus_admins
CREATE INDEX idx_campus_admins_campus ON campus_admins(campus_id);
CREATE INDEX idx_campus_admins_user ON campus_admins(user_id);
CREATE INDEX idx_campus_admins_primary ON campus_admins(campus_id, is_primary);

-- ============================================
-- Table: campus_settings
-- Description: Campus-specific configuration settings
-- ============================================
CREATE TABLE campus_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campus_id UUID NOT NULL,
    setting_key VARCHAR(100) NOT NULL,
    setting_value TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_campus_settings_campus 
        FOREIGN KEY (campus_id) REFERENCES campuses(id) ON DELETE CASCADE,
    CONSTRAINT uq_campus_settings_key_campus 
        UNIQUE (campus_id, setting_key)
);

COMMENT ON TABLE campus_settings IS 'Configuration settings specific to each campus';
COMMENT ON COLUMN campus_settings.setting_key IS 'Configuration key name';
COMMENT ON COLUMN campus_settings.setting_value IS 'Configuration value (stored as text, parsed as needed)';

-- Indexes for campus_settings
CREATE INDEX idx_campus_settings_campus ON campus_settings(campus_id);
CREATE INDEX idx_campus_settings_key ON campus_settings(setting_key);

-- ============================================
-- Table: inter_campus_transfers
-- Description: Student transfers between campuses
-- ============================================
CREATE TABLE inter_campus_transfers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL,
    from_campus_id UUID NOT NULL,
    to_campus_id UUID NOT NULL,
    transfer_date DATE NOT NULL,
    reason TEXT,
    status VARCHAR(50) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'completed', 'cancelled')),
    approved_by UUID,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_transfers_student 
        FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
    CONSTRAINT fk_transfers_from_campus 
        FOREIGN KEY (from_campus_id) REFERENCES campuses(id) ON DELETE CASCADE,
    CONSTRAINT fk_transfers_to_campus 
        FOREIGN KEY (to_campus_id) REFERENCES campuses(id) ON DELETE CASCADE,
    CONSTRAINT fk_transfers_approver 
        FOREIGN KEY (approved_by) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT chk_different_campuses 
        CHECK (from_campus_id <> to_campus_id)
);

COMMENT ON TABLE inter_campus_transfers IS 'Records of student transfers between campuses';
COMMENT ON COLUMN inter_campus_transfers.transfer_date IS 'Scheduled or actual date of transfer';
COMMENT ON COLUMN inter_campus_transfers.status IS 'Current status of the transfer request';

-- Indexes for inter_campus_transfers
CREATE INDEX idx_inter_campus_transfers_student ON inter_campus_transfers(student_id);
CREATE INDEX idx_inter_campus_transfers_from ON inter_campus_transfers(from_campus_id);
CREATE INDEX idx_inter_campus_transfers_to ON inter_campus_transfers(to_campus_id);
CREATE INDEX idx_inter_campus_transfers_status ON inter_campus_transfers(status);
CREATE INDEX idx_inter_campus_transfers_date ON inter_campus_transfers(transfer_date);

-- ============================================
-- Table: campus_resources
-- Description: Shared resources across campuses
-- ============================================
CREATE TABLE campus_resources (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campus_id UUID NOT NULL,
    resource_type VARCHAR(100) NOT NULL CHECK (resource_type IN ('classroom', 'lab', 'library', 'sports_facility', 'auditorium', 'transport', 'equipment', 'staff', 'other')),
    resource_name VARCHAR(255) NOT NULL,
    is_shared BOOLEAN NOT NULL DEFAULT false,
    shared_with JSONB DEFAULT '[]',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_campus_resources_campus 
        FOREIGN KEY (campus_id) REFERENCES campuses(id) ON DELETE CASCADE
);

COMMENT ON TABLE campus_resources IS 'Resources that can be shared across multiple campuses';
COMMENT ON COLUMN campus_resources.resource_type IS 'Type of resource being shared';
COMMENT ON COLUMN campus_resources.is_shared IS 'Whether this resource is available to other campuses';
COMMENT ON COLUMN campus_resources.shared_with IS 'Array of campus IDs that can access this resource';

-- Indexes for campus_resources
CREATE INDEX idx_campus_resources_campus ON campus_resources(campus_id);
CREATE INDEX idx_campus_resources_type ON campus_resources(resource_type);
CREATE INDEX idx_campus_resources_shared ON campus_resources(is_shared);

-- ============================================
-- Triggers for updated_at
-- ============================================
CREATE TRIGGER update_campus_settings_updated_at
    BEFORE UPDATE ON campus_settings
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
