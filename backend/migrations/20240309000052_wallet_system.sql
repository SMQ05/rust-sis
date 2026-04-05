-- Wallet System Module
-- Digital wallet for students and parents

-- Wallet Accounts
CREATE TABLE IF NOT EXISTS wallet_accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- Account owner (can be student or parent)
    owner_type VARCHAR(20) NOT NULL CHECK (owner_type IN ('student', 'parent')),
    student_id UUID REFERENCES students(id) ON DELETE CASCADE,
    parent_id UUID REFERENCES parents(id) ON DELETE CASCADE,
    
    -- Wallet details
    wallet_code VARCHAR(50) NOT NULL, -- Unique wallet code
    
    -- Balance
    current_balance DECIMAL(12,2) DEFAULT 0.00,
    total_deposited DECIMAL(12,2) DEFAULT 0.00,
    total_spent DECIMAL(12,2) DEFAULT 0.00,
    total_refunded DECIMAL(12,2) DEFAULT 0.00,
    
    -- Limits
    daily_transaction_limit DECIMAL(12,2) DEFAULT 5000.00,
    monthly_transaction_limit DECIMAL(12,2) DEFAULT 50000.00,
    max_balance_limit DECIMAL(12,2) DEFAULT 100000.00,
    
    -- Status
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'closed')),
    suspended_reason TEXT,
    suspended_at TIMESTAMPTZ,
    suspended_by UUID REFERENCES staff(id),
    
    -- PIN/Security
    pin_hash VARCHAR(255), -- For transaction authorization
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, wallet_code),
    CONSTRAINT check_wallet_owner CHECK (
        (owner_type = 'student' AND student_id IS NOT NULL AND parent_id IS NULL) OR
        (owner_type = 'parent' AND parent_id IS NOT NULL AND student_id IS NULL)
    )
);

-- Wallet Transactions
CREATE TABLE IF NOT EXISTS wallet_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    wallet_id UUID NOT NULL REFERENCES wallet_accounts(id) ON DELETE CASCADE,
    
    -- Transaction details
    transaction_type VARCHAR(30) NOT NULL CHECK (transaction_type IN (
        'deposit', 'withdrawal', 'payment', 'refund', 'transfer_in', 'transfer_out', 'fee_payment', 'adjustment'
    )),
    
    transaction_code VARCHAR(50) NOT NULL, -- Unique transaction reference
    
    -- Amount
    amount DECIMAL(12,2) NOT NULL, -- Positive for credit, negative for debit
    
    -- Running balance
    balance_before DECIMAL(12,2) NOT NULL,
    balance_after DECIMAL(12,2) NOT NULL,
    
    -- Related records (polymorphic)
    related_id UUID, -- Fee collection ID, etc.
    related_type VARCHAR(50), -- 'fee_payment', 'refund', etc.
    
    -- For fee payments
    fee_collection_id UUID REFERENCES fee_collections(id),
    
    -- For transfers
    source_wallet_id UUID REFERENCES wallet_accounts(id),
    destination_wallet_id UUID REFERENCES wallet_accounts(id),
    
    -- Payment method (for deposits)
    payment_method VARCHAR(30) CHECK (payment_method IN ('cash', 'bank_transfer', 'online', 'cheque')),
    payment_reference VARCHAR(100), -- Transaction ID, cheque no, etc.
    
    -- Bank details (for bank transfers)
    bank_name VARCHAR(100),
    account_number VARCHAR(50),
    
    -- Status
    status VARCHAR(20) DEFAULT 'completed' CHECK (status IN ('pending', 'completed', 'failed', 'reversed')),
    
    -- Failure reason
    failure_reason TEXT,
    
    -- Description
    description TEXT,
    
    -- Processed by
    processed_by UUID REFERENCES staff(id),
    processed_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- IP/Device info for online transactions
    ip_address INET,
    user_agent TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, transaction_code)
);

-- Wallet Deposits (Pending/Verification tracking)
CREATE TABLE IF NOT EXISTS wallet_deposits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    wallet_id UUID NOT NULL REFERENCES wallet_accounts(id) ON DELETE CASCADE,
    
    -- Deposit details
    amount DECIMAL(12,2) NOT NULL,
    deposit_method VARCHAR(30) NOT NULL CHECK (deposit_method IN ('cash', 'bank_transfer', 'online', 'cheque')),
    
    -- For bank transfers
    bank_name VARCHAR(100),
    account_number VARCHAR(50),
    transfer_reference VARCHAR(100),
    transfer_date DATE,
    
    -- For cheques
    cheque_no VARCHAR(50),
    cheque_date DATE,
    bank_name_cheque VARCHAR(100),
    
    -- Slip/Proof
    deposit_slip_url VARCHAR(500),
    
    -- Status
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'rejected')),
    
    -- Verification
    verified_by UUID REFERENCES staff(id),
    verified_at TIMESTAMPTZ,
    rejection_reason TEXT,
    
    -- Linked transaction (after verification)
    transaction_id UUID REFERENCES wallet_transactions(id),
    
    -- Submitted by
    submitted_by UUID REFERENCES staff(id),
    submitted_at TIMESTAMPTZ DEFAULT NOW(),
    
    remarks TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Wallet Refunds
CREATE TABLE IF NOT EXISTS wallet_refunds (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    wallet_id UUID NOT NULL REFERENCES wallet_accounts(id) ON DELETE CASCADE,
    
    -- Original transaction
    original_transaction_id UUID REFERENCES wallet_transactions(id),
    
    -- Refund amount
    amount DECIMAL(12,2) NOT NULL,
    
    -- Reason
    reason TEXT NOT NULL,
    reason_category VARCHAR(50) CHECK (reason_category IN ('duplicate_payment', 'overpayment', 'cancellation', 'error', 'other')),
    
    -- Refund method
    refund_method VARCHAR(30) CHECK (refund_method IN ('wallet', 'bank_transfer', 'cash', 'original_payment')),
    
    -- For bank refunds
    bank_name VARCHAR(100),
    account_number VARCHAR(50),
    account_holder_name VARCHAR(200),
    ifsc_code VARCHAR(20),
    
    -- Status
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'processed', 'rejected')),
    
    -- Approval workflow
    requested_by UUID REFERENCES staff(id),
    requested_at TIMESTAMPTZ DEFAULT NOW(),
    
    approved_by UUID REFERENCES staff(id),
    approved_at TIMESTAMPTZ,
    
    processed_by UUID REFERENCES staff(id),
    processed_at TIMESTAMPTZ,
    
    rejection_reason TEXT,
    
    -- Linked transaction
    refund_transaction_id UUID REFERENCES wallet_transactions(id),
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Wallet Settings (Per school)
CREATE TABLE IF NOT EXISTS wallet_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- Enable/disable wallet
    wallet_enabled BOOLEAN DEFAULT true,
    
    -- Limits
    min_deposit_amount DECIMAL(10,2) DEFAULT 100.00,
    max_deposit_amount DECIMAL(10,2) DEFAULT 50000.00,
    min_transaction_amount DECIMAL(10,2) DEFAULT 1.00,
    max_transaction_amount DECIMAL(10,2) DEFAULT 10000.00,
    
    -- Fees
    deposit_fee_percentage DECIMAL(5,2) DEFAULT 0.00,
    withdrawal_fee_percentage DECIMAL(5,2) DEFAULT 0.00,
    transaction_fee_fixed DECIMAL(10,2) DEFAULT 0.00,
    
    -- Auto-refund settings
    auto_refund_on_overpayment BOOLEAN DEFAULT true,
    
    -- Notifications
    enable_low_balance_alert BOOLEAN DEFAULT true,
    low_balance_threshold DECIMAL(10,2) DEFAULT 500.00,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id)
);

-- Create indexes
CREATE INDEX idx_wallet_accounts_school ON wallet_accounts(school_id);
CREATE INDEX idx_wallet_accounts_student ON wallet_accounts(student_id);
CREATE INDEX idx_wallet_accounts_parent ON wallet_accounts(parent_id);
CREATE INDEX idx_wallet_accounts_status ON wallet_accounts(status);
CREATE INDEX idx_wallet_transactions_wallet ON wallet_transactions(wallet_id);
CREATE INDEX idx_wallet_transactions_type ON wallet_transactions(transaction_type);
CREATE INDEX idx_wallet_transactions_status ON wallet_transactions(status);
CREATE INDEX idx_wallet_transactions_date ON wallet_transactions(created_at);
CREATE INDEX idx_wallet_deposits_wallet ON wallet_deposits(wallet_id);
CREATE INDEX idx_wallet_deposits_status ON wallet_deposits(status);
CREATE INDEX idx_wallet_refunds_wallet ON wallet_refunds(wallet_id);
CREATE INDEX idx_wallet_refunds_status ON wallet_refunds(status);

-- Create triggers
CREATE TRIGGER update_wallet_accounts_updated_at BEFORE UPDATE ON wallet_accounts
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_wallet_transactions_updated_at BEFORE UPDATE ON wallet_transactions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_wallet_deposits_updated_at BEFORE UPDATE ON wallet_deposits
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_wallet_refunds_updated_at BEFORE UPDATE ON wallet_refunds
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_wallet_settings_updated_at BEFORE UPDATE ON wallet_settings
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
