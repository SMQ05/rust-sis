-- Migration: Payment Gateways Integration
-- Created: 2024-03-09
-- Description: Creates tables for payment processing including transactions, methods, Stripe/PayPal integration, and webhooks

-- ============================================
-- Table: payment_transactions
-- Description: Records of all payment attempts
-- ============================================
CREATE TABLE payment_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL,
    student_id UUID,
    fee_id UUID,
    gateway VARCHAR(50) NOT NULL CHECK (gateway IN ('stripe', 'paypal', 'razorpay', 'paytm', 'cash', 'bank_transfer', 'other')),
    amount DECIMAL(12, 2) NOT NULL CHECK (amount > 0),
    currency VARCHAR(3) NOT NULL DEFAULT 'USD',
    transaction_ref VARCHAR(255) NOT NULL,
    gateway_ref VARCHAR(255),
    status VARCHAR(50) NOT NULL CHECK (status IN ('pending', 'processing', 'completed', 'failed', 'cancelled', 'refunded', 'partially_refunded')),
    metadata JSONB DEFAULT '{}',
    paid_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_payment_transactions_school 
        FOREIGN KEY (school_id) REFERENCES saas_schools(id) ON DELETE CASCADE,
    CONSTRAINT fk_payment_transactions_student 
        FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE SET NULL,
    CONSTRAINT uq_payment_transactions_ref 
        UNIQUE (transaction_ref)
);

COMMENT ON TABLE payment_transactions IS 'Records of all payment transactions';
COMMENT ON COLUMN payment_transactions.transaction_ref IS 'Internal reference number for the transaction';
COMMENT ON COLUMN payment_transactions.gateway_ref IS 'Reference ID from the payment gateway';
COMMENT ON COLUMN payment_transactions.metadata IS 'Additional data like card last 4, payment method details';

-- Indexes for payment_transactions
CREATE INDEX idx_payment_transactions_school ON payment_transactions(school_id);
CREATE INDEX idx_payment_transactions_student ON payment_transactions(student_id);
CREATE INDEX idx_payment_transactions_fee ON payment_transactions(fee_id);
CREATE INDEX idx_payment_transactions_gateway ON payment_transactions(gateway);
CREATE INDEX idx_payment_transactions_status ON payment_transactions(status);
CREATE INDEX idx_payment_transactions_created ON payment_transactions(created_at);
CREATE INDEX idx_payment_transactions_gateway_ref ON payment_transactions(gateway_ref);

-- ============================================
-- Table: payment_methods
-- Description: Configured payment methods per school
-- ============================================
CREATE TABLE payment_methods (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL,
    method_type VARCHAR(50) NOT NULL CHECK (method_type IN ('credit_card', 'debit_card', 'bank_transfer', 'wallet', 'cash', 'crypto')),
    gateway_name VARCHAR(50) NOT NULL CHECK (gateway_name IN ('stripe', 'paypal', 'razorpay', 'paytm', 'authorize_net', 'square', 'manual')),
    is_default BOOLEAN NOT NULL DEFAULT false,
    config JSONB NOT NULL DEFAULT '{}',
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_payment_methods_school 
        FOREIGN KEY (school_id) REFERENCES saas_schools(id) ON DELETE CASCADE,
    CONSTRAINT uq_payment_methods_default_school 
        UNIQUE (school_id, is_default)
);

COMMENT ON TABLE payment_methods IS 'Configured payment gateways and methods per school';
COMMENT ON COLUMN payment_methods.config IS 'Gateway-specific configuration (API keys, webhooks, etc.) - sensitive data encrypted';
COMMENT ON COLUMN payment_methods.is_default IS 'Primary payment method for the school';

-- Indexes for payment_methods
CREATE INDEX idx_payment_methods_school ON payment_methods(school_id);
CREATE INDEX idx_payment_methods_active ON payment_methods(school_id, is_active);

-- ============================================
-- Table: stripe_customers
-- Description: Stripe customer mappings
-- ============================================
CREATE TABLE stripe_customers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL,
    user_id UUID NOT NULL,
    stripe_customer_id VARCHAR(255) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_stripe_customers_school 
        FOREIGN KEY (school_id) REFERENCES saas_schools(id) ON DELETE CASCADE,
    CONSTRAINT fk_stripe_customers_user 
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT uq_stripe_customers_stripe_id 
        UNIQUE (stripe_customer_id),
    CONSTRAINT uq_stripe_customers_user_school 
        UNIQUE (school_id, user_id)
);

COMMENT ON TABLE stripe_customers IS 'Mapping between internal users and Stripe customer IDs';

-- Indexes for stripe_customers
CREATE INDEX idx_stripe_customers_school ON stripe_customers(school_id);
CREATE INDEX idx_stripe_customers_user ON stripe_customers(user_id);
CREATE INDEX idx_stripe_customers_stripe_id ON stripe_customers(stripe_customer_id);

-- ============================================
-- Table: stripe_subscriptions
-- Description: Stripe subscription records
-- ============================================
CREATE TABLE stripe_subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL,
    stripe_subscription_id VARCHAR(255) NOT NULL,
    stripe_price_id VARCHAR(255) NOT NULL,
    status VARCHAR(50) NOT NULL CHECK (status IN ('incomplete', 'incomplete_expired', 'trialing', 'active', 'past_due', 'canceled', 'unpaid', 'paused')),
    current_period_start TIMESTAMP WITH TIME ZONE NOT NULL,
    current_period_end TIMESTAMP WITH TIME ZONE NOT NULL,
    canceled_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_stripe_subscriptions_school 
        FOREIGN KEY (school_id) REFERENCES saas_schools(id) ON DELETE CASCADE,
    CONSTRAINT uq_stripe_subscriptions_id 
        UNIQUE (stripe_subscription_id)
);

COMMENT ON TABLE stripe_subscriptions IS 'Stripe subscription records for recurring payments';
COMMENT ON COLUMN stripe_subscriptions.stripe_price_id IS 'Stripe price/plan ID associated with the subscription';

-- Indexes for stripe_subscriptions
CREATE INDEX idx_stripe_subscriptions_school ON stripe_subscriptions(school_id);
CREATE INDEX idx_stripe_subscriptions_status ON stripe_subscriptions(status);
CREATE INDEX idx_stripe_subscriptions_period ON stripe_subscriptions(current_period_end);

-- ============================================
-- Table: paypal_orders
-- Description: PayPal order records
-- ============================================
CREATE TABLE paypal_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL,
    order_id VARCHAR(255) NOT NULL,
    payer_id VARCHAR(255),
    amount DECIMAL(12, 2) NOT NULL,
    currency VARCHAR(3) NOT NULL DEFAULT 'USD',
    status VARCHAR(50) NOT NULL CHECK (status IN ('CREATED', 'SAVED', 'APPROVED', 'VOIDED', 'COMPLETED', 'PAYER_ACTION_REQUIRED')),
    capture_id VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_paypal_orders_school 
        FOREIGN KEY (school_id) REFERENCES saas_schools(id) ON DELETE CASCADE,
    CONSTRAINT uq_paypal_orders_order_id 
        UNIQUE (order_id)
);

COMMENT ON TABLE paypal_orders IS 'PayPal order records';
COMMENT ON COLUMN paypal_orders.order_id IS 'PayPal order ID';
COMMENT ON COLUMN paypal_orders.capture_id IS 'PayPal capture ID after payment completion';

-- Indexes for paypal_orders
CREATE INDEX idx_paypal_orders_school ON paypal_orders(school_id);
CREATE INDEX idx_paypal_orders_status ON paypal_orders(status);
CREATE INDEX idx_paypal_orders_order_id ON paypal_orders(order_id);

-- ============================================
-- Table: payment_webhooks
-- Description: Incoming webhook events from payment gateways
-- ============================================
CREATE TABLE payment_webhooks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    gateway VARCHAR(50) NOT NULL CHECK (gateway IN ('stripe', 'paypal', 'razorpay', 'paytm')),
    event_type VARCHAR(100) NOT NULL,
    payload JSONB NOT NULL,
    processed BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT uq_payment_webhooks_gateway_event 
        UNIQUE (gateway, event_type, created_at)
);

COMMENT ON TABLE payment_webhooks IS 'Incoming webhook events from payment gateways';
COMMENT ON COLUMN payment_webhooks.payload IS 'Raw webhook payload from the gateway';
COMMENT ON COLUMN payment_webhooks.processed IS 'Whether the webhook has been processed';

-- Indexes for payment_webhooks
CREATE INDEX idx_payment_webhooks_gateway ON payment_webhooks(gateway);
CREATE INDEX idx_payment_webhooks_event ON payment_webhooks(event_type);
CREATE INDEX idx_payment_webhooks_processed ON payment_webhooks(processed);
CREATE INDEX idx_payment_webhooks_created ON payment_webhooks(created_at);

-- ============================================
-- Triggers for updated_at
-- ============================================
CREATE TRIGGER update_payment_methods_updated_at
    BEFORE UPDATE ON payment_methods
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
