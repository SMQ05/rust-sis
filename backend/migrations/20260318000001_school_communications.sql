-- School Communication Integrations
-- WhatsApp and SMS configurations for each school

-- WhatsApp Integration Table
CREATE TABLE IF NOT EXISTS school_whatsapp_integrations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    provider VARCHAR(50) NOT NULL, -- 'baileys', 'meta', 'twilio'

    -- Baileys (WhatsApp Web / Native)
    baileys_session_id VARCHAR(255),
    baileys_phone_number VARCHAR(20),
    baileys_device_name VARCHAR(100),

    -- Meta Official (WhatsApp Cloud API)
    meta_access_token TEXT,
    meta_phone_number_id VARCHAR(100),
    meta_business_account_id VARCHAR(100),

    -- Twilio
    twilio_account_sid VARCHAR(50),
    twilio_auth_token TEXT,
    twilio_phone_number VARCHAR(20),

    -- Common
    webhook_url VARCHAR(500),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(school_id)
);

-- SMS Integration Table
CREATE TABLE IF NOT EXISTS school_sms_integrations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    provider VARCHAR(50) NOT NULL, -- 'textbee', 'host24', 'twilio'

    -- TextBee
    textbee_api_key VARCHAR(255),
    textbee_sender_id VARCHAR(20),
    textbee_gateway_id VARCHAR(50),

    -- Host24
    host24_api_key VARCHAR(255),
    host24_sender_id VARCHAR(20),
    host24_username VARCHAR(100),

    -- Twilio (SMS)
    twilio_account_sid VARCHAR(50),
    twilio_auth_token TEXT,
    twilio_phone_number VARCHAR(20),

    -- Common
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(school_id)
);

-- Add indexes
CREATE INDEX IF NOT EXISTS idx_whatsapp_school ON school_whatsapp_integrations(school_id);
CREATE INDEX IF NOT EXISTS idx_sms_school ON school_sms_integrations(school_id);

-- Enable Row Level Security
ALTER TABLE school_whatsapp_integrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE school_sms_integrations ENABLE ROW LEVEL SECURITY;

-- Create policies (full access for super admin)
DROP POLICY IF EXISTS "super_admin_full_access_whatsapp" ON school_whatsapp_integrations;
CREATE POLICY "super_admin_full_access_whatsapp" ON school_whatsapp_integrations
    FOR ALL USING (true);

DROP POLICY IF EXISTS "super_admin_full_access_sms" ON school_sms_integrations;
CREATE POLICY "super_admin_full_access_sms" ON school_sms_integrations
    FOR ALL USING (true);

-- Add timestamps trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Add triggers
DROP TRIGGER IF EXISTS update_whatsapp_updated_at ON school_whatsapp_integrations;
CREATE TRIGGER update_whatsapp_updated_at
    BEFORE UPDATE ON school_whatsapp_integrations
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_sms_updated_at ON school_sms_integrations;
CREATE TRIGGER update_sms_updated_at
    BEFORE UPDATE ON school_sms_integrations
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
