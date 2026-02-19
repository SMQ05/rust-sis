package handlers

import (
	"fmt"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/sis/backend/internal/models"
	"gorm.io/gorm"
)

// ==================== Request/Response Types ====================

// CreateMenuItemRequest for creating a menu item
type CreateMenuItemRequest struct {
	Name               string                  `json:"name" binding:"required"`
	Description        *string                 `json:"description,omitempty"`
	Category           models.MenuItemCategory `json:"category" binding:"required,oneof=entree side vegetable fruit grain protein dairy beverage dessert special"`
	MealTypes          []string                `json:"meal_types,omitempty"`
	ServingSize        string                  `json:"serving_size,omitempty"`
	Calories           *float64                `json:"calories,omitempty"`
	TotalFatG          *float64                `json:"total_fat_g,omitempty"`
	SaturatedFatG      *float64                `json:"saturated_fat_g,omitempty"`
	TransFatG          *float64                `json:"trans_fat_g,omitempty"`
	CholesterolMg      *float64                `json:"cholesterol_mg,omitempty"`
	SodiumMg           *float64                `json:"sodium_mg,omitempty"`
	TotalCarbsG        *float64                `json:"total_carbs_g,omitempty"`
	DietaryFiberG      *float64                `json:"dietary_fiber_g,omitempty"`
	SugarsG            *float64                `json:"sugars_g,omitempty"`
	ProteinG           *float64                `json:"protein_g,omitempty"`
	VitaminAPercent    *int                    `json:"vitamin_a_percent,omitempty"`
	VitaminCPercent    *int                    `json:"vitamin_c_percent,omitempty"`
	CalciumPercent     *int                    `json:"calcium_percent,omitempty"`
	IronPercent        *int                    `json:"iron_percent,omitempty"`
	ContainsAllergens  []models.AllergenType   `json:"contains_allergens,omitempty"`
	MayContain         []models.AllergenType   `json:"may_contain,omitempty"`
	AllergenWarning    *string                 `json:"allergen_warning,omitempty"`
	IsVegetarian       bool                    `json:"is_vegetarian"`
	IsVegan            bool                    `json:"is_vegan"`
	IsGlutenFree       bool                    `json:"is_gluten_free"`
	IsDairyFree        bool                    `json:"is_dairy_free"`
	IsNutFree          bool                    `json:"is_nut_free"`
	IsHalal            bool                    `json:"is_halal"`
	IsKosher           bool                    `json:"is_kosher"`
	IsLowSodium        bool                    `json:"is_low_sodium"`
	IsDiabeticFriendly bool                    `json:"is_diabetic_friendly"`
	BasePrice          float64                 `json:"base_price"`
	StudentPrice       float64                 `json:"student_price"`
	StaffPrice         float64                 `json:"staff_price"`
	VisitorPrice       float64                 `json:"visitor_price"`
	IsAvailableDaily   bool                    `json:"is_available_daily"`
	PreparationTime    *int                    `json:"preparation_time,omitempty"`
	Ingredients        *string                 `json:"ingredients,omitempty"`
}

// CreateDailyMenuRequest for creating a daily menu
type CreateDailyMenuRequest struct {
	MenuDate       time.Time `json:"menu_date" binding:"required"`
	MealType       models.MealType `json:"meal_type" binding:"required,oneof=breakfast lunch dinner snack ala_carte"`
	Name           *string   `json:"name,omitempty"`
	Description    *string   `json:"description,omitempty"`
	IsSpecialEvent bool      `json:"is_special_event"`
	EventName      *string   `json:"event_name,omitempty"`
	AvailableFrom  *time.Time `json:"available_from,omitempty"`
	AvailableUntil *time.Time `json:"available_until,omitempty"`
	Notes          *string   `json:"notes,omitempty"`
}

// AddMenuItemRequest for adding items to a daily menu
type AddMenuItemRequest struct {
	MenuItemID         uuid.UUID `json:"menu_item_id" binding:"required"`
	DisplayOrder       int       `json:"display_order"`
	IsRequired         bool      `json:"is_required"`
	IsRecommended      bool      `json:"is_recommended"`
	OverridePrice      *float64  `json:"override_price,omitempty"`
	OverrideName       *string   `json:"override_name,omitempty"`
	SpecialPreparation *string   `json:"special_preparation,omitempty"`
	MaxServings        *int      `json:"max_servings,omitempty"`
}

// CreateMealPlanRequest for creating a meal plan
type CreateMealPlanRequest struct {
	StudentID           uuid.UUID        `json:"student_id" binding:"required"`
	PlanType            models.MealPlanType `json:"plan_type" binding:"required,oneof=full reduced free paid staff visitor"`
	PlanName            string           `json:"plan_name" binding:"required"`
	BreakfastIncluded   bool             `json:"breakfast_included"`
	LunchIncluded       bool             `json:"lunch_included"`
	DinnerIncluded      bool             `json:"dinner_included"`
	SnackIncluded       bool             `json:"snack_included"`
	StartDate           time.Time        `json:"start_date" binding:"required"`
	EndDate             time.Time        `json:"end_date" binding:"required"`
	AcademicYear        string           `json:"academic_year,omitempty"`
	DailyMealLimit      int              `json:"daily_meal_limit"`
	WeeklyMealLimit     *int             `json:"weekly_meal_limit,omitempty"`
	TotalMealLimit      *int             `json:"total_meal_limit,omitempty"`
	Price               float64          `json:"price,omitempty"`
	AutoRecharge        bool             `json:"auto_recharge"`
	AutoRechargeAmount  *float64         `json:"auto_recharge_amount,omitempty"`
	DietaryNotes        *string          `json:"dietary_notes,omitempty"`
}

// POSTransactionRequest for processing a meal purchase
type POSTransactionRequest struct {
	StudentID       *uuid.UUID                `json:"student_id,omitempty"`
	StaffID         *uuid.UUID                `json:"staff_id,omitempty"`
	VisitorName     *string                   `json:"visitor_name,omitempty"`
	Items           []POSTransactionItemRequest `json:"items" binding:"required,min=1"`
	PaymentMethod   models.CafeteriaPaymentMethod      `json:"payment_method" binding:"required,oneof=cash card wallet meal_plan free charge"`
	MealPlanID      *uuid.UUID                `json:"meal_plan_id,omitempty"`
	AmountTendered  *float64                  `json:"amount_tendered,omitempty"`
	POSTerminalID   string                    `json:"pos_terminal_id,omitempty"`
	MealType        models.MealType           `json:"meal_type" binding:"required"`
	DailyMenuID     *uuid.UUID                `json:"daily_menu_id,omitempty"`
	SpecialInstructions *string               `json:"special_instructions,omitempty"`
}

// POSTransactionItemRequest represents an item in a POS transaction
type POSTransactionItemRequest struct {
	MenuItemID          uuid.UUID `json:"menu_item_id" binding:"required"`
	Quantity            int       `json:"quantity" binding:"required,min=1"`
	UnitPrice           float64   `json:"unit_price" binding:"required"`
	SpecialInstructions *string   `json:"special_instructions,omitempty"`
}

// POSTransactionResponse represents the result of a POS transaction
type POSTransactionResponse struct {
	TransactionID     uuid.UUID            `json:"transaction_id"`
	TransactionNumber string               `json:"transaction_number"`
	StudentID         *uuid.UUID           `json:"student_id,omitempty"`
	StudentName       *string              `json:"student_name,omitempty"`
	Items             []TransactionItemResponse `json:"items"`
	Subtotal          float64              `json:"subtotal"`
	TaxAmount         float64              `json:"tax_amount"`
	DiscountAmount    float64              `json:"discount_amount"`
	TotalAmount       float64              `json:"total_amount"`
	PaymentMethod     models.CafeteriaPaymentMethod `json:"payment_method"`
	ChangeDue         float64              `json:"change_due,omitempty"`
	MealPlanBalance   *float64             `json:"meal_plan_balance,omitempty"`
	AllergyAlerts     []AllergyAlert       `json:"allergy_alerts,omitempty"`
	AlertAcknowledged bool                 `json:"alert_acknowledged"`
	ReceiptPrinted    bool                 `json:"receipt_printed"`
	TransactionTime   time.Time            `json:"transaction_time"`
}

// TransactionItemResponse represents a processed item
type TransactionItemResponse struct {
	MenuItemID   uuid.UUID `json:"menu_item_id"`
	ItemName     string    `json:"item_name"`
	Quantity     int       `json:"quantity"`
	UnitPrice    float64   `json:"unit_price"`
	TotalPrice   float64   `json:"total_price"`
}

// CreateDietaryRestrictionRequest for adding a dietary restriction
type CreateDietaryRestrictionRequest struct {
	RestrictionType              string                `json:"restriction_type" binding:"required"`
	RestrictedAllergens          []models.AllergenType `json:"restricted_allergens,omitempty"`
	RestrictedIngredients        []string              `json:"restricted_ingredients,omitempty"`
	RestrictedItems              []string              `json:"restricted_items,omitempty"`
	RequiredTextures             []string              `json:"required_textures,omitempty"`
	SpecialDiet                  *string               `json:"special_diet,omitempty"`
	CalorieLimit                 *int                  `json:"calorie_limit,omitempty"`
	SodiumLimitMg                *int                  `json:"sodium_limit_mg,omitempty"`
	MedicalDocumentationRequired bool                  `json:"medical_documentation_required"`
	PrescribedBy                 *string               `json:"prescribed_by,omitempty"`
	PrescriptionDate             *time.Time            `json:"prescription_date,omitempty"`
	CafeteriaAlertLevel          string                `json:"cafeteria_alert_level" binding:"oneof=info warning critical"`
	EmergencySymptoms            *string               `json:"emergency_symptoms,omitempty"`
	EmergencyTreatment           *string               `json:"emergency_treatment,omitempty"`
	ApprovedSubstitutions        []string              `json:"approved_substitutions,omitempty"`
	Notes                        *string               `json:"notes,omitempty"`
}

// CreateNutritionalGoalRequest for setting nutrition targets
type CreateNutritionalGoalRequest struct {
	StudentID                 *uuid.UUID `json:"student_id,omitempty"`
	GradeLevel                *string    `json:"grade_level,omitempty"`
	GoalName                  string     `json:"goal_name" binding:"required"`
	GoalType                  string     `json:"goal_type" binding:"required"`
	TargetCalories            *float64   `json:"target_calories,omitempty"`
	MinCalories               *float64   `json:"min_calories,omitempty"`
	MaxCalories               *float64   `json:"max_calories,omitempty"`
	TargetProteinG            *float64   `json:"target_protein_g,omitempty"`
	MinProteinG               *float64   `json:"min_protein_g,omitempty"`
	TargetCarbsG              *float64   `json:"target_carbs_g,omitempty"`
	TargetFatG                *float64   `json:"target_fat_g,omitempty"`
	TargetFiberG              *float64   `json:"target_fiber_g,omitempty"`
	MaxSodiumMg               *float64   `json:"max_sodium_mg,omitempty"`
	MaxSugarG                 *float64   `json:"max_sugar_g,omitempty"`
	BreakfastCaloriesPercent  *int       `json:"breakfast_calories_percent,omitempty"`
	LunchCaloriesPercent      *int       `json:"lunch_calories_percent,omitempty"`
	SnackCaloriesPercent      *int       `json:"snack_calories_percent,omitempty"`
	USDACompliant             bool       `json:"usda_compliant"`
	USDAProgram               *string    `json:"usda_program,omitempty"`
	ValidFrom                 time.Time  `json:"valid_from" binding:"required"`
	ValidUntil                *time.Time `json:"valid_until,omitempty"`
}

// NutritionalReportRequest for generating nutrition reports
type NutritionalReportRequest struct {
	StudentID   *uuid.UUID `json:"student_id,omitempty"`
	ClassID     *uuid.UUID `json:"class_id,omitempty"`
	StartDate   time.Time  `json:"start_date" binding:"required"`
	EndDate     time.Time  `json:"end_date" binding:"required"`
	ReportType  string     `json:"report_type" binding:"required,oneof=individual class school"`
}

// NutritionalReportResponse represents nutrition statistics
type NutritionalReportResponse struct {
	ReportType        string                  `json:"report_type"`
	PeriodStart       time.Time               `json:"period_start"`
	PeriodEnd         time.Time               `json:"period_end"`
	TotalTransactions int                     `json:"total_transactions"`
	AverageCalories   float64                 `json:"average_calories"`
	AverageProteinG   float64                 `json:"average_protein_g"`
	AverageCarbsG     float64                 `json:"average_carbs_g"`
	AverageFatG       float64                 `json:"average_fat_g"`
	DietaryCompliance float64                 `json:"dietary_compliance"`
	StudentSummaries  []StudentNutritionSummary `json:"student_summaries,omitempty"`
}

// StudentNutritionSummary represents nutrition data for a student
type StudentNutritionSummary struct {
	StudentID       uuid.UUID `json:"student_id"`
	StudentName     string    `json:"student_name"`
	TotalMeals      int       `json:"total_meals"`
	TotalCalories   float64   `json:"total_calories"`
	AvgCalories     float64   `json:"avg_calories"`
	GoalCompliance  float64   `json:"goal_compliance"`
	Warnings        []string  `json:"warnings,omitempty"`
}

// ==================== Menu Item Handlers ====================

// GetMenuItems returns all menu items for the school
func GetMenuItems(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")

		category := c.Query("category")
		mealType := c.Query("meal_type")
		isVegetarian := c.Query("is_vegetarian")
		isVegan := c.Query("is_vegan")
		isGlutenFree := c.Query("is_gluten_free")

		query := db.Where("school_id = ? AND is_active = true", schoolID)

		if category != "" {
			query = query.Where("category = ?", category)
		}
		if mealType != "" {
			query = query.Where("? = ANY(meal_types)", mealType)
		}
		if isVegetarian == "true" {
			query = query.Where("is_vegetarian = true")
		}
		if isVegan == "true" {
			query = query.Where("is_vegan = true")
		}
		if isGlutenFree == "true" {
			query = query.Where("is_gluten_free = true")
		}

		var items []models.MenuItem
		if err := query.Order("category, name").Find(&items).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch menu items"})
			return
		}

		c.JSON(http.StatusOK, items)
	}
}

// CreateMenuItem creates a new menu item
func CreateMenuItem(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		tenantID, _ := c.Get("tenant_id")
		role, _ := c.Get("role")

		// Only cafeteria staff and admins can create menu items
		if !canManageCafeteria(role.(string)) {
			c.JSON(http.StatusForbidden, gin.H{"error": "Insufficient permissions"})
			return
		}

		var req CreateMenuItemRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		item := models.MenuItem{
			BaseModel:          models.BaseModel{},
			TenantID:           tenantID.(uuid.UUID),
			SchoolID:           schoolID.(uuid.UUID),
			Name:               req.Name,
			Description:        req.Description,
			Category:           req.Category,
			MealTypes:          req.MealTypes,
			ServingSize:        req.ServingSize,
			Calories:           req.Calories,
			TotalFatG:          req.TotalFatG,
			SaturatedFatG:      req.SaturatedFatG,
			TransFatG:          req.TransFatG,
			CholesterolMg:      req.CholesterolMg,
			SodiumMg:           req.SodiumMg,
			TotalCarbsG:        req.TotalCarbsG,
			DietaryFiberG:      req.DietaryFiberG,
			SugarsG:            req.SugarsG,
			ProteinG:           req.ProteinG,
			VitaminAPercent:    req.VitaminAPercent,
			VitaminCPercent:    req.VitaminCPercent,
			CalciumPercent:     req.CalciumPercent,
			IronPercent:        req.IronPercent,
			ContainsAllergens:  req.ContainsAllergens,
			MayContain:         req.MayContain,
			AllergenWarning:    req.AllergenWarning,
			IsVegetarian:       req.IsVegetarian,
			IsVegan:            req.IsVegan,
			IsGlutenFree:       req.IsGlutenFree,
			IsDairyFree:        req.IsDairyFree,
			IsNutFree:          req.IsNutFree,
			IsHalal:            req.IsHalal,
			IsKosher:           req.IsKosher,
			IsLowSodium:        req.IsLowSodium,
			IsDiabeticFriendly: req.IsDiabeticFriendly,
			BasePrice:          req.BasePrice,
			StudentPrice:       req.StudentPrice,
			StaffPrice:         req.StaffPrice,
			VisitorPrice:       req.VisitorPrice,
			IsActive:           true,
			IsAvailableDaily:   req.IsAvailableDaily,
			PreparationTime:    req.PreparationTime,
			Ingredients:        req.Ingredients,
		}

		if err := db.Create(&item).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create menu item"})
			return
		}

		c.JSON(http.StatusCreated, item)
	}
}

// GetMenuItem returns a single menu item
func GetMenuItem(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		itemID := c.Param("id")

		var item models.MenuItem
		if err := db.Where("id = ? AND school_id = ? AND is_active = true", itemID, schoolID).First(&item).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Menu item not found"})
			return
		}

		c.JSON(http.StatusOK, item)
	}
}

// UpdateMenuItem updates a menu item
func UpdateMenuItem(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		role, _ := c.Get("role")
		itemID := c.Param("id")

		if !canManageCafeteria(role.(string)) {
			c.JSON(http.StatusForbidden, gin.H{"error": "Insufficient permissions"})
			return
		}

		var item models.MenuItem
		if err := db.Where("id = ? AND school_id = ?", itemID, schoolID).First(&item).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Menu item not found"})
			return
		}

		var req CreateMenuItemRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// Update all fields
		item.Name = req.Name
		item.Description = req.Description
		item.Category = req.Category
		item.MealTypes = req.MealTypes
		item.ServingSize = req.ServingSize
		item.Calories = req.Calories
		item.TotalFatG = req.TotalFatG
		item.SaturatedFatG = req.SaturatedFatG
		item.TransFatG = req.TransFatG
		item.CholesterolMg = req.CholesterolMg
		item.SodiumMg = req.SodiumMg
		item.TotalCarbsG = req.TotalCarbsG
		item.DietaryFiberG = req.DietaryFiberG
		item.SugarsG = req.SugarsG
		item.ProteinG = req.ProteinG
		item.VitaminAPercent = req.VitaminAPercent
		item.VitaminCPercent = req.VitaminCPercent
		item.CalciumPercent = req.CalciumPercent
		item.IronPercent = req.IronPercent
		item.ContainsAllergens = req.ContainsAllergens
		item.MayContain = req.MayContain
		item.AllergenWarning = req.AllergenWarning
		item.IsVegetarian = req.IsVegetarian
		item.IsVegan = req.IsVegan
		item.IsGlutenFree = req.IsGlutenFree
		item.IsDairyFree = req.IsDairyFree
		item.IsNutFree = req.IsNutFree
		item.IsHalal = req.IsHalal
		item.IsKosher = req.IsKosher
		item.IsLowSodium = req.IsLowSodium
		item.IsDiabeticFriendly = req.IsDiabeticFriendly
		item.BasePrice = req.BasePrice
		item.StudentPrice = req.StudentPrice
		item.StaffPrice = req.StaffPrice
		item.VisitorPrice = req.VisitorPrice
		item.IsAvailableDaily = req.IsAvailableDaily
		item.PreparationTime = req.PreparationTime
		item.Ingredients = req.Ingredients

		if err := db.Save(&item).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update menu item"})
			return
		}

		c.JSON(http.StatusOK, item)
	}
}

// ==================== Daily Menu Handlers ====================

// GetDailyMenus returns menus for a date range
func GetDailyMenus(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")

		startDate := c.Query("start_date")
		endDate := c.Query("end_date")
		mealType := c.Query("meal_type")

		query := db.Where("school_id = ? AND is_active = true", schoolID)

		if startDate != "" {
			query = query.Where("menu_date >= ?", startDate)
		}
		if endDate != "" {
			query = query.Where("menu_date <= ?", endDate)
		}
		if mealType != "" {
			query = query.Where("meal_type = ?", mealType)
		}

		var menus []models.DailyMenu
		if err := query.Preload("Items.MenuItem").Order("menu_date DESC, meal_type").Find(&menus).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch daily menus"})
			return
		}

		c.JSON(http.StatusOK, menus)
	}
}

// CreateDailyMenu creates a new daily menu
func CreateDailyMenu(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		tenantID, _ := c.Get("tenant_id")
		role, _ := c.Get("role")

		if !canManageCafeteria(role.(string)) {
			c.JSON(http.StatusForbidden, gin.H{"error": "Insufficient permissions"})
			return
		}

		var req CreateDailyMenuRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// Check if menu already exists for this date and meal type
		var existing models.DailyMenu
		err := db.Where("school_id = ? AND menu_date = ? AND meal_type = ?", schoolID, req.MenuDate, req.MealType).First(&existing).Error
		if err == nil {
			c.JSON(http.StatusConflict, gin.H{"error": "Daily menu already exists for this date and meal type", "menu_id": existing.ID})
			return
		}

		menu := models.DailyMenu{
			BaseModel:      models.BaseModel{},
			TenantID:       tenantID.(uuid.UUID),
			SchoolID:       schoolID.(uuid.UUID),
			MenuDate:       req.MenuDate,
			MealType:       req.MealType,
			Name:           req.Name,
			Description:    req.Description,
			IsSpecialEvent: req.IsSpecialEvent,
			EventName:      req.EventName,
			IsPublished:    false,
			IsActive:       true,
			AvailableFrom:  req.AvailableFrom,
			AvailableUntil: req.AvailableUntil,
			Notes:          req.Notes,
		}

		if err := db.Create(&menu).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create daily menu"})
			return
		}

		c.JSON(http.StatusCreated, menu)
	}
}

// AddItemToDailyMenu adds a menu item to a daily menu
func AddItemToDailyMenu(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		role, _ := c.Get("role")
		menuID := c.Param("id")

		if !canManageCafeteria(role.(string)) {
			c.JSON(http.StatusForbidden, gin.H{"error": "Insufficient permissions"})
			return
		}

		var menu models.DailyMenu
		if err := db.Where("id = ? AND school_id = ?", menuID, schoolID).First(&menu).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Daily menu not found"})
			return
		}

		var req AddMenuItemRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		item := models.DailyMenuItem{
			ID:                 uuid.New(),
			DailyMenuID:        menu.ID,
			MenuItemID:         req.MenuItemID,
			DisplayOrder:       req.DisplayOrder,
			IsRequired:         req.IsRequired,
			IsRecommended:      req.IsRecommended,
			OverridePrice:      req.OverridePrice,
			OverrideName:       req.OverrideName,
			SpecialPreparation: req.SpecialPreparation,
			MaxServings:        req.MaxServings,
			IsAvailable:        true,
		}

		if err := db.Create(&item).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to add item to menu"})
			return
		}

		c.JSON(http.StatusCreated, item)
	}
}

// PublishDailyMenu publishes a menu for students/parents to view
func PublishDailyMenu(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		userID, _ := c.Get("user_id")
		role, _ := c.Get("role")
		menuID := c.Param("id")

		if !canManageCafeteria(role.(string)) {
			c.JSON(http.StatusForbidden, gin.H{"error": "Insufficient permissions"})
			return
		}

		var menu models.DailyMenu
		if err := db.Where("id = ? AND school_id = ?", menuID, schoolID).First(&menu).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Daily menu not found"})
			return
		}

		now := time.Now()
		if err := db.Model(&menu).Updates(map[string]interface{}{
			"is_published": true,
			"published_at": now,
			"published_by": userID,
		}).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to publish menu"})
			return
		}

		c.JSON(http.StatusOK, menu)
	}
}

// ==================== Meal Plan Handlers ====================

// GetMealPlans returns meal plans, optionally filtered by student
func GetMealPlans(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		role, _ := c.Get("role")
		userID, _ := c.Get("user_id")
		studentID := c.Query("student_id")

		query := db.Where("school_id = ?", schoolID)

		// Parents can only see their own children's meal plans
		if role.(string) == string(models.RoleParent) && studentID != "" {
			studentUUID, err := uuid.Parse(studentID)
			if err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid student ID"})
				return
			}
			var link models.ParentChildLink
			err = db.Where("parent_id = ? AND child_id = ?", userID, studentUUID).First(&link).Error
			if err != nil {
				c.JSON(http.StatusForbidden, gin.H{"error": "You can only view your own children's meal plans"})
				return
			}
			query = query.Where("student_id = ?", studentUUID)
		} else if studentID != "" {
			query = query.Where("student_id = ?", studentID)
		}

		var plans []models.MealPlan
		if err := query.Preload("Student").Order("created_at DESC").Find(&plans).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch meal plans"})
			return
		}

		c.JSON(http.StatusOK, plans)
	}
}

// CreateMealPlan creates a new meal plan for a student
func CreateMealPlan(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		tenantID, _ := c.Get("tenant_id")
		role, _ := c.Get("role")

		if !canManageCafeteria(role.(string)) {
			c.JSON(http.StatusForbidden, gin.H{"error": "Insufficient permissions"})
			return
		}

		var req CreateMealPlanRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// Calculate meals remaining if total limit specified
		var mealsRemaining *int
		if req.TotalMealLimit != nil {
			mr := *req.TotalMealLimit
			mealsRemaining = &mr
		}

		plan := models.MealPlan{
			BaseModel:           models.BaseModel{},
			TenantID:            tenantID.(uuid.UUID),
			SchoolID:            schoolID.(uuid.UUID),
			StudentID:           req.StudentID,
			PlanType:            req.PlanType,
			PlanName:            req.PlanName,
			BreakfastIncluded:   req.BreakfastIncluded,
			LunchIncluded:       req.LunchIncluded,
			DinnerIncluded:      req.DinnerIncluded,
			SnackIncluded:       req.SnackIncluded,
			StartDate:           req.StartDate,
			EndDate:             req.EndDate,
			AcademicYear:        req.AcademicYear,
			DailyMealLimit:      req.DailyMealLimit,
			WeeklyMealLimit:     req.WeeklyMealLimit,
			TotalMealLimit:      req.TotalMealLimit,
			MealsUsed:           0,
			MealsRemaining:      mealsRemaining,
			Price:               req.Price,
			Balance:             req.Price,
			AutoRecharge:        req.AutoRecharge,
			AutoRechargeAmount:  req.AutoRechargeAmount,
			DietaryNotes:        req.DietaryNotes,
			Status:              "active",
		}

		if err := db.Create(&plan).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create meal plan"})
			return
		}

		c.JSON(http.StatusCreated, plan)
	}
}

// GetMealPlan returns a single meal plan
func GetMealPlan(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		role, _ := c.Get("role")
		userID, _ := c.Get("user_id")
		planID := c.Param("id")

		var plan models.MealPlan
		if err := db.Where("id = ? AND school_id = ?", planID, schoolID).Preload("Student").First(&plan).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Meal plan not found"})
			return
		}

		// Parents can only view their own children's meal plans
		if role.(string) == string(models.RoleParent) {
			var link models.ParentChildLink
			err := db.Where("parent_id = ? AND child_id = ?", userID, plan.StudentID).First(&link).Error
			if err != nil {
				c.JSON(http.StatusForbidden, gin.H{"error": "You can only view your own children's meal plans"})
				return
			}
		}

		c.JSON(http.StatusOK, plan)
	}
}

// UpdateMealPlan updates a meal plan
func UpdateMealPlan(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		role, _ := c.Get("role")
		planID := c.Param("id")

		if !canManageCafeteria(role.(string)) {
			c.JSON(http.StatusForbidden, gin.H{"error": "Insufficient permissions"})
			return
		}

		var plan models.MealPlan
		if err := db.Where("id = ? AND school_id = ?", planID, schoolID).First(&plan).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Meal plan not found"})
			return
		}

		var req CreateMealPlanRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// Update fields
		plan.PlanType = req.PlanType
		plan.PlanName = req.PlanName
		plan.BreakfastIncluded = req.BreakfastIncluded
		plan.LunchIncluded = req.LunchIncluded
		plan.DinnerIncluded = req.DinnerIncluded
		plan.SnackIncluded = req.SnackIncluded
		plan.StartDate = req.StartDate
		plan.EndDate = req.EndDate
		plan.AcademicYear = req.AcademicYear
		plan.DailyMealLimit = req.DailyMealLimit
		plan.WeeklyMealLimit = req.WeeklyMealLimit
		plan.TotalMealLimit = req.TotalMealLimit
		plan.Price = req.Price
		plan.AutoRecharge = req.AutoRecharge
		plan.AutoRechargeAmount = req.AutoRechargeAmount
		plan.DietaryNotes = req.DietaryNotes

		if err := db.Save(&plan).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update meal plan"})
			return
		}

		c.JSON(http.StatusOK, plan)
	}
}

// SuspendMealPlan suspends a meal plan
func SuspendMealPlan(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		role, _ := c.Get("role")
		planID := c.Param("id")

		if !canManageCafeteria(role.(string)) {
			c.JSON(http.StatusForbidden, gin.H{"error": "Insufficient permissions"})
			return
		}

		var req struct {
			Reason string `json:"reason" binding:"required"`
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		now := time.Now()
		if err := db.Model(&models.MealPlan{}).Where("id = ? AND school_id = ?", planID, schoolID).Updates(map[string]interface{}{
			"status":            "suspended",
			"suspended_at":      now,
			"suspended_reason":  req.Reason,
		}).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to suspend meal plan"})
			return
		}

		c.JSON(http.StatusOK, gin.H{"message": "Meal plan suspended successfully"})
	}
}

// ==================== POS Transaction Handlers ====================

// CheckStudentAllergies checks for allergies before serving food (for POS alerts)
func CheckStudentAllergies(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")

		var req AllergyAlertRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// Get student's allergies
		var allergies []models.Allergy
		db.Where("student_id = ? AND school_id = ? AND is_active = true AND cafeteria_alert = true", 
			req.StudentID, schoolID).Find(&allergies)

		if len(allergies) == 0 {
			c.JSON(http.StatusOK, AllergyAlertResponse{
				StudentID:    req.StudentID,
				HasAllergies: false,
				SafeToServe:  true,
			})
			return
		}

		// Get menu items to check against allergens
		var menuItems []models.MenuItem
		db.Where("id IN ?", req.MenuItemIDs).Find(&menuItems)

		var triggeredAlerts []AllergyAlert
		safeToServe := true

		for _, item := range menuItems {
			for _, allergen := range item.ContainsAllergens {
				for _, allergy := range allergies {
					// Check if menu item contains allergen
					if string(allergen) == string(allergy.Allergen) || 
					   containsIgnoreCase(allergy.Allergen, string(allergen)) {
						alert := AllergyAlert{
							Allergen:     allergy.Allergen,
							Severity:     string(allergy.Severity),
							MenuItemID:   item.ID,
							MenuItemName: item.Name,
							AlertMessage: fmt.Sprintf("CRITICAL: Student has %s allergy to %s", allergy.Severity, allergy.Allergen),
						}
						triggeredAlerts = append(triggeredAlerts, alert)
						if allergy.Severity == models.AllergySeveritySevere || allergy.Severity == models.AllergySeverityCritical {
							safeToServe = false
						}
					}
				}
			}
		}

		response := AllergyAlertResponse{
			StudentID:       req.StudentID,
			HasAllergies:    true,
			Allergies:       allergies,
			TriggeredAlerts: triggeredAlerts,
			SafeToServe:     safeToServe && len(triggeredAlerts) == 0,
		}

		c.JSON(http.StatusOK, response)
	}
}

// ProcessPOSTransaction processes a meal purchase
func ProcessPOSTransaction(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		tenantID, _ := c.Get("tenant_id")
		cashierID, _ := c.Get("user_id")

		var req POSTransactionRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// Validate that at least one recipient is specified
		if req.StudentID == nil && req.StaffID == nil && req.VisitorName == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Must specify student_id, staff_id, or visitor_name"})
			return
		}

		// Check allergies if student specified
		var allergyAlerts []AllergyAlert
		if req.StudentID != nil && len(req.Items) > 0 {
			menuItemIDs := make([]uuid.UUID, len(req.Items))
			for i, item := range req.Items {
				menuItemIDs[i] = item.MenuItemID
			}

			var allergies []models.Allergy
			db.Where("student_id = ? AND school_id = ? AND is_active = true AND cafeteria_alert = true", 
				req.StudentID, schoolID).Find(&allergies)

			var menuItems []models.MenuItem
			db.Where("id IN ?", menuItemIDs).Find(&menuItems)

			for _, item := range menuItems {
				for _, allergen := range item.ContainsAllergens {
					for _, allergy := range allergies {
						if string(allergen) == string(allergy.Allergen) || 
						   containsIgnoreCase(allergy.Allergen, string(allergen)) {
							alert := AllergyAlert{
								Allergen:     allergy.Allergen,
								Severity:     string(allergy.Severity),
								MenuItemID:   item.ID,
								MenuItemName: item.Name,
								AlertMessage: fmt.Sprintf("⚠️ %s ALLERGY: %s", 
									string(allergy.Severity), allergy.Allergen),
							}
							allergyAlerts = append(allergyAlerts, alert)
						}
					}
				}
			}
		}

		// Calculate totals
		var subtotal float64
		var transactionItems []models.MealTransactionItem

		for _, itemReq := range req.Items {
			// Get menu item for name
			var menuItem models.MenuItem
			if err := db.Where("id = ?", itemReq.MenuItemID).First(&menuItem).Error; err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"error": fmt.Sprintf("Menu item not found: %s", itemReq.MenuItemID)})
				return
			}

			itemTotal := float64(itemReq.Quantity) * itemReq.UnitPrice
			subtotal += itemTotal

			transactionItems = append(transactionItems, models.MealTransactionItem{
				ID:                  uuid.New(),
				MenuItemID:          itemReq.MenuItemID,
				Quantity:            itemReq.Quantity,
				UnitPrice:           itemReq.UnitPrice,
				Subtotal:            itemTotal,
				TotalPrice:          itemTotal,
				SpecialInstructions: itemReq.SpecialInstructions,
			})
		}

		taxAmount := 0.0 // Food is typically tax-free in schools
		totalAmount := subtotal

		// Check meal plan if used
		if req.PaymentMethod == models.CafeteriaPaymentMealPlan && req.MealPlanID != nil {
			var plan models.MealPlan
			if err := db.Where("id = ? AND school_id = ?", req.MealPlanID, schoolID).First(&plan).Error; err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Meal plan not found"})
				return
			}

			if plan.Status != "active" {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Meal plan is not active"})
				return
			}

			if plan.Balance < totalAmount {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Insufficient meal plan balance"})
				return
			}

			// Check daily/weekly limits
			today := time.Now().Format("2006-01-02")
			var todayMeals int64
			db.Model(&models.MealTransaction{}).Where("student_id = ? AND meal_plan_id = ? AND transaction_date = ?", 
				req.StudentID, req.MealPlanID, today).Count(&todayMeals)
			
			if int(todayMeals) >= plan.DailyMealLimit {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Daily meal limit reached"})
				return
			}
		}

		// Generate transaction number
		transactionNumber := generateTransactionNumber()

		// Create transaction
		transaction := models.MealTransaction{
			ID:                   uuid.New(),
			TenantID:             tenantID.(uuid.UUID),
			SchoolID:             schoolID.(uuid.UUID),
			TransactionType:      models.TransactionTypePurchase,
			TransactionNumber:    transactionNumber,
			StudentID:            req.StudentID,
			StaffID:              req.StaffID,
			VisitorName:          req.VisitorName,
			Items:                transactionItems,
			Subtotal:             subtotal,
			TaxAmount:            taxAmount,
			DiscountAmount:       0,
			TotalAmount:          totalAmount,
			Currency:             "USD",
			PaymentMethod:        req.PaymentMethod,
			MealPlanID:           req.MealPlanID,
			AmountTendered:       req.AmountTendered,
			POSTerminalID:        req.POSTerminalID,
			CashierID:            cashierID.(uuid.UUID),
			TransactionDate:      time.Now(),
			TransactionTime:      time.Now(),
			MealType:             req.MealType,
			DailyMenuID:          req.DailyMenuID,
			AllergyAlertsTriggered: getAllergenStrings(allergyAlerts),
			AlertAcknowledged:    len(allergyAlerts) == 0, // Auto-acknowledge if no alerts
		}

		// Calculate change
		if req.AmountTendered != nil && *req.AmountTendered > totalAmount {
			changeDue := *req.AmountTendered - totalAmount
			transaction.ChangeDue = &changeDue
		}

		if err := db.Create(&transaction).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create transaction"})
			return
		}

		// Update meal plan if used
		var mealPlanBalance *float64
		if req.PaymentMethod == models.CafeteriaPaymentMealPlan && req.MealPlanID != nil {
			db.Model(&models.MealPlan{}).Where("id = ?", req.MealPlanID).Updates(map[string]interface{}{
				"balance":        gorm.Expr("balance - ?", totalAmount),
				"meals_used":     gorm.Expr("meals_used + 1"),
				"last_used_at":   time.Now(),
				"last_used_date": time.Now(),
			})
			
			var plan models.MealPlan
			db.Where("id = ?", req.MealPlanID).First(&plan)
			mealPlanBalance = &plan.Balance
		}

		// Prepare response
		response := POSTransactionResponse{
			TransactionID:     transaction.ID,
			TransactionNumber: transactionNumber,
			StudentID:         req.StudentID,
			Items:             make([]TransactionItemResponse, len(transactionItems)),
			Subtotal:          subtotal,
			TaxAmount:         taxAmount,
			TotalAmount:       totalAmount,
			PaymentMethod:     req.PaymentMethod,
			MealPlanBalance:   mealPlanBalance,
			AllergyAlerts:     allergyAlerts,
			AlertAcknowledged: len(allergyAlerts) == 0,
			TransactionTime:   time.Now(),
		}

		// Add student name if applicable
		if req.StudentID != nil {
			var student models.User
			if err := db.Where("id = ?", req.StudentID).First(&student).Error; err == nil {
				name := student.FirstName + " " + student.LastName
				response.StudentName = &name
			}
		}

		// Add items to response
		for i, item := range transactionItems {
			var menuItem models.MenuItem
			db.Where("id = ?", item.MenuItemID).First(&menuItem)
			response.Items[i] = TransactionItemResponse{
				MenuItemID: item.MenuItemID,
				ItemName:   menuItem.Name,
				Quantity:   item.Quantity,
				UnitPrice:  item.UnitPrice,
				TotalPrice: item.TotalPrice,
			}
		}

		if transaction.ChangeDue != nil {
			response.ChangeDue = *transaction.ChangeDue
		}

		c.JSON(http.StatusCreated, response)
	}
}

// AcknowledgeAllergyAlert allows cashier to acknowledge they checked allergies
func AcknowledgeAllergyAlert(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		userID, _ := c.Get("user_id")
		transactionID := c.Param("id")

		if err := db.Model(&models.MealTransaction{}).
			Where("id = ? AND school_id = ?", transactionID, schoolID).
			Updates(map[string]interface{}{
				"alert_acknowledged":   true,
				"alert_acknowledged_by": userID,
			}).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to acknowledge alert"})
			return
		}

		c.JSON(http.StatusOK, gin.H{"message": "Allergy alert acknowledged"})
	}
}

// GetTransactions returns transaction history
func GetTransactions(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		role, _ := c.Get("role")
		userID, _ := c.Get("user_id")
		studentID := c.Query("student_id")
		startDate := c.Query("start_date")
		endDate := c.Query("end_date")

		query := db.Where("school_id = ?", schoolID)

		// Parents can only see their own children's transactions
		if role.(string) == string(models.RoleParent) {
			if studentID == "" {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Student ID required"})
				return
			}
			studentUUID, err := uuid.Parse(studentID)
			if err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid student ID"})
				return
			}
			var link models.ParentChildLink
			err = db.Where("parent_id = ? AND child_id = ?", userID, studentUUID).First(&link).Error
			if err != nil {
				c.JSON(http.StatusForbidden, gin.H{"error": "You can only view your own children's transactions"})
				return
			}
			query = query.Where("student_id = ?", studentUUID)
		} else if studentID != "" {
			query = query.Where("student_id = ?", studentID)
		}

		if startDate != "" {
			query = query.Where("transaction_date >= ?", startDate)
		}
		if endDate != "" {
			query = query.Where("transaction_date <= ?", endDate)
		}

		var transactions []models.MealTransaction
		if err := query.Preload("Items.MenuItem").Order("created_at DESC").Limit(100).Find(&transactions).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch transactions"})
			return
		}

		c.JSON(http.StatusOK, transactions)
	}
}

// VoidTransaction voids a transaction (refund)
func VoidTransaction(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		userID, _ := c.Get("user_id")
		role, _ := c.Get("role")
		transactionID := c.Param("id")

		if !canManageCafeteria(role.(string)) {
			c.JSON(http.StatusForbidden, gin.H{"error": "Insufficient permissions"})
			return
		}

		var req struct {
			Reason string `json:"reason" binding:"required"`
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		now := time.Now()
		if err := db.Model(&models.MealTransaction{}).Where("id = ? AND school_id = ?", transactionID, schoolID).Updates(map[string]interface{}{
			"voided_at":   now,
			"voided_by":   userID,
			"void_reason": req.Reason,
		}).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to void transaction"})
			return
		}

		// TODO: Process refund to meal plan if applicable

		c.JSON(http.StatusOK, gin.H{"message": "Transaction voided successfully"})
	}
}

// ==================== Dietary Restriction Handlers ====================

// GetDietaryRestrictions returns restrictions for a student
func GetDietaryRestrictions(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		studentID := c.Param("student_id")

		studentUUID, err := uuid.Parse(studentID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid student ID"})
			return
		}

		var restrictions []models.DietaryRestriction
		if err := db.Where("student_id = ? AND school_id = ? AND is_active = true", studentUUID, schoolID).
			Find(&restrictions).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch dietary restrictions"})
			return
		}

		c.JSON(http.StatusOK, restrictions)
	}
}

// CreateDietaryRestriction adds a dietary restriction
func CreateDietaryRestriction(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		tenantID, _ := c.Get("tenant_id")
		role, _ := c.Get("role")
		studentID := c.Param("student_id")

		if !canManageCafeteria(role.(string)) && role.(string) != string(models.RoleNurse) && role.(string) != string(models.RoleDoctor) {
			c.JSON(http.StatusForbidden, gin.H{"error": "Insufficient permissions"})
			return
		}

		studentUUID, err := uuid.Parse(studentID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid student ID"})
			return
		}

		var req CreateDietaryRestrictionRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		restriction := models.DietaryRestriction{
			BaseModel:                    models.BaseModel{},
			TenantID:                     tenantID.(uuid.UUID),
			SchoolID:                     schoolID.(uuid.UUID),
			StudentID:                    studentUUID,
			RestrictionType:              req.RestrictionType,
			RestrictedAllergens:          req.RestrictedAllergens,
			RestrictedIngredients:        req.RestrictedIngredients,
			RestrictedItems:              req.RestrictedItems,
			RequiredTextures:             req.RequiredTextures,
			SpecialDiet:                  req.SpecialDiet,
			CalorieLimit:                 req.CalorieLimit,
			SodiumLimitMg:                req.SodiumLimitMg,
			MedicalDocumentationRequired: req.MedicalDocumentationRequired,
			PrescribedBy:                 req.PrescribedBy,
			PrescriptionDate:             req.PrescriptionDate,
			CafeteriaAlertLevel:          req.CafeteriaAlertLevel,
			EmergencySymptoms:            req.EmergencySymptoms,
			EmergencyTreatment:           req.EmergencyTreatment,
			ApprovedSubstitutions:        req.ApprovedSubstitutions,
			Notes:                        req.Notes,
			IsActive:                     true,
		}

		if err := db.Create(&restriction).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create dietary restriction"})
			return
		}

		c.JSON(http.StatusCreated, restriction)
	}
}

// ==================== Nutritional Goals & Reports ====================

// GetNutritionalGoals returns nutrition goals for school or student
func GetNutritionalGoals(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		gradeLevel := c.Query("grade_level")
		studentID := c.Query("student_id")

		query := db.Where("school_id = ? AND is_active = true", schoolID)

		if gradeLevel != "" {
			query = query.Where("grade_level = ?", gradeLevel)
		}
		if studentID != "" {
			query = query.Where("student_id = ?", studentID)
		} else {
			query = query.Where("student_id IS NULL") // School-wide goals
		}

		var goals []models.NutritionalGoal
		if err := query.Find(&goals).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch nutritional goals"})
			return
		}

		c.JSON(http.StatusOK, goals)
	}
}

// CreateNutritionalGoal creates a nutrition goal
func CreateNutritionalGoal(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		tenantID, _ := c.Get("tenant_id")
		role, _ := c.Get("role")

		if !canManageCafeteria(role.(string)) {
			c.JSON(http.StatusForbidden, gin.H{"error": "Insufficient permissions"})
			return
		}

		var req CreateNutritionalGoalRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		goal := models.NutritionalGoal{
			BaseModel:                models.BaseModel{},
			TenantID:                 tenantID.(uuid.UUID),
			SchoolID:                 schoolID.(uuid.UUID),
			StudentID:                req.StudentID,
			GradeLevel:               req.GradeLevel,
			GoalName:                 req.GoalName,
			GoalType:                 req.GoalType,
			TargetCalories:           req.TargetCalories,
			MinCalories:              req.MinCalories,
			MaxCalories:              req.MaxCalories,
			TargetProteinG:           req.TargetProteinG,
			MinProteinG:              req.MinProteinG,
			TargetCarbsG:             req.TargetCarbsG,
			TargetFatG:               req.TargetFatG,
			TargetFiberG:             req.TargetFiberG,
			MaxSodiumMg:              req.MaxSodiumMg,
			MaxSugarG:                req.MaxSugarG,
			BreakfastCaloriesPercent: req.BreakfastCaloriesPercent,
			LunchCaloriesPercent:     req.LunchCaloriesPercent,
			SnackCaloriesPercent:     req.SnackCaloriesPercent,
			USDACompliant:            req.USDACompliant,
			USDAProgram:              req.USDAProgram,
			ValidFrom:                req.ValidFrom,
			ValidUntil:               req.ValidUntil,
			IsActive:                 true,
		}

		if err := db.Create(&goal).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create nutritional goal"})
			return
		}

		c.JSON(http.StatusCreated, goal)
	}
}

// GetNutritionalReport generates a nutrition report
func GetNutritionalReport(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		role, _ := c.Get("role")

		if !canManageCafeteria(role.(string)) && role.(string) != string(models.RoleAdmin) && role.(string) != string(models.RoleInstituteOwner) {
			c.JSON(http.StatusForbidden, gin.H{"error": "Insufficient permissions"})
			return
		}

		var req NutritionalReportRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// Get aggregated nutrition data from transactions
		var results []struct {
			StudentID      uuid.UUID
			StudentName    string
			TotalMeals     int
			TotalCalories  float64
			TotalProteinG  float64
			TotalCarbsG    float64
			TotalFatG      float64
		}

		query := `
			SELECT 
				t.student_id,
				u.first_name || ' ' || u.last_name as student_name,
				COUNT(DISTINCT t.id) as total_meals,
				COALESCE(SUM(mi.calories * mti.quantity), 0) as total_calories,
				COALESCE(SUM(mi.protein_g * mti.quantity), 0) as total_protein_g,
				COALESCE(SUM(mi.total_carbs_g * mti.quantity), 0) as total_carbs_g,
				COALESCE(SUM(mi.total_fat_g * mti.quantity), 0) as total_fat_g
			FROM meal_transactions t
			JOIN users u ON t.student_id = u.id
			JOIN meal_transaction_items mti ON t.id = mti.transaction_id
			JOIN menu_items mi ON mti.menu_item_id = mi.id
			WHERE t.school_id = ? 
			AND t.transaction_date BETWEEN ? AND ?
			AND t.voided_at IS NULL
			GROUP BY t.student_id, u.first_name, u.last_name
			ORDER BY total_meals DESC
		`
		db.Raw(query, schoolID, req.StartDate, req.EndDate).Scan(&results)

		// Calculate averages
		var totalCalories, totalProtein, totalCarbs, totalFat float64
		var totalTransactions int
		var studentSummaries []StudentNutritionSummary

		for _, r := range results {
			totalCalories += r.TotalCalories
			totalProtein += r.TotalProteinG
			totalCarbs += r.TotalCarbsG
			totalFat += r.TotalFatG
			totalTransactions += r.TotalMeals

			avgCalories := 0.0
			if r.TotalMeals > 0 {
				avgCalories = r.TotalCalories / float64(r.TotalMeals)
			}

			studentSummaries = append(studentSummaries, StudentNutritionSummary{
				StudentID:   r.StudentID,
				StudentName: r.StudentName,
				TotalMeals:  r.TotalMeals,
				TotalCalories: r.TotalCalories,
				AvgCalories: avgCalories,
			})
		}

		avgCalories := 0.0
		avgProtein := 0.0
		avgCarbs := 0.0
		avgFat := 0.0

		if len(results) > 0 {
			avgCalories = totalCalories / float64(len(results))
			avgProtein = totalProtein / float64(len(results))
			avgCarbs = totalCarbs / float64(len(results))
			avgFat = totalFat / float64(len(results))
		}

		report := NutritionalReportResponse{
			ReportType:        req.ReportType,
			PeriodStart:       req.StartDate,
			PeriodEnd:         req.EndDate,
			TotalTransactions: totalTransactions,
			AverageCalories:   avgCalories,
			AverageProteinG:   avgProtein,
			AverageCarbsG:     avgCarbs,
			AverageFatG:       avgFat,
			DietaryCompliance: 100.0, // TODO: Calculate based on goals
			StudentSummaries:  studentSummaries,
		}

		c.JSON(http.StatusOK, report)
	}
}

// GetCafeteriaDashboard returns cafeteria summary data
func GetCafeteriaDashboard(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		role, _ := c.Get("role")

		if !canManageCafeteria(role.(string)) && role.(string) != string(models.RoleAdmin) && role.(string) != string(models.RoleInstituteOwner) {
			c.JSON(http.StatusForbidden, gin.H{"error": "Insufficient permissions"})
			return
		}

		today := time.Now().Format("2006-01-02")

		// Today's transactions
		var todayTransactions int64
		db.Model(&models.MealTransaction{}).Where("school_id = ? AND transaction_date = ? AND voided_at IS NULL", schoolID, today).Count(&todayTransactions)

		// Today's revenue
		var todayRevenue float64
		db.Model(&models.MealTransaction{}).Where("school_id = ? AND transaction_date = ? AND voided_at IS NULL", schoolID, today).Select("COALESCE(SUM(total_amount), 0)").Scan(&todayRevenue)

		// Active meal plans
		var activeMealPlans int64
		db.Model(&models.MealPlan{}).Where("school_id = ? AND status = 'active'", schoolID).Count(&activeMealPlans)

		// Menu items count
		var menuItemsCount int64
		db.Model(&models.MenuItem{}).Where("school_id = ? AND is_active = true", schoolID).Count(&menuItemsCount)

		// Students with dietary restrictions
		var restrictedStudents int64
		db.Model(&models.DietaryRestriction{}).Where("school_id = ? AND is_active = true", schoolID).Distinct("student_id").Count(&restrictedStudents)

		// Recent transactions
		var recentTransactions []models.MealTransaction
		db.Where("school_id = ? AND voided_at IS NULL", schoolID).
			Order("created_at DESC").
			Limit(10).
			Preload("Items.MenuItem").
			Preload("Student").
			Find(&recentTransactions)

		c.JSON(http.StatusOK, gin.H{
			"today_transactions":    todayTransactions,
			"today_revenue":         todayRevenue,
			"active_meal_plans":     activeMealPlans,
			"menu_items_count":      menuItemsCount,
			"restricted_students":   restrictedStudents,
			"recent_transactions":   recentTransactions,
		})
	}
}

// ==================== Helper Functions ====================

func canManageCafeteria(role string) bool {
	return role == "cafeteria_staff" || role == "admin" || 
	       role == "institute_owner" || role == "business_owner" || role == "campus_head"
}

func generateTransactionNumber() string {
	return fmt.Sprintf("TRX-%s-%d", time.Now().Format("20060102"), time.Now().UnixNano()%100000)
}

func containsIgnoreCase(s, substr string) bool {
	return len(s) > 0 && len(substr) > 0 && 
	       (s == substr || 
	        len(s) > len(substr) && (containsAt(s, substr, 0) || containsInMiddle(s, substr)))
}

func containsAt(s, substr string, start int) bool {
	if start+len(substr) > len(s) {
		return false
	}
	for i := 0; i < len(substr); i++ {
		if s[start+i] != substr[i] && s[start+i] != substr[i]+32 && s[start+i] != substr[i]-32 {
			return false
		}
	}
	return true
}

func containsInMiddle(s, substr string) bool {
	for i := 1; i < len(s)-len(substr); i++ {
		if containsAt(s, substr, i) {
			return true
		}
	}
	return false
}

func getAllergenStrings(alerts []AllergyAlert) []string {
	result := make([]string, len(alerts))
	for i, alert := range alerts {
		result[i] = alert.Allergen
	}
	return result
}

// ==================== Route Registration ====================

// SetupCafeteriaRoutes registers all cafeteria module routes
func SetupCafeteriaRoutes(router *gin.RouterGroup, db *gorm.DB) {
	// Cafeteria
	cafeteria := router.Group("/cafeteria")
	{
		// Dashboard
		cafeteria.GET("/dashboard", GetCafeteriaDashboard(db))

		// Menu Items
		cafeteria.GET("/menu-items", GetMenuItems(db))
		cafeteria.POST("/menu-items", CreateMenuItem(db))
		cafeteria.GET("/menu-items/:id", GetMenuItem(db))
		cafeteria.PUT("/menu-items/:id", UpdateMenuItem(db))

		// Daily Menus
		cafeteria.GET("/daily-menus", GetDailyMenus(db))
		cafeteria.POST("/daily-menus", CreateDailyMenu(db))
		cafeteria.POST("/daily-menus/:id/items", AddItemToDailyMenu(db))
		cafeteria.POST("/daily-menus/:id/publish", PublishDailyMenu(db))

		// Meal Plans
		cafeteria.GET("/meal-plans", GetMealPlans(db))
		cafeteria.POST("/meal-plans", CreateMealPlan(db))
		cafeteria.GET("/meal-plans/:id", GetMealPlan(db))
		cafeteria.PUT("/meal-plans/:id", UpdateMealPlan(db))
		cafeteria.POST("/meal-plans/:id/suspend", SuspendMealPlan(db))

		// POS Transactions
		cafeteria.POST("/pos/check-allergies", CheckStudentAllergies(db))
		cafeteria.POST("/pos/transactions", ProcessPOSTransaction(db))
		cafeteria.GET("/transactions", GetTransactions(db))
		cafeteria.POST("/transactions/:id/acknowledge-alert", AcknowledgeAllergyAlert(db))
		cafeteria.POST("/transactions/:id/void", VoidTransaction(db))

		// Dietary Restrictions
		cafeteria.GET("/students/:student_id/dietary-restrictions", GetDietaryRestrictions(db))
		cafeteria.POST("/students/:student_id/dietary-restrictions", CreateDietaryRestriction(db))

		// Nutritional Goals
		cafeteria.GET("/nutritional-goals", GetNutritionalGoals(db))
		cafeteria.POST("/nutritional-goals", CreateNutritionalGoal(db))

		// Reports
		cafeteria.POST("/reports/nutritional", GetNutritionalReport(db))
	}
}
