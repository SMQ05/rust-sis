-- Financial Accounting Module
-- Double-entry bookkeeping system for schools

-- ============================================
-- ACCOUNTING PERIODS
-- Defines financial accounting periods (months, quarters, years)
-- ============================================
CREATE TABLE IF NOT EXISTS accounting_periods (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- Period identification
    period_name VARCHAR(100) NOT NULL,
    period_code VARCHAR(20) NOT NULL,
    
    -- Period dates
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    
    -- Period type
    period_type VARCHAR(20) NOT NULL CHECK (period_type IN ('monthly', 'quarterly', 'half_yearly', 'yearly')),
    
    -- Fiscal year reference
    fiscal_year INTEGER NOT NULL,
    
    -- Status workflow: open -> closed -> locked
    status VARCHAR(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed', 'locked')),
    
    -- Current period flag
    is_current BOOLEAN DEFAULT false,
    
    -- Closing details
    closed_by UUID REFERENCES staff(id) ON DELETE SET NULL,
    closed_at TIMESTAMPTZ,
    closing_notes TEXT,
    
    -- Audit timestamps
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Constraints
    CONSTRAINT accounting_periods_date_check CHECK (start_date <= end_date),
    UNIQUE(school_id, period_code, fiscal_year)
);

COMMENT ON TABLE accounting_periods IS 'Defines accounting periods for financial reporting';

-- ============================================
-- CHART OF ACCOUNTS
-- Complete chart of accounts with hierarchical structure
-- ============================================
CREATE TABLE IF NOT EXISTS chart_of_accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- Account identification
    account_code VARCHAR(50) NOT NULL,
    account_name VARCHAR(200) NOT NULL,
    
    -- Account classification (accounting equation)
    account_type VARCHAR(20) NOT NULL CHECK (account_type IN ('asset', 'liability', 'equity', 'revenue', 'expense')),
    
    -- Account subtype for detailed classification
    account_subtype VARCHAR(50), -- e.g., 'current_asset', 'fixed_asset', 'current_liability', etc.
    
    -- Hierarchical structure (self-referencing)
    parent_account_id UUID REFERENCES chart_of_accounts(id) ON DELETE SET NULL,
    level INTEGER DEFAULT 1 CHECK (level >= 1 AND level <= 5),
    
    -- Bank account details (for bank accounts)
    is_bank_account BOOLEAN DEFAULT false,
    bank_name VARCHAR(100),
    bank_account_number VARCHAR(50),
    bank_branch VARCHAR(100),
    ifsc_code VARCHAR(20),
    
    -- Balance tracking
    opening_balance DECIMAL(15,2) DEFAULT 0.00,
    current_balance DECIMAL(15,2) DEFAULT 0.00,
    
    -- Account behavior
    normal_balance VARCHAR(6) NOT NULL CHECK (normal_balance IN ('debit', 'credit')),
    -- Assets & Expenses: debit, Liabilities, Equity & Revenue: credit
    
    -- Display order
    display_order INTEGER DEFAULT 0,
    
    -- Status
    is_active BOOLEAN DEFAULT true,
    is_system_account BOOLEAN DEFAULT false, -- Cannot be deleted/modified
    
    -- Description
    description TEXT,
    
    -- Audit timestamps
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Constraints
    UNIQUE(school_id, account_code),
    CONSTRAINT bank_account_details_check CHECK (
        (is_bank_account = false) OR 
        (is_bank_account = true AND bank_name IS NOT NULL AND bank_account_number IS NOT NULL)
    )
);

COMMENT ON TABLE chart_of_accounts IS 'Chart of accounts for double-entry bookkeeping';

-- ============================================
-- JOURNAL ENTRIES
-- Header for double-entry transactions
-- ============================================
CREATE TABLE IF NOT EXISTS journal_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- Entry identification
    entry_number VARCHAR(50) NOT NULL,
    entry_date DATE NOT NULL,
    
    -- Accounting period reference
    accounting_period_id UUID REFERENCES accounting_periods(id) ON DELETE RESTRICT,
    
    -- Source reference (what generated this entry)
    reference_type VARCHAR(20) CHECK (reference_type IN ('fee', 'payment', 'expense', 'payroll', 'manual', 'adjustment', 'opening_balance', 'closing_entry', 'reversal')),
    reference_id UUID, -- ID of the source record
    reference_number VARCHAR(100),
    
    -- Description
    description TEXT NOT NULL,
    notes TEXT,
    
    -- Amounts (must balance: total_debit = total_credit)
    total_debit DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    total_credit DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    
    -- Posting workflow: draft -> posted
    is_posted BOOLEAN DEFAULT false,
    posted_by UUID REFERENCES staff(id) ON DELETE SET NULL,
    posted_at TIMESTAMPTZ,
    
    -- Reversal tracking
    is_reversed BOOLEAN DEFAULT false,
    reversed_by UUID REFERENCES staff(id) ON DELETE SET NULL,
    reversed_at TIMESTAMPTZ,
    reversal_reason TEXT,
    reversal_of_entry_id UUID REFERENCES journal_entries(id) ON DELETE SET NULL,
    
    -- Creator
    created_by UUID NOT NULL REFERENCES staff(id) ON DELETE RESTRICT,
    
    -- Audit timestamps
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Constraints
    UNIQUE(school_id, entry_number),
    CONSTRAINT journal_entries_balance_check CHECK (total_debit = total_credit),
    CONSTRAINT journal_entries_positive_amounts_check CHECK (total_debit >= 0 AND total_credit >= 0)
);

COMMENT ON TABLE journal_entries IS 'Header records for double-entry journal transactions';

-- ============================================
-- COST CENTERS
-- Analytical accounting cost centers (defined here for FK reference)
-- ============================================
CREATE TABLE IF NOT EXISTS cost_centers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    code VARCHAR(20) NOT NULL,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    responsible_person_id UUID REFERENCES staff(id) ON DELETE SET NULL,
    budget_amount DECIMAL(15,2) DEFAULT 0.00,
    cost_center_type VARCHAR(50),
    parent_cost_center_id UUID REFERENCES cost_centers(id) ON DELETE SET NULL,
    display_order INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(school_id, code)
);

-- ============================================
-- JOURNAL ENTRY LINES
-- Individual debit/credit lines for each journal entry
-- ============================================
CREATE TABLE IF NOT EXISTS journal_entry_lines (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- Parent journal entry
    journal_entry_id UUID NOT NULL REFERENCES journal_entries(id) ON DELETE CASCADE,
    
    -- Line number for ordering
    line_number INTEGER NOT NULL DEFAULT 1,
    
    -- Account reference
    account_id UUID NOT NULL REFERENCES chart_of_accounts(id) ON DELETE RESTRICT,
    
    -- Debit or Credit (only one should have value)
    debit_amount DECIMAL(15,2) DEFAULT 0.00,
    credit_amount DECIMAL(15,2) DEFAULT 0.00,
    
    -- Line description
    description TEXT,
    
    -- Analytical fields
    cost_center_id UUID REFERENCES cost_centers(id) ON DELETE SET NULL,
    project_code VARCHAR(50),
    
    -- Reference to source (for automatic entries)
    source_type VARCHAR(20),
    source_id UUID,
    
    -- Audit timestamp
    created_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Constraints
    CONSTRAINT journal_entry_lines_amount_check CHECK (
        (debit_amount > 0 AND credit_amount = 0) OR 
        (credit_amount > 0 AND debit_amount = 0) OR
        (debit_amount = 0 AND credit_amount = 0)
    ),
    CONSTRAINT journal_entry_lines_positive_check CHECK (debit_amount >= 0 AND credit_amount >= 0),
    UNIQUE(journal_entry_id, line_number)
);

COMMENT ON TABLE journal_entry_lines IS 'Individual debit/credit lines for journal entries';

-- ============================================
-- GENERAL LEDGER
-- Running balance for each account (posting journal)
-- ============================================
CREATE TABLE IF NOT EXISTS general_ledger (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- Account reference
    account_id UUID NOT NULL REFERENCES chart_of_accounts(id) ON DELETE CASCADE,
    
    -- Transaction reference
    journal_entry_id UUID NOT NULL REFERENCES journal_entries(id) ON DELETE CASCADE,
    journal_entry_line_id UUID REFERENCES journal_entry_lines(id) ON DELETE SET NULL,
    
    -- Transaction date
    entry_date DATE NOT NULL,
    
    -- Accounting period
    accounting_period_id UUID REFERENCES accounting_periods(id) ON DELETE SET NULL,
    
    -- Description
    description TEXT,
    
    -- Amounts
    debit_amount DECIMAL(15,2) DEFAULT 0.00,
    credit_amount DECIMAL(15,2) DEFAULT 0.00,
    
    -- Running balance (calculated after posting)
    running_balance DECIMAL(15,2) NOT NULL,
    
    -- Reference information
    reference_type VARCHAR(20),
    reference_id UUID,
    reference_number VARCHAR(100),
    
    -- Audit timestamp
    created_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Constraints
    CONSTRAINT general_ledger_amount_check CHECK (
        (debit_amount > 0 AND credit_amount = 0) OR 
        (credit_amount > 0 AND debit_amount = 0)
    )
);

COMMENT ON TABLE general_ledger IS 'General ledger with running balances for all accounts';

-- ============================================
-- BANK RECONCILIATIONS
-- Bank reconciliation statements
-- ============================================
CREATE TABLE IF NOT EXISTS bank_reconciliations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- Bank account reference
    bank_account_id UUID NOT NULL REFERENCES chart_of_accounts(id) ON DELETE CASCADE,
    
    -- Statement details
    statement_date DATE NOT NULL,
    statement_number VARCHAR(50),
    
    -- Balances
    statement_balance DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    system_balance DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    reconciled_balance DECIMAL(15,2) DEFAULT 0.00,
    difference_amount DECIMAL(15,2) DEFAULT 0.00,
    
    -- Reconciliation status
    is_reconciled BOOLEAN DEFAULT false,
    reconciled_by UUID REFERENCES staff(id) ON DELETE SET NULL,
    reconciled_at TIMESTAMPTZ,
    
    -- Notes
    notes TEXT,
    
    -- Audit timestamps
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Constraints
    UNIQUE(school_id, bank_account_id, statement_date, statement_number)
);

COMMENT ON TABLE bank_reconciliations IS 'Bank reconciliation statements for bank accounts';

-- ============================================
-- BANK RECONCILIATION ITEMS
-- Individual transactions in bank reconciliation
-- ============================================
CREATE TABLE IF NOT EXISTS bank_reconciliation_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- Parent reconciliation
    reconciliation_id UUID NOT NULL REFERENCES bank_reconciliations(id) ON DELETE CASCADE,
    
    -- Transaction source
    transaction_type VARCHAR(20) NOT NULL CHECK (transaction_type IN ('system', 'statement')),
    
    -- System transaction reference (if from system)
    transaction_id UUID,
    journal_entry_line_id UUID REFERENCES journal_entry_lines(id) ON DELETE SET NULL,
    
    -- Statement transaction details (if from statement)
    statement_transaction_date DATE,
    statement_description TEXT,
    statement_reference VARCHAR(100),
    
    -- Amount (positive for deposit, negative for withdrawal)
    amount DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    
    -- Matching
    is_matched BOOLEAN DEFAULT false,
    matched_with_id UUID REFERENCES bank_reconciliation_items(id) ON DELETE SET NULL,
    matched_at TIMESTAMPTZ,
    
    -- Adjustment flag (for items not in system)
    is_adjustment BOOLEAN DEFAULT false,
    adjustment_account_id UUID REFERENCES chart_of_accounts(id) ON DELETE SET NULL,
    
    -- Audit timestamp
    created_at TIMESTAMPTZ DEFAULT NOW()
);

COMMENT ON TABLE bank_reconciliation_items IS 'Individual items in bank reconciliation matching';

-- ============================================
-- BUDGETS
-- Budget allocation and tracking
-- ============================================
CREATE TABLE IF NOT EXISTS budgets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- Budget identification
    budget_name VARCHAR(200) NOT NULL,
    budget_code VARCHAR(50),
    
    -- Fiscal period
    fiscal_year INTEGER NOT NULL,
    accounting_period_id UUID REFERENCES accounting_periods(id) ON DELETE SET NULL,
    
    -- Account allocation
    account_id UUID REFERENCES chart_of_accounts(id) ON DELETE CASCADE,
    cost_center_id UUID REFERENCES cost_centers(id) ON DELETE SET NULL,
    
    -- Budget amounts
    budgeted_amount DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    actual_amount DECIMAL(15,2) DEFAULT 0.00,
    
    -- Variance calculation
    variance DECIMAL(15,2) GENERATED ALWAYS AS (budgeted_amount - actual_amount) STORED,
    variance_percentage DECIMAL(5,2) GENERATED ALWAYS AS (
        CASE 
            WHEN budgeted_amount = 0 THEN 0
            ELSE ROUND(((budgeted_amount - actual_amount) / budgeted_amount * 100), 2)
        END
    ) STORED,
    
    -- Budget notes
    notes TEXT,
    
    -- Status
    is_active BOOLEAN DEFAULT true,
    
    -- Creator
    created_by UUID REFERENCES staff(id) ON DELETE SET NULL,
    
    -- Audit timestamps
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Constraints
    UNIQUE(school_id, budget_code),
    CONSTRAINT budgets_positive_check CHECK (budgeted_amount >= 0)
);

COMMENT ON TABLE budgets IS 'Budget allocation and variance tracking by account and cost center';

-- ============================================
-- ACCOUNT BALANCES (Summary table for quick reporting)
-- ============================================
CREATE TABLE IF NOT EXISTS account_balances (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- Account reference
    account_id UUID NOT NULL REFERENCES chart_of_accounts(id) ON DELETE CASCADE,
    
    -- Period reference
    accounting_period_id UUID REFERENCES accounting_periods(id) ON DELETE CASCADE,
    fiscal_year INTEGER NOT NULL,
    
    -- Opening balance
    opening_balance DECIMAL(15,2) DEFAULT 0.00,
    
    -- Period activity
    period_debits DECIMAL(15,2) DEFAULT 0.00,
    period_credits DECIMAL(15,2) DEFAULT 0.00,
    
    -- Closing balance
    closing_balance DECIMAL(15,2) DEFAULT 0.00,
    
    -- Audit timestamp
    calculated_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Constraints
    UNIQUE(school_id, account_id, accounting_period_id)
);

COMMENT ON TABLE account_balances IS 'Periodic account balances for quick financial reporting';

-- ============================================
-- TRIAL BALANCE SNAPSHOTS
-- Point-in-time trial balance for reporting
-- ============================================
CREATE TABLE IF NOT EXISTS trial_balance_snapshots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- Snapshot identification
    snapshot_name VARCHAR(200),
    snapshot_date DATE NOT NULL,
    
    -- Period reference
    accounting_period_id UUID REFERENCES accounting_periods(id) ON DELETE SET NULL,
    fiscal_year INTEGER NOT NULL,
    
    -- Totals
    total_debits DECIMAL(15,2) DEFAULT 0.00,
    total_credits DECIMAL(15,2) DEFAULT 0.00,
    
    -- Generated by
    generated_by UUID REFERENCES staff(id) ON DELETE SET NULL,
    
    -- Notes
    notes TEXT,
    
    -- Audit timestamp
    created_at TIMESTAMPTZ DEFAULT NOW()
);

COMMENT ON TABLE trial_balance_snapshots IS 'Point-in-time trial balance snapshots for reporting';

-- ============================================
-- TRIAL BALANCE DETAILS
-- Individual account lines in trial balance
-- ============================================
CREATE TABLE IF NOT EXISTS trial_balance_details (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- Parent snapshot
    snapshot_id UUID NOT NULL REFERENCES trial_balance_snapshots(id) ON DELETE CASCADE,
    
    -- Account reference
    account_id UUID NOT NULL REFERENCES chart_of_accounts(id) ON DELETE CASCADE,
    account_code VARCHAR(50) NOT NULL,
    account_name VARCHAR(200) NOT NULL,
    account_type VARCHAR(20) NOT NULL,
    
    -- Balance amounts
    debit_balance DECIMAL(15,2) DEFAULT 0.00,
    credit_balance DECIMAL(15,2) DEFAULT 0.00,
    
    -- Audit timestamp
    created_at TIMESTAMPTZ DEFAULT NOW()
);

COMMENT ON TABLE trial_balance_details IS 'Individual account lines in trial balance snapshots';

-- ============================================
-- INDEXES
-- ============================================

-- Accounting Periods indexes
CREATE INDEX idx_accounting_periods_school ON accounting_periods(school_id);
CREATE INDEX idx_accounting_periods_dates ON accounting_periods(start_date, end_date);
CREATE INDEX idx_accounting_periods_status ON accounting_periods(status);
CREATE INDEX idx_accounting_periods_current ON accounting_periods(school_id, is_current) WHERE is_current = true;

-- Chart of Accounts indexes
CREATE INDEX idx_chart_of_accounts_school ON chart_of_accounts(school_id);
CREATE INDEX idx_chart_of_accounts_type ON chart_of_accounts(account_type);
CREATE INDEX idx_chart_of_accounts_parent ON chart_of_accounts(parent_account_id);
CREATE INDEX idx_chart_of_accounts_bank ON chart_of_accounts(school_id, is_bank_account) WHERE is_bank_account = true;
CREATE INDEX idx_chart_of_accounts_active ON chart_of_accounts(school_id, is_active) WHERE is_active = true;

-- Journal Entries indexes
CREATE INDEX idx_journal_entries_school ON journal_entries(school_id);
CREATE INDEX idx_journal_entries_period ON journal_entries(accounting_period_id);
CREATE INDEX idx_journal_entries_date ON journal_entries(entry_date);
CREATE INDEX idx_journal_entries_posted ON journal_entries(is_posted);
CREATE INDEX idx_journal_entries_reference ON journal_entries(reference_type, reference_id);
CREATE INDEX idx_journal_entries_created_by ON journal_entries(created_by);

-- Journal Entry Lines indexes
CREATE INDEX idx_journal_entry_lines_entry ON journal_entry_lines(journal_entry_id);
CREATE INDEX idx_journal_entry_lines_account ON journal_entry_lines(account_id);
CREATE INDEX idx_journal_entry_lines_cost_center ON journal_entry_lines(cost_center_id);

-- General Ledger indexes
CREATE INDEX idx_general_ledger_school ON general_ledger(school_id);
CREATE INDEX idx_general_ledger_account ON general_ledger(account_id);
CREATE INDEX idx_general_ledger_date ON general_ledger(entry_date);
CREATE INDEX idx_general_ledger_period ON general_ledger(accounting_period_id);
CREATE INDEX idx_general_ledger_journal ON general_ledger(journal_entry_id);
CREATE INDEX idx_general_ledger_account_date ON general_ledger(account_id, entry_date);

-- Bank Reconciliations indexes
CREATE INDEX idx_bank_reconciliations_school ON bank_reconciliations(school_id);
CREATE INDEX idx_bank_reconciliations_account ON bank_reconciliations(bank_account_id);
CREATE INDEX idx_bank_reconciliations_date ON bank_reconciliations(statement_date);
CREATE INDEX idx_bank_reconciliations_status ON bank_reconciliations(is_reconciled);

-- Bank Reconciliation Items indexes
CREATE INDEX idx_bank_reconciliation_items_recon ON bank_reconciliation_items(reconciliation_id);
CREATE INDEX idx_bank_reconciliation_items_type ON bank_reconciliation_items(transaction_type);
CREATE INDEX idx_bank_reconciliation_items_matched ON bank_reconciliation_items(is_matched);

-- Cost Centers indexes
CREATE INDEX idx_cost_centers_school ON cost_centers(school_id);
CREATE INDEX idx_cost_centers_active ON cost_centers(school_id, is_active) WHERE is_active = true;
CREATE INDEX idx_cost_centers_parent ON cost_centers(parent_cost_center_id);

-- Budgets indexes
CREATE INDEX idx_budgets_school ON budgets(school_id);
CREATE INDEX idx_budgets_account ON budgets(account_id);
CREATE INDEX idx_budgets_period ON budgets(accounting_period_id);
CREATE INDEX idx_budgets_cost_center ON budgets(cost_center_id);
CREATE INDEX idx_budgets_fiscal_year ON budgets(school_id, fiscal_year);

-- Account Balances indexes
CREATE INDEX idx_account_balances_school ON account_balances(school_id);
CREATE INDEX idx_account_balances_account ON account_balances(account_id);
CREATE INDEX idx_account_balances_period ON account_balances(accounting_period_id);

-- Trial Balance indexes
CREATE INDEX idx_trial_balance_snapshots_school ON trial_balance_snapshots(school_id);
CREATE INDEX idx_trial_balance_snapshots_period ON trial_balance_snapshots(accounting_period_id);
CREATE INDEX idx_trial_balance_details_snapshot ON trial_balance_details(snapshot_id);
CREATE INDEX idx_trial_balance_details_account ON trial_balance_details(account_id);

-- ============================================
-- TRIGGERS FOR UPDATED_AT
-- ============================================

CREATE TRIGGER update_accounting_periods_updated_at BEFORE UPDATE ON accounting_periods
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_chart_of_accounts_updated_at BEFORE UPDATE ON chart_of_accounts
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_journal_entries_updated_at BEFORE UPDATE ON journal_entries
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_bank_reconciliations_updated_at BEFORE UPDATE ON bank_reconciliations
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_cost_centers_updated_at BEFORE UPDATE ON cost_centers
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_budgets_updated_at BEFORE UPDATE ON budgets
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- FUNCTIONS FOR FINANCIAL CALCULATIONS
-- ============================================

-- Function to update account current balance
CREATE OR REPLACE FUNCTION update_account_balance()
RETURNS TRIGGER AS $$
BEGIN
    -- Calculate new balance based on account type
    UPDATE chart_of_accounts 
    SET current_balance = COALESCE(
        (SELECT 
            CASE 
                WHEN ca.normal_balance = 'debit' THEN
                    COALESCE(SUM(gl.debit_amount), 0) - COALESCE(SUM(gl.credit_amount), 0)
                ELSE
                    COALESCE(SUM(gl.credit_amount), 0) - COALESCE(SUM(gl.debit_amount), 0)
            END
        FROM general_ledger gl
        WHERE gl.account_id = COALESCE(NEW.account_id, OLD.account_id)
        ), 0
    ),
    updated_at = NOW()
    WHERE id = COALESCE(NEW.account_id, OLD.account_id);
    
    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

-- Trigger to auto-update account balance when GL is modified
DROP TRIGGER IF EXISTS trigger_update_account_balance ON general_ledger;
CREATE TRIGGER trigger_update_account_balance
    AFTER INSERT OR UPDATE OR DELETE ON general_ledger
    FOR EACH ROW
    EXECUTE FUNCTION update_account_balance();

-- ============================================
-- DEFAULT CHART OF ACCOUNTS INSERT
-- Standard accounts for educational institutions
-- ============================================

-- Insert default chart of accounts for demo school
INSERT INTO chart_of_accounts (
    school_id, account_code, account_name, account_type, account_subtype, 
    level, normal_balance, is_active, is_system_account, display_order, description
)
SELECT s.id, a.*
FROM saas_schools s
CROSS JOIN LATERAL (
    VALUES
        -- ASSETS (1000 series)
        ('1000', 'Assets', 'asset', 'asset', 1, 'debit', true, true, 1, 'All assets'),
        ('1100', 'Current Assets', 'asset', 'current_asset', 2, 'debit', true, true, 10, 'Current assets'),
        ('1110', 'Cash on Hand', 'asset', 'current_asset', 3, 'debit', true, true, 11, 'Cash in hand'),
        ('1120', 'Bank Accounts', 'asset', 'current_asset', 3, 'debit', true, true, 12, 'Bank accounts'),
        ('1130', 'Accounts Receivable', 'asset', 'current_asset', 3, 'debit', true, true, 13, 'Fees and other receivables'),
        ('1140', 'Inventory', 'asset', 'current_asset', 3, 'debit', true, true, 14, 'Inventory items'),
        ('1150', 'Prepaid Expenses', 'asset', 'current_asset', 3, 'debit', true, true, 15, 'Prepaid expenses'),
        ('1200', 'Fixed Assets', 'asset', 'fixed_asset', 2, 'debit', true, true, 20, 'Fixed assets'),
        ('1210', 'Land and Building', 'asset', 'fixed_asset', 3, 'debit', true, true, 21, 'Land and buildings'),
        ('1220', 'Furniture and Fixtures', 'asset', 'fixed_asset', 3, 'debit', true, true, 22, 'Furniture and fixtures'),
        ('1230', 'Equipment', 'asset', 'fixed_asset', 3, 'debit', true, true, 23, 'Equipment and machinery'),
        ('1240', 'Vehicles', 'asset', 'fixed_asset', 3, 'debit', true, true, 24, 'Vehicles'),
        ('1250', 'Computer Equipment', 'asset', 'fixed_asset', 3, 'debit', true, true, 25, 'Computers and IT equipment'),
        ('1290', 'Accumulated Depreciation', 'asset', 'fixed_asset', 3, 'credit', true, true, 29, 'Accumulated depreciation (contra-asset)'),
        
        -- LIABILITIES (2000 series)
        ('2000', 'Liabilities', 'liability', 'liability', 1, 'credit', true, true, 100, 'All liabilities'),
        ('2100', 'Current Liabilities', 'liability', 'current_liability', 2, 'credit', true, true, 110, 'Current liabilities'),
        ('2110', 'Accounts Payable', 'liability', 'current_liability', 3, 'credit', true, true, 111, 'Trade payables'),
        ('2120', 'Accrued Expenses', 'liability', 'current_liability', 3, 'credit', true, true, 112, 'Accrued expenses'),
        ('2130', 'Fees Received in Advance', 'liability', 'current_liability', 3, 'credit', true, true, 113, 'Advance fee receipts'),
        ('2140', 'Tax Payable', 'liability', 'current_liability', 3, 'credit', true, true, 114, 'Tax liabilities'),
        ('2200', 'Long-term Liabilities', 'liability', 'long_term_liability', 2, 'credit', true, true, 120, 'Long-term liabilities'),
        ('2210', 'Bank Loans', 'liability', 'long_term_liability', 3, 'credit', true, true, 121, 'Bank loans'),
        ('2220', 'Other Long-term Loans', 'liability', 'long_term_liability', 3, 'credit', true, true, 122, 'Other long-term loans'),
        
        -- EQUITY (3000 series)
        ('3000', 'Equity', 'equity', 'equity', 1, 'credit', true, true, 200, 'Owner equity'),
        ('3100', 'Capital', 'equity', 'equity', 2, 'credit', true, true, 210, 'Capital account'),
        ('3200', 'Retained Earnings', 'equity', 'equity', 2, 'credit', true, true, 220, 'Retained earnings'),
        ('3300', 'Current Year Earnings', 'equity', 'equity', 2, 'credit', true, true, 230, 'Current year profit/loss'),
        
        -- REVENUE (4000 series)
        ('4000', 'Revenue', 'revenue', 'revenue', 1, 'credit', true, true, 300, 'All revenue'),
        ('4100', 'Tuition Fees', 'revenue', 'revenue', 2, 'credit', true, true, 310, 'Tuition fee income'),
        ('4200', 'Admission Fees', 'revenue', 'revenue', 2, 'credit', true, true, 320, 'Admission fee income'),
        ('4300', 'Transport Fees', 'revenue', 'revenue', 2, 'credit', true, true, 330, 'Transport fee income'),
        ('4400', 'Hostel Fees', 'revenue', 'revenue', 2, 'credit', true, true, 340, 'Hostel fee income'),
        ('4500', 'Examination Fees', 'revenue', 'revenue', 2, 'credit', true, true, 350, 'Examination fee income'),
        ('4600', 'Library Fees', 'revenue', 'revenue', 2, 'credit', true, true, 360, 'Library fee income'),
        ('4700', 'Other Income', 'revenue', 'revenue', 2, 'credit', true, true, 370, 'Miscellaneous income'),
        ('4800', 'Interest Income', 'revenue', 'revenue', 2, 'credit', true, true, 380, 'Interest earned'),
        
        -- EXPENSES (5000 series)
        ('5000', 'Expenses', 'expense', 'expense', 1, 'debit', true, true, 400, 'All expenses'),
        ('5100', 'Salary and Wages', 'expense', 'expense', 2, 'debit', true, true, 410, 'Staff salaries and wages'),
        ('5110', 'Staff Benefits', 'expense', 'expense', 3, 'debit', true, true, 411, 'Employee benefits'),
        ('5120', 'Staff Training', 'expense', 'expense', 3, 'debit', true, true, 412, 'Training expenses'),
        ('5200', 'Administrative Expenses', 'expense', 'expense', 2, 'debit', true, true, 420, 'Administrative costs'),
        ('5210', 'Office Supplies', 'expense', 'expense', 3, 'debit', true, true, 421, 'Office supplies'),
        ('5220', 'Printing and Stationery', 'expense', 'expense', 3, 'debit', true, true, 422, 'Printing and stationery'),
        ('5230', 'Communication Expenses', 'expense', 'expense', 3, 'debit', true, true, 423, 'Telephone and internet'),
        ('5240', 'Legal and Professional Fees', 'expense', 'expense', 3, 'debit', true, true, 424, 'Legal and professional fees'),
        ('5250', 'Insurance', 'expense', 'expense', 3, 'debit', true, true, 425, 'Insurance premiums'),
        ('5260', 'Rent and Utilities', 'expense', 'expense', 3, 'debit', true, true, 426, 'Rent, electricity, water'),
        ('5300', 'Maintenance Expenses', 'expense', 'expense', 2, 'debit', true, true, 430, 'Maintenance and repairs'),
        ('5400', 'Transportation Expenses', 'expense', 'expense', 2, 'debit', true, true, 440, 'Transport costs'),
        ('5500', 'Educational Materials', 'expense', 'expense', 2, 'debit', true, true, 450, 'Books and materials'),
        ('5600', 'Marketing and Promotion', 'expense', 'expense', 2, 'debit', true, true, 460, 'Marketing expenses'),
        ('5700', 'Depreciation Expense', 'expense', 'expense', 2, 'debit', true, true, 470, 'Depreciation charges'),
        ('5800', 'Bank Charges', 'expense', 'expense', 2, 'debit', true, true, 480, 'Bank fees and charges'),
        ('5900', 'Miscellaneous Expenses', 'expense', 'expense', 2, 'debit', true, true, 490, 'Other expenses')
) AS a(account_code, account_name, account_type, account_subtype, level, normal_balance, is_active, is_system_account, display_order, description)
WHERE s.subdomain = 'demo'
ON CONFLICT (school_id, account_code) DO NOTHING;

-- Update parent_account_id relationships for the chart of accounts
UPDATE chart_of_accounts ca
SET parent_account_id = parent.id
FROM chart_of_accounts parent
WHERE ca.school_id = parent.school_id
  AND (
    (ca.account_code LIKE '11%' AND parent.account_code = '1100') OR
    (ca.account_code LIKE '12%' AND parent.account_code = '1200') OR
    (ca.account_code LIKE '21%' AND parent.account_code = '2100') OR
    (ca.account_code LIKE '22%' AND parent.account_code = '2200') OR
    (ca.account_code LIKE '31%' AND parent.account_code = '3000') OR
    (ca.account_code LIKE '32%' AND parent.account_code = '3000') OR
    (ca.account_code LIKE '33%' AND parent.account_code = '3000') OR
    (ca.account_code LIKE '4%' AND parent.account_code = '4000' AND ca.account_code <> '4000') OR
    (ca.account_code LIKE '51%' AND parent.account_code = '5100') OR
    (ca.account_code LIKE '52%' AND parent.account_code = '5200') OR
    (ca.account_code IN ('5300', '5400', '5500', '5600', '5700', '5800', '5900') AND parent.account_code = '5000')
  )
  AND ca.account_code <> parent.account_code;

-- Set top-level parents
UPDATE chart_of_accounts
SET parent_account_id = NULL
WHERE account_code IN ('1000', '2000', '3000', '4000', '5000');

-- Set level 2 accounts' parent to level 1
UPDATE chart_of_accounts ca
SET parent_account_id = parent.id
FROM chart_of_accounts parent
WHERE ca.school_id = parent.school_id
  AND ca.level = 2
  AND parent.level = 1
  AND LEFT(ca.account_code, 1) = LEFT(parent.account_code, 1)
  AND ca.parent_account_id IS NULL;

-- ============================================
-- DEFAULT COST CENTERS
-- ============================================

INSERT INTO cost_centers (school_id, code, name, description, display_order, is_active)
SELECT s.id, c.*
FROM saas_schools s
CROSS JOIN LATERAL (
    VALUES
        ('ADMIN', 'Administration', 'Administrative department', 1, true),
        ('ACADEMIC', 'Academic Affairs', 'Academic and curriculum management', 2, true),
        ('FINANCE', 'Finance', 'Financial management department', 3, true),
        ('ADMISSIONS', 'Admissions', 'Student admissions department', 4, true),
        ('TRANSPORT', 'Transportation', 'School transport services', 5, true),
        ('HOSTEL', 'Hostel', 'Boarding and hostel facilities', 6, true),
        ('LIBRARY', 'Library', 'Library and resource center', 7, true),
        ('SPORTS', 'Sports', 'Sports and physical education', 8, true),
        ('IT', 'Information Technology', 'IT infrastructure and services', 9, true),
        ('MAINTENANCE', 'Maintenance', 'Facility maintenance', 10, true)
) AS c(code, name, description, display_order, is_active)
WHERE s.subdomain = 'demo'
ON CONFLICT (school_id, code) DO NOTHING;

-- ============================================
-- DEFAULT ACCOUNTING PERIOD
-- ============================================

INSERT INTO accounting_periods (
    school_id, period_name, period_code, start_date, end_date, 
    period_type, fiscal_year, status, is_current
)
SELECT s.id, 'Fiscal Year 2024', 'FY2024', '2024-04-01', '2025-03-31', 'yearly', 2024, 'open', true
FROM saas_schools s
WHERE s.subdomain = 'demo'
ON CONFLICT DO NOTHING;
