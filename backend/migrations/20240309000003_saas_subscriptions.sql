-- SaaS Subscriptions Table
CREATE TABLE IF NOT EXISTS saas_subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    plan_id UUID NOT NULL REFERENCES saas_plans(id),
    
    -- Subscription Details
    status VARCHAR(20) NOT NULL CHECK (status IN ('active', 'cancelled', 'expired', 'past_due')),
    current_period_start TIMESTAMPTZ NOT NULL,
    current_period_end TIMESTAMPTZ NOT NULL,
    
    -- Pricing
    billing_type VARCHAR(20) NOT NULL,
    base_amount DECIMAL(10,2) NOT NULL,
    per_student_amount DECIMAL(10,2),
    student_count_at_billing INTEGER,
    total_amount DECIMAL(10,2) NOT NULL,
    currency VARCHAR(10) DEFAULT 'USD',
    
    -- Cancellation
    cancelled_at TIMESTAMPTZ,
    cancellation_reason TEXT,
    
    -- Stripe/PayPal IDs
    gateway_subscription_id VARCHAR(200),
    gateway_customer_id VARCHAR(200),
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes
CREATE INDEX idx_saas_subscriptions_school ON saas_subscriptions(school_id);
CREATE INDEX idx_saas_subscriptions_status ON saas_subscriptions(status);

-- Create updated_at trigger
CREATE TRIGGER update_saas_subscriptions_updated_at BEFORE UPDATE ON saas_subscriptions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
