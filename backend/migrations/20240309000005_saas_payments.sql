-- SaaS Payments Table
CREATE TABLE IF NOT EXISTS saas_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    invoice_id UUID REFERENCES saas_invoices(id),
    
    amount DECIMAL(10,2) NOT NULL,
    currency VARCHAR(10) NOT NULL DEFAULT 'USD',
    payment_method VARCHAR(50) NOT NULL, -- 'stripe', 'paypal', 'bank_transfer', 'cash', 'wallet'
    
    -- Gateway Info
    gateway_transaction_id VARCHAR(200),
    gateway_response JSONB,
    
    -- Bank Transfer Info
    bank_name VARCHAR(100),
    bank_account_number VARCHAR(100),
    reference_number VARCHAR(100),
    transfer_date DATE,
    attachment_url VARCHAR(500),
    
    status VARCHAR(20) NOT NULL CHECK (status IN ('pending', 'completed', 'failed', 'refunded')),
    verified_by UUID,
    verified_at TIMESTAMPTZ,
    notes TEXT,
    
    paid_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes
CREATE INDEX idx_saas_payments_school ON saas_payments(school_id);
CREATE INDEX idx_saas_payments_invoice ON saas_payments(invoice_id);
CREATE INDEX idx_saas_payments_status ON saas_payments(status);

-- Create trigger to update invoice status on payment
CREATE OR REPLACE FUNCTION update_invoice_on_payment()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.status = 'completed' THEN
        UPDATE saas_invoices 
        SET paid_amount = paid_amount + NEW.amount,
            balance_due = balance_due - NEW.amount,
            status = CASE 
                WHEN (paid_amount + NEW.amount) >= total_amount THEN 'paid'
                WHEN (paid_amount + NEW.amount) > 0 THEN 'pending'
                ELSE status
            END,
            updated_at = NOW()
        WHERE id = NEW.invoice_id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_invoice_after_payment AFTER INSERT ON saas_payments
    FOR EACH ROW EXECUTE FUNCTION update_invoice_on_payment();
