-- School AI Integrations
-- DeepSeek and ChatGPT API configurations for each school

-- AI Integration Table
CREATE TABLE IF NOT EXISTS school_ai_integrations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    provider VARCHAR(50) NOT NULL, -- 'deepseek', 'chatgpt'

    -- DeepSeek Configuration
    deepseek_api_key VARCHAR(500),
    deepseek_model VARCHAR(50) DEFAULT 'deepseek-chat',

    -- ChatGPT Configuration
    openai_api_key VARCHAR(500),
    openai_model VARCHAR(50) DEFAULT 'gpt-4o-mini',

    -- Common Settings
    max_tokens INTEGER DEFAULT 1024,
    temperature FLOAT DEFAULT 0.7,
    is_active BOOLEAN DEFAULT true,

    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(school_id)
);

-- Add indexes
CREATE INDEX IF NOT EXISTS idx_ai_school ON school_ai_integrations(school_id);

-- Enable Row Level Security
ALTER TABLE school_ai_integrations ENABLE ROW LEVEL SECURITY;

-- Create policies
DROP POLICY IF EXISTS "super_admin_full_access_ai" ON school_ai_integrations;
CREATE POLICY "super_admin_full_access_ai" ON school_ai_integrations
    FOR ALL USING (true);

-- Add trigger for updated_at
DROP TRIGGER IF EXISTS update_ai_updated_at ON school_ai_integrations;
CREATE TRIGGER update_ai_updated_at
    BEFORE UPDATE ON school_ai_integrations
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
