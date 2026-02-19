package payments

import (
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// FeeType represents the type of fee
type FeeType string

const (
	FeeTypeApplication  FeeType = "application"
	FeeTypeAdmission    FeeType = "admission"
	FeeTypeRegistration FeeType = "registration"
	FeeTypeTuition      FeeType = "tuition"
	FeeTypeExam         FeeType = "exam"
	FeeTypeLibrary      FeeType = "library"
	FeeTypeLab          FeeType = "lab"
	FeeTypeTransport    FeeType = "transport"
	FeeTypeSports       FeeType = "sports"
	FeeTypeOther        FeeType = "other"
)

// FeeSchedule represents a complete fee schedule for a school
type FeeSchedule struct {
	ID          uuid.UUID `json:"id" gorm:"type:uuid;primary_key;default:uuid_generate_v4()"`
	SchoolID    uuid.UUID `json:"school_id" gorm:"type:uuid;not null;index"`
	Name        string    `json:"name" gorm:"size:100;not null"`
	Description *string   `json:"description,omitempty"`
	AcademicYear string   `json:"academic_year" gorm:"size:20"`
	IsActive    bool      `json:"is_active" gorm:"default:true"`
	EffectiveFrom *time.Time `json:"effective_from"`
	EffectiveUntil *time.Time `json:"effective_until"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
	
	// Relationships
	FeeItems []FeeScheduleItem `json:"fee_items,omitempty" gorm:"foreignKey:FeeScheduleID"`
}

// FeeScheduleItem represents an individual fee item in a schedule
type FeeScheduleItem struct {
	ID             uuid.UUID `json:"id" gorm:"type:uuid;primary_key;default:uuid_generate_v4()"`
	FeeScheduleID  uuid.UUID `json:"fee_schedule_id" gorm:"type:uuid;not null;index"`
	Name           string    `json:"name" gorm:"size:100;not null"`
	Description    *string   `json:"description,omitempty"`
	FeeType        FeeType   `json:"fee_type" gorm:"type:varchar(30);not null"`
	GradeLevels    []string  `json:"grade_levels" gorm:"-"` // Stored as JSON in GradeLevelsJSON
	GradeLevelsJSON string   `json:"-" gorm:"type:jsonb;column:grade_levels"`
	Programs       []string  `json:"programs" gorm:"-"` // Stored as JSON in ProgramsJSON
	ProgramsJSON   string    `json:"-" gorm:"type:jsonb;column:programs"`
	Amount         float64   `json:"amount" gorm:"type:decimal(10,2);not null"`
	Currency       string    `json:"currency" gorm:"size:3;default:'USD'"`
	IsRequired     bool      `json:"is_required" gorm:"default:true"`
	IsRefundable   bool      `json:"is_refundable" gorm:"default:true"`
	RefundPolicy   *string   `json:"refund_policy,omitempty"`
	DueDate        *time.Time `json:"due_date"`
	SortOrder      int       `json:"sort_order" gorm:"default:0"`
	CreatedAt      time.Time `json:"created_at"`
	UpdatedAt      time.Time `json:"updated_at"`
}

// ApplicationFeeCalculator handles fee calculations
type ApplicationFeeCalculator struct {
	db *gorm.DB
}

// NewApplicationFeeCalculator creates a new fee calculator
func NewApplicationFeeCalculator(db *gorm.DB) *ApplicationFeeCalculator {
	return &ApplicationFeeCalculator{db: db}
}

// CalculateApplicationFee calculates the application fee for a given school and grade
func (c *ApplicationFeeCalculator) CalculateApplicationFee(schoolID uuid.UUID, grade string) (float64, string, error) {
	// Find active fee schedule for the school
	var schedule FeeSchedule
	if err := c.db.Where("school_id = ? AND is_active = ?", schoolID, true).
		Order("effective_from DESC").
		First(&schedule).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			// Return default fee if no schedule found
			return 0, "", errors.New("no active fee schedule found for school")
		}
		return 0, "", fmt.Errorf("failed to fetch fee schedule: %w", err)
	}

	// Find application fee item for the grade
	var feeItem FeeScheduleItem
	query := c.db.Where("fee_schedule_id = ? AND fee_type = ?", schedule.ID, FeeTypeApplication)
	
	if grade != "" {
		// Check if grade is in the grade_levels JSON
		query = query.Where("grade_levels @> ?::jsonb", fmt.Sprintf("[\"%s\"]", grade))
	}

	if err := query.First(&feeItem).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			// Try to get default application fee (no grade restriction)
			if err := c.db.Where("fee_schedule_id = ? AND fee_type = ? AND (grade_levels IS NULL OR grade_levels = '[]')", 
				schedule.ID, FeeTypeApplication).First(&feeItem).Error; err != nil {
				return 0, "", errors.New("no application fee configured for this grade")
			}
		} else {
			return 0, "", fmt.Errorf("failed to fetch fee item: %w", err)
		}
	}

	return feeItem.Amount, feeItem.Currency, nil
}

// GetFeeSchedule retrieves the complete fee schedule for a school
func (c *ApplicationFeeCalculator) GetFeeSchedule(schoolID uuid.UUID) (*FeeSchedule, error) {
	var schedule FeeSchedule
	if err := c.db.Where("school_id = ? AND is_active = ?", schoolID, true).
		Preload("FeeItems").
		Order("effective_from DESC").
		First(&schedule).Error; err != nil {
		return nil, fmt.Errorf("failed to fetch fee schedule: %w", err)
	}
	return &schedule, nil
}

// GetFeeItemsByGrade retrieves all applicable fees for a specific grade
func (c *ApplicationFeeCalculator) GetFeeItemsByGrade(schoolID uuid.UUID, grade, program string) ([]FeeScheduleItem, error) {
	var items []FeeScheduleItem
	
	query := c.db.Joins("JOIN fee_schedules ON fee_schedule_items.fee_schedule_id = fee_schedules.id").
		Where("fee_schedules.school_id = ? AND fee_schedules.is_active = ?", schoolID, true)

	if grade != "" {
		query = query.Where("(fee_schedule_items.grade_levels @> ?::jsonb OR fee_schedule_items.grade_levels IS NULL OR fee_schedule_items.grade_levels = '[]')", 
			fmt.Sprintf("[\"%s\"]", grade))
	}

	if program != "" {
		query = query.Where("(fee_schedule_items.programs @> ?::jsonb OR fee_schedule_items.programs IS NULL OR fee_schedule_items.programs = '[]')",
			fmt.Sprintf("[\"%s\"]", program))
	}

	if err := query.Order("fee_schedule_items.sort_order").Find(&items).Error; err != nil {
		return nil, fmt.Errorf("failed to fetch fee items: %w", err)
	}

	return items, nil
}

// CalculateTotalFees calculates the total fees for admission/application
func (c *ApplicationFeeCalculator) CalculateTotalFees(schoolID uuid.UUID, grade, program string, 
	includeOptional bool) (*FeeCalculationResult, error) {
	
	items, err := c.GetFeeItemsByGrade(schoolID, grade, program)
	if err != nil {
		return nil, err
	}

	result := &FeeCalculationResult{
		SchoolID: schoolID,
		Grade:    grade,
		Program:  program,
		Items:    []FeeBreakdownItem{},
	}

	var totalAmount float64
	var currency string

	for _, item := range items {
		// Skip optional items if not included
		if !item.IsRequired && !includeOptional {
			continue
		}

		breakdownItem := FeeBreakdownItem{
			FeeItemID:   item.ID,
			Name:        item.Name,
			Description: item.Description,
			FeeType:     item.FeeType,
			Amount:      item.Amount,
			Currency:    item.Currency,
			IsRequired:  item.IsRequired,
			DueDate:     item.DueDate,
		}

		result.Items = append(result.Items, breakdownItem)
		totalAmount += item.Amount
		currency = item.Currency // Assume same currency for all items
	}

	result.TotalAmount = totalAmount
	result.Currency = currency
	result.Subtotal = totalAmount

	return result, nil
}

// ApplyDiscount applies a discount code to a fee calculation
func (c *ApplicationFeeCalculator) ApplyDiscount(calculation *FeeCalculationResult, discountCode string) (*FeeCalculationResult, error) {
	if discountCode == "" {
		return calculation, nil
	}

	// Look up discount code
	var discount DiscountCode
	if err := c.db.Where("school_id = ? AND code = ? AND is_active = ?",
		calculation.SchoolID, discountCode, true).First(&discount).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, errors.New("invalid or expired discount code")
		}
		return nil, fmt.Errorf("failed to fetch discount code: %w", err)
	}

	// Check validity period
	now := time.Now()
	if now.Before(discount.ValidFrom) {
		return nil, errors.New("discount code is not yet valid")
	}
	if discount.ValidUntil != nil && now.After(*discount.ValidUntil) {
		return nil, errors.New("discount code has expired")
	}

	// Check usage limit
	if discount.MaxUses != nil && discount.UsesCount >= *discount.MaxUses {
		return nil, errors.New("discount code has reached maximum usage limit")
	}

	// Check applicable grades
	if len(discount.ApplicableGrades) > 0 && calculation.Grade != "" {
		gradeFound := false
		for _, g := range discount.ApplicableGrades {
			if g == calculation.Grade {
				gradeFound = true
				break
			}
		}
		if !gradeFound {
			return nil, errors.New("discount code not applicable for this grade")
		}
	}

	// Calculate discount amount
	var discountAmount float64
	switch discount.DiscountType {
	case "percentage":
		discountAmount = calculation.Subtotal * (discount.DiscountValue / 100)
	case "fixed_amount":
		discountAmount = discount.DiscountValue
		if discountAmount > calculation.Subtotal {
			discountAmount = calculation.Subtotal
		}
	default:
		return nil, errors.New("invalid discount type")
	}

	calculation.DiscountCode = discountCode
	calculation.DiscountAmount = discountAmount
	calculation.TotalAmount = calculation.Subtotal - discountAmount

	return calculation, nil
}

// FeeCalculationResult contains the result of a fee calculation
type FeeCalculationResult struct {
	SchoolID       uuid.UUID           `json:"school_id"`
	Grade          string              `json:"grade,omitempty"`
	Program        string              `json:"program,omitempty"`
	Items          []FeeBreakdownItem  `json:"items"`
	Subtotal       float64             `json:"subtotal"`
	DiscountCode   string              `json:"discount_code,omitempty"`
	DiscountAmount float64             `json:"discount_amount,omitempty"`
	TotalAmount    float64             `json:"total_amount"`
	Currency       string              `json:"currency"`
}

// FeeBreakdownItem represents a single fee item in the calculation
type FeeBreakdownItem struct {
	FeeItemID   uuid.UUID  `json:"fee_item_id"`
	Name        string     `json:"name"`
	Description *string    `json:"description,omitempty"`
	FeeType     FeeType    `json:"fee_type"`
	Amount      float64    `json:"amount"`
	Currency    string     `json:"currency"`
	IsRequired  bool       `json:"is_required"`
	DueDate     *time.Time `json:"due_date,omitempty"`
}

// CreateFeeSchedule creates a new fee schedule for a school
func (c *ApplicationFeeCalculator) CreateFeeSchedule(schedule *FeeSchedule) error {
	if schedule.SchoolID == uuid.Nil {
		return errors.New("school ID is required")
	}
	if schedule.Name == "" {
		return errors.New("schedule name is required")
	}

	// Deactivate other schedules if this one is active
	if schedule.IsActive {
		c.db.Model(&FeeSchedule{}).
			Where("school_id = ? AND is_active = ?", schedule.SchoolID, true).
			Update("is_active", false)
	}

	return c.db.Create(schedule).Error
}

// UpdateFeeSchedule updates an existing fee schedule
func (c *ApplicationFeeCalculator) UpdateFeeSchedule(schedule *FeeSchedule) error {
	if schedule.ID == uuid.Nil {
		return errors.New("schedule ID is required")
	}

	// Check if we need to deactivate other schedules
	if schedule.IsActive {
		c.db.Model(&FeeSchedule{}).
			Where("school_id = ? AND is_active = ? AND id != ?", 
				schedule.SchoolID, true, schedule.ID).
			Update("is_active", false)
	}

	return c.db.Save(schedule).Error
}

// AddFeeItem adds a fee item to a schedule
func (c *ApplicationFeeCalculator) AddFeeItem(scheduleID uuid.UUID, item *FeeScheduleItem) error {
	if scheduleID == uuid.Nil {
		return errors.New("schedule ID is required")
	}

	// Verify schedule exists
	var schedule FeeSchedule
	if err := c.db.First(&schedule, scheduleID).Error; err != nil {
		return fmt.Errorf("fee schedule not found: %w", err)
	}

	item.FeeScheduleID = scheduleID
	return c.db.Create(item).Error
}

// UpdateFeeItem updates a fee item
func (c *ApplicationFeeCalculator) UpdateFeeItem(item *FeeScheduleItem) error {
	if item.ID == uuid.Nil {
		return errors.New("item ID is required")
	}
	return c.db.Save(item).Error
}

// DeleteFeeItem removes a fee item
func (c *ApplicationFeeCalculator) DeleteFeeItem(itemID uuid.UUID) error {
	return c.db.Delete(&FeeScheduleItem{}, itemID).Error
}

// CreateDiscountCode creates a new discount code
func (c *ApplicationFeeCalculator) CreateDiscountCode(code *DiscountCode) error {
	if code.SchoolID == uuid.Nil {
		return errors.New("school ID is required")
	}
	if code.Code == "" {
		return errors.New("discount code is required")
	}
	if code.DiscountValue <= 0 {
		return errors.New("discount value must be greater than zero")
	}
	if code.DiscountType != "percentage" && code.DiscountType != "fixed_amount" {
		return errors.New("invalid discount type")
	}

	// Check for duplicate code
	var existing DiscountCode
	if err := c.db.Where("school_id = ? AND code = ?", code.SchoolID, code.Code).First(&existing).Error; err == nil {
		return errors.New("discount code already exists")
	}

	code.UsesCount = 0
	code.IsActive = true

	return c.db.Create(code).Error
}

// ValidateDiscountCode validates a discount code without applying it
func (c *ApplicationFeeCalculator) ValidateDiscountCode(schoolID uuid.UUID, code, grade string) (*DiscountCode, error) {
	var discount DiscountCode
	if err := c.db.Where("school_id = ? AND code = ? AND is_active = ?",
		schoolID, code, true).First(&discount).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, errors.New("invalid discount code")
		}
		return nil, err
	}

	now := time.Now()
	if now.Before(discount.ValidFrom) {
		return nil, errors.New("discount code is not yet valid")
	}
	if discount.ValidUntil != nil && now.After(*discount.ValidUntil) {
		return nil, errors.New("discount code has expired")
	}
	if discount.MaxUses != nil && discount.UsesCount >= *discount.MaxUses {
		return nil, errors.New("discount code has reached maximum usage limit")
	}

	if grade != "" && len(discount.ApplicableGrades) > 0 {
		gradeFound := false
		for _, g := range discount.ApplicableGrades {
			if g == grade {
				gradeFound = true
				break
			}
		}
		if !gradeFound {
			return nil, errors.New("discount code not applicable for this grade")
		}
	}

	return &discount, nil
}

// IncrementDiscountUsage increments the usage count of a discount code
func (c *ApplicationFeeCalculator) IncrementDiscountUsage(codeID uuid.UUID) error {
	return c.db.Model(&DiscountCode{}).Where("id = ?", codeID).
		Update("uses_count", gorm.Expr("uses_count + 1")).Error
}

// GetDiscountCodes retrieves all discount codes for a school
func (c *ApplicationFeeCalculator) GetDiscountCodes(schoolID uuid.UUID) ([]DiscountCode, error) {
	var codes []DiscountCode
	if err := c.db.Where("school_id = ?", schoolID).Order("created_at DESC").Find(&codes).Error; err != nil {
		return nil, err
	}
	return codes, nil
}

// FeeEstimateRequest represents a request to estimate fees
type FeeEstimateRequest struct {
	SchoolID         string `json:"school_id" binding:"required"`
	Grade            string `json:"grade,omitempty"`
	Program          string `json:"program,omitempty"`
	IncludeOptional  bool   `json:"include_optional"`
	DiscountCode     string `json:"discount_code,omitempty"`
}

// FeeEstimateResponse represents the response for a fee estimate
type FeeEstimateResponse struct {
	SchoolID       uuid.UUID          `json:"school_id"`
	Grade          string             `json:"grade,omitempty"`
	Program        string             `json:"program,omitempty"`
	FeeBreakdown   []FeeBreakdownItem `json:"fee_breakdown"`
	Subtotal       float64            `json:"subtotal"`
	DiscountCode   string             `json:"discount_code,omitempty"`
	DiscountAmount float64            `json:"discount_amount,omitempty"`
	TotalAmount    float64            `json:"total_amount"`
	Currency       string             `json:"currency"`
	ValidUntil     *time.Time         `json:"valid_until,omitempty"`
}

// EstimateFees generates a fee estimate for the given parameters
func (c *ApplicationFeeCalculator) EstimateFees(req FeeEstimateRequest) (*FeeEstimateResponse, error) {
	schoolID, err := uuid.Parse(req.SchoolID)
	if err != nil {
		return nil, errors.New("invalid school ID")
	}

	result, err := c.CalculateTotalFees(schoolID, req.Grade, req.Program, req.IncludeOptional)
	if err != nil {
		return nil, err
	}

	// Apply discount if provided
	if req.DiscountCode != "" {
		result, err = c.ApplyDiscount(result, req.DiscountCode)
		if err != nil {
			return nil, err
		}
	}

	response := &FeeEstimateResponse{
		SchoolID:       result.SchoolID,
		Grade:          result.Grade,
		Program:        result.Program,
		FeeBreakdown:   result.Items,
		Subtotal:       result.Subtotal,
		DiscountCode:   result.DiscountCode,
		DiscountAmount: result.DiscountAmount,
		TotalAmount:    result.TotalAmount,
		Currency:       result.Currency,
	}

	// Set validity (24 hours)
	validUntil := time.Now().Add(24 * time.Hour)
	response.ValidUntil = &validUntil

	return response, nil
}
