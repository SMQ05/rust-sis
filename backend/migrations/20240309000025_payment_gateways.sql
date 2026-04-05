-- Payment Gateways Configuration Table
CREATE TABLE IF NOT EXISTS payment_gateways (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- Gateway Info
    name VARCHAR(100) NOT NULL, -- Stripe, PayPal, Paystack, etc.
    code VARCHAR(50) NOT NULL UNIQUE, -- stripe, paypal, paystack, jazzcash, easypaisa
    description TEXT,
    
    -- Gateway Type
    gateway_type VARCHAR(50) NOT NULL CHECK (gateway_type IN ('international', 'local', 'bank_transfer', 'crypto')),
    
    -- Configuration (encrypted or stored as JSON)
    config JSONB NOT NULL DEFAULT '{}',
    -- Example Stripe config: {"public_key": "pk_...", "secret_key": "sk_...", "webhook_secret": "whsec_..."}
    -- Example PayPal config: {"client_id": "...", "client_secret": "...", "mode": "sandbox|live"}
    
    -- Supported Currencies (JSON array)
    supported_currencies JSONB DEFAULT '["USD"]',
    
    -- Transaction Settings
    is_test_mode BOOLEAN DEFAULT true,
    transaction_fee_percentage DECIMAL(5,2) DEFAULT 0.00,
    transaction_fee_fixed DECIMAL(10,2) DEFAULT 0.00,
    
    -- Display Settings
    display_name VARCHAR(100),
    logo_url VARCHAR(500),
    description_for_customers TEXT,
    
    -- Status
    is_active BOOLEAN DEFAULT false,
    is_default BOOLEAN DEFAULT false,
    
    -- Webhook URL (auto-generated)
    webhook_url VARCHAR(500),
    
    -- Last sync/check
    last_tested_at TIMESTAMPTZ,
    last_test_status VARCHAR(20),
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- School-specific payment gateway settings (overrides global settings)
CREATE TABLE IF NOT EXISTS school_payment_gateways (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    gateway_id UUID NOT NULL REFERENCES payment_gateways(id) ON DELETE CASCADE,
    
    -- School-specific config (optional, uses global if null)
    config_override JSONB,
    
    -- Is this gateway enabled for this school?
    is_enabled BOOLEAN DEFAULT true,
    
    -- Display order
    display_order INTEGER DEFAULT 0,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, gateway_id)
);

-- Payment transactions log
CREATE TABLE IF NOT EXISTS payment_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- Transaction References
    transaction_id VARCHAR(100) NOT NULL UNIQUE, -- Internal transaction ID (TXN-XXXXX)
    gateway_transaction_id VARCHAR(200), -- Gateway's transaction ID
    
    -- Who is paying
    school_id UUID REFERENCES saas_schools(id),
    invoice_id UUID REFERENCES saas_invoices(id),
    
    -- Gateway used
    gateway_id UUID REFERENCES payment_gateways(id),
    gateway_name VARCHAR(100),
    
    -- Amount details
    amount DECIMAL(10,2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'USD',
    fee_amount DECIMAL(10,2) DEFAULT 0.00,
    net_amount DECIMAL(10,2),
    
    -- Payer info
    payer_name VARCHAR(200),
    payer_email VARCHAR(200),
    payer_phone VARCHAR(50),
    payer_address JSONB,
    
    -- Payment method details
    payment_method VARCHAR(50), -- card, bank_transfer, wallet, etc.
    payment_method_details JSONB, -- Last 4 digits of card, bank name, etc.
    
    -- Status
    status VARCHAR(50) NOT NULL CHECK (status IN ('pending', 'processing', 'completed', 'failed', 'refunded', 'disputed')),
    
    -- Response data
    gateway_request JSONB,
    gateway_response JSONB,
    error_message TEXT,
    error_code VARCHAR(100),
    
    -- Timestamps
    initiated_at TIMESTAMPTZ DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    refunded_at TIMESTAMPTZ,
    
    -- Metadata
    ip_address INET,
    user_agent TEXT,
    metadata JSONB,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_payment_gateways_active ON payment_gateways(is_active);
CREATE INDEX IF NOT EXISTS idx_payment_gateways_code ON payment_gateways(code);
CREATE INDEX IF NOT EXISTS idx_school_payment_gateways_school ON school_payment_gateways(school_id);
CREATE INDEX IF NOT EXISTS idx_payment_transactions_school ON payment_transactions(school_id);
CREATE INDEX IF NOT EXISTS idx_payment_transactions_invoice ON payment_transactions(invoice_id);
CREATE INDEX IF NOT EXISTS idx_payment_transactions_status ON payment_transactions(status);
CREATE INDEX IF NOT EXISTS idx_payment_transactions_gateway ON payment_transactions(gateway_id);

-- Create triggers
CREATE TRIGGER update_payment_gateways_updated_at BEFORE UPDATE ON payment_gateways
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_school_payment_gateways_updated_at BEFORE UPDATE ON school_payment_gateways
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_payment_transactions_updated_at BEFORE UPDATE ON payment_transactions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert default payment gateways
INSERT INTO payment_gateways (name, code, description, gateway_type, supported_currencies, is_test_mode, is_active, display_name) VALUES
('Stripe', 'stripe', 'Credit/Debit card payments via Stripe', 'international', '["USD", "EUR", "GBP", "CAD"]', true, false, 'Credit/Debit Card'),
('PayPal', 'paypal', 'PayPal checkout integration', 'international', '["USD", "EUR", "GBP"]', true, false, 'PayPal'),
('Paystack', 'paystack', 'African payment solution', 'international', '["NGN", "USD", "GHS", "ZAR"]', true, false, 'Paystack'),
('Razorpay', 'razorpay', 'Indian payment gateway', 'international', '["INR", "USD"]', true, false, 'Razorpay'),
('Bank Transfer', 'bank_transfer', 'Direct bank transfer with manual verification', 'bank_transfer', '["USD", "PKR", "INR", "EUR"]', false, true, 'Bank Transfer'),
('JazzCash', 'jazzcash', 'Pakistan mobile wallet', 'local', '["PKR"]', true, false, 'JazzCash'),
('EasyPaisa', 'easypaisa', 'Pakistan mobile wallet', 'local', '["PKR"]', true, false, 'EasyPaisa'),
('Cash', 'cash', 'Cash payment with receipt', 'local', '["USD", "PKR", "INR", "EUR"]', false, true, 'Cash Payment')
ON CONFLICT (code) DO NOTHING;
