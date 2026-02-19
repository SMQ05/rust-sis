package handlers

import (
	"context"
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/sis/backend/internal/models"
	"github.com/sis/backend/internal/payments"
	"gorm.io/gorm"
)

// ============================================
// REQUEST/RESPONSE TYPES
// ============================================

// CreateFamilyRequest represents a request to create a family
type CreateFamilyRequest struct {
	DisplayName        string      `json:"display_name" binding:"required"`
	PrimaryContactID   uuid.UUID   `json:"primary_contact_id" binding:"required"`
	SecondaryContactID *uuid.UUID  `json:"secondary_contact_id,omitempty"`
	BillingEmail       string      `json:"billing_email" binding:"required,email"`
	BillingPhone       string      `json:"billing_phone,omitempty"`
	BillingAddress     string      `json:"billing_address,omitempty"`
	BillingCity        string      `json:"billing_city,omitempty"`
	BillingState       string      `json:"billing_state,omitempty"`
	BillingCountry     string      `json:"billing_country,omitempty"`
	BillingPostalCode  string      `json:"billing_postal_code,omitempty"`
	PreferredChannel   string      `json:"preferred_channel,omitempty"`
	StudentIDs         []uuid.UUID `json:"student_ids,omitempty"`
}

// UpdateFamilyRequest represents a request to update a family
type UpdateFamilyRequest struct {
	DisplayName        string     `json:"display_name,omitempty"`
	SecondaryContactID *uuid.UUID `json:"secondary_contact_id,omitempty"`
	BillingEmail       string     `json:"billing_email,omitempty"`
	BillingPhone       string     `json:"billing_phone,omitempty"`
	BillingAddress     string     `json:"billing_address,omitempty"`
	BillingCity        string     `json:"billing_city,omitempty"`
	BillingState       string     `json:"billing_state,omitempty"`
	BillingCountry     string     `json:"billing_country,omitempty"`
	BillingPostalCode  string     `json:"billing_postal_code,omitempty"`
	PreferredChannel   string     `json:"preferred_channel,omitempty"`
	IsActive           *bool      `json:"is_active,omitempty"`
}

// CreateInvoiceRequest represents a request to create an invoice
type CreateInvoiceRequest struct {
	FamilyID     uuid.UUID                `json:"family_id" binding:"required"`
	InvoiceDate  string                   `json:"invoice_date" binding:"required"`
	DueDate      string                   `json:"due_date" binding:"required"`
	AcademicYear string                   `json:"academic_year,omitempty"`
	Term         string                   `json:"term,omitempty"`
	PublicNotes  string                   `json:"public_notes,omitempty"`
	PrivateNotes string                   `json:"private_notes,omitempty"`
	LineItems    []InvoiceLineItemRequest `json:"line_items" binding:"required,min=1"`
}

// InvoiceLineItemRequest represents a line item for an invoice
type InvoiceLineItemRequest struct {
	Description    string     `json:"description" binding:"required"`
	CategoryID     uuid.UUID  `json:"category_id,omitempty"`
	FeeStructureID *uuid.UUID `json:"fee_structure_id,omitempty"`
	StudentID      *uuid.UUID `json:"student_id,omitempty"`
	Quantity       float64    `json:"quantity" binding:"required,gt=0"`
	UnitPrice      float64    `json:"unit_price" binding:"required,gte=0"`
	TaxRate        float64    `json:"tax_rate,omitempty"`
}

// CreatePaymentRequest represents a request to create a payment
type CreatePaymentRequest struct {
	FamilyID        uuid.UUID              `json:"family_id" binding:"required"`
	InvoiceID       *uuid.UUID             `json:"invoice_id,omitempty"`
	Amount          float64                `json:"amount" binding:"required,gt=0"`
	Currency        string                 `json:"currency,omitempty"`
	PaymentMethod   string                 `json:"payment_method" binding:"required"`
	PaymentMethodID *uuid.UUID             `json:"payment_method_id,omitempty"`
	PayerName       string                 `json:"payer_name,omitempty"`
	PayerEmail      string                 `json:"payer_email,omitempty"`
	Notes           string                 `json:"notes,omitempty"`
	ProviderParams  map[string]interface{} `json:"provider_params,omitempty"`
}

// CreateRefundRequest represents a request to create a refund
type CreateRefundRequest struct {
	Amount            float64 `json:"amount" binding:"required,gt=0"`
	Reason            string  `json:"reason" binding:"required"`
	ReasonCategory    string  `json:"reason_category,omitempty"`
	RefundMethod      string  `json:"refund_method,omitempty"`
	RefundCheckNumber string  `json:"refund_check_number,omitempty"`
	Notes             string  `json:"notes,omitempty"`
}

// CreateFinancialAidRequest represents a request to create financial aid application
type CreateFinancialAidRequest struct {
	FamilyID        uuid.UUID      `json:"family_id" binding:"required"`
	AidType         models.AidType `json:"aid_type" binding:"required"`
	AcademicYear    string         `json:"academic_year" binding:"required"`
	RequestedAmount float64        `json:"requested_amount" binding:"required,gte=0"`
	ApplicationData models.JSONB   `json:"application_data,omitempty"`
	Documents       []uuid.UUID    `json:"documents,omitempty"`
	HouseholdIncome *float64       `json:"household_income,omitempty"`
	HouseholdSize   *int           `json:"household_size,omitempty"`
}

// ReviewFinancialAidRequest represents a request to review financial aid
type ReviewFinancialAidRequest struct {
	Status          models.FinancialAidStatus `json:"status" binding:"required"`
	AwardedAmount   float64                   `json:"awarded_amount,omitempty"`
	AwardPercentage *float64                  `json:"award_percentage,omitempty"`
	ReviewNotes     string                    `json:"review_notes,omitempty"`
	DecisionReason  string                    `json:"decision_reason,omitempty"`
	Renewable       bool                      `json:"renewable,omitempty"`
	RenewalCriteria string                    `json:"renewal_criteria,omitempty"`
}

// CreateDonorRequest represents a request to create a donor
type CreateDonorRequest struct {
	FirstName        string     `json:"first_name" binding:"required"`
	LastName         string     `json:"last_name" binding:"required"`
	Email            string     `json:"email" binding:"required,email"`
	Phone            string     `json:"phone,omitempty"`
	DateOfBirth      *time.Time `json:"date_of_birth,omitempty"`
	Address          string     `json:"address,omitempty"`
	City             string     `json:"city,omitempty"`
	State            string     `json:"state,omitempty"`
	Country          string     `json:"country,omitempty"`
	PostalCode       string     `json:"postal_code,omitempty"`
	DonorType        string     `json:"donor_type,omitempty"`
	DonorSource      string     `json:"donor_source,omitempty"`
	IsAlumni         bool       `json:"is_alumni,omitempty"`
	GraduationYear   *int       `json:"graduation_year,omitempty"`
	EmployerName     string     `json:"employer_name,omitempty"`
	EmployerMatching bool       `json:"employer_matching,omitempty"`
	Tags             []string   `json:"tags,omitempty"`
}

// CreateDonationRequest represents a request to create a donation
type CreateDonationRequest struct {
	DonorID            uuid.UUID           `json:"donor_id" binding:"required"`
	DonationType       models.DonationType `json:"donation_type" binding:"required"`
	Amount             float64             `json:"amount" binding:"required,gt=0"`
	Currency           string              `json:"currency,omitempty"`
	CampaignID         *uuid.UUID          `json:"campaign_id,omitempty"`
	Designation        string              `json:"designation,omitempty"`
	PaymentMethod      string              `json:"payment_method" binding:"required"`
	PaymentDate        string              `json:"payment_date" binding:"required"`
	IsMatchingDonation bool                `json:"is_matching_donation,omitempty"`
	MatchingEmployer   string              `json:"matching_employer,omitempty"`
	IsRecurring        bool                `json:"is_recurring,omitempty"`
	RecurringFrequency string              `json:"recurring_frequency,omitempty"`
	IsDedicated        bool                `json:"is_dedicated,omitempty"`
	DedicationType     string              `json:"dedication_type,omitempty"`
	DedicatedTo        string              `json:"dedicated_to,omitempty"`
	NotifyName         string              `json:"notify_name,omitempty"`
	NotifyAddress      string              `json:"notify_address,omitempty"`
	PublicNote         string              `json:"public_note,omitempty"`
	PrivateNote        string              `json:"private_note,omitempty"`
	InKindDescription  string              `json:"in_kind_description,omitempty"`
	InKindValue        float64             `json:"in_kind_value,omitempty"`
	RestrictedTo       string              `json:"restricted_to,omitempty"`
	MatchAmount        float64             `json:"match_amount,omitempty"`
	RecurringEndDate   *time.Time          `json:"recurring_end_date,omitempty"`
}

// CreateCampaignRequest represents a request to create a campaign
type CreateCampaignRequest struct {
	Name               string                   `json:"name" binding:"required"`
	Description        string                   `json:"description,omitempty"`
	CampaignType       models.CampaignType      `json:"campaign_type" binding:"required"`
	StartDate          string                   `json:"start_date" binding:"required"`
	EndDate            *string                  `json:"end_date,omitempty"`
	GoalAmount         float64                  `json:"goal_amount" binding:"required,gt=0"`
	Currency           string                   `json:"currency,omitempty"`
	MinimumDonation    float64                  `json:"minimum_donation,omitempty"`
	SuggestedAmounts   []float64                `json:"suggested_amounts,omitempty"`
	DefaultDesignation string                   `json:"default_designation,omitempty"`
	AllowDesignation   *bool                    `json:"allow_designation,omitempty"`
	IsPublic           *bool                    `json:"is_public,omitempty"`
	Status             string                   `json:"status,omitempty"`
	RecognitionTiers   []RecognitionTierRequest `json:"recognition_tiers,omitempty"`
}

// RecognitionTierRequest represents a recognition tier
type RecognitionTierRequest struct {
	Name        string  `json:"name" binding:"required"`
	MinAmount   float64 `json:"min_amount" binding:"required"`
	Description string  `json:"description,omitempty"`
	Benefits    string  `json:"benefits,omitempty"`
}

// DelinquencyReportFilter represents filters for delinquency reports
type DelinquencyReportFilter struct {
	MinDaysPastDue int     `form:"min_days"`
	MaxDaysPastDue int     `form:"max_days"`
	MinBalance     float64 `form:"min_balance"`
	Status         string  `form:"status"`
	Limit          int     `form:"limit,default=50"`
	Offset         int     `form:"offset,default=0"`
}

// ============================================
// FAMILY MANAGEMENT HANDLERS
// ============================================

// ListFamilies returns a list of families with optional filtering
func ListFamilies(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		schoolID, _ := c.Get("school_id")
		role := c.MustGet("role").(string)
		userID := c.MustGet("user_id").(uuid.UUID)

		// Build query
		query := tenantDB.Model(&models.Family{}).Where("deleted_at IS NULL")

		// School scope
		if schoolID != nil {
			query = query.Where("school_id = ?", schoolID)
		}

		// Parent role can only see their own family
		if role == string(models.RoleParent) {
			query = query.Where("primary_contact_id = ? OR secondary_contact_id = ?", userID, userID)
		}

		// Apply filters
		if search := c.Query("search"); search != "" {
			query = query.Where("display_name ILIKE ? OR family_code ILIKE ? OR billing_email ILIKE ?",
				"%"+search+"%", "%"+search+"%", "%"+search+"%")
		}

		if status := c.Query("status"); status != "" {
			if status == "active" {
				query = query.Where("is_active = ?", true)
			} else if status == "inactive" {
				query = query.Where("is_active = ?", false)
			}
		}

		if delinquency := c.Query("delinquency"); delinquency != "" {
			query = query.Where("delinquency_status = ?", delinquency)
		}

		// Pagination
		limit, offset := getFinancePaginationParams(c)

		var total int64
		if err := query.Count(&total).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to count families"})
			return
		}

		var families []models.Family
		if err := query.Preload("PrimaryContact").Preload("SecondaryContact").
			Limit(limit).Offset(offset).Order("created_at DESC").Find(&families).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch families"})
			return
		}

		c.JSON(http.StatusOK, gin.H{
			"families": families,
			"total":    total,
			"limit":    limit,
			"offset":   offset,
		})
	}
}

// GetFamily returns detailed information about a specific family
func GetFamily(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		familyID := c.Param("id")
		role := c.MustGet("role").(string)
		userID := c.MustGet("user_id").(uuid.UUID)

		var family models.Family
		if err := tenantDB.Preload("PrimaryContact").Preload("SecondaryContact").
			Preload("Students").Where("id = ? AND deleted_at IS NULL", familyID).First(&family).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Family not found"})
			return
		}

		// Check access for parent role
		if role == string(models.RoleParent) {
			if family.PrimaryContactID != userID && (family.SecondaryContactID == nil || *family.SecondaryContactID != userID) {
				c.JSON(http.StatusForbidden, gin.H{"error": "Access denied"})
				return
			}
		}

		c.JSON(http.StatusOK, family)
	}
}

// CreateFamily creates a new family account
func CreateFamily(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		tenantID := c.MustGet("tenant_id").(uuid.UUID)
		schoolID, hasSchool := c.Get("school_id")

		if !hasSchool || schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		var req CreateFamilyRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// Generate family code
		familyCode, err := generateFamilyCode(tenantDB)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to generate family code"})
			return
		}

		family := models.Family{
			TenantID:           tenantID,
			SchoolID:           schoolID.(uuid.UUID),
			FamilyCode:         familyCode,
			DisplayName:        req.DisplayName,
			PrimaryContactID:   req.PrimaryContactID,
			SecondaryContactID: req.SecondaryContactID,
			BillingEmail:       req.BillingEmail,
			BillingPhone:       stringPtr(req.BillingPhone),
			BillingAddress:     stringPtr(req.BillingAddress),
			BillingCity:        stringPtr(req.BillingCity),
			BillingState:       stringPtr(req.BillingState),
			BillingCountry:     stringPtr(req.BillingCountry),
			BillingPostalCode:  stringPtr(req.BillingPostalCode),
			PreferredChannel:   req.PreferredChannel,
			IsActive:           true,
			ActivationDate:     time.Now(),
		}

		if err := tenantDB.Create(&family).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create family"})
			return
		}

		// Link students to family
		for _, studentID := range req.StudentIDs {
			link := models.FamilyStudentLink{
				FamilyID:  family.ID,
				StudentID: studentID,
				IsActive:  true,
			}
			tenantDB.Create(&link)
		}

		// Create digital wallet for the family
		wallet := models.DigitalWallet{
			FamilyID:   family.ID,
			Balance:    0,
			Currency:   "USD",
			MinBalance: 0,
			MaxBalance: 1000,
			IsActive:   true,
		}
		tenantDB.Create(&wallet)

		c.JSON(http.StatusCreated, family)
	}
}

// UpdateFamily updates a family account
func UpdateFamily(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		familyID := c.Param("id")
		role := c.MustGet("role").(string)
		userID := c.MustGet("user_id").(uuid.UUID)

		var family models.Family
		if err := tenantDB.Where("id = ? AND deleted_at IS NULL", familyID).First(&family).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Family not found"})
			return
		}

		// Check access for parent role
		if role == string(models.RoleParent) {
			if family.PrimaryContactID != userID && (family.SecondaryContactID == nil || *family.SecondaryContactID != userID) {
				c.JSON(http.StatusForbidden, gin.H{"error": "Access denied"})
				return
			}
		}

		var req UpdateFamilyRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// Update fields
		if req.DisplayName != "" {
			family.DisplayName = req.DisplayName
		}
		if req.SecondaryContactID != nil {
			family.SecondaryContactID = req.SecondaryContactID
		}
		if req.BillingEmail != "" {
			family.BillingEmail = req.BillingEmail
		}
		if req.BillingPhone != "" {
			family.BillingPhone = stringPtr(req.BillingPhone)
		}
		if req.BillingAddress != "" {
			family.BillingAddress = stringPtr(req.BillingAddress)
		}
		if req.BillingCity != "" {
			family.BillingCity = stringPtr(req.BillingCity)
		}
		if req.BillingState != "" {
			family.BillingState = stringPtr(req.BillingState)
		}
		if req.BillingCountry != "" {
			family.BillingCountry = stringPtr(req.BillingCountry)
		}
		if req.BillingPostalCode != "" {
			family.BillingPostalCode = stringPtr(req.BillingPostalCode)
		}
		if req.PreferredChannel != "" {
			family.PreferredChannel = req.PreferredChannel
		}
		if req.IsActive != nil {
			family.IsActive = *req.IsActive
			if !family.IsActive && family.DeactivatedAt == nil {
				now := time.Now()
				family.DeactivatedAt = &now
			}
		}

		if err := tenantDB.Save(&family).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update family"})
			return
		}

		c.JSON(http.StatusOK, family)
	}
}

// DeleteFamily soft-deletes a family account
func DeleteFamily(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		familyID := c.Param("id")
		userID := c.MustGet("user_id").(uuid.UUID)

		var family models.Family
		if err := tenantDB.Where("id = ? AND deleted_at IS NULL", familyID).First(&family).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Family not found"})
			return
		}

		// Check if family has outstanding balance
		if family.CurrentBalance != 0 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Cannot delete family with outstanding balance"})
			return
		}

		now := time.Now()
		family.DeletedAt = &now
		family.DeletedBy = &userID

		if err := tenantDB.Save(&family).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to delete family"})
			return
		}

		c.JSON(http.StatusOK, gin.H{"message": "Family deleted successfully"})
	}
}

// GetFamilyLedger returns the ledger entries for a family
func GetFamilyLedger(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		familyID := c.Param("family_id")
		role := c.MustGet("role").(string)
		userID := c.MustGet("user_id").(uuid.UUID)

		// Verify family exists and check access
		var family models.Family
		if err := tenantDB.Where("id = ? AND deleted_at IS NULL", familyID).First(&family).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Family not found"})
			return
		}

		if role == string(models.RoleParent) {
			if family.PrimaryContactID != userID && (family.SecondaryContactID == nil || *family.SecondaryContactID != userID) {
				c.JSON(http.StatusForbidden, gin.H{"error": "Access denied"})
				return
			}
		}

		// Build ledger query
		query := tenantDB.Where("family_id = ?", familyID)

		// Apply filters
		if entryType := c.Query("type"); entryType != "" {
			query = query.Where("entry_type = ?", entryType)
		}

		if startDate := c.Query("start_date"); startDate != "" {
			query = query.Where("entry_date >= ?", startDate)
		}

		if endDate := c.Query("end_date"); endDate != "" {
			query = query.Where("entry_date <= ?", endDate)
		}

		if academicYear := c.Query("academic_year"); academicYear != "" {
			query = query.Where("academic_year = ?", academicYear)
		}

		limit, offset := getFinancePaginationParams(c)

		var total int64
		if err := query.Model(&models.FamilyLedger{}).Count(&total).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to count ledger entries"})
			return
		}

		var entries []models.FamilyLedger
		if err := query.Preload("User").Limit(limit).Offset(offset).
			Order("entry_date DESC, created_at DESC").Find(&entries).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch ledger entries"})
			return
		}

		c.JSON(http.StatusOK, gin.H{
			"family_id":       familyID,
			"family_code":     family.FamilyCode,
			"current_balance": family.CurrentBalance,
			"entries":         entries,
			"total":           total,
			"limit":           limit,
			"offset":          offset,
		})
	}
}

// ============================================
// INVOICE HANDLERS
// ============================================

// ListInvoices returns a list of invoices with optional filtering
func ListInvoices(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		schoolID, _ := c.Get("school_id")
		role := c.MustGet("role").(string)
		userID := c.MustGet("user_id").(uuid.UUID)

		query := tenantDB.Model(&models.Invoice{}).Where("deleted_at IS NULL")

		if schoolID != nil {
			query = query.Where("school_id = ?", schoolID)
		}

		// Parent role can only see their family's invoices
		if role == string(models.RoleParent) {
			var family models.Family
			if err := tenantDB.Where("primary_contact_id = ? OR secondary_contact_id = ?", userID, userID).
				First(&family).Error; err != nil {
				c.JSON(http.StatusOK, gin.H{"invoices": []models.Invoice{}, "total": 0})
				return
			}
			query = query.Where("family_id = ?", family.ID)
		}

		// Apply filters
		if familyID := c.Query("family_id"); familyID != "" {
			query = query.Where("family_id = ?", familyID)
		}

		if status := c.Query("status"); status != "" {
			query = query.Where("status = ?", status)
		}

		if academicYear := c.Query("academic_year"); academicYear != "" {
			query = query.Where("academic_year = ?", academicYear)
		}

		if startDate := c.Query("start_date"); startDate != "" {
			query = query.Where("invoice_date >= ?", startDate)
		}

		if endDate := c.Query("end_date"); endDate != "" {
			query = query.Where("invoice_date <= ?", endDate)
		}

		if overdue := c.Query("overdue"); overdue == "true" {
			query = query.Where("due_date < ? AND status NOT IN (?)", time.Now(), []string{"paid", "cancelled", "write_off"})
		}

		limit, offset := getFinancePaginationParams(c)

		var total int64
		if err := query.Count(&total).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to count invoices"})
			return
		}

		var invoices []models.Invoice
		if err := query.Preload("Family").Preload("LineItems").Limit(limit).Offset(offset).
			Order("created_at DESC").Find(&invoices).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch invoices"})
			return
		}

		c.JSON(http.StatusOK, gin.H{
			"invoices": invoices,
			"total":    total,
			"limit":    limit,
			"offset":   offset,
		})
	}
}

// GetInvoice returns a specific invoice
func GetInvoice(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		invoiceID := c.Param("id")
		role := c.MustGet("role").(string)
		userID := c.MustGet("user_id").(uuid.UUID)

		var invoice models.Invoice
		if err := tenantDB.Preload("Family").Preload("LineItems.Category").Preload("LineItems.Student").
			Preload("Payments").Where("id = ? AND deleted_at IS NULL", invoiceID).First(&invoice).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Invoice not found"})
			return
		}

		// Check access for parent role
		if role == string(models.RoleParent) {
			var family models.Family
			if err := tenantDB.Where("id = ?", invoice.FamilyID).First(&family).Error; err != nil {
				c.JSON(http.StatusForbidden, gin.H{"error": "Access denied"})
				return
			}
			if family.PrimaryContactID != userID && (family.SecondaryContactID == nil || *family.SecondaryContactID != userID) {
				c.JSON(http.StatusForbidden, gin.H{"error": "Access denied"})
				return
			}
		}

		c.JSON(http.StatusOK, invoice)
	}
}

// CreateInvoice creates a new invoice
func CreateInvoice(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		tenantID := c.MustGet("tenant_id").(uuid.UUID)
		schoolID, hasSchool := c.Get("school_id")
		userID := c.MustGet("user_id").(uuid.UUID)

		if !hasSchool || schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		var req CreateInvoiceRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// Parse dates
		invoiceDate, err := time.Parse("2006-01-02", req.InvoiceDate)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid invoice_date format (YYYY-MM-DD)"})
			return
		}

		dueDate, err := time.Parse("2006-01-02", req.DueDate)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid due_date format (YYYY-MM-DD)"})
			return
		}

		// Verify family exists
		var family models.Family
		if err := tenantDB.Where("id = ? AND deleted_at IS NULL", req.FamilyID).First(&family).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Family not found"})
			return
		}

		// Generate invoice number
		invoiceNumber, err := generateInvoiceNumber(tenantDB)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to generate invoice number"})
			return
		}

		// Calculate totals
		var subtotal, totalTax, totalDiscount, totalAmount float64
		lineItems := make([]models.InvoiceLineItem, len(req.LineItems))

		for i, item := range req.LineItems {
			taxAmount := (item.UnitPrice * item.Quantity) * (item.TaxRate / 100)
			subtotal += item.UnitPrice * item.Quantity
			totalTax += taxAmount

			lineItems[i] = models.InvoiceLineItem{
				LineNumber:     i + 1,
				Description:    item.Description,
				CategoryID:     item.CategoryID,
				FeeStructureID: item.FeeStructureID,
				StudentID:      item.StudentID,
				Quantity:       item.Quantity,
				UnitPrice:      item.UnitPrice,
				Subtotal:       item.UnitPrice * item.Quantity,
				TaxRate:        item.TaxRate,
				TaxAmount:      taxAmount,
				TotalAmount:    (item.UnitPrice * item.Quantity) + taxAmount,
				AcademicYear:   req.AcademicYear,
				Term:           req.Term,
			}
		}

		totalAmount = subtotal + totalTax - totalDiscount

		invoice := models.Invoice{
			TenantID:       tenantID,
			SchoolID:       schoolID.(uuid.UUID),
			FamilyID:       req.FamilyID,
			InvoiceNumber:  invoiceNumber,
			InvoiceDate:    invoiceDate,
			DueDate:        dueDate,
			AcademicYear:   req.AcademicYear,
			Term:           req.Term,
			Subtotal:       subtotal,
			TaxAmount:      totalTax,
			DiscountAmount: totalDiscount,
			TotalAmount:    totalAmount,
			BalanceDue:     totalAmount,
			Currency:       "USD",
			Status:         models.InvoiceStatusDraft,
			PublicNotes:    req.PublicNotes,
			PrivateNotes:   req.PrivateNotes,
			LineItems:      lineItems,
		}

		if err := tenantDB.Create(&invoice).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create invoice"})
			return
		}

		// Create ledger entry
		ledgerEntry := models.FamilyLedger{
			FamilyID:       req.FamilyID,
			EntryType:      models.LedgerEntryCharge,
			EntryDate:      invoiceDate,
			Description:    fmt.Sprintf("Invoice %s", invoiceNumber),
			Amount:         totalAmount,
			Debit:          totalAmount,
			RunningBalance: family.CurrentBalance + totalAmount,
			ReferenceType:  "invoice",
			ReferenceID:    &invoice.ID,
			InvoiceNumber:  &invoiceNumber,
			AcademicYear:   req.AcademicYear,
			Term:           req.Term,
			CreatedBy:      userID,
		}
		tenantDB.Create(&ledgerEntry)

		// Update family balance
		tenantDB.Model(&models.Family{}).Where("id = ?", req.FamilyID).
			Update("current_balance", family.CurrentBalance+totalAmount)

		c.JSON(http.StatusCreated, invoice)
	}
}

// SendInvoice sends an invoice to the family
func SendInvoice(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		invoiceID := c.Param("id")

		var invoice models.Invoice
		if err := tenantDB.Where("id = ? AND deleted_at IS NULL", invoiceID).First(&invoice).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Invoice not found"})
			return
		}

		if invoice.Status != models.InvoiceStatusDraft {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invoice can only be sent from draft status"})
			return
		}

		now := time.Now()
		invoice.Status = models.InvoiceStatusSent
		invoice.SentAt = &now

		if err := tenantDB.Save(&invoice).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to send invoice"})
			return
		}

		// TODO: Send notification to family via RabbitMQ

		c.JSON(http.StatusOK, gin.H{
			"message": "Invoice sent successfully",
			"invoice": invoice,
		})
	}
}

// CancelInvoice cancels an invoice
func CancelInvoice(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		invoiceID := c.Param("id")
		userID := c.MustGet("user_id").(uuid.UUID)

		var req struct {
			Reason string `json:"reason" binding:"required"`
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		var invoice models.Invoice
		if err := tenantDB.Where("id = ? AND deleted_at IS NULL", invoiceID).First(&invoice).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Invoice not found"})
			return
		}

		if invoice.Status == models.InvoiceStatusPaid {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Cannot cancel a paid invoice"})
			return
		}

		if invoice.Status == models.InvoiceStatusCancelled {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invoice is already cancelled"})
			return
		}

		// Reverse the ledger entry
		var family models.Family
		tenantDB.Where("id = ?", invoice.FamilyID).First(&family)

		ledgerEntry := models.FamilyLedger{
			FamilyID:       invoice.FamilyID,
			EntryType:      models.LedgerEntryAdjustment,
			EntryDate:      time.Now(),
			Description:    fmt.Sprintf("Invoice cancellation: %s", invoice.InvoiceNumber),
			Amount:         -invoice.TotalAmount,
			Credit:         invoice.TotalAmount,
			RunningBalance: family.CurrentBalance - invoice.TotalAmount,
			ReferenceType:  "invoice_cancel",
			ReferenceID:    &invoice.ID,
			InvoiceNumber:  &invoice.InvoiceNumber,
			Notes:          req.Reason,
			CreatedBy:      userID,
		}
		tenantDB.Create(&ledgerEntry)

		// Update invoice
		invoice.Status = models.InvoiceStatusCancelled
		invoice.StatusReason = req.Reason

		if err := tenantDB.Save(&invoice).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to cancel invoice"})
			return
		}

		// Update family balance
		tenantDB.Model(&models.Family{}).Where("id = ?", invoice.FamilyID).
			Update("current_balance", family.CurrentBalance-invoice.TotalAmount)

		c.JSON(http.StatusOK, gin.H{"message": "Invoice cancelled successfully"})
	}
}

// GetInvoicePDF generates and returns an invoice PDF
func GetInvoicePDF(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		// TODO: Implement PDF generation
		c.JSON(http.StatusNotImplemented, gin.H{"error": "PDF generation not yet implemented"})
	}
}

// ============================================
// PAYMENT HANDLERS
// ============================================

// ListPayments returns a list of payments with optional filtering
func ListPayments(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		schoolID, _ := c.Get("school_id")
		role := c.MustGet("role").(string)
		userID := c.MustGet("user_id").(uuid.UUID)

		query := tenantDB.Model(&models.Payment{}).Where("deleted_at IS NULL")

		if schoolID != nil {
			query = query.Where("school_id = ?", schoolID)
		}

		// Parent role can only see their family's payments
		if role == string(models.RoleParent) {
			var family models.Family
			if err := tenantDB.Where("primary_contact_id = ? OR secondary_contact_id = ?", userID, userID).
				First(&family).Error; err != nil {
				c.JSON(http.StatusOK, gin.H{"payments": []models.Payment{}, "total": 0})
				return
			}
			query = query.Where("family_id = ?", family.ID)
		}

		// Apply filters
		if familyID := c.Query("family_id"); familyID != "" {
			query = query.Where("family_id = ?", familyID)
		}

		if invoiceID := c.Query("invoice_id"); invoiceID != "" {
			query = query.Where("invoice_id = ?", invoiceID)
		}

		if status := c.Query("status"); status != "" {
			query = query.Where("status = ?", status)
		}

		if method := c.Query("method"); method != "" {
			query = query.Where("payment_method = ?", method)
		}

		limit, offset := getFinancePaginationParams(c)

		var total int64
		if err := query.Count(&total).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to count payments"})
			return
		}

		var payments []models.Payment
		if err := query.Preload("Family").Preload("Invoice").Limit(limit).Offset(offset).
			Order("created_at DESC").Find(&payments).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch payments"})
			return
		}

		c.JSON(http.StatusOK, gin.H{
			"payments": payments,
			"total":    total,
			"limit":    limit,
			"offset":   offset,
		})
	}
}

// GetPayment returns a specific payment
func GetPayment(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		paymentID := c.Param("id")
		role := c.MustGet("role").(string)
		userID := c.MustGet("user_id").(uuid.UUID)

		var payment models.Payment
		if err := tenantDB.Preload("Family").Preload("Invoice").
			Where("id = ? AND deleted_at IS NULL", paymentID).First(&payment).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Payment not found"})
			return
		}

		// Check access for parent role
		if role == string(models.RoleParent) {
			var family models.Family
			if err := tenantDB.Where("id = ?", payment.FamilyID).First(&family).Error; err != nil {
				c.JSON(http.StatusForbidden, gin.H{"error": "Access denied"})
				return
			}
			if family.PrimaryContactID != userID && (family.SecondaryContactID == nil || *family.SecondaryContactID != userID) {
				c.JSON(http.StatusForbidden, gin.H{"error": "Access denied"})
				return
			}
		}

		c.JSON(http.StatusOK, payment)
	}
}

// CreatePayment creates a new payment
func CreatePayment(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		tenantID := c.MustGet("tenant_id").(uuid.UUID)
		schoolID, hasSchool := c.Get("school_id")
		userID := c.MustGet("user_id").(uuid.UUID)

		if !hasSchool || schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		var req CreatePaymentRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// Verify family exists
		var family models.Family
		if err := tenantDB.Where("id = ? AND deleted_at IS NULL", req.FamilyID).First(&family).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Family not found"})
			return
		}

		// Verify invoice if provided
		var invoice *models.Invoice
		if req.InvoiceID != nil {
			var inv models.Invoice
			if err := tenantDB.Where("id = ? AND deleted_at IS NULL", *req.InvoiceID).First(&inv).Error; err != nil {
				c.JSON(http.StatusNotFound, gin.H{"error": "Invoice not found"})
				return
			}
			if inv.FamilyID != req.FamilyID {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Invoice does not belong to this family"})
				return
			}
			invoice = &inv
		}

		currency := req.Currency
		if currency == "" {
			currency = "USD"
		}

		// Generate payment number
		paymentNumber, err := generatePaymentNumber(tenantDB)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to generate payment number"})
			return
		}

		payment := models.Payment{
			TenantID:        tenantID,
			SchoolID:        schoolID.(uuid.UUID),
			FamilyID:        req.FamilyID,
			InvoiceID:       req.InvoiceID,
			PaymentNumber:   paymentNumber,
			Amount:          req.Amount,
			TotalAmount:     req.Amount,
			Currency:        currency,
			PaymentMethod:   req.PaymentMethod,
			PaymentMethodID: req.PaymentMethodID,
			Status:          "pending",
			PayerName:       req.PayerName,
			PayerEmail:      req.PayerEmail,
			Notes:           req.Notes,
		}

		// Process payment through appropriate provider
		if strings.ToLower(req.PaymentMethod) == "stripe" && PaymentServiceInstance != nil {
			ctx := context.Background()
			params := payments.PaymentParams{
				UserID:   userID.String(),
				SchoolID: schoolID.(uuid.UUID).String(),
				Amount:   req.Amount,
				Currency: currency,
				Metadata: req.ProviderParams,
			}

			result, err := PaymentServiceInstance.ProcessPayment(ctx, payments.PaymentMethodStripe, params)
			if err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
				return
			}

			payment.ProviderTransactionID = &result.ProviderTransactionID
			payment.Status = string(result.Status)
			if result.Status == payments.PaymentStatusCompleted {
				now := time.Now()
				payment.CompletedAt = &now
			}
		}

		if err := tenantDB.Create(&payment).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create payment"})
			return
		}

		// If payment is completed, update related records
		if payment.Status == "completed" {
			// Create ledger entry
			ledgerEntry := models.FamilyLedger{
				FamilyID:       req.FamilyID,
				EntryType:      models.LedgerEntryPayment,
				EntryDate:      time.Now(),
				Description:    fmt.Sprintf("Payment %s", paymentNumber),
				Amount:         req.Amount,
				Credit:         req.Amount,
				RunningBalance: family.CurrentBalance - req.Amount,
				ReferenceType:  "payment",
				ReferenceID:    &payment.ID,
				PaymentID:      &payment.ID,
				CreatedBy:      userID,
			}
			tenantDB.Create(&ledgerEntry)

			// Update family balance
			tenantDB.Model(&models.Family{}).Where("id = ?", req.FamilyID).
				Updates(map[string]interface{}{
					"current_balance":     family.CurrentBalance - req.Amount,
					"last_payment_date":   time.Now(),
					"last_payment_amount": req.Amount,
				})

			// Update invoice if provided
			if invoice != nil {
				newBalance := invoice.BalanceDue - req.Amount
				status := models.InvoiceStatusPartial
				if newBalance <= 0 {
					newBalance = 0
					status = models.InvoiceStatusPaid
					now := time.Now()
					invoice.PaidAt = &now
				}
				invoice.BalanceDue = newBalance
				invoice.AmountPaid = invoice.TotalAmount - newBalance
				invoice.Status = status
				tenantDB.Save(invoice)
			}
		}

		c.JSON(http.StatusCreated, payment)
	}
}

// ProcessPaymentRefund processes a refund for a payment
func ProcessPaymentRefund(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		paymentID := c.Param("id")
		userID := c.MustGet("user_id").(uuid.UUID)

		var req CreateRefundRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		var payment models.Payment
		if err := tenantDB.Where("id = ? AND deleted_at IS NULL", paymentID).First(&payment).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Payment not found"})
			return
		}

		if payment.Status != "completed" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Only completed payments can be refunded"})
			return
		}

		if req.Amount > payment.Amount-payment.RefundedAmount {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Refund amount exceeds available amount"})
			return
		}

		// Generate refund number
		refundNumber, err := generateRefundNumber(tenantDB)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to generate refund number"})
			return
		}

		refund := models.Refund{
			TenantID:          payment.TenantID,
			SchoolID:          payment.SchoolID,
			FamilyID:          payment.FamilyID,
			PaymentID:         payment.ID,
			InvoiceID:         payment.InvoiceID,
			RefundNumber:      refundNumber,
			Amount:            req.Amount,
			Currency:          payment.Currency,
			Reason:            req.Reason,
			ReasonCategory:    req.ReasonCategory,
			RefundMethod:      req.RefundMethod,
			RefundCheckNumber: stringPtr(req.RefundCheckNumber),
			Status:            "pending",
			Notes:             req.Notes,
		}

		// Process refund through provider if applicable
		if PaymentServiceInstance != nil && payment.ProviderTransactionID != nil {
			ctx := context.Background()
			result, err := PaymentServiceInstance.ProcessRefund(
				ctx,
				payment.ID.String(),
				req.Amount,
				payments.RefundReasonRequestedByCustomer,
				req.Reason,
			)
			if err != nil {
				refund.Status = "failed"
				refund.ErrorMessage = stringPtr(err.Error())
			} else {
				refund.Status = "completed"
				refund.ProviderRefundID = &result.ProviderRefundID
				now := time.Now()
				refund.CompletedAt = &now
				refund.ApprovedBy = &userID
				refund.ApprovedAt = &now
			}
		}

		if err := tenantDB.Create(&refund).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create refund record"})
			return
		}

		// Update payment
		payment.RefundedAmount += req.Amount
		if payment.RefundedAmount >= payment.Amount {
			payment.Status = "refunded"
			now := time.Now()
			payment.RefundedAt = &now
		} else {
			payment.Status = "partially_refunded"
		}
		tenantDB.Save(&payment)

		// Create ledger entry
		var family models.Family
		tenantDB.Where("id = ?", payment.FamilyID).First(&family)

		ledgerEntry := models.FamilyLedger{
			FamilyID:       payment.FamilyID,
			EntryType:      models.LedgerEntryRefund,
			EntryDate:      time.Now(),
			Description:    fmt.Sprintf("Refund %s", refundNumber),
			Amount:         req.Amount,
			Debit:          req.Amount,
			RunningBalance: family.CurrentBalance + req.Amount,
			ReferenceType:  "refund",
			ReferenceID:    &refund.ID,
			CreatedBy:      userID,
		}
		tenantDB.Create(&ledgerEntry)

		// Update family balance
		tenantDB.Model(&models.Family{}).Where("id = ?", payment.FamilyID).
			Update("current_balance", family.CurrentBalance+req.Amount)

		c.JSON(http.StatusCreated, refund)
	}
}

// GetFinancePaymentReceipt generates and returns a payment receipt
func GetFinancePaymentReceipt(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		paymentID := c.Param("id")

		if PaymentServiceInstance == nil {
			c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Payment service not initialized"})
			return
		}

		ctx := context.Background()
		receiptURL, err := PaymentServiceInstance.GenerateReceipt(ctx, paymentID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}

		c.JSON(http.StatusOK, gin.H{"receipt_url": receiptURL})
	}
}

// ============================================
// FINANCIAL AID HANDLERS
// ============================================

// ListFinancialAid returns a list of financial aid applications
func ListFinancialAid(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		schoolID, _ := c.Get("school_id")
		role := c.MustGet("role").(string)
		userID := c.MustGet("user_id").(uuid.UUID)

		query := tenantDB.Model(&models.FinancialAid{}).Where("deleted_at IS NULL")

		if schoolID != nil {
			query = query.Where("school_id = ?", schoolID)
		}

		// Parent role can only see their family's applications
		if role == string(models.RoleParent) {
			var family models.Family
			if err := tenantDB.Where("primary_contact_id = ? OR secondary_contact_id = ?", userID, userID).
				First(&family).Error; err != nil {
				c.JSON(http.StatusOK, gin.H{"applications": []models.FinancialAid{}, "total": 0})
				return
			}
			query = query.Where("family_id = ?", family.ID)
		}

		// Apply filters
		if status := c.Query("status"); status != "" {
			query = query.Where("status = ?", status)
		}

		if aidType := c.Query("type"); aidType != "" {
			query = query.Where("aid_type = ?", aidType)
		}

		if academicYear := c.Query("academic_year"); academicYear != "" {
			query = query.Where("academic_year = ?", academicYear)
		}

		if familyID := c.Query("family_id"); familyID != "" {
			query = query.Where("family_id = ?", familyID)
		}

		limit, offset := getFinancePaginationParams(c)

		var total int64
		if err := query.Count(&total).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to count applications"})
			return
		}

		var applications []models.FinancialAid
		if err := query.Preload("Family").Limit(limit).Offset(offset).
			Order("created_at DESC").Find(&applications).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch applications"})
			return
		}

		c.JSON(http.StatusOK, gin.H{
			"applications": applications,
			"total":        total,
			"limit":        limit,
			"offset":       offset,
		})
	}
}

// GetFinancialAid returns a specific financial aid application
func GetFinancialAid(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		aidID := c.Param("id")
		role := c.MustGet("role").(string)
		userID := c.MustGet("user_id").(uuid.UUID)

		var aid models.FinancialAid
		if err := tenantDB.Preload("Family").Where("id = ? AND deleted_at IS NULL", aidID).First(&aid).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Application not found"})
			return
		}

		// Check access for parent role
		if role == string(models.RoleParent) {
			var family models.Family
			if err := tenantDB.Where("id = ?", aid.FamilyID).First(&family).Error; err != nil {
				c.JSON(http.StatusForbidden, gin.H{"error": "Access denied"})
				return
			}
			if family.PrimaryContactID != userID && (family.SecondaryContactID == nil || *family.SecondaryContactID != userID) {
				c.JSON(http.StatusForbidden, gin.H{"error": "Access denied"})
				return
			}
		}

		c.JSON(http.StatusOK, aid)
	}
}

// CreateFinancialAid creates a new financial aid application
func CreateFinancialAid(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		tenantID := c.MustGet("tenant_id").(uuid.UUID)
		schoolID, hasSchool := c.Get("school_id")

		if !hasSchool || schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		var req CreateFinancialAidRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// Verify family exists
		var family models.Family
		if err := tenantDB.Where("id = ? AND deleted_at IS NULL", req.FamilyID).First(&family).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Family not found"})
			return
		}

		// Generate application number
		appNumber, err := generateAidApplicationNumber(tenantDB)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to generate application number"})
			return
		}

		aid := models.FinancialAid{
			TenantID:          tenantID,
			SchoolID:          schoolID.(uuid.UUID),
			FamilyID:          req.FamilyID,
			ApplicationNumber: appNumber,
			AidType:           req.AidType,
			Status:            models.AidStatusDraft,
			AcademicYear:      req.AcademicYear,
			ApplicationData:   req.ApplicationData,
			HouseholdIncome:   req.HouseholdIncome,
			HouseholdSize:     req.HouseholdSize,
			RequestedAmount:   req.RequestedAmount,
			Currency:          "USD",
		}

		if err := tenantDB.Create(&aid).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create application"})
			return
		}

		c.JSON(http.StatusCreated, aid)
	}
}

// SubmitFinancialAid submits a financial aid application for review
func SubmitFinancialAid(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		aidID := c.Param("id")
		userID := c.MustGet("user_id").(uuid.UUID)

		var aid models.FinancialAid
		if err := tenantDB.Where("id = ? AND deleted_at IS NULL", aidID).First(&aid).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Application not found"})
			return
		}

		// Check if user has access to this application
		var family models.Family
		if err := tenantDB.Where("id = ?", aid.FamilyID).First(&family).Error; err != nil {
			c.JSON(http.StatusForbidden, gin.H{"error": "Access denied"})
			return
		}

		role := c.MustGet("role").(string)
		if role == string(models.RoleParent) {
			if family.PrimaryContactID != userID && (family.SecondaryContactID == nil || *family.SecondaryContactID != userID) {
				c.JSON(http.StatusForbidden, gin.H{"error": "Access denied"})
				return
			}
		}

		if aid.Status != models.AidStatusDraft {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Only draft applications can be submitted"})
			return
		}

		now := time.Now()
		aid.Status = models.AidStatusSubmitted
		aid.SubmittedAt = &now

		if err := tenantDB.Save(&aid).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to submit application"})
			return
		}

		c.JSON(http.StatusOK, aid)
	}
}

// ReviewFinancialAid reviews a financial aid application
func ReviewFinancialAid(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		aidID := c.Param("id")
		userID := c.MustGet("user_id").(uuid.UUID)

		var req ReviewFinancialAidRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		var aid models.FinancialAid
		if err := tenantDB.Where("id = ? AND deleted_at IS NULL", aidID).First(&aid).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Application not found"})
			return
		}

		if aid.Status != models.AidStatusSubmitted && aid.Status != models.AidStatusUnderReview {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Application must be submitted before review"})
			return
		}

		now := time.Now()
		aid.Status = req.Status
		aid.ReviewedBy = &userID
		aid.ReviewedAt = &now
		aid.ReviewNotes = &req.ReviewNotes
		aid.DecisionReason = &req.DecisionReason
		aid.Renewable = req.Renewable
		if req.RenewalCriteria != "" {
			aid.RenewalCriteria = &req.RenewalCriteria
		}

		if req.Status == models.AidStatusApproved || req.Status == models.AidStatusAwarded {
			aid.AwardedAmount = req.AwardedAmount
			if req.AwardPercentage != nil {
				aid.AwardPercentage = req.AwardPercentage
			}
		}

		if err := tenantDB.Save(&aid).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update application"})
			return
		}

		c.JSON(http.StatusOK, aid)
	}
}

// DisburseFinancialAid marks financial aid as disbursed
func DisburseFinancialAid(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		aidID := c.Param("id")

		var req struct {
			DisbursedAmount float64 `json:"disbursed_amount" binding:"required"`
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		var aid models.FinancialAid
		if err := tenantDB.Where("id = ? AND deleted_at IS NULL", aidID).First(&aid).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Application not found"})
			return
		}

		if aid.Status != models.AidStatusApproved && aid.Status != models.AidStatusAwarded {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Aid must be approved before disbursement"})
			return
		}

		now := time.Now()
		aid.Status = models.AidStatusDisbursed
		aid.DisbursedAmount = req.DisbursedAmount
		aid.DisbursedAt = &now

		if err := tenantDB.Save(&aid).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to disburse aid"})
			return
		}

		c.JSON(http.StatusOK, aid)
	}
}

// ============================================
// DELINQUENCY HANDLERS
// ============================================

// GetDelinquencyReport returns delinquent families report
func GetDelinquencyReport(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		schoolID, _ := c.Get("school_id")

		var filter DelinquencyReportFilter
		if err := c.ShouldBindQuery(&filter); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		query := tenantDB.Model(&models.Family{}).Where("deleted_at IS NULL")

		if schoolID != nil {
			query = query.Where("school_id = ?", schoolID)
		}

		// Only show delinquent families
		query = query.Where("delinquency_status IN (?)", []string{"warning", "delinquent", "collections"})

		if filter.MinDaysPastDue > 0 {
			query = query.Where("days_past_due >= ?", filter.MinDaysPastDue)
		}

		if filter.MaxDaysPastDue > 0 {
			query = query.Where("days_past_due <= ?", filter.MaxDaysPastDue)
		}

		if filter.MinBalance > 0 {
			query = query.Where("current_balance >= ?", filter.MinBalance)
		}

		if filter.Status != "" {
			query = query.Where("delinquency_status = ?", filter.Status)
		}

		var total int64
		if err := query.Count(&total).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to count families"})
			return
		}

		var families []models.Family
		if err := query.Preload("PrimaryContact").Limit(filter.Limit).Offset(filter.Offset).
			Order("days_past_due DESC").Find(&families).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch delinquency report"})
			return
		}

		// Calculate summary statistics
		var summary struct {
			TotalDelinquent    int     `json:"total_delinquent"`
			TotalOutstanding   float64 `json:"total_outstanding"`
			AverageDaysPastDue int     `json:"average_days_past_due"`
		}

		tenantDB.Model(&models.Family{}).Where("deleted_at IS NULL AND delinquency_status IN ?",
			[]string{"warning", "delinquent", "collections"}).
			Select("COUNT(*), COALESCE(SUM(current_balance), 0), COALESCE(AVG(days_past_due), 0)").
			Row().Scan(&summary.TotalDelinquent, &summary.TotalOutstanding, &summary.AverageDaysPastDue)

		c.JSON(http.StatusOK, gin.H{
			"families": families,
			"summary":  summary,
			"total":    total,
			"limit":    filter.Limit,
			"offset":   filter.Offset,
		})
	}
}

// ApplyDelinquencyFee manually applies a late fee to a family
func ApplyDelinquencyFee(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		tenantID := c.MustGet("tenant_id").(uuid.UUID)
		schoolID, hasSchool := c.Get("school_id")
		userID := c.MustGet("user_id").(uuid.UUID)

		if !hasSchool || schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		familyID := c.Param("family_id")

		var req struct {
			Amount      float64    `json:"amount" binding:"required,gt=0"`
			Description string     `json:"description" binding:"required"`
			InvoiceID   *uuid.UUID `json:"invoice_id,omitempty"`
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		var family models.Family
		if err := tenantDB.Where("id = ? AND deleted_at IS NULL", familyID).First(&family).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Family not found"})
			return
		}

		// Get or create late fee category
		var category models.ChargeCategory
		if err := tenantDB.Where("code = ? AND school_id = ?", "LATE_FEE", schoolID).First(&category).Error; err != nil {
			// Create default late fee category
			category = models.ChargeCategory{
				TenantID:     tenantID,
				SchoolID:     schoolID.(uuid.UUID),
				Code:         "LATE_FEE",
				Name:         "Late Fee",
				CategoryType: "fine",
				IsActive:     true,
			}
			tenantDB.Create(&category)
		}

		// Create line item for invoice
		// Create line item for invoice
		lineItem := InvoiceLineItemRequest{
			Description: req.Description,
			CategoryID:  category.ID,
			Quantity:    1,
			UnitPrice:   req.Amount,
		}

		var invoiceID *uuid.UUID
		if req.InvoiceID != nil {
			invoiceID = req.InvoiceID
		}

		// Create the fee invoice
		now := time.Now()
		dueDate := now.AddDate(0, 0, 30)

		invoiceNumber, _ := generateInvoiceNumber(tenantDB)
		invoice := models.Invoice{
			TenantID:      tenantID,
			SchoolID:      schoolID.(uuid.UUID),
			FamilyID:      family.ID,
			InvoiceNumber: invoiceNumber,
			InvoiceDate:   now,
			DueDate:       dueDate,
			Subtotal:      req.Amount,
			TotalAmount:   req.Amount,
			BalanceDue:    req.Amount,
			Currency:      "USD",
			Status:        models.InvoiceStatusDraft,
			PublicNotes:   req.Description,
			LineItems: []models.InvoiceLineItem{
				{
					LineNumber:  1,
					Description: req.Description,
					CategoryID:  category.ID,
					Quantity:    1,
					UnitPrice:   req.Amount,
					Subtotal:    req.Amount,
					TotalAmount: req.Amount,
				},
			},
		}

		if err := tenantDB.Create(&invoice).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create late fee invoice"})
			return
		}

		_ = lineItem
		_ = invoiceID

		// Create ledger entry
		ledgerEntry := models.FamilyLedger{
			FamilyID:       family.ID,
			EntryType:      models.LedgerEntryLateFee,
			EntryDate:      now,
			Description:    fmt.Sprintf("Late Fee: %s", req.Description),
			Amount:         req.Amount,
			Debit:          req.Amount,
			RunningBalance: family.CurrentBalance + req.Amount,
			ReferenceType:  "late_fee",
			ReferenceID:    &invoice.ID,
			InvoiceNumber:  &invoiceNumber,
			CreatedBy:      userID,
		}
		tenantDB.Create(&ledgerEntry)

		// Update family balance
		tenantDB.Model(&models.Family{}).Where("id = ?", family.ID).
			Update("current_balance", family.CurrentBalance+req.Amount)

		c.JSON(http.StatusCreated, gin.H{
			"message": "Late fee applied successfully",
			"invoice": invoice,
			"amount":  req.Amount,
		})
	}
}

// UpdateDelinquencyStatus manually updates a family's delinquency status
func UpdateDelinquencyStatus(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		familyID := c.Param("family_id")

		var req struct {
			Status string `json:"status" binding:"required"`
			Reason string `json:"reason" binding:"required"`
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		var family models.Family
		if err := tenantDB.Where("id = ? AND deleted_at IS NULL", familyID).First(&family).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Family not found"})
			return
		}

		updates := map[string]interface{}{
			"delinquency_status": req.Status,
		}

		if req.Status == "delinquent" {
			now := time.Now()
			updates["delinquent_since"] = now
		} else if req.Status == "current" {
			updates["days_past_due"] = 0
			updates["delinquent_since"] = nil
			updates["delinquency_notices_sent"] = 0
		}

		if err := tenantDB.Model(&family).Updates(updates).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update delinquency status"})
			return
		}

		c.JSON(http.StatusOK, gin.H{
			"message":   "Delinquency status updated",
			"family_id": familyID,
			"status":    req.Status,
		})
	}
}

// ============================================
// DONOR CRM HANDLERS
// ============================================

// ListDonors returns a list of donors with optional filtering
func ListDonors(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		schoolID, _ := c.Get("school_id")

		query := tenantDB.Model(&models.Donor{}).Where("deleted_at IS NULL")

		if schoolID != nil {
			query = query.Where("school_id = ?", schoolID)
		}

		// Apply filters
		if search := c.Query("search"); search != "" {
			query = query.Where("first_name ILIKE ? OR last_name ILIKE ? OR email ILIKE ? OR donor_number ILIKE ?",
				"%"+search+"%", "%"+search+"%", "%"+search+"%", "%"+search+"%")
		}

		if donorType := c.Query("type"); donorType != "" {
			query = query.Where("donor_type = ?", donorType)
		}

		if isAlumni := c.Query("is_alumni"); isAlumni == "true" {
			query = query.Where("is_alumni = ?", true)
		}

		if tags := c.Query("tags"); tags != "" {
			tagList := strings.Split(tags, ",")
			for _, tag := range tagList {
				query = query.Where("? = ANY(tags)", strings.TrimSpace(tag))
			}
		}

		// Sort options
		sortBy := c.DefaultQuery("sort_by", "created_at")
		sortOrder := c.DefaultQuery("sort_order", "desc")
		orderClause := fmt.Sprintf("%s %s", sortBy, sortOrder)

		limit, offset := getFinancePaginationParams(c)

		var total int64
		if err := query.Count(&total).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to count donors"})
			return
		}

		var donors []models.Donor
		if err := query.Limit(limit).Offset(offset).Order(orderClause).Find(&donors).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch donors"})
			return
		}

		c.JSON(http.StatusOK, gin.H{
			"donors": donors,
			"total":  total,
			"limit":  limit,
			"offset": offset,
		})
	}
}

// GetDonor returns a specific donor with donation history
func GetDonor(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		donorID := c.Param("id")

		var donor models.Donor
		if err := tenantDB.Preload("Donations").Where("id = ? AND deleted_at IS NULL", donorID).First(&donor).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Donor not found"})
			return
		}

		c.JSON(http.StatusOK, donor)
	}
}

// CreateDonor creates a new donor
func CreateDonor(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		tenantID := c.MustGet("tenant_id").(uuid.UUID)
		schoolID, hasSchool := c.Get("school_id")

		if !hasSchool || schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		var req CreateDonorRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// Generate donor number
		donorNumber, err := generateDonorNumber(tenantDB)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to generate donor number"})
			return
		}

		donor := models.Donor{
			TenantID:         tenantID,
			SchoolID:         schoolID.(uuid.UUID),
			DonorNumber:      donorNumber,
			FirstName:        req.FirstName,
			LastName:         req.LastName,
			Email:            req.Email,
			Phone:            stringPtr(req.Phone),
			DateOfBirth:      req.DateOfBirth,
			Address:          stringPtr(req.Address),
			City:             stringPtr(req.City),
			State:            stringPtr(req.State),
			Country:          stringPtr(req.Country),
			PostalCode:       stringPtr(req.PostalCode),
			DonorType:        req.DonorType,
			DonorSource:      req.DonorSource,
			IsAlumni:         req.IsAlumni,
			GraduationYear:   req.GraduationYear,
			EmployerName:     stringPtr(req.EmployerName),
			EmployerMatching: req.EmployerMatching,
			Tags:             req.Tags,
			IsActive:         true,
		}

		if err := tenantDB.Create(&donor).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create donor"})
			return
		}

		c.JSON(http.StatusCreated, donor)
	}
}

// UpdateDonor updates a donor record
func UpdateDonor(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		donorID := c.Param("id")

		var donor models.Donor
		if err := tenantDB.Where("id = ? AND deleted_at IS NULL", donorID).First(&donor).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Donor not found"})
			return
		}

		var req CreateDonorRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// Update fields
		donor.FirstName = req.FirstName
		donor.LastName = req.LastName
		donor.Email = req.Email
		donor.Phone = stringPtr(req.Phone)
		donor.DateOfBirth = req.DateOfBirth
		donor.Address = stringPtr(req.Address)
		donor.City = stringPtr(req.City)
		donor.State = stringPtr(req.State)
		donor.Country = stringPtr(req.Country)
		donor.PostalCode = stringPtr(req.PostalCode)
		donor.DonorType = req.DonorType
		donor.IsAlumni = req.IsAlumni
		donor.GraduationYear = req.GraduationYear
		donor.EmployerName = stringPtr(req.EmployerName)
		donor.EmployerMatching = req.EmployerMatching
		donor.Tags = req.Tags

		if err := tenantDB.Save(&donor).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update donor"})
			return
		}

		c.JSON(http.StatusOK, donor)
	}
}

// DeleteDonor soft-deletes a donor
func DeleteDonor(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		donorID := c.Param("id")
		userID := c.MustGet("user_id").(uuid.UUID)

		var donor models.Donor
		if err := tenantDB.Where("id = ? AND deleted_at IS NULL", donorID).First(&donor).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Donor not found"})
			return
		}

		// Check if donor has donations
		var donationCount int64
		tenantDB.Model(&models.Donation{}).Where("donor_id = ?", donorID).Count(&donationCount)

		if donationCount > 0 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Cannot delete donor with donation history. Consider deactivating instead."})
			return
		}

		now := time.Now()
		donor.DeletedAt = &now
		donor.DeletedBy = &userID

		if err := tenantDB.Save(&donor).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to delete donor"})
			return
		}

		c.JSON(http.StatusOK, gin.H{"message": "Donor deleted successfully"})
	}
}

// ============================================
// DONATION HANDLERS
// ============================================

// ListDonations returns a list of donations
func ListDonations(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		schoolID, _ := c.Get("school_id")

		query := tenantDB.Model(&models.Donation{}).Where("deleted_at IS NULL")

		if schoolID != nil {
			query = query.Where("school_id = ?", schoolID)
		}

		// Apply filters
		if donorID := c.Query("donor_id"); donorID != "" {
			query = query.Where("donor_id = ?", donorID)
		}

		if campaignID := c.Query("campaign_id"); campaignID != "" {
			query = query.Where("campaign_id = ?", campaignID)
		}

		if donationType := c.Query("type"); donationType != "" {
			query = query.Where("donation_type = ?", donationType)
		}

		if status := c.Query("status"); status != "" {
			query = query.Where("status = ?", status)
		}

		if designation := c.Query("designation"); designation != "" {
			query = query.Where("designation = ?", designation)
		}

		if taxYear := c.Query("tax_year"); taxYear != "" {
			query = query.Where("tax_receipt_year = ?", taxYear)
		}

		if startDate := c.Query("start_date"); startDate != "" {
			query = query.Where("payment_date >= ?", startDate)
		}

		if endDate := c.Query("end_date"); endDate != "" {
			query = query.Where("payment_date <= ?", endDate)
		}

		limit, offset := getFinancePaginationParams(c)

		var total int64
		if err := query.Count(&total).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to count donations"})
			return
		}

		var donations []models.Donation
		if err := query.Preload("Donor").Preload("Campaign").Limit(limit).Offset(offset).
			Order("payment_date DESC").Find(&donations).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch donations"})
			return
		}

		c.JSON(http.StatusOK, gin.H{
			"donations": donations,
			"total":     total,
			"limit":     limit,
			"offset":    offset,
		})
	}
}

// GetDonation returns a specific donation
func GetDonation(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		donationID := c.Param("id")

		var donation models.Donation
		if err := tenantDB.Preload("Donor").Preload("Campaign").
			Where("id = ? AND deleted_at IS NULL", donationID).First(&donation).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Donation not found"})
			return
		}

		c.JSON(http.StatusOK, donation)
	}
}

// CreateDonation creates a new donation
func CreateDonation(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		tenantID := c.MustGet("tenant_id").(uuid.UUID)
		schoolID, hasSchool := c.Get("school_id")

		if !hasSchool || schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		var req CreateDonationRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// Verify donor exists
		var donor models.Donor
		if err := tenantDB.Where("id = ? AND deleted_at IS NULL", req.DonorID).First(&donor).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Donor not found"})
			return
		}

		// Parse payment date
		paymentDate, err := time.Parse("2006-01-02", req.PaymentDate)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid payment_date format (YYYY-MM-DD)"})
			return
		}

		// Generate donation number
		donationNumber, err := generateDonationNumber(tenantDB)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to generate donation number"})
			return
		}

		currency := req.Currency
		if currency == "" {
			currency = "USD"
		}

		donation := models.Donation{
			TenantID:              tenantID,
			SchoolID:              schoolID.(uuid.UUID),
			DonorID:               req.DonorID,
			DonationNumber:        donationNumber,
			DonationType:          models.DonationType(req.DonationType),
			Amount:                req.Amount,
			Currency:              req.Currency,
			InKindDescription:     stringPtr(req.InKindDescription),
			InKindValue:           float64Ptr(req.InKindValue),
			FundraisingCampaignID: req.CampaignID, // Field name in Donation struct is FundraisingCampaignID
			Designation:           req.Designation,
			RestrictedTo:          stringPtr(req.RestrictedTo),
			PaymentMethod:         req.PaymentMethod,
			PaymentDate:           paymentDate,
			IsMatchingDonation:    req.IsMatchingDonation,
			MatchingEmployer:      stringPtr(req.MatchingEmployer),
			MatchAmount:           req.MatchAmount,
			IsRecurring:           req.IsRecurring,
			RecurringFrequency:    stringPtr(req.RecurringFrequency),
			RecurringEndDate:      req.RecurringEndDate,
			IsDedicated:           req.IsDedicated,
			DedicationType:        stringPtr(req.DedicationType),
			DedicatedTo:           stringPtr(req.DedicatedTo),
			NotifyName:            stringPtr(req.NotifyName),
			NotifyAddress:         stringPtr(req.NotifyAddress),
			PublicNote:            req.PublicNote,
			PrivateNote:           req.PrivateNote,
			Status:                "completed",
			TaxReceiptYear:        paymentDate.Year(),
			TaxDeductibleAmount:   req.Amount,
		}

		if err := tenantDB.Create(&donation).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create donation"})
			return
		}

		// Update donor statistics
		tenantDB.Model(&donor).Updates(map[string]interface{}{
			"total_donations":       donor.TotalDonations + req.Amount,
			"total_donations_count": donor.TotalDonationsCount + 1,
			"last_donation_date":    paymentDate,
		})

		// Update campaign stats
		if req.CampaignID != nil {
			var campaign models.FundraisingCampaign
			if err := tenantDB.Where("id = ?", req.CampaignID).First(&campaign).Error; err == nil {
				campaign.RaisedAmount += req.Amount
				campaign.DonationCount++
				if campaign.GoalAmount > 0 {
					campaign.PercentageComplete = (campaign.RaisedAmount / campaign.GoalAmount) * 100
				}
				tenantDB.Save(&campaign)
			}
		}

		c.JSON(http.StatusCreated, donation)
	}
}

// SendDonationReceipt sends a tax receipt for a donation
func SendDonationReceipt(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		donationID := c.Param("id")

		// TODO: Implement tax receipt generation and sending
		c.JSON(http.StatusNotImplemented, gin.H{
			"message":     "Tax receipt generation not yet implemented",
			"donation_id": donationID,
		})
	}
}

// ============================================
// CAMPAIGN HANDLERS
// ============================================

// ListCampaigns returns a list of campaigns
func ListCampaigns(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		schoolID, _ := c.Get("school_id")

		query := tenantDB.Model(&models.Campaign{}).Where("deleted_at IS NULL")

		if schoolID != nil {
			query = query.Where("school_id = ?", schoolID)
		}

		// Apply filters
		if status := c.Query("status"); status != "" {
			query = query.Where("status = ?", status)
		}

		if campaignType := c.Query("type"); campaignType != "" {
			query = query.Where("campaign_type = ?", campaignType)
		}

		if isPublic := c.Query("is_public"); isPublic == "true" {
			query = query.Where("is_public = ?", true)
		}

		limit, offset := getFinancePaginationParams(c)

		var total int64
		if err := query.Count(&total).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to count campaigns"})
			return
		}

		var campaigns []models.Campaign
		if err := query.Limit(limit).Offset(offset).Order("created_at DESC").Find(&campaigns).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch campaigns"})
			return
		}

		c.JSON(http.StatusOK, gin.H{
			"campaigns": campaigns,
			"total":     total,
			"limit":     limit,
			"offset":    offset,
		})
	}
}

// GetCampaign returns a specific campaign with details
func GetCampaign(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		campaignID := c.Param("id")

		var campaign models.Campaign
		if err := tenantDB.Preload("Donations").Where("id = ? AND deleted_at IS NULL", campaignID).First(&campaign).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Campaign not found"})
			return
		}

		c.JSON(http.StatusOK, campaign)
	}
}

// CreateFundraisingCampaign creates a new fundraising campaign
func CreateFundraisingCampaign(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		tenantID := c.MustGet("tenant_id").(uuid.UUID)
		schoolID, hasSchool := c.Get("school_id")

		if !hasSchool || schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		var req CreateCampaignRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// Parse dates
		startDate, err := time.Parse("2006-01-02", req.StartDate)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid start_date format (YYYY-MM-DD)"})
			return
		}

		var endDate *time.Time
		if req.EndDate != nil {
			parsed, err := time.Parse("2006-01-02", *req.EndDate)
			if err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid end_date format (YYYY-MM-DD)"})
				return
			}
			endDate = &parsed
		}

		currency := req.Currency
		if currency == "" {
			currency = "USD"
		}

		campaign := models.FundraisingCampaign{
			TenantID:           tenantID,
			SchoolID:           schoolID.(uuid.UUID),
			Name:               req.Name,
			Description:        req.Description,
			CampaignType:       models.CampaignType(req.CampaignType),
			Status:             models.CampaignStatus(req.Status),
			StartDate:          startDate,
			EndDate:            endDate,
			GoalAmount:         req.GoalAmount,
			Currency:           req.Currency,
			MinimumDonation:    req.MinimumDonation,
			SuggestedAmounts:   models.JSONB{"amounts": req.SuggestedAmounts}, // This expects JSONB
			DefaultDesignation: req.DefaultDesignation,
			AllowDesignation:   boolValue(req.AllowDesignation),
			IsPublic:           boolValue(req.IsPublic),
		}

		if err := tenantDB.Create(&campaign).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create campaign"})
			return
		}

		c.JSON(http.StatusCreated, campaign)
	}
}

// UpdateCampaign updates a campaign
func UpdateCampaign(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		campaignID := c.Param("id")

		var campaign models.FundraisingCampaign
		if err := tenantDB.Where("id = ? AND deleted_at IS NULL", campaignID).First(&campaign).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Campaign not found"})
			return
		}

		var req CreateCampaignRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// Parse dates
		var startDate time.Time
		if req.StartDate != "" {
			parsed, err := time.Parse("2006-01-02", req.StartDate)
			if err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid start_date format (YYYY-MM-DD)"})
				return
			}
			startDate = parsed
		}

		var endDate *time.Time
		if req.EndDate != nil {
			parsed, err := time.Parse("2006-01-02", *req.EndDate)
			if err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid end_date format (YYYY-MM-DD)"})
				return
			}
			endDate = &parsed
		}

		// Update fields
		if req.Name != "" {
			campaign.Name = req.Name
		}
		if req.Description != "" {
			campaign.Description = req.Description
		}
		if req.CampaignType != "" {
			campaign.CampaignType = models.CampaignType(req.CampaignType)
		}
		if req.StartDate != "" { // Assuming req.StartDate is *time.Time
			campaign.StartDate = startDate
		}
		if req.EndDate != nil {
			campaign.EndDate = endDate
		}
		if req.GoalAmount != 0 { // Assuming 0 is not a valid goal amount
			campaign.GoalAmount = req.GoalAmount
		}
		if req.MinimumDonation != 0 { // Assuming 0 is not a valid minimum donation
			campaign.MinimumDonation = req.MinimumDonation
		}
		if req.SuggestedAmounts != nil { // JSONB
			campaign.SuggestedAmounts = models.JSONB{"amounts": req.SuggestedAmounts}
		}
		if req.DefaultDesignation != "" {
			campaign.DefaultDesignation = req.DefaultDesignation
		}
		if req.AllowDesignation != nil {
			campaign.AllowDesignation = *req.AllowDesignation
		}
		if req.IsPublic != nil {
			campaign.IsPublic = *req.IsPublic
		}
		if err := tenantDB.Save(&campaign).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update campaign"})
			return
		}

		c.JSON(http.StatusOK, campaign)
	}
}

// UpdateCampaignStatus updates a campaign's status
func UpdateCampaignStatus(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		campaignID := c.Param("id")

		var req struct {
			Status string `json:"status" binding:"required"`
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		var campaign models.FundraisingCampaign
		if err := tenantDB.Where("id = ? AND deleted_at IS NULL", campaignID).First(&campaign).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Campaign not found"})
			return
		}

		// Handle status changes
		if req.Status != "" {
			newStatus := models.CampaignStatus(req.Status)
			campaign.Status = newStatus

			if newStatus == models.CampaignStatusActive && campaign.LaunchDate == nil {
				now := time.Now()
				campaign.LaunchDate = &now
			}
			if newStatus == models.CampaignStatusPaused {
				// handled by status change
			}
			if newStatus == models.CampaignStatusCompleted || newStatus == models.CampaignStatusCancelled {
				now := time.Now()
				campaign.CloseDate = &now
			}
		}

		if err := tenantDB.Save(&campaign).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update campaign status"})
			return
		}

		c.JSON(http.StatusOK, campaign)
	}
}

// DeleteCampaign soft-deletes a campaign
func DeleteCampaign(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		campaignID := c.Param("id")
		userID := c.MustGet("user_id").(uuid.UUID)

		var campaign models.FundraisingCampaign
		if err := tenantDB.Where("id = ? AND deleted_at IS NULL", campaignID).First(&campaign).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Campaign not found"})
			return
		}

		// Check if campaign has donations
		var donationCount int64
		tenantDB.Model(&models.Donation{}).Where("campaign_id = ?", campaignID).Count(&donationCount)

		if donationCount > 0 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Cannot delete campaign with donations"})
			return
		}
		// Soft delete
		now := time.Now()
		campaign.DeletedAt = &now // Uses Gorm's DeletedAt if it is gorm.DeletedAt, but here it seems manual?
		// models.BaseModel usually handles DeletedAt.
		// If explicit field:
		campaign.DeletedBy = &userID

		if err := tenantDB.Delete(&campaign).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to delete campaign"})
			return
		}

		c.JSON(http.StatusOK, gin.H{"message": "Campaign deleted successfully"})
	}
}

// ============================================
// FINANCIAL REPORTS HANDLERS
// ============================================

// GetFinancialReports returns financial summary reports
func GetFinancialReports(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		schoolID, _ := c.Get("school_id")

		reportType := c.DefaultQuery("type", "summary")
		academicYear := c.Query("academic_year")

		var result gin.H

		switch reportType {
		case "summary":
			result = generateFinancialSummary(tenantDB, schoolID, academicYear)
		case "aging":
			result = generateAgingReport(tenantDB, schoolID)
		case "revenue":
			result = generateRevenueReport(tenantDB, schoolID, academicYear)
		case "outstanding":
			result = generateOutstandingBalanceReport(tenantDB, schoolID)
		default:
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid report type"})
			return
		}

		c.JSON(http.StatusOK, result)
	}
}

// ============================================
// HELPER FUNCTIONS
// ============================================

func generateFamilyCode(db *gorm.DB) (string, error) {
	var count int64
	db.Model(&models.Family{}).Count(&count)
	year := time.Now().Year()
	return fmt.Sprintf("FAM-%d-%05d", year, count+1), nil
}

func generateInvoiceNumber(db *gorm.DB) (string, error) {
	var count int64
	db.Model(&models.Invoice{}).Count(&count)
	year := time.Now().Year()
	return fmt.Sprintf("INV-%d-%06d", year, count+1), nil
}

func generatePaymentNumber(db *gorm.DB) (string, error) {
	var count int64
	db.Model(&models.Payment{}).Count(&count)
	year := time.Now().Year()
	return fmt.Sprintf("PMT-%d-%06d", year, count+1), nil
}

func generateRefundNumber(db *gorm.DB) (string, error) {
	var count int64
	db.Model(&models.Refund{}).Count(&count)
	year := time.Now().Year()
	return fmt.Sprintf("RFD-%d-%05d", year, count+1), nil
}

func generateAidApplicationNumber(db *gorm.DB) (string, error) {
	var count int64
	db.Model(&models.FinancialAid{}).Count(&count)
	year := time.Now().Year()
	return fmt.Sprintf("AID-%d-%05d", year, count+1), nil
}

func generateDonorNumber(db *gorm.DB) (string, error) {
	var count int64
	db.Model(&models.Donor{}).Count(&count)
	year := time.Now().Year()
	return fmt.Sprintf("DON-%d-%05d", year, count+1), nil
}

func generateDonationNumber(db *gorm.DB) (string, error) {
	var count int64
	db.Model(&models.Donation{}).Count(&count)
	year := time.Now().Year()
	return fmt.Sprintf("DNT-%d-%06d", year, count+1), nil
}

func stringPtr(s string) *string {
	if s == "" {
		return nil
	}
	return &s
}

func float64Ptr(f float64) *float64 {
	if f == 0 {
		return nil
	}
	return &f
}

func boolPtr(b bool) *bool {
	return &b
}

func intPtr(i int) *int {
	return &i
}

func boolValue(b *bool) bool {
	if b == nil {
		return false
	}
	return *b
}

func generateFinancialSummary(db *gorm.DB, schoolID interface{}, academicYear string) gin.H {
	query := db.Model(&models.Family{}).Where("deleted_at IS NULL")
	if schoolID != nil {
		query = query.Where("school_id = ?", schoolID)
	}

	var totalFamilies int64
	var activeFamilies int64
	var totalOutstanding float64
	query.Count(&totalFamilies)
	query.Where("is_active = ?", true).Count(&activeFamilies)
	query.Select("COALESCE(SUM(current_balance), 0)").Row().Scan(&totalOutstanding)

	// YTD Revenue
	var ytdRevenue float64
	year := time.Now().Year()
	startOfYear := time.Date(year, 1, 1, 0, 0, 0, 0, time.UTC)
	db.Model(&models.Payment{}).Where("deleted_at IS NULL AND status = ? AND created_at >= ?", "completed", startOfYear).
		Select("COALESCE(SUM(amount), 0)").Row().Scan(&ytdRevenue)

	// Delinquent accounts
	var delinquentAccounts int64
	var delinquentAmount float64
	query.Where("delinquency_status IN ?", []string{"warning", "delinquent"}).Count(&delinquentAccounts)
	query.Where("delinquency_status IN ?", []string{"warning", "delinquent"}).
		Select("COALESCE(SUM(current_balance), 0)").Row().Scan(&delinquentAmount)

	return gin.H{
		"report_type":         "summary",
		"total_families":      totalFamilies,
		"active_families":     activeFamilies,
		"total_outstanding":   totalOutstanding,
		"ytd_revenue":         ytdRevenue,
		"delinquent_accounts": delinquentAccounts,
		"delinquent_amount":   delinquentAmount,
	}
}

func generateAgingReport(db *gorm.DB, schoolID interface{}) gin.H {
	// This would typically query invoices by age buckets
	// For now, return a simplified version
	return gin.H{
		"report_type":  "aging",
		"current":      0,
		"1_30_days":    0,
		"31_60_days":   0,
		"61_90_days":   0,
		"over_90_days": 0,
	}
}

func generateRevenueReport(db *gorm.DB, schoolID interface{}, academicYear string) gin.H {
	query := db.Model(&models.Payment{}).Where("deleted_at IS NULL AND status = ?", "completed")
	if schoolID != nil {
		query = query.Where("school_id = ?", schoolID)
	}

	var totalRevenue float64
	var paymentCount int64
	query.Select("COALESCE(SUM(amount), 0)").Row().Scan(&totalRevenue)
	query.Count(&paymentCount)

	// Revenue by payment method
	var methodBreakdown []struct {
		Method string  `json:"method"`
		Amount float64 `json:"amount"`
		Count  int64   `json:"count"`
	}
	db.Model(&models.Payment{}).
		Select("payment_method, COALESCE(SUM(amount), 0) as amount, COUNT(*) as count").
		Where("deleted_at IS NULL AND status = ?", "completed").
		Group("payment_method").Scan(&methodBreakdown)

	return gin.H{
		"report_type":      "revenue",
		"total_revenue":    totalRevenue,
		"payment_count":    paymentCount,
		"method_breakdown": methodBreakdown,
	}
}

func generateOutstandingBalanceReport(db *gorm.DB, schoolID interface{}) gin.H {
	query := db.Model(&models.Family{}).Where("deleted_at IS NULL AND current_balance > 0")
	if schoolID != nil {
		query = query.Where("school_id = ?", schoolID)
	}

	var totalOutstanding float64
	var familyCount int64
	var avgBalance float64
	query.Select("COALESCE(SUM(current_balance), 0)").Row().Scan(&totalOutstanding)
	query.Count(&familyCount)
	query.Select("COALESCE(AVG(current_balance), 0)").Row().Scan(&avgBalance)

	return gin.H{
		"report_type":       "outstanding",
		"total_outstanding": totalOutstanding,
		"family_count":      familyCount,
		"average_balance":   avgBalance,
	}
}

// getFinancePaginationParams extracts pagination parameters from the request
func getFinancePaginationParams(c *gin.Context) (limit, offset int) {
	limitStr := c.DefaultQuery("limit", "20")
	offsetStr := c.DefaultQuery("offset", "0")

	limit, _ = strconv.Atoi(limitStr)
	offset, _ = strconv.Atoi(offsetStr)

	if limit <= 0 || limit > 100 {
		limit = 20
	}
	if offset < 0 {
		offset = 0
	}

	return limit, offset
}
