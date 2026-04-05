-- Inventory Management Module

-- Item Categories
CREATE TABLE IF NOT EXISTS inventory_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    name VARCHAR(100) NOT NULL,
    code VARCHAR(20) NOT NULL,
    description TEXT,
    
    -- Category type
    category_type VARCHAR(50) CHECK (category_type IN ('stationery', 'furniture', 'electronics', 'sports', 'lab_equipment', 'cleaning', 'other')),
    
    parent_category_id UUID REFERENCES inventory_categories(id),
    
    display_order INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, code)
);

-- Inventory Items
CREATE TABLE IF NOT EXISTS inventory_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    item_code VARCHAR(50) NOT NULL,
    name VARCHAR(200) NOT NULL,
    description TEXT,
    
    category_id UUID REFERENCES inventory_categories(id),
    
    -- Specifications
    brand VARCHAR(100),
    model VARCHAR(100),
    unit_of_measure VARCHAR(20) DEFAULT 'pieces', -- pieces, kg, liters, meters, etc.
    
    -- Stock tracking
    current_stock DECIMAL(10,2) DEFAULT 0.00,
    minimum_stock_level DECIMAL(10,2) DEFAULT 0.00,
    maximum_stock_level DECIMAL(10,2),
    reorder_level DECIMAL(10,2) DEFAULT 0.00,
    
    -- Pricing
    purchase_price DECIMAL(10,2),
    selling_price DECIMAL(10,2),
    
    -- Storage
    storage_location VARCHAR(200),
    
    -- Status
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'discontinued', 'out_of_stock')),
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, item_code)
);

-- Suppliers/Vendors
CREATE TABLE IF NOT EXISTS inventory_suppliers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    name VARCHAR(200) NOT NULL,
    code VARCHAR(20),
    
    -- Contact
    contact_person VARCHAR(200),
    phone VARCHAR(50),
    email VARCHAR(100),
    website VARCHAR(200),
    
    -- Address
    address TEXT,
    city VARCHAR(100),
    state VARCHAR(100),
    country VARCHAR(100),
    postal_code VARCHAR(20),
    
    -- Business details
    gst_no VARCHAR(50),
    pan_no VARCHAR(50),
    tax_id VARCHAR(50),
    
    -- Bank details
    bank_name VARCHAR(100),
    account_no VARCHAR(50),
    ifsc_code VARCHAR(20),
    
    -- Status
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'blacklisted')),
    
    remarks TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, code)
);

-- Purchase Orders
CREATE TABLE IF NOT EXISTS inventory_purchase_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    po_no VARCHAR(50) NOT NULL,
    supplier_id UUID NOT NULL REFERENCES inventory_suppliers(id),
    
    -- Dates
    order_date DATE NOT NULL DEFAULT CURRENT_DATE,
    expected_delivery_date DATE,
    actual_delivery_date DATE,
    
    -- Totals
    subtotal DECIMAL(12,2) DEFAULT 0.00,
    tax_amount DECIMAL(12,2) DEFAULT 0.00,
    discount_amount DECIMAL(12,2) DEFAULT 0.00,
    total_amount DECIMAL(12,2) DEFAULT 0.00,
    
    -- Status
    status VARCHAR(20) DEFAULT 'draft' CHECK (status IN ('draft', 'sent', 'partially_received', 'received', 'cancelled')),
    
    -- Approved by
    created_by UUID REFERENCES staff(id),
    approved_by UUID REFERENCES staff(id),
    approved_at TIMESTAMPTZ,
    
    remarks TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, po_no)
);

-- Purchase Order Items
CREATE TABLE IF NOT EXISTS inventory_purchase_order_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    po_id UUID NOT NULL REFERENCES inventory_purchase_orders(id) ON DELETE CASCADE,
    
    item_id UUID NOT NULL REFERENCES inventory_items(id),
    
    quantity DECIMAL(10,2) NOT NULL,
    unit_price DECIMAL(10,2) NOT NULL,
    total_price DECIMAL(12,2) GENERATED ALWAYS AS (quantity * unit_price) STORED,
    
    quantity_received DECIMAL(10,2) DEFAULT 0.00,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Goods Receipt (GRN - Goods Received Note)
CREATE TABLE IF NOT EXISTS inventory_goods_receipts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    grn_no VARCHAR(50) NOT NULL,
    po_id UUID REFERENCES inventory_purchase_orders(id),
    supplier_id UUID NOT NULL REFERENCES inventory_suppliers(id),
    
    receipt_date DATE NOT NULL DEFAULT CURRENT_DATE,
    
    -- Invoice details
    invoice_no VARCHAR(50),
    invoice_date DATE,
    
    -- Totals
    total_amount DECIMAL(12,2),
    
    -- Received by
    received_by UUID REFERENCES staff(id),
    verified_by UUID REFERENCES staff(id),
    
    remarks TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, grn_no)
);

-- Goods Receipt Items
CREATE TABLE IF NOT EXISTS inventory_goods_receipt_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    grn_id UUID NOT NULL REFERENCES inventory_goods_receipts(id) ON DELETE CASCADE,
    
    item_id UUID NOT NULL REFERENCES inventory_items(id),
    po_item_id UUID REFERENCES inventory_purchase_order_items(id),
    
    quantity_received DECIMAL(10,2) NOT NULL,
    unit_price DECIMAL(10,2),
    
    -- Quality check
    accepted_quantity DECIMAL(10,2),
    rejected_quantity DECIMAL(10,2),
    rejection_reason TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Stock Movements (In/Out)
CREATE TABLE IF NOT EXISTS inventory_stock_movements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    item_id UUID NOT NULL REFERENCES inventory_items(id),
    
    -- Movement details
    movement_type VARCHAR(20) NOT NULL CHECK (movement_type IN ('purchase', 'return', 'issue', 'adjustment', 'transfer_in', 'transfer_out', 'damage', 'expired')),
    
    quantity DECIMAL(10,2) NOT NULL, -- Positive for IN, Negative for OUT
    
    -- Reference
    reference_id UUID, -- PO ID, Issue ID, etc.
    reference_type VARCHAR(50), -- 'purchase_order', 'issue', etc.
    
    -- For issues
    issued_to_type VARCHAR(20), -- 'staff', 'student', 'department'
    issued_to_id UUID,
    
    -- Reason for adjustment/damage
    reason TEXT,
    
    -- Date
    movement_date DATE DEFAULT CURRENT_DATE,
    
    -- User
    created_by UUID REFERENCES staff(id),
    
    remarks TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Item Issuing/Issued Items
CREATE TABLE IF NOT EXISTS inventory_item_issues (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    issue_no VARCHAR(50) NOT NULL,
    
    -- Issued to
    issued_to_type VARCHAR(20) NOT NULL CHECK (issued_to_type IN ('staff', 'student', 'department', 'general')),
    staff_id UUID REFERENCES staff(id),
    student_id UUID REFERENCES students(id),
    department_id UUID REFERENCES departments(id),
    
    -- Issue details
    issue_date DATE NOT NULL DEFAULT CURRENT_DATE,
    expected_return_date DATE,
    actual_return_date DATE,
    
    -- Status
    status VARCHAR(20) DEFAULT 'issued' CHECK (status IN ('issued', 'returned', 'partially_returned', 'lost', 'damaged')),
    
    -- Issued by
    issued_by UUID REFERENCES staff(id),
    received_by UUID REFERENCES staff(id),
    
    remarks TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, issue_no)
);

-- Item Issue Details
CREATE TABLE IF NOT EXISTS inventory_item_issue_details (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    issue_id UUID NOT NULL REFERENCES inventory_item_issues(id) ON DELETE CASCADE,
    
    item_id UUID NOT NULL REFERENCES inventory_items(id),
    
    quantity_issued DECIMAL(10,2) NOT NULL,
    quantity_returned DECIMAL(10,2) DEFAULT 0.00,
    
    -- Condition
    condition_on_issue VARCHAR(20),
    condition_on_return VARCHAR(20),
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Stock Adjustments
CREATE TABLE IF NOT EXISTS inventory_stock_adjustments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    adjustment_no VARCHAR(50) NOT NULL,
    
    item_id UUID NOT NULL REFERENCES inventory_items(id),
    
    -- Adjustment details
    current_stock DECIMAL(10,2) NOT NULL,
    adjusted_stock DECIMAL(10,2) NOT NULL,
    difference DECIMAL(10,2) GENERATED ALWAYS AS (adjusted_stock - current_stock) STORED,
    
    -- Reason
    adjustment_type VARCHAR(50) CHECK (adjustment_type IN ('damage', 'expired', 'lost', 'found', 'correction', 'other')),
    reason TEXT,
    
    adjustment_date DATE DEFAULT CURRENT_DATE,
    
    -- Approved by
    created_by UUID REFERENCES staff(id),
    approved_by UUID REFERENCES staff(id),
    approved_at TIMESTAMPTZ,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, adjustment_no)
);

-- Create indexes
CREATE INDEX idx_inventory_categories_school ON inventory_categories(school_id);
CREATE INDEX idx_inventory_categories_parent ON inventory_categories(parent_category_id);
CREATE INDEX idx_inventory_items_school ON inventory_items(school_id);
CREATE INDEX idx_inventory_items_category ON inventory_items(category_id);
CREATE INDEX idx_inventory_items_status ON inventory_items(status);
CREATE INDEX idx_inventory_suppliers_school ON inventory_suppliers(school_id);
CREATE INDEX idx_inventory_purchase_orders_school ON inventory_purchase_orders(school_id);
CREATE INDEX idx_inventory_purchase_orders_supplier ON inventory_purchase_orders(supplier_id);
CREATE INDEX idx_inventory_purchase_orders_status ON inventory_purchase_orders(status);
CREATE INDEX idx_inventory_goods_receipts_school ON inventory_goods_receipts(school_id);
CREATE INDEX idx_inventory_goods_receipts_po ON inventory_goods_receipts(po_id);
CREATE INDEX idx_inventory_stock_movements_school ON inventory_stock_movements(school_id);
CREATE INDEX idx_inventory_stock_movements_item ON inventory_stock_movements(item_id);
CREATE INDEX idx_inventory_stock_movements_date ON inventory_stock_movements(movement_date);
CREATE INDEX idx_inventory_item_issues_school ON inventory_item_issues(school_id);
CREATE INDEX idx_inventory_item_issues_staff ON inventory_item_issues(staff_id);
CREATE INDEX idx_inventory_item_issues_student ON inventory_item_issues(student_id);
CREATE INDEX idx_inventory_item_adjustments_school ON inventory_stock_adjustments(school_id);

-- Create triggers
CREATE TRIGGER update_inventory_categories_updated_at BEFORE UPDATE ON inventory_categories
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_inventory_items_updated_at BEFORE UPDATE ON inventory_items
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_inventory_suppliers_updated_at BEFORE UPDATE ON inventory_suppliers
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_inventory_purchase_orders_updated_at BEFORE UPDATE ON inventory_purchase_orders
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_inventory_goods_receipts_updated_at BEFORE UPDATE ON inventory_goods_receipts
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_inventory_item_issues_updated_at BEFORE UPDATE ON inventory_item_issues
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
