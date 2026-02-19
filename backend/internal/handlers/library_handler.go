package handlers

import (
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/sis/backend/internal/middleware"
	"github.com/sis/backend/internal/models"
	"gorm.io/gorm"
)

// ============================================
// REQUEST/RESPONSE TYPES
// ============================================

type CreateLibraryItemRequest struct {
	ISBN            *string                `json:"isbn,omitempty"`
	Title           string                 `json:"title" binding:"required,max=500"`
	Subtitle        *string                `json:"subtitle,omitempty"`
	Authors         []string               `json:"authors,omitempty"`
	Publisher       *string                `json:"publisher,omitempty"`
	PublicationYear *int                   `json:"publication_year,omitempty"`
	Description     *string                `json:"description,omitempty"`
	Subjects        []string               `json:"subjects,omitempty"`
	CallNumber      string                 `json:"call_number" binding:"required,max=100"`
	ItemType        models.LibraryItemType `json:"item_type" binding:"required"`
	Copies          int                    `json:"copies" binding:"min=1"`
}

type CheckoutRequest struct {
	BookCopyID string `json:"book_copy_id" binding:"required,uuid"`
	PatronID   string `json:"patron_id" binding:"required,uuid"`
	LoanDays   int    `json:"loan_days,omitempty"`
}

type CheckinRequest struct {
	BookCopyID string  `json:"book_copy_id" binding:"required,uuid"`
	Condition  *string `json:"condition,omitempty"`
	Notes      *string `json:"notes,omitempty"`
}

type HoldRequest struct {
	LibraryItemID  string `json:"library_item_id" binding:"required,uuid"`
	PatronID       string `json:"patron_id" binding:"required,uuid"`
	PickupLocation string `json:"pickup_location" binding:"required"`
}

type FinePaymentRequest struct {
	Amount        float64 `json:"amount" binding:"required,gt=0"`
	PaymentMethod string  `json:"payment_method" binding:"required"`
}

// ============================================
// LIBRARY ITEM HANDLERS
// ============================================

// CreateLibraryItem creates a new library catalog item
func CreateLibraryItem(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantID := c.MustGet("tenant_id").(uuid.UUID)
		schoolID, _ := c.Get("school_id")
		userID := c.MustGet("user_id").(uuid.UUID)

		var req CreateLibraryItemRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		item := models.LibraryItem{
			TenantID:        tenantID,
			Title:           req.Title,
			Subtitle:        req.Subtitle,
			Authors:         req.Authors,
			Publisher:       req.Publisher,
			PublicationYear: req.PublicationYear,
			Description:     req.Description,
			Subjects:        req.Subjects,
			CallNumber:      req.CallNumber,
			ItemType:        req.ItemType,
			ISBN:            req.ISBN,
			TotalCopies:     req.Copies,
			AvailableCopies: req.Copies,
			IsActive:        true,
		}

		if schoolID != nil {
			item.SchoolID = schoolID.(uuid.UUID)
		}

		// Create item
		if err := db.Create(&item).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create library item"})
			return
		}

		// Create copies
		barcodePrefix := fmt.Sprintf("LIB-%d", time.Now().Year())
		for i := 1; i <= req.Copies; i++ {
			copy := models.BookCopy{
				TenantID:        tenantID,
				LibraryItemID:   item.ID,
				CopyNumber:      i,
				Barcode:         fmt.Sprintf("%s-%s-%03d", barcodePrefix, item.ID.String()[:8], i),
				LocationCode:    "MAIN",
				ShelfLocation:   req.CallNumber,
				Status:          "available",
				Condition:       "new",
				IsCirculating:   true,
				ReplacementCost: 0,
			}
			if schoolID != nil {
				copy.TenantID = tenantID
			}
			db.Create(&copy)
		}

		// Audit log
		createLibraryAuditLog(db, tenantID, userID, "create_item", item.ID,
			map[string]interface{}{"title": item.Title, "copies": req.Copies})

		c.JSON(http.StatusCreated, item)
	}
}

// SearchCatalog performs catalog search with filters
func SearchCatalog(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)

		var items []models.LibraryItem
		query := tenantDB.Where("deleted_at IS NULL AND is_active = ?", true)

		// Full-text search on title, author, subjects
		if search := c.Query("q"); search != "" {
			searchPattern := "%" + strings.ToLower(search) + "%"
			query = query.Where(
				"LOWER(title) LIKE ? OR LOWER(subtitle) LIKE ? OR EXISTS (SELECT 1 FROM unnest(authors) a WHERE LOWER(a) LIKE ?) OR EXISTS (SELECT 1 FROM unnest(subjects) s WHERE LOWER(s) LIKE ?)",
				searchPattern, searchPattern, searchPattern, searchPattern,
			)
		}

		// Filter by item type
		if itemType := c.Query("type"); itemType != "" {
			query = query.Where("item_type = ?", itemType)
		}

		// Filter by author
		if author := c.Query("author"); author != "" {
			query = query.Where("EXISTS (SELECT 1 FROM unnest(authors) a WHERE LOWER(a) LIKE ?)", "%"+strings.ToLower(author)+"%")
		}

		// Filter by subject
		if subject := c.Query("subject"); subject != "" {
			query = query.Where("EXISTS (SELECT 1 FROM unnest(subjects) s WHERE LOWER(s) LIKE ?)", "%"+strings.ToLower(subject)+"%")
		}

		// Filter by availability
		if available := c.Query("available"); available == "true" {
			query = query.Where("available_copies > 0")
		}

		// Filter by grade level
		if gradeLevel := c.Query("grade_level"); gradeLevel != "" {
			query = query.Where("grade_level = ?", gradeLevel)
		}

		// Pagination
		page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
		pageSize, _ := strconv.Atoi(c.DefaultQuery("page_size", "20"))
		offset := (page - 1) * pageSize

		var total int64
		query.Model(&models.LibraryItem{}).Count(&total)

		if err := query.Order("title").Limit(pageSize).Offset(offset).Find(&items).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to search catalog"})
			return
		}

		c.JSON(http.StatusOK, gin.H{
			"items":       items,
			"total":       total,
			"page":        page,
			"page_size":   pageSize,
			"total_pages": (total + int64(pageSize) - 1) / int64(pageSize),
		})
	}
}

// GetLibraryItem returns a single library item with copies
func GetLibraryItem(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		itemID := c.Param("id")

		var item models.LibraryItem
		if err := tenantDB.Preload("Copies").Where("id = ? AND deleted_at IS NULL", itemID).First(&item).Error; err != nil {
			if err == gorm.ErrRecordNotFound {
				c.JSON(http.StatusNotFound, gin.H{"error": "Library item not found"})
				return
			}
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch library item"})
			return
		}

		c.JSON(http.StatusOK, item)
	}
}

// GetBookCopyByBarcode finds a copy by barcode
func GetBookCopyByBarcode(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		barcode := c.Param("barcode")

		var copy models.BookCopy
		if err := tenantDB.Preload("LibraryItem").
			Where("barcode = ? AND deleted_at IS NULL", barcode).
			First(&copy).Error; err != nil {
			if err == gorm.ErrRecordNotFound {
				c.JSON(http.StatusNotFound, gin.H{"error": "Book copy not found"})
				return
			}
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch book copy"})
			return
		}

		c.JSON(http.StatusOK, copy)
	}
}

// ============================================
// CHECKOUT/CHECKIN HANDLERS
// ============================================

// CheckoutItem handles book checkout
func CheckoutItem(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantID := c.MustGet("tenant_id").(uuid.UUID)
		schoolID, _ := c.Get("school_id")
		userID := c.MustGet("user_id").(uuid.UUID)

		var req CheckoutRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		copyID, _ := uuid.Parse(req.BookCopyID)
		patronID, _ := uuid.Parse(req.PatronID)

		// Check patron eligibility
		var patron models.LibraryPatron
		if err := db.Where("id = ? AND tenant_id = ? AND is_active = ? AND is_blocked = ?",
			patronID, tenantID, true, false).First(&patron).Error; err != nil {
			if err == gorm.ErrRecordNotFound {
				c.JSON(http.StatusForbidden, gin.H{"error": "Patron not found, inactive, or blocked"})
				return
			}
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to verify patron"})
			return
		}

		// Check for outstanding fines
		var outstandingFines float64
		db.Model(&models.Fine{}).
			Where("patron_id = ? AND status IN (?, ?)", patronID, models.FineStatusUnpaid, models.FineStatusPartial).
			Select("COALESCE(SUM(balance_due), 0)").
			Scan(&outstandingFines)

		if outstandingFines > 5.00 {
			c.JSON(http.StatusForbidden, gin.H{"error": "Patron has outstanding fines", "fine_amount": outstandingFines})
			return
		}

		// Check patron's current checkouts
		var currentCheckouts int64
		db.Model(&models.Loan{}).
			Where("patron_id = ? AND status = ?", patronID, models.LoanStatusActive).
			Count(&currentCheckouts)

		if int(currentCheckouts) >= patron.MaxItemsAllowed {
			c.JSON(http.StatusForbidden, gin.H{"error": "Patron has reached maximum allowed checkouts", "max_allowed": patron.MaxItemsAllowed})
			return
		}

		// Get book copy
		var copy models.BookCopy
		if err := db.Where("id = ? AND tenant_id = ?", copyID, tenantID).First(&copy).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Book copy not found"})
			return
		}

		// Check if copy is available
		if copy.Status != "available" {
			c.JSON(http.StatusConflict, gin.H{"error": "Book copy is not available", "status": copy.Status})
			return
		}

		// Calculate due date
		loanDays := patron.LoanPeriodDays
		if req.LoanDays > 0 && req.LoanDays <= loanDays {
			loanDays = req.LoanDays
		}
		dueDate := time.Now().AddDate(0, 0, loanDays)

		// Create loan
		loan := models.Loan{
			TenantID:       tenantID,
			LibraryItemID:  copy.LibraryItemID,
			BookCopyID:     copyID,
			PatronID:       patronID,
			CheckedOutAt:   time.Now(),
			CheckedOutBy:   userID,
			DueDate:        dueDate,
			LoanPeriodDays: loanDays,
			Status:         models.LoanStatusActive,
			ConditionOut:   copy.Condition,
			MaxRenewals:    patron.RenewalsAllowed,
		}

		if schoolID != nil {
			loan.SchoolID = schoolID.(uuid.UUID)
		}

		if err := db.Create(&loan).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create loan"})
			return
		}

		// Update copy status
		copy.Status = "checked_out"
		copy.LastCheckedOut = &loan.CheckedOutAt
		copy.CurrentLoanID = &loan.ID
		copy.TimesCirculated++
		db.Save(&copy)

		// Update item availability
		db.Model(&models.LibraryItem{}).
			Where("id = ?", copy.LibraryItemID).
			Updates(map[string]interface{}{
				"available_copies":   gorm.Expr("available_copies - 1"),
				"times_circulated":   gorm.Expr("times_circulated + 1"),
				"last_circulated_at": time.Now(),
			})

		// Update patron stats
		db.Model(&patron).Updates(map[string]interface{}{
			"current_checkouts": gorm.Expr("current_checkouts + 1"),
			"total_checkouts":   gorm.Expr("total_checkouts + 1"),
		})

		// Audit log
		createLibraryAuditLog(db, tenantID, userID, "checkout", loan.ID,
			map[string]interface{}{"copy_id": copyID, "patron_id": patronID, "due_date": dueDate})

		c.JSON(http.StatusCreated, gin.H{
			"loan":     loan,
			"due_date": dueDate,
			"message":  "Item checked out successfully",
		})
	}
}

// CheckinItem handles book return
func CheckinItem(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantID := c.MustGet("tenant_id").(uuid.UUID)
		userID := c.MustGet("user_id").(uuid.UUID)

		var req CheckinRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		copyID, _ := uuid.Parse(req.BookCopyID)
		now := time.Now()

		// Find the active loan
		var loan models.Loan
		if err := db.Where("book_copy_id = ? AND status = ?", copyID, models.LoanStatusActive).
			Preload("Patron").First(&loan).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "No active loan found for this copy"})
			return
		}

		// Determine condition
		conditionIn := "good"
		if req.Condition != nil {
			conditionIn = *req.Condition
		}

		// Check for overdue
		isOverdue := now.After(loan.DueDate)
		if isOverdue {
			loan.Status = models.LoanStatusOverdue
		} else {
			loan.Status = models.LoanStatusReturned
		}

		// Update loan
		loan.ReturnedAt = &now
		loan.ReturnedBy = &userID
		loan.ConditionIn = &conditionIn
		if req.Notes != nil {
			loan.DamageNotes = req.Notes
		}
		db.Save(&loan)

		// Update copy
		var copy models.BookCopy
		db.Where("id = ?", copyID).First(&copy)
		copy.Status = "available"
		copy.Condition = conditionIn
		copy.LastCheckedIn = &now
		copy.CurrentLoanID = nil
		db.Save(&copy)

		// Update item availability
		db.Model(&models.LibraryItem{}).
			Where("id = ?", loan.LibraryItemID).
			Update("available_copies", gorm.Expr("available_copies + 1"))

		// Update patron stats
		db.Model(&models.LibraryPatron{}).
			Where("id = ?", loan.PatronID).
			Update("current_checkouts", gorm.Expr("current_checkouts - 1"))

		// Generate fine if overdue
		if isOverdue {
			daysOverdue := int(now.Sub(loan.DueDate).Hours() / 24)
			fineAmount := float64(daysOverdue) * 0.25 // $0.25 per day

			if fineAmount > 0 {
				fine := models.Fine{
					TenantID:    tenantID,
					SchoolID:    loan.SchoolID,
					LoanID:      loan.ID,
					PatronID:    loan.PatronID,
					FineType:    "overdue",
					Description: fmt.Sprintf("Overdue fine: %d days", daysOverdue),
					Amount:      fineAmount,
					DaysOverdue: &daysOverdue,
					DailyRate:   func() *float64 { d := 0.25; return &d }(),
					Status:      models.FineStatusUnpaid,
					BalanceDue:  fineAmount,
				}
				db.Create(&fine)

				// Update patron outstanding fines
				db.Model(&models.LibraryPatron{}).
					Where("id = ?", loan.PatronID).
					Update("outstanding_fines", gorm.Expr("outstanding_fines + ?", fineAmount))
			}
		}

		// Audit log
		createLibraryAuditLog(db, tenantID, userID, "checkin", loan.ID,
			map[string]interface{}{"copy_id": copyID, "condition": conditionIn, "overdue": isOverdue})

		response := gin.H{
			"loan":    loan,
			"message": "Item checked in successfully",
		}
		if isOverdue {
			response["warning"] = "Item was returned overdue"
		}

		c.JSON(http.StatusOK, response)
	}
}

// RenewLoan extends a loan period
func RenewLoan(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantID := c.MustGet("tenant_id").(uuid.UUID)
		userID := c.MustGet("user_id").(uuid.UUID)
		loanID := c.Param("id")

		var loan models.Loan
		if err := db.Where("id = ? AND tenant_id = ? AND status = ?",
			loanID, tenantID, models.LoanStatusActive).First(&loan).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Active loan not found"})
			return
		}

		// Check for holds
		var holdCount int64
		db.Model(&models.Hold{}).
			Where("library_item_id = ? AND status = ?", loan.LibraryItemID, models.HoldStatusPending).
			Count(&holdCount)

		if holdCount > 0 {
			c.JSON(http.StatusConflict, gin.H{"error": "Cannot renew: item has pending holds"})
			return
		}

		// Check renewal limit
		if loan.RenewalCount >= loan.MaxRenewals {
			c.JSON(http.StatusForbidden, gin.H{
				"error":         "Maximum renewals reached",
				"renewals_used": loan.RenewalCount,
				"max_renewals":  loan.MaxRenewals,
			})
			return
		}

		// Extend due date
		newDueDate := loan.DueDate.AddDate(0, 0, loan.LoanPeriodDays)
		loan.DueDate = newDueDate
		loan.RenewalCount++
		loan.LastRenewedAt = func() *time.Time { t := time.Now(); return &t }()
		loan.Status = models.LoanStatusRenewed

		db.Save(&loan)

		// Audit log
		createLibraryAuditLog(db, tenantID, userID, "renew", loan.ID,
			map[string]interface{}{"new_due_date": newDueDate, "renewal_count": loan.RenewalCount})

		c.JSON(http.StatusOK, gin.H{
			"loan":         loan,
			"new_due_date": newDueDate,
			"message":      "Loan renewed successfully",
		})
	}
}

// ============================================
// HOLD MANAGEMENT HANDLERS
// ============================================

// PlaceHold creates a new hold request
func PlaceHold(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantID := c.MustGet("tenant_id").(uuid.UUID)
		schoolID, _ := c.Get("school_id")
		userID := c.MustGet("user_id").(uuid.UUID)

		var req HoldRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		itemID, _ := uuid.Parse(req.LibraryItemID)
		patronID, _ := uuid.Parse(req.PatronID)

		// Verify patron can place holds
		var patron models.LibraryPatron
		if err := db.Where("id = ? AND tenant_id = ? AND can_place_holds = ? AND is_blocked = ?",
			patronID, tenantID, true, false).First(&patron).Error; err != nil {
			c.JSON(http.StatusForbidden, gin.H{"error": "Patron cannot place holds"})
			return
		}

		// Check patron's current holds
		var currentHolds int64
		db.Model(&models.Hold{}).
			Where("patron_id = ? AND status IN (?, ?)", patronID, models.HoldStatusPending, models.HoldStatusAvailable).
			Count(&currentHolds)

		// Get library settings for max holds
		var maxHolds int = 5
		db.Model(&models.LibrarySetting{}).
			Where("tenant_id = ?", tenantID).
			Select("max_holds_per_patron").
			Scan(&maxHolds)

		if int(currentHolds) >= maxHolds {
			c.JSON(http.StatusForbidden, gin.H{"error": "Maximum holds reached", "max_holds": maxHolds})
			return
		}

		// Calculate queue position
		// Calculate queue position
		var queuePosition int64
		db.Model(&models.Hold{}).
			Where("library_item_id = ? AND status = ?", itemID, models.HoldStatusPending).
			Count(&queuePosition)
		queuePosition++

		// Create hold
		expiresAt := time.Now().AddDate(0, 6, 0) // 6 months expiry
		hold := models.Hold{
			TenantID:       tenantID,
			LibraryItemID:  itemID,
			PatronID:       patronID,
			RequestedAt:    time.Now(),
			ExpiresAt:      expiresAt,
			QueuePosition:  int(queuePosition),
			Status:         models.HoldStatusPending,
			PickupLocation: req.PickupLocation,
		}

		if schoolID != nil {
			hold.SchoolID = schoolID.(uuid.UUID)
		}

		if err := db.Create(&hold).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create hold"})
			return
		}

		// Update patron stats
		db.Model(&patron).
			Updates(map[string]interface{}{
				"current_holds":      gorm.Expr("current_holds + 1"),
				"total_holds_placed": gorm.Expr("total_holds_placed + 1"),
			})

		// Audit log
		createLibraryAuditLog(db, tenantID, userID, "place_hold", hold.ID,
			map[string]interface{}{"item_id": itemID, "patron_id": patronID, "queue_position": queuePosition})

		c.JSON(http.StatusCreated, gin.H{
			"hold":           hold,
			"queue_position": queuePosition,
			"message":        "Hold placed successfully",
		})
	}
}

// CancelHold cancels a hold request
func CancelHold(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantID := c.MustGet("tenant_id").(uuid.UUID)
		userID := c.MustGet("user_id").(uuid.UUID)
		holdID := c.Param("id")

		var hold models.Hold
		if err := db.Where("id = ? AND tenant_id = ? AND status IN (?, ?)",
			holdID, tenantID, models.HoldStatusPending, models.HoldStatusAvailable).
			First(&hold).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Hold not found or cannot be cancelled"})
			return
		}

		now := time.Now()
		hold.Status = models.HoldStatusCancelled
		hold.CancelledAt = &now
		hold.CancelledBy = &userID

		db.Save(&hold)

		// Update patron stats
		db.Model(&models.LibraryPatron{}).
			Where("id = ?", hold.PatronID).
			Update("current_holds", gorm.Expr("current_holds - 1"))

		// Reorder queue positions
		db.Exec(`
			UPDATE holds 
			SET queue_position = queue_position - 1 
			WHERE library_item_id = ? 
			AND status = ? 
			AND queue_position > ?
		`, hold.LibraryItemID, models.HoldStatusPending, hold.QueuePosition)

		// Audit log
		createLibraryAuditLog(db, tenantID, userID, "cancel_hold", hold.ID,
			map[string]interface{}{"patron_id": hold.PatronID})

		c.JSON(http.StatusOK, gin.H{"message": "Hold cancelled successfully"})
	}
}

// FulfillHold converts a hold to a loan
func FulfillHold(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantID := c.MustGet("tenant_id").(uuid.UUID)
		userID := c.MustGet("user_id").(uuid.UUID)
		holdID := c.Param("id")

		var hold models.Hold
		if err := db.Where("id = ? AND tenant_id = ? AND status = ?",
			holdID, tenantID, models.HoldStatusAvailable).
			Preload("Patron").First(&hold).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Hold not found or not available for fulfillment"})
			return
		}

		copyID := c.PostForm("book_copy_id")
		if copyID == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "book_copy_id is required"})
			return
		}

		copyUUID, _ := uuid.Parse(copyID)

		// Create loan
		loanDays := hold.Patron.LoanPeriodDays
		dueDate := time.Now().AddDate(0, 0, loanDays)

		loan := models.Loan{
			TenantID:        tenantID,
			LibraryItemID:   hold.LibraryItemID,
			BookCopyID:      copyUUID,
			PatronID:        hold.PatronID,
			CheckedOutAt:    time.Now(),
			CheckedOutBy:    userID,
			DueDate:         dueDate,
			LoanPeriodDays:  loanDays,
			Status:          models.LoanStatusActive,
			ConditionOut:    "good",
			MaxRenewals:     hold.Patron.RenewalsAllowed,
			FulfilledHoldID: &hold.ID,
		}

		if err := db.Create(&loan).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create loan"})
			return
		}

		// Update hold
		now := time.Now()
		hold.Status = models.HoldStatusFulfilled
		hold.FulfilledAt = &now
		hold.FulfilledBy = &userID
		hold.ResultingLoanID = &loan.ID
		db.Save(&hold)

		// Update copy
		db.Model(&models.BookCopy{}).
			Where("id = ?", copyUUID).
			Updates(map[string]interface{}{
				"status":           "checked_out",
				"current_loan_id":  loan.ID,
				"last_checked_out": now,
			})

		// Update item
		db.Model(&models.LibraryItem{}).
			Where("id = ?", hold.LibraryItemID).
			Update("available_copies", gorm.Expr("available_copies - 1"))

		// Update patron stats
		db.Model(&models.LibraryPatron{}).
			Where("id = ?", hold.PatronID).
			Updates(map[string]interface{}{
				"current_holds":     gorm.Expr("current_holds - 1"),
				"current_checkouts": gorm.Expr("current_checkouts + 1"),
			})

		// Audit log
		createLibraryAuditLog(db, tenantID, userID, "fulfill_hold", hold.ID,
			map[string]interface{}{"loan_id": loan.ID})

		c.JSON(http.StatusOK, gin.H{
			"loan":    loan,
			"message": "Hold fulfilled successfully",
		})
	}
}

// GetMyHolds returns holds for a patron
func GetMyHolds(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		patronID := c.Param("patron_id")

		var holds []models.Hold
		if err := tenantDB.Where("patron_id = ?", patronID).
			Preload("LibraryItem").
			Order("created_at DESC").
			Find(&holds).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch holds"})
			return
		}

		c.JSON(http.StatusOK, holds)
	}
}

// ============================================
// FINE PROCESSING HANDLERS
// ============================================

// GetFines returns fines with filtering
func GetFines(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)

		var fines []models.Fine
		query := tenantDB.Preload("Loan.LibraryItem").Preload("Patron")

		// Filter by patron
		if patronID := c.Query("patron_id"); patronID != "" {
			query = query.Where("patron_id = ?", patronID)
		}

		// Filter by status
		if status := c.Query("status"); status != "" {
			query = query.Where("status = ?", status)
		}

		// Filter outstanding (unpaid or partial)
		if c.Query("outstanding") == "true" {
			query = query.Where("status IN (?, ?)", models.FineStatusUnpaid, models.FineStatusPartial)
		}

		if err := query.Order("created_at DESC").Find(&fines).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch fines"})
			return
		}

		c.JSON(http.StatusOK, fines)
	}
}

// PayFine processes fine payment
func PayFine(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantID := c.MustGet("tenant_id").(uuid.UUID)
		userID := c.MustGet("user_id").(uuid.UUID)
		fineID := c.Param("id")

		var req FinePaymentRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		var fine models.Fine
		if err := db.Where("id = ? AND tenant_id = ?", fineID, tenantID).
			Preload("Patron").First(&fine).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Fine not found"})
			return
		}

		if fine.Status == models.FineStatusPaid {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Fine is already paid"})
			return
		}

		// Calculate new amounts
		newAmountPaid := fine.AmountPaid + req.Amount
		newBalanceDue := fine.Amount - newAmountPaid

		if newBalanceDue < 0 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Payment exceeds fine amount"})
			return
		}

		// Update fine
		fine.AmountPaid = newAmountPaid
		fine.BalanceDue = newBalanceDue

		if newBalanceDue == 0 {
			fine.Status = models.FineStatusPaid
		} else {
			fine.Status = models.FineStatusPartial
		}

		// Add payment record
		paymentRecord := map[string]interface{}{
			"amount":      req.Amount,
			"method":      req.PaymentMethod,
			"paid_at":     time.Now(),
			"received_by": userID,
		}

		db.Model(&fine).Update("payments", gorm.Expr("COALESCE(payments, '[]'::jsonb) || ?::jsonb", paymentRecord))
		db.Save(&fine)

		// Update patron outstanding fines
		db.Model(&models.LibraryPatron{}).
			Where("id = ?", fine.PatronID).
			Update("outstanding_fines", gorm.Expr("outstanding_fines - ?", req.Amount))

		// Audit log
		createLibraryAuditLog(db, tenantID, userID, "pay_fine", fine.ID,
			map[string]interface{}{"amount_paid": req.Amount, "payment_method": req.PaymentMethod})

		c.JSON(http.StatusOK, gin.H{
			"fine":        fine,
			"amount_paid": req.Amount,
			"balance_due": newBalanceDue,
			"message":     "Payment processed successfully",
		})
	}
}

// WaiveFine waives a fine
func WaiveFine(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantID := c.MustGet("tenant_id").(uuid.UUID)
		userID := c.MustGet("user_id").(uuid.UUID)
		fineID := c.Param("id")

		var req struct {
			Reason string `json:"reason" binding:"required"`
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		var fine models.Fine
		if err := db.Where("id = ? AND tenant_id = ?", fineID, tenantID).
			Preload("Patron").First(&fine).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Fine not found"})
			return
		}

		now := time.Now()
		fine.Status = models.FineStatusWaived
		fine.AmountWaived = fine.BalanceDue
		fine.BalanceDue = 0
		fine.WaivedAt = &now
		fine.WaivedBy = &userID
		fine.WaiveReason = &req.Reason

		db.Save(&fine)

		// Update patron outstanding fines
		db.Model(&models.LibraryPatron{}).
			Where("id = ?", fine.PatronID).
			Update("outstanding_fines", gorm.Expr("outstanding_fines - ?", fine.AmountWaived))

		// Audit log
		createLibraryAuditLog(db, tenantID, userID, "waive_fine", fine.ID,
			map[string]interface{}{"amount_waived": fine.AmountWaived, "reason": req.Reason})

		c.JSON(http.StatusOK, gin.H{
			"fine":          fine,
			"amount_waived": fine.AmountWaived,
			"message":       "Fine waived successfully",
		})
	}
}

// ============================================
// OVERDUE REPORTS HANDLERS
// ============================================

// GetOverdueReport returns overdue items report
func GetOverdueReport(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)

		var loans []models.Loan
		query := tenantDB.Where("status = ? AND due_date < ?", models.LoanStatusActive, time.Now()).
			Preload("LibraryItem").
			Preload("Patron").
			Preload("BookCopy")

		// Filter by days overdue
		if daysStr := c.Query("days_overdue"); daysStr != "" {
			days, _ := strconv.Atoi(daysStr)
			cutoffDate := time.Now().AddDate(0, 0, -days)
			query = query.Where("due_date < ?", cutoffDate)
		}

		// Filter by patron
		if patronID := c.Query("patron_id"); patronID != "" {
			query = query.Where("patron_id = ?", patronID)
		}

		if err := query.Order("due_date ASC").Find(&loans).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch overdue report"})
			return
		}

		// Calculate days overdue for each loan
		now := time.Now()
		type OverdueItem struct {
			models.Loan
			DaysOverdue int     `json:"days_overdue"`
			FineAmount  float64 `json:"estimated_fine_amount"`
		}

		var overdueItems []OverdueItem
		for _, loan := range loans {
			daysOverdue := int(now.Sub(loan.DueDate).Hours() / 24)
			fineAmount := float64(daysOverdue) * 0.25
			if fineAmount > 10.00 {
				fineAmount = 10.00 // Max fine cap
			}

			overdueItems = append(overdueItems, OverdueItem{
				Loan:        loan,
				DaysOverdue: daysOverdue,
				FineAmount:  fineAmount,
			})
		}

		c.JSON(http.StatusOK, gin.H{
			"overdue_items": overdueItems,
			"total_count":   len(overdueItems),
			"report_date":   now,
		})
	}
}

// SendOverdueNotices sends notifications for overdue items
func SendOverdueNotices(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantID := c.MustGet("tenant_id").(uuid.UUID)
		userID := c.MustGet("user_id").(uuid.UUID)

		var req struct {
			DaysOverdue int `json:"days_overdue"` // Send for items overdue by X days
		}
		c.ShouldBindJSON(&req)

		cutoffDate := time.Now()
		if req.DaysOverdue > 0 {
			cutoffDate = cutoffDate.AddDate(0, 0, -req.DaysOverdue)
		}

		// Find overdue loans that haven't been notified recently
		var loans []models.Loan
		db.Where("tenant_id = ? AND status = ? AND due_date < ? AND (overdue_notice_sent_at IS NULL OR overdue_notice_sent_at < ?)",
			tenantID, models.LoanStatusActive, cutoffDate, time.Now().AddDate(0, 0, -1)).
			Preload("Patron").
			Preload("LibraryItem").
			Find(&loans)

		// Update notice count for each
		for _, loan := range loans {
			loan.OverdueNoticeSentAt = &[]time.Time{time.Now()}[0]
			loan.OverdueNoticeCount++
			db.Save(&loan)

			// TODO: Send actual notification via RabbitMQ/email/SMS
		}

		// Audit log
		createLibraryAuditLog(db, tenantID, userID, "send_overdue_notices", uuid.Nil,
			map[string]interface{}{"notices_sent": len(loans), "days_overdue": req.DaysOverdue})

		c.JSON(http.StatusOK, gin.H{
			"message":      "Overdue notices sent",
			"notices_sent": len(loans),
		})
	}
}

// ============================================
// PATRON HANDLERS
// ============================================

// GetPatronLoans returns loans for a patron
func GetPatronLoans(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		patronID := c.Param("patron_id")

		status := c.DefaultQuery("status", "active")

		var loans []models.Loan
		query := tenantDB.Where("patron_id = ?", patronID).
			Preload("LibraryItem").
			Preload("BookCopy")

		if status != "all" {
			query = query.Where("status = ?", status)
		}

		if err := query.Order("checked_out_at DESC").Find(&loans).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch loans"})
			return
		}

		c.JSON(http.StatusOK, loans)
	}
}

// CreatePatron creates a new library patron
func CreatePatron(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantID := c.MustGet("tenant_id").(uuid.UUID)
		schoolID, _ := c.Get("school_id")
		userID := c.MustGet("user_id").(uuid.UUID)

		var patron models.LibraryPatron
		if err := c.ShouldBindJSON(&patron); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		patron.TenantID = tenantID
		if schoolID != nil {
			patron.SchoolID = schoolID.(uuid.UUID)
		}
		patron.PatronNumber = fmt.Sprintf("PAT-%d-%06d", time.Now().Year(), userID.NodeID())
		patron.RegistrationDate = time.Now()
		patron.IsActive = true

		if err := db.Create(&patron).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create patron"})
			return
		}

		// Audit log
		createLibraryAuditLog(db, tenantID, userID, "create_patron", patron.ID,
			map[string]interface{}{"patron_number": patron.PatronNumber, "name": patron.FirstName + " " + patron.LastName})

		c.JSON(http.StatusCreated, patron)
	}
}

// ============================================
// UTILITY FUNCTIONS
// ============================================

func createLibraryAuditLog(db *gorm.DB, tenantID, userID uuid.UUID, action string, entityID uuid.UUID, details map[string]interface{}) {
	auditLog := models.AuditLog{
		TenantID:   tenantID,
		UserID:     &userID,
		Action:     action,
		Resource:   "library",
		ResourceID: &entityID,
		NewValues:  details,
	}
	db.Create(&auditLog)
}

// SetupLibraryRoutes registers all library module routes
func SetupLibraryRoutes(router *gin.RouterGroup, db *gorm.DB) {
	// Catalog
	catalog := router.Group("/library/catalog")
	{
		catalog.GET("", SearchCatalog(db))
		catalog.POST("", middleware.RequireRole("admin", "institute_owner", "librarian"), CreateLibraryItem(db))
		catalog.GET("/:id", GetLibraryItem(db))
		catalog.GET("/barcode/:barcode", GetBookCopyByBarcode(db))
	}

	// Circulation
	circulation := router.Group("/library/circulation")
	{
		circulation.POST("/checkout", middleware.RequireRole("admin", "librarian"), CheckoutItem(db))
		circulation.POST("/checkin", middleware.RequireRole("admin", "librarian"), CheckinItem(db))
		circulation.POST("/loans/:id/renew", RenewLoan(db))
	}

	// Holds
	holds := router.Group("/library/holds")
	{
		holds.POST("", PlaceHold(db))
		holds.DELETE("/:id", CancelHold(db))
		holds.POST("/:id/fulfill", middleware.RequireRole("admin", "librarian"), FulfillHold(db))
		holds.GET("/patron/:patron_id", GetMyHolds(db))
	}

	// Fines
	fines := router.Group("/library/fines")
	{
		fines.GET("", middleware.RequireRole("admin", "librarian", "institute_owner"), GetFines(db))
		fines.POST("/:id/pay", PayFine(db))
		fines.POST("/:id/waive", middleware.RequireRole("admin", "institute_owner"), WaiveFine(db))
	}

	// Reports
	reports := router.Group("/library/reports")
	{
		reports.GET("/overdue", middleware.RequireRole("admin", "librarian", "institute_owner"), GetOverdueReport(db))
		reports.POST("/overdue/send-notices", middleware.RequireRole("admin", "librarian"), SendOverdueNotices(db))
	}

	// Patrons
	patrons := router.Group("/library/patrons")
	{
		patrons.POST("", CreatePatron(db))
		patrons.GET("/:patron_id/loans", GetPatronLoans(db))
		patrons.GET("/:patron_id/holds", GetMyHolds(db))
	}
}
