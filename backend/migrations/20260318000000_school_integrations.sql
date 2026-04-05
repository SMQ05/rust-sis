-- School Communication Integrations (WhatsApp & SMS)
CREATE TABLE IF NOT EXISTS school_integrations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    integration_type VARCHAR(50) NOT NULL CHECK (integration_type IN ('whatsapp', 'sms')),
    provider VARCHAR(50) NOT NULL,
    config JSONB DEFAULT '{}'::jsonb,
    is_active BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(school_id, integration_type)
);

CREATE INDEX idx_school_integrations_school_id ON school_integrations(school_id);
CREATE INDEX idx_school_integrations_type ON school_integrations(integration_type);

-- Add comments for documentation
COMMENT ON TABLE school_integrations IS 'Stores WhatsApp and SMS integration configurations per school';
COMMENT ON COLUMN school_integrations.integration_type IS 'Type of integration: whatsapp or sms';
COMMENT ON COLUMN school_integrations.provider IS 'Provider name: baileys, meta, twilio for WhatsApp; textbee, host24 for SMS';
