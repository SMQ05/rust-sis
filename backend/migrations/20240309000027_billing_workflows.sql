-- Subscription billing workflows and automation

-- Subscription lifecycle events log
CREATE TABLE IF NOT EXISTS subscription_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    subscription_id UUID REFERENCES saas_subscriptions(id) ON DELETE CASCADE,
    school_id UUID REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- Event Type
    event_type VARCHAR(50) NOT NULL CHECK (event_type IN (
        'trial_started', 'trial_ended', 'trial_extended',
        'subscription_started', 'subscription_renewed', 'subscription_cancelled',
        'subscription_expired', 'subscription_suspended', 'subscription_reactivated',
        'plan_changed', 'payment_failed', 'payment_succeeded',
        'grace_period_started', 'grace_period_ended'
    )),
    
    -- Event Details
    description TEXT,
    metadata JSONB,
    
    -- Old/New values for plan changes
    old_plan_id UUID REFERENCES saas_plans(id),
    new_plan_id UUID REFERENCES saas_plans(id),
    old_status VARCHAR(50),
    new_status VARCHAR(50),
    
    -- Triggered by
    triggered_by VARCHAR(50), -- 'system', 'admin', 'user', 'webhook'
    triggered_by_id UUID,
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Scheduled billing jobs (for recurring billing)
CREATE TABLE IF NOT EXISTS billing_schedules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    subscription_id UUID REFERENCES saas_subscriptions(id),
    
    -- Schedule Details
    schedule_type VARCHAR(50) NOT NULL CHECK (schedule_type IN (
        'subscription_renewal', 'prorated_charge', 'usage_based_charge', 'one_time'
    )),
    
    -- Billing Period
    billing_period_start DATE NOT NULL,
    billing_period_end DATE NOT NULL,
    
    -- Amount
    amount DECIMAL(10,2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'USD',
    
    -- Scheduled Date
    scheduled_date DATE NOT NULL,
    
    -- Status
    status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed', 'cancelled')),
    
    -- Generated invoice
    invoice_id UUID REFERENCES saas_invoices(id),
    
    -- Failure handling
    retry_count INTEGER DEFAULT 0,
    max_retries INTEGER DEFAULT 3,
    last_error TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, subscription_id, billing_period_start, schedule_type)
);

-- Usage tracking for per-student billing
CREATE TABLE IF NOT EXISTS usage_metrics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- Metric Type
    metric_type VARCHAR(50) NOT NULL CHECK (metric_type IN (
        'active_students', 'active_staff', 'storage_mb', 'api_calls', 
        'sms_sent', 'emails_sent', 'logins'
    )),
    
    -- Measurement
    metric_value DECIMAL(15,2) NOT NULL,
    metric_unit VARCHAR(20),
    
    -- Period
    recorded_at TIMESTAMPTZ DEFAULT NOW(),
    period_start DATE,
    period_end DATE,
    
    -- Source
    recorded_by VARCHAR(100),
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Automated notification queue
CREATE TABLE IF NOT EXISTS notification_queue (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- Recipient
    school_id UUID REFERENCES saas_schools(id) ON DELETE CASCADE,
    user_id UUID, -- If null, send to school admin
    
    -- Notification Details
    notification_type VARCHAR(50) NOT NULL CHECK (notification_type IN (
        'email', 'sms', 'push', 'in_app'
    )),
    template_code VARCHAR(50), -- References email_templates or sms_templates
    
    -- Content
    subject VARCHAR(500),
    content TEXT,
    
    -- Variables for template
    template_variables JSONB DEFAULT '{}',
    
    -- Status
    status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'sending', 'sent', 'failed', 'cancelled')),
    
    -- Scheduling
    scheduled_at TIMESTAMPTZ DEFAULT NOW(),
    sent_at TIMESTAMPTZ,
    
    -- Retry
    retry_count INTEGER DEFAULT 0,
    max_retries INTEGER DEFAULT 3,
    last_error TEXT,
    
    -- Response
    external_id VARCHAR(200), -- Provider message ID
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Webhook events for external integrations
CREATE TABLE IF NOT EXISTS webhook_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    school_id UUID REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- Event Type
    event_type VARCHAR(100) NOT NULL, -- subscription.created, invoice.paid, etc.
    
    -- Payload
    payload JSONB NOT NULL,
    
    -- Delivery
    webhook_url VARCHAR(500),
    delivery_attempts INTEGER DEFAULT 0,
    last_delivery_at TIMESTAMPTZ,
    last_delivery_status VARCHAR(50),
    last_error TEXT,
    
    -- Status
    status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'delivered', 'failed')),
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_subscription_events_subscription ON subscription_events(subscription_id);
CREATE INDEX IF NOT EXISTS idx_subscription_events_school ON subscription_events(school_id);
CREATE INDEX IF NOT EXISTS idx_subscription_events_type ON subscription_events(event_type);
CREATE INDEX IF NOT EXISTS idx_billing_schedules_school ON billing_schedules(school_id);
CREATE INDEX IF NOT EXISTS idx_billing_schedules_date ON billing_schedules(scheduled_date);
CREATE INDEX IF NOT EXISTS idx_billing_schedules_status ON billing_schedules(status);
CREATE INDEX IF NOT EXISTS idx_usage_metrics_school ON usage_metrics(school_id);
CREATE INDEX IF NOT EXISTS idx_usage_metrics_type ON usage_metrics(metric_type);
CREATE INDEX IF NOT EXISTS idx_usage_metrics_period ON usage_metrics(period_start, period_end);
CREATE INDEX IF NOT EXISTS idx_notification_queue_status ON notification_queue(status);
CREATE INDEX IF NOT EXISTS idx_notification_queue_scheduled ON notification_queue(scheduled_at);
CREATE INDEX IF NOT EXISTS idx_webhook_events_status ON webhook_events(status);

-- Create triggers
CREATE TRIGGER update_billing_schedules_updated_at BEFORE UPDATE ON billing_schedules
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_notification_queue_updated_at BEFORE UPDATE ON notification_queue
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_webhook_events_updated_at BEFORE UPDATE ON webhook_events
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Function to log subscription events
CREATE OR REPLACE FUNCTION log_subscription_event()
RETURNS TRIGGER AS $$
DECLARE
    event_desc TEXT;
    event_type_val VARCHAR(50);
BEGIN
    -- Determine event description based on change
    IF TG_OP = 'INSERT' THEN
        IF NEW.status = 'trial' THEN
            event_desc := 'Trial period started';
            INSERT INTO subscription_events (
                subscription_id, school_id, event_type, description, 
                new_status, triggered_by
            ) VALUES (NEW.id, NEW.school_id, 'trial_started', event_desc, NEW.status::text, 'system');
        ELSE
            event_desc := 'New subscription created';
            INSERT INTO subscription_events (
                subscription_id, school_id, event_type, description,
                new_status, triggered_by
            ) VALUES (NEW.id, NEW.school_id, 'subscription_started', event_desc, NEW.status::text, 'system');
        END IF;
        RETURN NEW;
    END IF;
    
    IF TG_OP = 'UPDATE' THEN
        IF OLD.status IS DISTINCT FROM NEW.status THEN
            event_desc := format('Status changed from %s to %s', OLD.status, NEW.status);
            
            -- Determine event type based on status change
            IF NEW.status = 'cancelled' THEN
                event_type_val := 'subscription_cancelled';
            ELSIF NEW.status = 'expired' THEN
                event_type_val := 'subscription_expired';
            ELSIF NEW.status = 'suspended' THEN
                event_type_val := 'subscription_suspended';
            ELSIF NEW.status = 'active' AND OLD.status = 'suspended' THEN
                event_type_val := 'subscription_reactivated';
            ELSE
                event_type_val := 'subscription_renewed';
            END IF;
            
            INSERT INTO subscription_events (
                subscription_id, school_id, event_type, description,
                old_status, new_status, triggered_by
            ) VALUES (NEW.id, NEW.school_id, event_type_val, event_desc, 
                OLD.status::text, NEW.status::text, 'system');
        END IF;
        
        IF OLD.plan_id IS DISTINCT FROM NEW.plan_id THEN
            event_desc := format('Plan changed from %s to %s', OLD.plan_id, NEW.plan_id);
            INSERT INTO subscription_events (
                subscription_id, school_id, event_type, description,
                old_plan_id, new_plan_id, triggered_by
            ) VALUES (NEW.id, NEW.school_id, 'plan_changed', event_desc, 
                OLD.plan_id, NEW.plan_id, 'system');
        END IF;
        
        RETURN NEW;
    END IF;
    
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- Create triggers for subscription events
DROP TRIGGER IF EXISTS subscription_event_trigger ON saas_subscriptions;
CREATE TRIGGER subscription_event_trigger
    AFTER INSERT OR UPDATE ON saas_subscriptions
    FOR EACH ROW
    EXECUTE FUNCTION log_subscription_event();
