package models

import (
	"time"

	"github.com/google/uuid"
)

// MealType enum
type MealType string

const (
	MealTypeBreakfast MealType = "breakfast"
	MealTypeLunch     MealType = "lunch"
	MealTypeDinner    MealType = "dinner"
	MealTypeSnack     MealType = "snack"
	MealTypeAlaCarte  MealType = "ala_carte"
)

// MenuItemCategory enum
type MenuItemCategory string

const (
	MenuItemCategoryEntree      MenuItemCategory = "entree"
	MenuItemCategorySide        MenuItemCategory = "side"
	MenuItemCategoryVegetable   MenuItemCategory = "vegetable"
	MenuItemCategoryFruit       MenuItemCategory = "fruit"
	MenuItemCategoryGrain       MenuItemCategory = "grain"
	MenuItemCategoryProtein     MenuItemCategory = "protein"
	MenuItemCategoryDairy       MenuItemCategory = "dairy"
	MenuItemCategoryBeverage    MenuItemCategory = "beverage"
	MenuItemCategoryDessert     MenuItemCategory = "dessert"
	MenuItemCategorySpecial     MenuItemCategory = "special"
)

// AllergenType enum for common allergens
type AllergenType string

const (
	AllergenMilk       AllergenType = "milk"
	AllergenEggs       AllergenType = "eggs"
	AllergenFish       AllergenType = "fish"
	AllergenShellfish  AllergenType = "shellfish"
	AllergenTreeNuts   AllergenType = "tree_nuts"
	AllergenPeanuts    AllergenType = "peanuts"
	AllergenWheat      AllergenType = "wheat"
	AllergenSoy        AllergenType = "soy"
	AllergenSesame     AllergenType = "sesame"
	AllergenGluten     AllergenType = "gluten"
	AllergenNone       AllergenType = "none"
)

// MealPlanType enum
type MealPlanType string

const (
	MealPlanTypeFull      MealPlanType = "full"
	MealPlanTypeReduced   MealPlanType = "reduced"
	MealPlanTypeFree      MealPlanType = "free"
	MealPlanTypePaid      MealPlanType = "paid"
	MealPlanTypeStaff     MealPlanType = "staff"
	MealPlanTypeVisitor   MealPlanType = "visitor"
)

// TransactionType enum
type TransactionType string

const (
	TransactionTypePurchase  TransactionType = "purchase"
	TransactionTypeRefund    TransactionType = "refund"
	TransactionTypeDeposit   TransactionType = "deposit"
	TransactionTypeFree      TransactionType = "free"
	TransactionTypeDiscount  TransactionType = "discount"
)

// CafeteriaPaymentMethod enum for cafeteria POS
type CafeteriaPaymentMethod string

const (
	CafeteriaPaymentCash        CafeteriaPaymentMethod = "cash"
	CafeteriaPaymentCard        CafeteriaPaymentMethod = "card"
	CafeteriaPaymentWallet      CafeteriaPaymentMethod = "wallet"
	CafeteriaPaymentMealPlan    CafeteriaPaymentMethod = "meal_plan"
	CafeteriaPaymentFree        CafeteriaPaymentMethod = "free"
	CafeteriaPaymentCharge      CafeteriaPaymentMethod = "charge"
)

// MenuItem represents a food item with nutritional information
type MenuItem struct {
	BaseModel
	TenantID          uuid.UUID        `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID          uuid.UUID        `gorm:"type:uuid;not null;index" json:"school_id"`
	
	Name              string           `gorm:"size:255;not null" json:"name"`
	Description       *string          `gorm:"type:text" json:"description,omitempty"`
	Category          MenuItemCategory `gorm:"type:varchar(20);not null" json:"category"`
	MealTypes         []string         `gorm:"type:text[]" json:"meal_types,omitempty"` // breakfast, lunch, etc.
	
	// Nutritional Information (per serving)
	ServingSize       string           `gorm:"size:100" json:"serving_size,omitempty"`
	Calories          *float64         `gorm:"type:decimal(6,1)" json:"calories,omitempty"`
	TotalFatG         *float64         `gorm:"type:decimal(5,2)" json:"total_fat_g,omitempty"`
	SaturatedFatG     *float64         `gorm:"type:decimal(5,2)" json:"saturated_fat_g,omitempty"`
	TransFatG         *float64         `gorm:"type:decimal(5,2)" json:"trans_fat_g,omitempty"`
	CholesterolMg     *float64         `gorm:"type:decimal(6,2)" json:"cholesterol_mg,omitempty"`
	SodiumMg          *float64         `gorm:"type:decimal(6,2)" json:"sodium_mg,omitempty"`
	TotalCarbsG       *float64         `gorm:"type:decimal(5,2)" json:"total_carbs_g,omitempty"`
	DietaryFiberG     *float64         `gorm:"type:decimal(5,2)" json:"dietary_fiber_g,omitempty"`
	SugarsG           *float64         `gorm:"type:decimal(5,2)" json:"sugars_g,omitempty"`
	ProteinG          *float64         `gorm:"type:decimal(5,2)" json:"protein_g,omitempty"`
	
	// Micronutrients (% Daily Value)
	VitaminAPercent   *int             `json:"vitamin_a_percent,omitempty"`
	VitaminCPercent   *int             `json:"vitamin_c_percent,omitempty"`
	CalciumPercent    *int             `json:"calcium_percent,omitempty"`
	IronPercent       *int             `json:"iron_percent,omitempty"`
	
	// Allergens
	ContainsAllergens []AllergenType   `gorm:"type:text[]" json:"contains_allergens,omitempty"`
	MayContain        []AllergenType   `gorm:"type:text[]" json:"may_contain,omitempty"`
	AllergenWarning   *string          `gorm:"type:text" json:"allergen_warning,omitempty"`
	
	// Dietary Flags
	IsVegetarian      bool             `gorm:"default:false" json:"is_vegetarian"`
	IsVegan           bool             `gorm:"default:false" json:"is_vegan"`
	IsGlutenFree      bool             `gorm:"default:false" json:"is_gluten_free"`
	IsDairyFree       bool             `gorm:"default:false" json:"is_dairy_free"`
	IsNutFree         bool             `gorm:"default:false" json:"is_nut_free"`
	IsHalal           bool             `gorm:"default:false" json:"is_halal"`
	IsKosher          bool             `gorm:"default:false" json:"is_kosher"`
	IsLowSodium       bool             `gorm:"default:false" json:"is_low_sodium"`
	IsDiabeticFriendly bool            `gorm:"default:false" json:"is_diabetic_friendly"`
	
	// Pricing
	BasePrice         float64          `gorm:"type:decimal(8,2);default:0" json:"base_price"`
	StudentPrice      float64          `gorm:"type:decimal(8,2);default:0" json:"student_price"`
	StaffPrice        float64          `gorm:"type:decimal(8,2);default:0" json:"staff_price"`
	VisitorPrice      float64          `gorm:"type:decimal(8,2);default:0" json:"visitor_price"`
	
	// Menu Management
	IsActive          bool             `gorm:"default:true" json:"is_active"`
	IsAvailableDaily  bool             `gorm:"default:false" json:"is_available_daily"`
	PreparationTime   *int             `json:"preparation_time,omitempty"` // minutes
	RecipeURL         *string          `gorm:"type:text" json:"recipe_url,omitempty"`
	ImageURL          *string          `gorm:"type:text" json:"image_url,omitempty"`
	
	Ingredients       *string          `gorm:"type:text" json:"ingredients,omitempty"`
	PreparationNotes  *string          `gorm:"type:text" json:"preparation_notes,omitempty"`
	
	PopularityScore   float64          `gorm:"type:decimal(3,2);default:0" json:"popularity_score,omitempty"` // 0-1 rating
}

// TableName specifies the table name for MenuItem
func (MenuItem) TableName() string {
	return "menu_items"
}

// DailyMenu represents a day's menu offerings
type DailyMenu struct {
	BaseModel
	TenantID          uuid.UUID    `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID          uuid.UUID    `gorm:"type:uuid;not null;index" json:"school_id"`
	
	MenuDate          time.Time    `gorm:"type:date;not null;index" json:"menu_date"`
	MealType          MealType     `gorm:"type:varchar(20);not null" json:"meal_type"`
	
	Name              *string      `gorm:"size:255" json:"name,omitempty"` // e.g., "Monday Lunch Special"
	Description       *string      `gorm:"type:text" json:"description,omitempty"`
	
	// Menu items for this meal
	Items             []DailyMenuItem `gorm:"foreignKey:DailyMenuID" json:"items,omitempty"`
	
	// Special flags
	IsSpecialEvent    bool         `gorm:"default:false" json:"is_special_event"`
	EventName         *string      `gorm:"size:255" json:"event_name,omitempty"`
	
	// Nutritional summary for the complete meal
	TotalCalories     *float64     `gorm:"type:decimal(6,1)" json:"total_calories,omitempty"`
	TotalProteinG     *float64     `gorm:"type:decimal(5,2)" json:"total_protein_g,omitempty"`
	
	// Status
	IsPublished       bool         `gorm:"default:false" json:"is_published"`
	PublishedAt       *time.Time   `json:"published_at,omitempty"`
	PublishedBy       *uuid.UUID   `gorm:"type:uuid" json:"published_by,omitempty"`
	
	IsActive          bool         `gorm:"default:true" json:"is_active"`
	
	// Ordering/POS
	AvailableFrom     *time.Time   `json:"available_from,omitempty"`
	AvailableUntil    *time.Time   `json:"available_until,omitempty"`
	
	Notes             *string      `gorm:"type:text" json:"notes,omitempty"`
}

// TableName specifies the table name for DailyMenu
func (DailyMenu) TableName() string {
	return "daily_menus"
}

// DailyMenuItem links menu items to a daily menu with day-specific details
type DailyMenuItem struct {
	ID                uuid.UUID `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	DailyMenuID       uuid.UUID `gorm:"type:uuid;not null;index" json:"daily_menu_id"`
	MenuItemID        uuid.UUID `gorm:"type:uuid;not null" json:"menu_item_id"`
	MenuItem          MenuItem  `gorm:"foreignKey:MenuItemID" json:"menu_item,omitempty"`
	
	DisplayOrder      int       `gorm:"default:0" json:"display_order"`
	IsRequired        bool      `gorm:"default:false" json:"is_required"` // Must select this item
	IsRecommended     bool      `gorm:"default:false" json:"is_recommended"`
	
	// Day-specific overrides
	OverridePrice     *float64  `gorm:"type:decimal(8,2)" json:"override_price,omitempty"`
	OverrideName      *string   `gorm:"size:255" json:"override_name,omitempty"`
	SpecialPreparation *string  `gorm:"type:text" json:"special_preparation,omitempty"`
	
	// Quantity limits
	MaxServings       *int      `json:"max_servings,omitempty"`
	CurrentServings   int       `gorm:"default:0" json:"current_servings"`
	
	IsAvailable       bool      `gorm:"default:true" json:"is_available"`
	
	CreatedAt         time.Time `json:"created_at"`
	UpdatedAt         time.Time `json:"updated_at"`
}

// TableName specifies the table name for DailyMenuItem
func (DailyMenuItem) TableName() string {
	return "daily_menu_items"
}

// MealPlan represents a student's meal plan subscription
type MealPlan struct {
	BaseModel
	TenantID          uuid.UUID     `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID          uuid.UUID     `gorm:"type:uuid;not null;index" json:"school_id"`
	StudentID         uuid.UUID     `gorm:"type:uuid;not null;index" json:"student_id"`
	Student           User          `gorm:"foreignKey:StudentID" json:"student,omitempty"`
	
	PlanType          MealPlanType  `gorm:"type:varchar(20);not null" json:"plan_type"`
	PlanName          string        `gorm:"size:100;not null" json:"plan_name"`
	
	// Coverage
	BreakfastIncluded bool          `gorm:"default:false" json:"breakfast_included"`
	LunchIncluded     bool          `gorm:"default:false" json:"lunch_included"`
	DinnerIncluded    bool          `gorm:"default:false" json:"dinner_included"`
	SnackIncluded     bool          `gorm:"default:false" json:"snack_included"`
	
	// Validity
	StartDate         time.Time     `gorm:"type:date;not null" json:"start_date"`
	EndDate           time.Time     `gorm:"type:date;not null" json:"end_date"`
	AcademicYear      string        `gorm:"size:20" json:"academic_year,omitempty"`
	
	// Limits
	DailyMealLimit    int           `gorm:"default:1" json:"daily_meal_limit"`
	WeeklyMealLimit   *int          `json:"weekly_meal_limit,omitempty"`
	TotalMealLimit    *int          `json:"total_meal_limit,omitempty"`
	
	// Usage tracking
	MealsUsed         int           `gorm:"default:0" json:"meals_used"`
	MealsRemaining    *int          `json:"meals_remaining,omitempty"`
	LastUsedAt        *time.Time    `json:"last_used_at,omitempty"`
	LastUsedDate      *time.Time    `gorm:"type:date" json:"last_used_date,omitempty"`
	
	// Financial
	Price             float64       `gorm:"type:decimal(10,2)" json:"price,omitempty"`
	Balance           float64       `gorm:"type:decimal(10,2);default:0" json:"balance"`
	AutoRecharge      bool          `gorm:"default:false" json:"auto_recharge"`
	AutoRechargeAmount *float64     `gorm:"type:decimal(10,2)" json:"auto_recharge_amount,omitempty"`
	
	// Restrictions
	RestrictedItems   []string      `gorm:"type:text[]" json:"restricted_items,omitempty"`
	DietaryNotes      *string        `gorm:"type:text" json:"dietary_notes,omitempty"`
	
	Status            string        `gorm:"size:20;default:'active'" json:"status"` // active, suspended, expired, cancelled
	SuspendedAt       *time.Time    `json:"suspended_at,omitempty"`
	SuspendedReason   *string       `gorm:"type:text" json:"suspended_reason,omitempty"`
	
	PaymentMethod     *string       `gorm:"size:50" json:"payment_method,omitempty"`
	BillingFamilyID   *uuid.UUID    `gorm:"type:uuid" json:"billing_family_id,omitempty"`
}

// TableName specifies the table name for MealPlan
func (MealPlan) TableName() string {
	return "meal_plans"
}

// MealTransaction records POS transactions
type MealTransaction struct {
	ID                uuid.UUID       `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	TenantID          uuid.UUID       `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID          uuid.UUID       `gorm:"type:uuid;not null;index" json:"school_id"`
	
	TransactionType   TransactionType `gorm:"type:varchar(20);not null" json:"transaction_type"`
	TransactionNumber string          `gorm:"size:50;unique;not null" json:"transaction_number"`
	
	// Who
	StudentID         *uuid.UUID      `gorm:"type:uuid;index" json:"student_id,omitempty"`
	Student           *User           `gorm:"foreignKey:StudentID" json:"student,omitempty"`
	StaffID           *uuid.UUID      `gorm:"type:uuid" json:"staff_id,omitempty"`
	VisitorName       *string         `gorm:"size:255" json:"visitor_name,omitempty"`
	
	// What was purchased
	Items             []MealTransactionItem `gorm:"foreignKey:TransactionID" json:"items,omitempty"`
	
	// Financial
	Subtotal          float64         `gorm:"type:decimal(8,2);not null" json:"subtotal"`
	TaxAmount         float64         `gorm:"type:decimal(8,2);default:0" json:"tax_amount"`
	DiscountAmount    float64         `gorm:"type:decimal(8,2);default:0" json:"discount_amount"`
	TotalAmount       float64         `gorm:"type:decimal(8,2);not null" json:"total_amount"`
	Currency          string          `gorm:"size:3;default:'USD'" json:"currency"`
	
	// Payment
	PaymentMethod     CafeteriaPaymentMethod   `gorm:"type:varchar(20);not null" json:"payment_method"`
	MealPlanID        *uuid.UUID      `gorm:"type:uuid" json:"meal_plan_id,omitempty"`
	MealPlan          *MealPlan       `gorm:"foreignKey:MealPlanID" json:"meal_plan,omitempty"`
	
	// For cash/card payments
	AmountTendered    *float64        `gorm:"type:decimal(8,2)" json:"amount_tendered,omitempty"`
	ChangeDue         *float64        `gorm:"type:decimal(8,2)" json:"change_due,omitempty"`
	
	// Point of sale info
	POSTerminalID     string          `gorm:"size:100" json:"pos_terminal_id,omitempty"`
	CashierID         uuid.UUID       `gorm:"type:uuid;not null" json:"cashier_id"`
	Cashier           User            `gorm:"foreignKey:CashierID" json:"cashier,omitempty"`
	
	// Timing
	TransactionDate   time.Time       `gorm:"type:date;not null" json:"transaction_date"`
	TransactionTime   time.Time       `gorm:"type:time;not null" json:"transaction_time"`
	VoidedAt          *time.Time      `json:"voided_at,omitempty"`
	VoidedBy          *uuid.UUID      `gorm:"type:uuid" json:"voided_by,omitempty"`
	VoidReason        *string         `gorm:"type:text" json:"void_reason,omitempty"`
	
	// Meal period
	MealType          MealType        `gorm:"type:varchar(20);not null" json:"meal_type"`
	DailyMenuID       *uuid.UUID      `gorm:"type:uuid" json:"daily_menu_id,omitempty"`
	
	// Allergy alerts triggered
	AllergyAlertsTriggered []string   `gorm:"type:text[]" json:"allergy_alerts_triggered,omitempty"`
	AlertAcknowledged bool            `gorm:"default:false" json:"alert_acknowledged"`
	AlertAcknowledgedBy *uuid.UUID    `gorm:"type:uuid" json:"alert_acknowledged_by,omitempty"`
	
	// Receipt
	ReceiptPrinted    bool            `gorm:"default:false" json:"receipt_printed"`
	ReceiptNumber     *string         `gorm:"size:50" json:"receipt_number,omitempty"`
	
	Notes             *string         `gorm:"type:text" json:"notes,omitempty"`
	
	CreatedAt         time.Time       `json:"created_at"`
}

// TableName specifies the table name for MealTransaction
func (MealTransaction) TableName() string {
	return "meal_transactions"
}

// MealTransactionItem represents individual items in a transaction
type MealTransactionItem struct {
	ID                uuid.UUID `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	TransactionID     uuid.UUID `gorm:"type:uuid;not null;index" json:"transaction_id"`
	MenuItemID        uuid.UUID `gorm:"type:uuid;not null" json:"menu_item_id"`
	MenuItem          MenuItem  `gorm:"foreignKey:MenuItemID" json:"menu_item,omitempty"`
	
	Quantity          int       `gorm:"default:1" json:"quantity"`
	UnitPrice         float64   `gorm:"type:decimal(8,2);not null" json:"unit_price"`
	Subtotal          float64   `gorm:"type:decimal(8,2);not null" json:"subtotal"`
	DiscountAmount    float64   `gorm:"type:decimal(8,2);default:0" json:"discount_amount"`
	TotalPrice        float64   `gorm:"type:decimal(8,2);not null" json:"total_price"`
	
	SpecialInstructions *string `gorm:"type:text" json:"special_instructions,omitempty"`
	
	IsReturned        bool      `gorm:"default:false" json:"is_returned"`
	ReturnedAt        *time.Time `json:"returned_at,omitempty"`
	ReturnReason      *string   `gorm:"type:text" json:"return_reason,omitempty"`
	
	CreatedAt         time.Time `json:"created_at"`
}

// TableName specifies the table name for MealTransactionItem
func (MealTransactionItem) TableName() string {
	return "meal_transaction_items"
}

// DietaryRestriction represents student-specific dietary needs
type DietaryRestriction struct {
	BaseModel
	TenantID          uuid.UUID    `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID          uuid.UUID    `gorm:"type:uuid;not null;index" json:"school_id"`
	StudentID         uuid.UUID    `gorm:"type:uuid;not null;index" json:"student_id"`
	Student           User         `gorm:"foreignKey:StudentID" json:"student,omitempty"`
	
	RestrictionType   string       `gorm:"size:50;not null" json:"restriction_type"` // allergy, religious, medical, preference, etc.
	
	// Specific restrictions
	RestrictedAllergens []AllergenType `gorm:"type:text[]" json:"restricted_allergens,omitempty"`
	RestrictedIngredients []string     `gorm:"type:text[]" json:"restricted_ingredients,omitempty"`
	RestrictedItems     []string       `gorm:"type:text[]" json:"restricted_items,omitempty"` // Menu item IDs
	
	// Alternative requirements
	RequiredTextures    []string       `gorm:"type:text[]" json:"required_textures,omitempty"` // soft, pureed, etc.
	SpecialDiet         *string        `gorm:"size:100" json:"special_diet,omitempty"` // ketogenic, diabetic, etc.
	CalorieLimit        *int           `json:"calorie_limit,omitempty"`
	SodiumLimitMg       *int           `json:"sodium_limit_mg,omitempty"`
	
	// Documentation
	MedicalDocumentationRequired bool   `gorm:"default:false" json:"medical_documentation_required"`
	MedicalDocumentationURL *string    `gorm:"type:text" json:"medical_documentation_url,omitempty"`
	PrescribedBy        *string        `gorm:"size:255" json:"prescribed_by,omitempty"`
	PrescriptionDate    *time.Time     `gorm:"type:date" json:"prescription_date,omitempty"`
	
	// Alert settings
	CafeteriaAlertLevel string       `gorm:"size:20;default:'warning'" json:"cafeteria_alert_level"` // info, warning, critical
	POSAlertEnabled     bool         `gorm:"default:true" json:"pos_alert_enabled"`
	KitchenAlertEnabled bool         `gorm:"default:true" json:"kitchen_alert_enabled"`
	ParentNotification  bool         `gorm:"default:true" json:"parent_notification"`
	
	// Emergency protocol
	EmergencySymptoms   *string        `gorm:"type:text" json:"emergency_symptoms,omitempty"`
	EmergencyTreatment  *string        `gorm:"type:text" json:"emergency_treatment,omitempty"`
	EmergencyContactID  *uuid.UUID     `gorm:"type:uuid" json:"emergency_contact_id,omitempty"`
	
	ApprovedSubstitutions []string     `gorm:"type:text[]" json:"approved_substitutions,omitempty"`
	Notes               *string        `gorm:"type:text" json:"notes,omitempty"`
	
	IsActive            bool           `gorm:"default:true" json:"is_active"`
	VerifiedBy          *uuid.UUID     `gorm:"type:uuid" json:"verified_by,omitempty"`
	VerifiedAt          *time.Time     `json:"verified_at,omitempty"`
}

// TableName specifies the table name for DietaryRestriction
func (DietaryRestriction) TableName() string {
	return "dietary_restrictions"
}

// NutritionalGoal represents nutrition targets for students
type NutritionalGoal struct {
	BaseModel
	TenantID          uuid.UUID    `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID          uuid.UUID    `gorm:"type:uuid;not null;index" json:"school_id"`
	StudentID         *uuid.UUID   `gorm:"type:uuid;index" json:"student_id,omitempty"` // Null for school-wide goals
	GradeLevel        *string      `gorm:"size:50" json:"grade_level,omitempty"` // For grade-specific goals
	
	GoalName          string       `gorm:"size:100;not null" json:"goal_name"`
	GoalType          string       `gorm:"size:50;not null" json:"goal_type"` // calorie, protein, balanced, weight_management, etc.
	
	// Daily targets
	TargetCalories    *float64     `gorm:"type:decimal(6,1)" json:"target_calories,omitempty"`
	MinCalories       *float64     `gorm:"type:decimal(6,1)" json:"min_calories,omitempty"`
	MaxCalories       *float64     `gorm:"type:decimal(6,1)" json:"max_calories,omitempty"`
	
	TargetProteinG    *float64     `gorm:"type:decimal(5,2)" json:"target_protein_g,omitempty"`
	MinProteinG       *float64     `gorm:"type:decimal(5,2)" json:"min_protein_g,omitempty"`
	
	TargetCarbsG      *float64     `gorm:"type:decimal(5,2)" json:"target_carbs_g,omitempty"`
	TargetFatG        *float64     `gorm:"type:decimal(5,2)" json:"target_fat_g,omitempty"`
	TargetFiberG      *float64     `gorm:"type:decimal(5,2)" json:"target_fiber_g,omitempty"`
	
	MaxSodiumMg       *float64     `gorm:"type:decimal(6,2)" json:"max_sodium_mg,omitempty"`
	MaxSugarG         *float64     `gorm:"type:decimal(5,2)" json:"max_sugar_g,omitempty"`
	
	// Meal distribution
	BreakfastCaloriesPercent *int    `json:"breakfast_calories_percent,omitempty"`
	LunchCaloriesPercent     *int    `json:"lunch_calories_percent,omitempty"`
	SnackCaloriesPercent     *int    `json:"snack_calories_percent,omitempty"`
	
	// USDA requirements compliance
	USDACompliant     bool         `gorm:"default:false" json:"usda_compliant"`
	USDAProgram       *string      `gorm:"size:50" json:"usda_program,omitempty"` // NSLP, SBP, etc.
	
	ValidFrom         time.Time    `gorm:"type:date;not null" json:"valid_from"`
	ValidUntil        *time.Time   `gorm:"type:date" json:"valid_until,omitempty"`
	
	IsActive          bool         `gorm:"default:true" json:"is_active"`
	Notes             *string      `gorm:"type:text" json:"notes,omitempty"`
}

// TableName specifies the table name for NutritionalGoal
func (NutritionalGoal) TableName() string {
	return "nutritional_goals"
}

// StudentNutritionSummary tracks student's nutrition intake over time
type StudentNutritionSummary struct {
	ID                uuid.UUID `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	TenantID          uuid.UUID `gorm:"type:uuid;not null;index" json:"tenant_id"`
	StudentID         uuid.UUID `gorm:"type:uuid;not null;index" json:"student_id"`
	
	PeriodStart       time.Time `gorm:"type:date;not null" json:"period_start"`
	PeriodEnd         time.Time `gorm:"type:date;not null" json:"period_end"`
	PeriodType        string    `gorm:"size:20;not null" json:"period_type"` // daily, weekly, monthly
	
	// Aggregated stats
	TotalMeals        int       `json:"total_meals"`
	TotalCalories     float64   `gorm:"type:decimal(8,1)" json:"total_calories"`
	AvgCaloriesPerMeal float64  `gorm:"type:decimal(6,1)" json:"avg_calories_per_meal"`
	TotalProteinG     float64   `gorm:"type:decimal(6,2)" json:"total_protein_g"`
	TotalCarbsG       float64   `gorm:"type:decimal(6,2)" json:"total_carbs_g"`
	TotalFatG         float64   `gorm:"type:decimal(6,2)" json:"total_fat_g"`
	
	// Goal compliance
	GoalCompliancePercent float64 `gorm:"type:decimal(5,2)" json:"goal_compliance_percent"`
	DaysWithinGoal      int       `json:"days_within_goal"`
	DaysExceededGoal    int       `json:"days_exceeded_goal"`
	DaysBelowGoal       int       `json:"days_below_goal"`
	
	CreatedAt         time.Time `json:"created_at"`
	UpdatedAt         time.Time `json:"updated_at"`
}

// TableName specifies the table name for StudentNutritionSummary
func (StudentNutritionSummary) TableName() string {
	return "student_nutrition_summaries"
}
