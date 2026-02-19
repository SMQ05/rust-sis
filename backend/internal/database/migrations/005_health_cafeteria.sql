-- ============================================
-- HEALTH & CAFETERIA MODULE MIGRATION
-- ============================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================
-- ENUMERATION TYPES
-- ============================================

DO $$
BEGIN
    -- Blood Type
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'blood_type') THEN
        CREATE TYPE blood_type AS ENUM ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'unknown');
    END IF;

    -- Allergy Severity
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'allergy_severity') THEN
        CREATE TYPE allergy_severity AS ENUM ('mild', 'moderate', 'severe', 'critical');
    END IF;

    -- Allergy Type
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'allergy_type') THEN
        CREATE TYPE allergy_type AS ENUM ('food', 'drug', 'environmental', 'insect', 'latex', 'other');
    END IF;

    -- Condition Status
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'condition_status') THEN
        CREATE TYPE condition_status AS ENUM ('active', 'managed', 'resolved', 'chronic');
    END IF;

    -- Medication Frequency
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'medication_frequency') THEN
        CREATE TYPE medication_frequency AS ENUM ('once', 'daily', 'BID', 'TID', 'QID', 'PRN', 'weekly', 'monthly', 'custom');
    END IF;

    -- Visit Type
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'visit_type') THEN
        CREATE TYPE visit_type AS ENUM ('illness', 'injury', 'medication', 'checkup', 'emergency', 'follow_up', 'chronic_care', 'other');
    END IF;

    -- Visit Outcome
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'visit_outcome') THEN
        CREATE TYPE visit_outcome AS ENUM ('returned_to_class', 'sent_home', 'hospital_referral', 'parent_called', 'emergency_services', 'rest_in_office');
    END IF;

    -- Vaccination Status
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'vaccination_status') THEN
        CREATE TYPE vaccination_status AS ENUM ('completed', 'pending', 'overdue', 'exempt', 'declined');
    END IF;

    -- Meal Type
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'meal_type') THEN
        CREATE TYPE meal_type AS ENUM ('breakfast', 'lunch', 'dinner', 'snack', 'ala_carte');
    END IF;

    -- Menu Item Category
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'menu_item_category') THEN
        CREATE TYPE menu_item_category AS ENUM ('entree', 'side', 'vegetable', 'fruit', 'grain', 'protein', 'dairy', 'beverage', 'dessert', 'special');
    END IF;

    -- Allergen Type
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'allergen_type') THEN
        CREATE TYPE allergen_type AS ENUM ('milk', 'eggs', 'fish', 'shellfish', 'tree_nuts', 'peanuts', 'wheat', 'soy', 'sesame', 'gluten', 'none');
    END IF;

    -- Meal Plan Type
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'meal_plan_type') THEN
        CREATE TYPE meal_plan_type AS ENUM ('full', 'reduced', 'free', 'paid', 'staff', 'visitor');
    END IF;

    -- Transaction Type
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'cafeteria_transaction_type') THEN
        CREATE TYPE cafeteria_transaction_type AS ENUM ('purchase', 'refund', 'deposit', 'free', 'discount');
    END IF;

    -- Payment Method
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'cafeteria_payment_method_enum') THEN
        CREATE TYPE cafeteria_payment_method AS ENUM ('cash', 'card', 'wallet', 'meal_plan', 'free', 'charge');
    END IF;
END$$;

-- ============================================
-- HEALTH MODULE TABLES
-- ============================================

-- Student Health Records table (PHI - HIPAA protected)
CREATE TABLE IF NOT EXISTS student_health_records (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    student_id UUID NOT NULL UNIQUE,
    
    -- Basic Health Info
    blood_type blood_type,
    height_cm DECIMAL(5,2),
    weight_kg DECIMAL(5,2),
    bmi DECIMAL(4,2),
    
    -- Emergency Information
    primary_physician_name VARCHAR(255),
    primary_physician_phone VARCHAR(50),
    preferred_hospital VARCHAR(255),
    preferred_hospital_phone VARCHAR(50),
    
    -- Consent and Permissions
    medical_consent_signed BOOLEAN DEFAULT false,
    medication_consent_signed BOOLEAN DEFAULT false,
    emergency_treatment_consent BOOLEAN DEFAULT false,
    photo_consent BOOLEAN DEFAULT false,
    
    -- HIPAA Audit Fields
    last_accessed_at TIMESTAMPTZ,
    last_accessed_by UUID,
    access_count INTEGER DEFAULT 0,
    
    -- Record Status
    is_active BOOLEAN DEFAULT true,
    confidential_notes TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID
);

-- Vaccination Records table
CREATE TABLE IF NOT EXISTS vaccination_records (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    student_id UUID NOT NULL,
    
    vaccine_name VARCHAR(255) NOT NULL,
    vaccine_code VARCHAR(50),
    dose_number INTEGER DEFAULT 1,
    total_doses INTEGER DEFAULT 1,
    
    date_administered DATE NOT NULL,
    date_valid_until DATE,
    
    administered_by VARCHAR(255),
    administered_at VARCHAR(255),
    lot_number VARCHAR(100),
    
    status vaccination_status DEFAULT 'completed',
    exemption_reason TEXT,
    exemption_valid_until DATE,
    
    document_url TEXT,
    verified_by UUID,
    verified_at TIMESTAMPTZ,
    notes TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

-- Allergies table
CREATE TABLE IF NOT EXISTS allergies (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    student_id UUID NOT NULL,
    
    allergy_type allergy_type NOT NULL,
    allergen VARCHAR(255) NOT NULL,
    severity allergy_severity NOT NULL,
    
    -- Reaction details
    reaction_description TEXT NOT NULL,
    onset_time VARCHAR(100),
    
    -- Management
    treatment TEXT,
    avoidance_measures TEXT,
    epipen_required BOOLEAN DEFAULT false,
    epipen_location VARCHAR(255),
    
    -- Cafeteria alerts
    cafeteria_alert BOOLEAN DEFAULT true,
    kitchen_alert BOOLEAN DEFAULT true,
    
    diagnosed_by VARCHAR(255),
    diagnosed_date DATE,
    last_reaction_date DATE,
    
    is_active BOOLEAN DEFAULT true,
    notes TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

-- Medical Conditions table
CREATE TABLE IF NOT EXISTS medical_conditions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    student_id UUID NOT NULL,
    
    condition_name VARCHAR(255) NOT NULL,
    icd10_code VARCHAR(20),
    
    status condition_status NOT NULL,
    severity VARCHAR(50),
    
    diagnosed_date DATE,
    diagnosed_by VARCHAR(255),
    
    description TEXT,
    symptoms TEXT,
    restrictions TEXT,
    accommodations TEXT,
    
    emergency_action TEXT,
    emergency_contact VARCHAR(50),
    
    is_communicable BOOLEAN DEFAULT false,
    requires_monitoring BOOLEAN DEFAULT false,
    
    last_updated_by UUID,
    last_updated_at TIMESTAMPTZ,
    
    is_active BOOLEAN DEFAULT true,
    confidential BOOLEAN DEFAULT false,
    notes TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

-- Medications table
CREATE TABLE IF NOT EXISTS medications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    student_id UUID NOT NULL,
    
    medication_name VARCHAR(255) NOT NULL,
    generic_name VARCHAR(255),
    dosage VARCHAR(100) NOT NULL,
    form VARCHAR(50),
    
    frequency medication_frequency NOT NULL,
    custom_schedule VARCHAR(255),
    administration_route VARCHAR(50),
    
    prescribed_by VARCHAR(255) NOT NULL,
    prescribed_date DATE NOT NULL,
    prescription_expiry DATE,
    
    -- School administration
    administer_at_school BOOLEAN DEFAULT false,
    school_dose_time VARCHAR(100),
    storage_location VARCHAR(255),
    current_supply INTEGER,
    
    side_effects TEXT,
    special_instructions TEXT,
    
    parent_consent BOOLEAN DEFAULT false,
    consent_date TIMESTAMPTZ,
    consent_document_url TEXT,
    
    is_active BOOLEAN DEFAULT true,
    discontinued_date DATE,
    discontinued_reason TEXT,
    notes TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

-- Health Visits table (Nurse office visits)
CREATE TABLE IF NOT EXISTS health_visits (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    student_id UUID NOT NULL,
    
    visit_date DATE NOT NULL,
    visit_time TIME NOT NULL,
    
    visit_type visit_type NOT NULL,
    chief_complaint TEXT NOT NULL,
    
    -- Assessment
    symptoms TEXT,
    vital_signs JSONB DEFAULT '{}',
    assessment TEXT,
    
    -- Treatment
    treatment_given TEXT,
    medications_given JSONB DEFAULT '[]',
    first_aid_provided BOOLEAN DEFAULT false,
    
    -- Outcome
    outcome visit_outcome NOT NULL,
    discharge_time TIMESTAMPTZ,
    
    -- Parent notification
    parent_notified BOOLEAN DEFAULT false,
    parent_contacted_at TIMESTAMPTZ,
    parent_contact_method VARCHAR(20),
    parent_response TEXT,
    
    -- Follow-up
    follow_up_required BOOLEAN DEFAULT false,
    follow_up_instructions TEXT,
    follow_up_date DATE,
    
    -- Referrals
    referred_to VARCHAR(255),
    referral_reason TEXT,
    
    -- HIPAA audit
    created_by UUID NOT NULL,
    
    is_confidential BOOLEAN DEFAULT false,
    confidential_reason TEXT,
    
    attachments JSONB DEFAULT '[]',
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Emergency Contacts table
CREATE TABLE IF NOT EXISTS emergency_contacts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    student_id UUID NOT NULL,
    
    contact_name VARCHAR(255) NOT NULL,
    relationship VARCHAR(50) NOT NULL,
    
    priority INTEGER DEFAULT 1,
    is_emergency_contact BOOLEAN DEFAULT true,
    is_pickup_authorized BOOLEAN DEFAULT false,
    
    phone_primary VARCHAR(50) NOT NULL,
    phone_secondary VARCHAR(50),
    phone_work VARCHAR(50),
    
    email VARCHAR(255),
    address TEXT,
    
    employer VARCHAR(255),
    work_schedule TEXT,
    
    special_instructions TEXT,
    language VARCHAR(50),
    
    is_active BOOLEAN DEFAULT true,
    verified_at TIMESTAMPTZ,
    notes TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

-- Health Insurance table
CREATE TABLE IF NOT EXISTS health_insurances (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    student_id UUID NOT NULL,
    
    insurance_type VARCHAR(50) NOT NULL,
    provider_name VARCHAR(255) NOT NULL,
    policy_number VARCHAR(100) NOT NULL,
    group_number VARCHAR(100),
    
    policy_holder_name VARCHAR(255) NOT NULL,
    policy_holder_relationship VARCHAR(50),
    
    effective_date DATE,
    expiration_date DATE,
    
    copay_amount DECIMAL(8,2),
    deductible_amount DECIMAL(10,2),
    
    coverage_details TEXT,
    pre_auth_required BOOLEAN DEFAULT false,
    
    insurance_card_front_url TEXT,
    insurance_card_back_url TEXT,
    
    is_primary BOOLEAN DEFAULT true,
    is_active BOOLEAN DEFAULT true,
    
    verification_status VARCHAR(20),
    verified_at TIMESTAMPTZ,
    verified_by UUID,
    
    notes TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

-- Health Audit Log table (HIPAA compliance)
CREATE TABLE IF NOT EXISTS health_audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    
    user_id UUID NOT NULL,
    user_role VARCHAR(50) NOT NULL,
    
    action VARCHAR(50) NOT NULL, -- view, create, update, delete
    resource_type VARCHAR(50) NOT NULL, -- health_record, vaccination, etc.
    resource_id UUID NOT NULL,
    student_id UUID NOT NULL,
    
    access_reason TEXT,
    changes_made JSONB DEFAULT '{}',
    
    ip_address INET,
    user_agent TEXT,
    session_id VARCHAR(255),
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- CAFETERIA MODULE TABLES
-- ============================================

-- Menu Items table
CREATE TABLE IF NOT EXISTS menu_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    
    name VARCHAR(255) NOT NULL,
    description TEXT,
    category menu_item_category NOT NULL,
    meal_types TEXT[],
    
    -- Nutritional Information (per serving)
    serving_size VARCHAR(100),
    calories DECIMAL(6,1),
    total_fat_g DECIMAL(5,2),
    saturated_fat_g DECIMAL(5,2),
    trans_fat_g DECIMAL(5,2),
    cholesterol_mg DECIMAL(6,2),
    sodium_mg DECIMAL(6,2),
    total_carbs_g DECIMAL(5,2),
    dietary_fiber_g DECIMAL(5,2),
    sugars_g DECIMAL(5,2),
    protein_g DECIMAL(5,2),
    
    -- Micronutrients (% Daily Value)
    vitamin_a_percent INTEGER,
    vitamin_c_percent INTEGER,
    calcium_percent INTEGER,
    iron_percent INTEGER,
    
    -- Allergens
    contains_allergens allergen_type[],
    may_contain allergen_type[],
    allergen_warning TEXT,
    
    -- Dietary Flags
    is_vegetarian BOOLEAN DEFAULT false,
    is_vegan BOOLEAN DEFAULT false,
    is_gluten_free BOOLEAN DEFAULT false,
    is_dairy_free BOOLEAN DEFAULT false,
    is_nut_free BOOLEAN DEFAULT false,
    is_halal BOOLEAN DEFAULT false,
    is_kosher BOOLEAN DEFAULT false,
    is_low_sodium BOOLEAN DEFAULT false,
    is_diabetic_friendly BOOLEAN DEFAULT false,
    
    -- Pricing
    base_price DECIMAL(8,2) DEFAULT 0,
    student_price DECIMAL(8,2) DEFAULT 0,
    staff_price DECIMAL(8,2) DEFAULT 0,
    visitor_price DECIMAL(8,2) DEFAULT 0,
    
    -- Menu Management
    is_active BOOLEAN DEFAULT true,
    is_available_daily BOOLEAN DEFAULT false,
    preparation_time INTEGER,
    recipe_url TEXT,
    image_url TEXT,
    
    ingredients TEXT,
    preparation_notes TEXT,
    
    popularity_score DECIMAL(3,2) DEFAULT 0,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

-- Daily Menus table
CREATE TABLE IF NOT EXISTS daily_menus (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    
    menu_date DATE NOT NULL,
    meal_type meal_type NOT NULL,
    
    name VARCHAR(255),
    description TEXT,
    
    -- Special flags
    is_special_event BOOLEAN DEFAULT false,
    event_name VARCHAR(255),
    
    -- Nutritional summary for the complete meal
    total_calories DECIMAL(6,1),
    total_protein_g DECIMAL(5,2),
    
    -- Status
    is_published BOOLEAN DEFAULT false,
    published_at TIMESTAMPTZ,
    published_by UUID,
    
    is_active BOOLEAN DEFAULT true,
    
    -- Ordering/POS
    available_from TIMESTAMPTZ,
    available_until TIMESTAMPTZ,
    
    notes TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, menu_date, meal_type)
);

-- Daily Menu Items table (junction table)
CREATE TABLE IF NOT EXISTS daily_menu_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    daily_menu_id UUID NOT NULL REFERENCES daily_menus(id) ON DELETE CASCADE,
    menu_item_id UUID NOT NULL REFERENCES menu_items(id),
    
    display_order INTEGER DEFAULT 0,
    is_required BOOLEAN DEFAULT false,
    is_recommended BOOLEAN DEFAULT false,
    
    -- Day-specific overrides
    override_price DECIMAL(8,2),
    override_name VARCHAR(255),
    special_preparation TEXT,
    
    -- Quantity limits
    max_servings INTEGER,
    current_servings INTEGER DEFAULT 0,
    
    is_available BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Meal Plans table
CREATE TABLE IF NOT EXISTS meal_plans (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    student_id UUID NOT NULL,
    
    plan_type meal_plan_type NOT NULL,
    plan_name VARCHAR(100) NOT NULL,
    
    -- Coverage
    breakfast_included BOOLEAN DEFAULT false,
    lunch_included BOOLEAN DEFAULT false,
    dinner_included BOOLEAN DEFAULT false,
    snack_included BOOLEAN DEFAULT false,
    
    -- Validity
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    academic_year VARCHAR(20),
    
    -- Limits
    daily_meal_limit INTEGER DEFAULT 1,
    weekly_meal_limit INTEGER,
    total_meal_limit INTEGER,
    
    -- Usage tracking
    meals_used INTEGER DEFAULT 0,
    meals_remaining INTEGER,
    last_used_at TIMESTAMPTZ,
    last_used_date DATE,
    
    -- Financial
    price DECIMAL(10,2),
    balance DECIMAL(10,2) DEFAULT 0,
    auto_recharge BOOLEAN DEFAULT false,
    auto_recharge_amount DECIMAL(10,2),
    
    -- Restrictions
    restricted_items TEXT[],
    dietary_notes TEXT,
    
    status VARCHAR(20) DEFAULT 'active',
    suspended_at TIMESTAMPTZ,
    suspended_reason TEXT,
    
    payment_method VARCHAR(50),
    billing_family_id UUID,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

-- Meal Transactions table (POS)
CREATE TABLE IF NOT EXISTS meal_transactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    
    transaction_type cafeteria_transaction_type NOT NULL,
    transaction_number VARCHAR(50) UNIQUE NOT NULL,
    
    -- Who
    student_id UUID,
    staff_id UUID,
    visitor_name VARCHAR(255),
    
    -- Financial
    subtotal DECIMAL(8,2) NOT NULL,
    tax_amount DECIMAL(8,2) DEFAULT 0,
    discount_amount DECIMAL(8,2) DEFAULT 0,
    total_amount DECIMAL(8,2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'USD',
    
    -- Payment
    payment_method cafeteria_payment_method_enum NOT NULL,
    meal_plan_id UUID,
    
    amount_tendered DECIMAL(8,2),
    change_due DECIMAL(8,2),
    
    -- Point of sale info
    pos_terminal_id VARCHAR(100),
    cashier_id UUID NOT NULL,
    
    -- Timing
    transaction_date DATE NOT NULL,
    transaction_time TIME NOT NULL,
    voided_at TIMESTAMPTZ,
    voided_by UUID,
    void_reason TEXT,
    
    -- Meal period
    meal_type meal_type NOT NULL,
    daily_menu_id UUID,
    
    -- Allergy alerts triggered
    allergy_alerts_triggered TEXT[],
    alert_acknowledged BOOLEAN DEFAULT false,
    alert_acknowledged_by UUID,
    
    -- Receipt
    receipt_printed BOOLEAN DEFAULT false,
    receipt_number VARCHAR(50),
    
    notes TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Meal Transaction Items table
CREATE TABLE IF NOT EXISTS meal_transaction_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    transaction_id UUID NOT NULL REFERENCES meal_transactions(id) ON DELETE CASCADE,
    menu_item_id UUID NOT NULL REFERENCES menu_items(id),
    
    quantity INTEGER DEFAULT 1,
    unit_price DECIMAL(8,2) NOT NULL,
    subtotal DECIMAL(8,2) NOT NULL,
    discount_amount DECIMAL(8,2) DEFAULT 0,
    total_price DECIMAL(8,2) NOT NULL,
    
    special_instructions TEXT,
    
    is_returned BOOLEAN DEFAULT false,
    returned_at TIMESTAMPTZ,
    return_reason TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Dietary Restrictions table
CREATE TABLE IF NOT EXISTS dietary_restrictions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    student_id UUID NOT NULL,
    
    restriction_type VARCHAR(50) NOT NULL,
    
    -- Specific restrictions
    restricted_allergens allergen_type[],
    restricted_ingredients TEXT[],
    restricted_items TEXT[],
    
    -- Alternative requirements
    required_textures TEXT[],
    special_diet VARCHAR(100),
    calorie_limit INTEGER,
    sodium_limit_mg INTEGER,
    
    -- Documentation
    medical_documentation_required BOOLEAN DEFAULT false,
    medical_documentation_url TEXT,
    prescribed_by VARCHAR(255),
    prescription_date DATE,
    
    -- Alert settings
    cafeteria_alert_level VARCHAR(20) DEFAULT 'warning',
    pos_alert_enabled BOOLEAN DEFAULT true,
    kitchen_alert_enabled BOOLEAN DEFAULT true,
    parent_notification BOOLEAN DEFAULT true,
    
    -- Emergency protocol
    emergency_symptoms TEXT,
    emergency_treatment TEXT,
    emergency_contact_id UUID,
    
    approved_substitutions TEXT[],
    notes TEXT,
    
    is_active BOOLEAN DEFAULT true,
    verified_by UUID,
    verified_at TIMESTAMPTZ,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

-- Nutritional Goals table
CREATE TABLE IF NOT EXISTS nutritional_goals (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    student_id UUID,
    grade_level VARCHAR(50),
    
    goal_name VARCHAR(100) NOT NULL,
    goal_type VARCHAR(50) NOT NULL,
    
    -- Daily targets
    target_calories DECIMAL(6,1),
    min_calories DECIMAL(6,1),
    max_calories DECIMAL(6,1),
    
    target_protein_g DECIMAL(5,2),
    min_protein_g DECIMAL(5,2),
    
    target_carbs_g DECIMAL(5,2),
    target_fat_g DECIMAL(5,2),
    target_fiber_g DECIMAL(5,2),
    
    max_sodium_mg DECIMAL(6,2),
    max_sugar_g DECIMAL(5,2),
    
    -- Meal distribution
    breakfast_calories_percent INTEGER,
    lunch_calories_percent INTEGER,
    snack_calories_percent INTEGER,
    
    -- USDA requirements compliance
    usda_compliant BOOLEAN DEFAULT false,
    usda_program VARCHAR(50),
    
    valid_from DATE NOT NULL,
    valid_until DATE,
    
    is_active BOOLEAN DEFAULT true,
    notes TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Student Nutrition Summaries table
CREATE TABLE IF NOT EXISTS student_nutrition_summaries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    student_id UUID NOT NULL,
    
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,
    period_type VARCHAR(20) NOT NULL,
    
    -- Aggregated stats
    total_meals INTEGER,
    total_calories DECIMAL(8,1),
    avg_calories_per_meal DECIMAL(6,1),
    total_protein_g DECIMAL(6,2),
    total_carbs_g DECIMAL(6,2),
    total_fat_g DECIMAL(6,2),
    
    -- Goal compliance
    goal_compliance_percent DECIMAL(5,2),
    days_within_goal INTEGER,
    days_exceeded_goal INTEGER,
    days_below_goal INTEGER,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- INDEXES
-- ============================================

-- Health record indexes
CREATE INDEX IF NOT EXISTS idx_health_records_tenant ON student_health_records(tenant_id);
CREATE INDEX IF NOT EXISTS idx_health_records_school ON student_health_records(school_id);
CREATE INDEX IF NOT EXISTS idx_health_records_student ON student_health_records(student_id);

-- Vaccination indexes
CREATE INDEX IF NOT EXISTS idx_vaccinations_tenant ON vaccination_records(tenant_id);
CREATE INDEX IF NOT EXISTS idx_vaccinations_school ON vaccination_records(school_id);
CREATE INDEX IF NOT EXISTS idx_vaccinations_student ON vaccination_records(student_id);
CREATE INDEX IF NOT EXISTS idx_vaccinations_status ON vaccination_records(status) WHERE status IN ('overdue', 'pending');
CREATE INDEX IF NOT EXISTS idx_vaccinations_date ON vaccination_records(date_administered);

-- Allergy indexes
CREATE INDEX IF NOT EXISTS idx_allergies_tenant ON allergies(tenant_id);
CREATE INDEX IF NOT EXISTS idx_allergies_school ON allergies(school_id);
CREATE INDEX IF NOT EXISTS idx_allergies_student ON allergies(student_id);
CREATE INDEX IF NOT EXISTS idx_allergies_severity ON allergies(severity) WHERE severity IN ('severe', 'critical');
CREATE INDEX IF NOT EXISTS idx_allergies_cafeteria ON allergies(cafeteria_alert, is_active) WHERE cafeteria_alert = true AND is_active = true;

-- Medical condition indexes
CREATE INDEX IF NOT EXISTS idx_conditions_tenant ON medical_conditions(tenant_id);
CREATE INDEX IF NOT EXISTS idx_conditions_school ON medical_conditions(school_id);
CREATE INDEX IF NOT EXISTS idx_conditions_student ON medical_conditions(student_id);
CREATE INDEX IF NOT EXISTS idx_conditions_status ON medical_conditions(status);

-- Medication indexes
CREATE INDEX IF NOT EXISTS idx_medications_tenant ON medications(tenant_id);
CREATE INDEX IF NOT EXISTS idx_medications_school ON medications(school_id);
CREATE INDEX IF NOT EXISTS idx_medications_student ON medications(student_id);
CREATE INDEX IF NOT EXISTS idx_medications_school_admin ON medications(administer_at_school, is_active) WHERE administer_at_school = true AND is_active = true;

-- Health visit indexes
CREATE INDEX IF NOT EXISTS idx_health_visits_tenant ON health_visits(tenant_id);
CREATE INDEX IF NOT EXISTS idx_health_visits_school ON health_visits(school_id);
CREATE INDEX IF NOT EXISTS idx_health_visits_student ON health_visits(student_id);
CREATE INDEX IF NOT EXISTS idx_health_visits_date ON health_visits(visit_date);
CREATE INDEX IF NOT EXISTS idx_health_visits_outcome ON health_visits(outcome);

-- Emergency contact indexes
CREATE INDEX IF NOT EXISTS idx_emergency_contacts_tenant ON emergency_contacts(tenant_id);
CREATE INDEX IF NOT EXISTS idx_emergency_contacts_school ON emergency_contacts(school_id);
CREATE INDEX IF NOT EXISTS idx_emergency_contacts_student ON emergency_contacts(student_id);

-- Health insurance indexes
CREATE INDEX IF NOT EXISTS idx_health_insurance_tenant ON health_insurances(tenant_id);
CREATE INDEX IF NOT EXISTS idx_health_insurance_school ON health_insurances(school_id);
CREATE INDEX IF NOT EXISTS idx_health_insurance_student ON health_insurances(student_id);

-- Health audit log indexes
CREATE INDEX IF NOT EXISTS idx_health_audit_tenant ON health_audit_logs(tenant_id);
CREATE INDEX IF NOT EXISTS idx_health_audit_student ON health_audit_logs(student_id);
CREATE INDEX IF NOT EXISTS idx_health_audit_resource ON health_audit_logs(resource_type, resource_id);
CREATE INDEX IF NOT EXISTS idx_health_audit_created ON health_audit_logs(created_at);

-- Menu item indexes
CREATE INDEX IF NOT EXISTS idx_menu_items_tenant ON menu_items(tenant_id);
CREATE INDEX IF NOT EXISTS idx_menu_items_school ON menu_items(school_id);
CREATE INDEX IF NOT EXISTS idx_menu_items_category ON menu_items(category);
CREATE INDEX IF NOT EXISTS idx_menu_items_allergens ON menu_items USING GIN(contains_allergens);
CREATE INDEX IF NOT EXISTS idx_menu_items_dietary ON menu_items(is_vegetarian, is_vegan, is_gluten_free) 
    WHERE is_vegetarian = true OR is_vegan = true OR is_gluten_free = true;

-- Daily menu indexes
CREATE INDEX IF NOT EXISTS idx_daily_menus_tenant ON daily_menus(tenant_id);
CREATE INDEX IF NOT EXISTS idx_daily_menus_school ON daily_menus(school_id);
CREATE INDEX IF NOT EXISTS idx_daily_menus_date ON daily_menus(menu_date);
CREATE INDEX IF NOT EXISTS idx_daily_menus_published ON daily_menus(is_published) WHERE is_published = true;

-- Daily menu item indexes
CREATE INDEX IF NOT EXISTS idx_daily_menu_items_menu ON daily_menu_items(daily_menu_id);

-- Meal plan indexes
CREATE INDEX IF NOT EXISTS idx_meal_plans_tenant ON meal_plans(tenant_id);
CREATE INDEX IF NOT EXISTS idx_meal_plans_school ON meal_plans(school_id);
CREATE INDEX IF NOT EXISTS idx_meal_plans_student ON meal_plans(student_id);
CREATE INDEX IF NOT EXISTS idx_meal_plans_status ON meal_plans(status);
CREATE INDEX IF NOT EXISTS idx_meal_plans_dates ON meal_plans(start_date, end_date);

-- Transaction indexes
CREATE INDEX IF NOT EXISTS idx_meal_transactions_tenant ON meal_transactions(tenant_id);
CREATE INDEX IF NOT EXISTS idx_meal_transactions_school ON meal_transactions(school_id);
CREATE INDEX IF NOT EXISTS idx_meal_transactions_student ON meal_transactions(student_id);
CREATE INDEX IF NOT EXISTS idx_meal_transactions_date ON meal_transactions(transaction_date);
CREATE INDEX IF NOT EXISTS idx_meal_transactions_number ON meal_transactions(transaction_number);

-- Transaction item indexes
CREATE INDEX IF NOT EXISTS idx_transaction_items_transaction ON meal_transaction_items(transaction_id);

-- Dietary restriction indexes
CREATE INDEX IF NOT EXISTS idx_dietary_restrictions_tenant ON dietary_restrictions(tenant_id);
CREATE INDEX IF NOT EXISTS idx_dietary_restrictions_school ON dietary_restrictions(school_id);
CREATE INDEX IF NOT EXISTS idx_dietary_restrictions_student ON dietary_restrictions(student_id);
CREATE INDEX IF NOT EXISTS idx_dietary_restrictions_allergens ON dietary_restrictions USING GIN(restricted_allergens);

-- ============================================
-- ROW LEVEL SECURITY POLICIES
-- ============================================

-- Enable RLS on health tables
ALTER TABLE student_health_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE vaccination_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE allergies ENABLE ROW LEVEL SECURITY;
ALTER TABLE medical_conditions ENABLE ROW LEVEL SECURITY;
ALTER TABLE medications ENABLE ROW LEVEL SECURITY;
ALTER TABLE health_visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE emergency_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE health_insurances ENABLE ROW LEVEL SECURITY;
ALTER TABLE health_audit_logs ENABLE ROW LEVEL SECURITY;

-- Enable RLS on cafeteria tables
ALTER TABLE menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_menus ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE meal_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE meal_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE meal_transaction_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE dietary_restrictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE nutritional_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_nutrition_summaries ENABLE ROW LEVEL SECURITY;

-- Helper function to check if user is health staff
CREATE OR REPLACE FUNCTION is_health_staff(user_role TEXT)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN user_role IN ('nurse', 'doctor', 'admin', 'institute_owner', 'business_owner', 'campus_head');
END;
$$ LANGUAGE plpgsql;

-- Helper function to check if user is cafeteria staff
CREATE OR REPLACE FUNCTION is_cafeteria_staff(user_role TEXT)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN user_role IN ('cafeteria_staff', 'admin', 'institute_owner', 'business_owner', 'campus_head');
END;
$$ LANGUAGE plpgsql;

-- Helper function to get parent child IDs
CREATE OR REPLACE FUNCTION get_parent_child_ids(parent_uuid UUID)
RETURNS UUID[] AS $$
DECLARE
    child_ids UUID[];
BEGIN
    SELECT ARRAY_AGG(child_id) INTO child_ids
    FROM parent_child_links
    WHERE parent_id = parent_uuid;
    
    RETURN COALESCE(child_ids, ARRAY[]::UUID[]);
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- HEALTH DATA RLS POLICIES (HIPAA Compliant)
-- ============================================

-- Student Health Records: Health staff can see all, parents see own children only
DROP POLICY IF EXISTS health_records_health_staff ON student_health_records;
CREATE POLICY health_records_health_staff ON student_health_records
    FOR ALL
    USING (
        current_setting('app.current_role', true) IS NULL OR
        is_health_staff(current_setting('app.current_role', true)) OR
        (
            current_setting('app.current_role', true) = 'parent' AND
            student_id = ANY(get_parent_child_ids(current_setting('app.current_user_id', true)::UUID))
        )
    );

-- Vaccination Records
DROP POLICY IF EXISTS vaccinations_health_staff ON vaccination_records;
CREATE POLICY vaccinations_health_staff ON vaccination_records
    FOR ALL
    USING (
        current_setting('app.current_role', true) IS NULL OR
        is_health_staff(current_setting('app.current_role', true)) OR
        (
            current_setting('app.current_role', true) = 'parent' AND
            student_id = ANY(get_parent_child_ids(current_setting('app.current_user_id', true)::UUID))
        )
    );

-- Allergies: Cafeteria staff can also see allergies for meal safety
DROP POLICY IF EXISTS allergies_health_staff ON allergies;
CREATE POLICY allergies_health_staff ON allergies
    FOR ALL
    USING (
        current_setting('app.current_role', true) IS NULL OR
        is_health_staff(current_setting('app.current_role', true)) OR
        is_cafeteria_staff(current_setting('app.current_role', true)) OR
        (
            current_setting('app.current_role', true) = 'parent' AND
            student_id = ANY(get_parent_child_ids(current_setting('app.current_user_id', true)::UUID))
        )
    );

-- Medical Conditions: Only health staff (confidential)
DROP POLICY IF EXISTS conditions_health_staff ON medical_conditions;
CREATE POLICY conditions_health_staff ON medical_conditions
    FOR ALL
    USING (
        current_setting('app.current_role', true) IS NULL OR
        is_health_staff(current_setting('app.current_role', true)) OR
        (
            current_setting('app.current_role', true) = 'parent' AND
            student_id = ANY(get_parent_child_ids(current_setting('app.current_user_id', true)::UUID)) AND
            confidential = false
        )
    );

-- Medications: Only health staff
DROP POLICY IF EXISTS medications_health_staff ON medications;
CREATE POLICY medications_health_staff ON medications
    FOR ALL
    USING (
        current_setting('app.current_role', true) IS NULL OR
        is_health_staff(current_setting('app.current_role', true))
    );

-- Health Visits: Health staff and parents (own children, non-confidential)
DROP POLICY IF EXISTS health_visits_access ON health_visits;
CREATE POLICY health_visits_access ON health_visits
    FOR ALL
    USING (
        current_setting('app.current_role', true) IS NULL OR
        is_health_staff(current_setting('app.current_role', true)) OR
        (
            current_setting('app.current_role', true) = 'parent' AND
            student_id = ANY(get_parent_child_ids(current_setting('app.current_user_id', true)::UUID)) AND
            is_confidential = false
        )
    );

-- Emergency Contacts: Broader access for safety
DROP POLICY IF EXISTS emergency_contacts_access ON emergency_contacts;
CREATE POLICY emergency_contacts_access ON emergency_contacts
    FOR ALL
    USING (
        current_setting('app.current_role', true) IS NULL OR
        is_health_staff(current_setting('app.current_role', true)) OR
        is_cafeteria_staff(current_setting('app.current_role', true)) OR
        (
            current_setting('app.current_role', true) = 'parent' AND
            student_id = ANY(get_parent_child_ids(current_setting('app.current_user_id', true)::UUID))
        )
    );

-- Health Insurance: Only health staff
DROP POLICY IF EXISTS health_insurance_health_staff ON health_insurances;
CREATE POLICY health_insurance_health_staff ON health_insurances
    FOR ALL
    USING (
        current_setting('app.current_role', true) IS NULL OR
        is_health_staff(current_setting('app.current_role', true))
    );

-- Health Audit Logs: Only health staff and admins
DROP POLICY IF EXISTS health_audit_access ON health_audit_logs;
CREATE POLICY health_audit_access ON health_audit_logs
    FOR ALL
    USING (
        current_setting('app.current_role', true) IS NULL OR
        is_health_staff(current_setting('app.current_role', true))
    );

-- ============================================
-- CAFETERIA DATA RLS POLICIES
-- ============================================

-- Menu Items: All authenticated users can view, only cafeteria staff can modify
DROP POLICY IF EXISTS menu_items_view ON menu_items;
CREATE POLICY menu_items_view ON menu_items
    FOR SELECT
    USING (true);

DROP POLICY IF EXISTS menu_items_modify ON menu_items;
CREATE POLICY menu_items_modify ON menu_items
    FOR ALL
    USING (
        current_setting('app.current_role', true) IS NULL OR
        is_cafeteria_staff(current_setting('app.current_role', true))
    );

-- Daily Menus: All authenticated users can view published menus
DROP POLICY IF EXISTS daily_menus_view ON daily_menus;
CREATE POLICY daily_menus_view ON daily_menus
    FOR SELECT
    USING (
        is_published = true OR
        current_setting('app.current_role', true) IS NULL OR
        is_cafeteria_staff(current_setting('app.current_role', true))
    );

DROP POLICY IF EXISTS daily_menus_modify ON daily_menus;
CREATE POLICY daily_menus_modify ON daily_menus
    FOR ALL
    USING (
        current_setting('app.current_role', true) IS NULL OR
        is_cafeteria_staff(current_setting('app.current_role', true))
    );

-- Daily Menu Items
DROP POLICY IF EXISTS daily_menu_items_view ON daily_menu_items;
CREATE POLICY daily_menu_items_view ON daily_menu_items
    FOR SELECT
    USING (true);

DROP POLICY IF EXISTS daily_menu_items_modify ON daily_menu_items;
CREATE POLICY daily_menu_items_modify ON daily_menu_items
    FOR ALL
    USING (
        current_setting('app.current_role', true) IS NULL OR
        is_cafeteria_staff(current_setting('app.current_role', true))
    );

-- Meal Plans: Students/parents see own, cafeteria staff see all
DROP POLICY IF EXISTS meal_plans_access ON meal_plans;
CREATE POLICY meal_plans_access ON meal_plans
    FOR ALL
    USING (
        current_setting('app.current_role', true) IS NULL OR
        is_cafeteria_staff(current_setting('app.current_role', true)) OR
        (
            current_setting('app.current_role', true) = 'parent' AND
            student_id = ANY(get_parent_child_ids(current_setting('app.current_user_id', true)::UUID))
        ) OR
        (
            current_setting('app.current_role', true) = 'student' AND
            student_id = current_setting('app.current_user_id', true)::UUID
        )
    );

-- Meal Transactions: Students/parents see own, cafeteria staff see all
DROP POLICY IF EXISTS meal_transactions_access ON meal_transactions;
CREATE POLICY meal_transactions_access ON meal_transactions
    FOR ALL
    USING (
        current_setting('app.current_role', true) IS NULL OR
        is_cafeteria_staff(current_setting('app.current_role', true)) OR
        (
            current_setting('app.current_role', true) = 'parent' AND
            student_id = ANY(get_parent_child_ids(current_setting('app.current_user_id', true)::UUID))
        ) OR
        (
            current_setting('app.current_role', true) = 'student' AND
            student_id = current_setting('app.current_user_id', true)::UUID
        )
    );

-- Policy for transaction items
DROP POLICY IF EXISTS transaction_items_access ON meal_transaction_items;
CREATE POLICY transaction_items_access ON meal_transaction_items
    FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM meal_transactions t 
            WHERE t.id = transaction_id 
            AND (
                current_setting('app.current_role', true) IS NULL OR
                is_cafeteria_staff(current_setting('app.current_role', true)) OR
                (
                    current_setting('app.current_role', true) = 'parent' AND
                    t.student_id = ANY(get_parent_child_ids(current_setting('app.current_user_id', true)::UUID))
                ) OR
                (
                    current_setting('app.current_role', true) = 'student' AND
                    t.student_id = current_setting('app.current_user_id', true)::UUID
                )
            )
        )
    );

-- Meal Transaction Items
DROP POLICY IF EXISTS transaction_items_access ON meal_transaction_items;
CREATE POLICY transaction_items_access ON meal_transaction_items
    FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM meal_transactions t 
            WHERE t.id = transaction_id 
            AND (
                current_setting('app.current_role', true) IS NULL OR
                is_cafeteria_staff(current_setting('app.current_role', true)) OR
                t.student_id = ANY(get_parent_child_ids(current_setting('app.current_user_id', true)::UUID)) OR
                t.student_id = current_setting('app.current_user_id', true)::UUID
            )
        )
    );

-- Dietary Restrictions: Health staff and cafeteria staff can see, parents see own children
DROP POLICY IF EXISTS dietary_restrictions_access ON dietary_restrictions;
CREATE POLICY dietary_restrictions_access ON dietary_restrictions
    FOR ALL
    USING (
        current_setting('app.current_role', true) IS NULL OR
        is_health_staff(current_setting('app.current_role', true)) OR
        is_cafeteria_staff(current_setting('app.current_role', true)) OR
        (
            current_setting('app.current_role', true) = 'parent' AND
            student_id = ANY(get_parent_child_ids(current_setting('app.current_user_id', true)::UUID))
        )
    );

-- Nutritional Goals: All authenticated users can view
DROP POLICY IF EXISTS nutritional_goals_view ON nutritional_goals;
CREATE POLICY nutritional_goals_view ON nutritional_goals
    FOR SELECT
    USING (true);

DROP POLICY IF EXISTS nutritional_goals_modify ON nutritional_goals;
CREATE POLICY nutritional_goals_modify ON nutritional_goals
    FOR ALL
    USING (
        current_setting('app.current_role', true) IS NULL OR
        is_cafeteria_staff(current_setting('app.current_role', true))
    );

-- Student Nutrition Summaries
DROP POLICY IF EXISTS nutrition_summaries_access ON student_nutrition_summaries;
CREATE POLICY nutrition_summaries_access ON student_nutrition_summaries
    FOR ALL
    USING (
        current_setting('app.current_role', true) IS NULL OR
        is_cafeteria_staff(current_setting('app.current_role', true)) OR
        (
            current_setting('app.current_role', true) = 'parent' AND
            student_id = ANY(get_parent_child_ids(current_setting('app.current_user_id', true)::UUID))
        ) OR
        (
            current_setting('app.current_role', true) = 'student' AND
            student_id = current_setting('app.current_user_id', true)::UUID
        )
    );

-- ============================================
-- HIPAA COMPLIANCE AUDIT TRIGGERS
-- ============================================

-- Function to log health record access
CREATE OR REPLACE FUNCTION log_health_record_access()
RETURNS TRIGGER AS $$
DECLARE
    access_reason TEXT;
BEGIN
    -- Get access reason from session if available
    access_reason := current_setting('app.access_reason', true);
    
    INSERT INTO health_audit_logs (
        id,
        tenant_id,
        user_id,
        user_role,
        action,
        resource_type,
        resource_id,
        student_id,
        access_reason,
        ip_address,
        user_agent,
        created_at
    ) VALUES (
        uuid_generate_v4(),
        NEW.tenant_id,
        current_setting('app.current_user_id', true)::UUID,
        current_setting('app.current_role', true),
        TG_OP,
        TG_TABLE_NAME,
        NEW.id,
        NEW.student_id,
        access_reason,
        inet_client_addr(),
        current_setting('app.user_agent', true),
        NOW()
    );
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create audit triggers for health tables
CREATE TRIGGER audit_health_record_access
    AFTER INSERT OR UPDATE ON student_health_records
    FOR EACH ROW
    EXECUTE FUNCTION log_health_record_access();

CREATE TRIGGER audit_vaccination_access
    AFTER INSERT OR UPDATE ON vaccination_records
    FOR EACH ROW
    EXECUTE FUNCTION log_health_record_access();

CREATE TRIGGER audit_allergy_access
    AFTER INSERT OR UPDATE ON allergies
    FOR EACH ROW
    EXECUTE FUNCTION log_health_record_access();

CREATE TRIGGER audit_condition_access
    AFTER INSERT OR UPDATE ON medical_conditions
    FOR EACH ROW
    EXECUTE FUNCTION log_health_record_access();

CREATE TRIGGER audit_medication_access
    AFTER INSERT OR UPDATE ON medications
    FOR EACH ROW
    EXECUTE FUNCTION log_health_record_access();

CREATE TRIGGER audit_health_visit_access
    AFTER INSERT OR UPDATE ON health_visits
    FOR EACH ROW
    EXECUTE FUNCTION log_health_record_access();

-- Function to log detailed changes
CREATE OR REPLACE FUNCTION log_health_record_changes()
RETURNS TRIGGER AS $$
DECLARE
    changes JSONB;
BEGIN
    IF TG_OP = 'UPDATE' THEN
        changes := jsonb_object_agg(
            key,
            jsonb_build_object('old', OLD.value, 'new', NEW.value)
        ) FROM jsonb_each(to_jsonb(NEW)) AS t(key, value)
        WHERE to_jsonb(OLD) -> key IS DISTINCT FROM value;
        
        UPDATE health_audit_logs
        SET changes_made = changes
        WHERE resource_id = NEW.id 
        AND resource_type = TG_TABLE_NAME
        AND created_at > NOW() - INTERVAL '1 second'
        ORDER BY created_at DESC
        LIMIT 1;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- ALLERGY ALERT TRIGGERS
-- ============================================

-- Function to check for allergen conflicts in menu items
CREATE OR REPLACE FUNCTION check_allergen_conflicts()
RETURNS TRIGGER AS $$
DECLARE
    student_allergies TEXT[];
    conflict_found BOOLEAN := false;
BEGIN
    -- Get student's active allergies
    SELECT ARRAY_AGG(allergen) INTO student_allergies
    FROM allergies
    WHERE student_id = NEW.student_id 
    AND is_active = true 
    AND cafeteria_alert = true;
    
    -- Check for conflicts in transaction items
    IF student_allergies IS NOT NULL THEN
        SELECT EXISTS (
            SELECT 1 
            FROM meal_transaction_items mti
            JOIN menu_items mi ON mti.menu_item_id = mi.id
            WHERE mti.transaction_id = NEW.id
            AND mi.contains_allergens && student_allergies::allergen_type[]
        ) INTO conflict_found;
        
        IF conflict_found THEN
            RAISE WARNING 'Allergen conflict detected for student %', NEW.student_id;
        END IF;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER check_transaction_allergens
    AFTER INSERT ON meal_transactions
    FOR EACH ROW
    WHEN (NEW.student_id IS NOT NULL)
    EXECUTE FUNCTION check_allergen_conflicts();

-- ============================================
-- VACCINATION COMPLIANCE TRIGGERS
-- ============================================

-- Function to update vaccination status to overdue
CREATE OR REPLACE FUNCTION update_overdue_vaccinations()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE vaccination_records
    SET status = 'overdue'
    WHERE date_valid_until < CURRENT_DATE
    AND status = 'pending';
    
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- Run daily to mark overdue vaccinations
CREATE TRIGGER mark_overdue_vaccinations
    AFTER INSERT ON vaccination_records
    FOR EACH STATEMENT
    EXECUTE FUNCTION update_overdue_vaccinations();

-- ============================================
-- PARENT NOTIFICATION TRIGGERS
-- ============================================

-- Function to queue parent notification for health visits
CREATE OR REPLACE FUNCTION queue_parent_notification()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.outcome IN ('sent_home', 'hospital_referral', 'emergency_services') AND 
       NEW.parent_notified = false THEN
        -- This would typically queue a notification job
        -- For now, just log it
        RAISE NOTICE 'Parent notification needed for health visit %', NEW.id;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER notify_parent_health_visit
    AFTER INSERT ON health_visits
    FOR EACH ROW
    EXECUTE FUNCTION queue_parent_notification();

-- ============================================
-- TIMESTAMP UPDATE TRIGGERS
-- ============================================

-- Create the update timestamp function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply update timestamp triggers
CREATE TRIGGER update_health_records_updated_at BEFORE UPDATE ON student_health_records FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_vaccinations_updated_at BEFORE UPDATE ON vaccination_records FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_allergies_updated_at BEFORE UPDATE ON allergies FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_conditions_updated_at BEFORE UPDATE ON medical_conditions FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_medications_updated_at BEFORE UPDATE ON medications FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_health_visits_updated_at BEFORE UPDATE ON health_visits FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_emergency_contacts_updated_at BEFORE UPDATE ON emergency_contacts FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_health_insurance_updated_at BEFORE UPDATE ON health_insurances FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_menu_items_updated_at BEFORE UPDATE ON menu_items FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_daily_menus_updated_at BEFORE UPDATE ON daily_menus FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_daily_menu_items_updated_at BEFORE UPDATE ON daily_menu_items FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_meal_plans_updated_at BEFORE UPDATE ON meal_plans FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_dietary_restrictions_updated_at BEFORE UPDATE ON dietary_restrictions FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_nutritional_goals_updated_at BEFORE UPDATE ON nutritional_goals FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_nutrition_summaries_updated_at BEFORE UPDATE ON student_nutrition_summaries FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- DEFAULT DATA
-- ============================================

-- Insert default nutritional goals for USDA school meal programs
INSERT INTO nutritional_goals (
    tenant_id, 
    school_id, 
    grade_level, 
    goal_name, 
    goal_type, 
    target_calories, 
    min_calories,
    max_calories,
    valid_from,
    usda_compliant,
    usda_program
)
SELECT 
    t.id,
    s.id,
    'K-5',
    'USDA School Lunch - Elementary',
    'usda_school_lunch',
    664,
    550,
    700,
    CURRENT_DATE,
    true,
    'NSLP'
FROM tenants t
CROSS JOIN LATERAL (
    SELECT id FROM schools WHERE tenant_id = t.id LIMIT 1
) s
WHERE NOT EXISTS (
    SELECT 1 FROM nutritional_goals ng 
    WHERE ng.school_id = s.id AND ng.grade_level = 'K-5'
)
ON CONFLICT DO NOTHING;

INSERT INTO nutritional_goals (
    tenant_id, 
    school_id, 
    grade_level, 
    goal_name, 
    goal_type, 
    target_calories, 
    min_calories,
    max_calories,
    valid_from,
    usda_compliant,
    usda_program
)
SELECT 
    t.id,
    s.id,
    '6-8',
    'USDA School Lunch - Middle School',
    'usda_school_lunch',
    785,
    600,
    850,
    CURRENT_DATE,
    true,
    'NSLP'
FROM tenants t
CROSS JOIN LATERAL (
    SELECT id FROM schools WHERE tenant_id = t.id LIMIT 1
) s
WHERE NOT EXISTS (
    SELECT 1 FROM nutritional_goals ng 
    WHERE ng.school_id = s.id AND ng.grade_level = '6-8'
)
ON CONFLICT DO NOTHING;

INSERT INTO nutritional_goals (
    tenant_id, 
    school_id, 
    grade_level, 
    goal_name, 
    goal_type, 
    target_calories, 
    min_calories,
    max_calories,
    valid_from,
    usda_compliant,
    usda_program
)
SELECT 
    t.id,
    s.id,
    '9-12',
    'USDA School Lunch - High School',
    'usda_school_lunch',
    853,
    750,
    950,
    CURRENT_DATE,
    true,
    'NSLP'
FROM tenants t
CROSS JOIN LATERAL (
    SELECT id FROM schools WHERE tenant_id = t.id LIMIT 1
) s
WHERE NOT EXISTS (
    SELECT 1 FROM nutritional_goals ng 
    WHERE ng.school_id = s.id AND ng.grade_level = '9-12'
)
ON CONFLICT DO NOTHING;
