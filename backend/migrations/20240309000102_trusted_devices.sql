-- Migration: Trusted Devices for 2FA
-- Created: 2024-03-09
-- Description: Creates table for trusted devices that can bypass 2FA

-- ============================================
-- Table: trusted_devices
-- Description: Devices that are trusted for 2FA (can skip 2FA verification)
-- ============================================
CREATE TABLE trusted_devices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    
    -- Device information
    device_name VARCHAR(255) NOT NULL,
    device_fingerprint VARCHAR(255) NOT NULL,
    
    -- IP and User Agent
    ip_address INET,
    user_agent TEXT,
    
    -- Usage tracking
    last_used_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    
    -- Status
    is_revoked BOOLEAN NOT NULL DEFAULT FALSE,
    revoked_at TIMESTAMP WITH TIME ZONE,
    
    CONSTRAINT uq_trusted_device_fingerprint UNIQUE (user_id, device_fingerprint)
);

COMMENT ON TABLE trusted_devices IS 'Trusted devices that can bypass 2FA verification';
COMMENT ON COLUMN trusted_devices.device_fingerprint IS 'Unique fingerprint of the device (hash of user agent + IP + other factors)';
COMMENT ON COLUMN trusted_devices.expires_at IS 'When the trusted device status expires (typically 30 days)';

-- Indexes for trusted_devices
CREATE INDEX idx_trusted_devices_user ON trusted_devices(user_id);
CREATE INDEX idx_trusted_devices_expires ON trusted_devices(expires_at);
CREATE INDEX idx_trusted_devices_revoked ON trusted_devices(is_revoked);
CREATE INDEX idx_trusted_devices_last_used ON trusted_devices(last_used_at);

-- Trigger to update last_used_at
CREATE OR REPLACE FUNCTION update_trusted_device_last_used()
RETURNS TRIGGER AS $$
BEGIN
    NEW.last_used_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_trusted_device_last_used_trigger
    BEFORE UPDATE ON trusted_devices
    FOR EACH ROW
    EXECUTE FUNCTION update_trusted_device_last_used();
