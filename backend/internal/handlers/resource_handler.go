package handlers

import (
	"fmt"
	"net/http"
	"strconv"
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

type CreateResourceRequest struct {
	ResourceCode     string              `json:"resource_code" binding:"required,max=50"`
	ResourceType     models.ResourceType `json:"resource_type" binding:"required"`
	Name             string              `json:"name" binding:"required,max=255"`
	Description      *string             `json:"description,omitempty"`
	Building         *string             `json:"building,omitempty"`
	Floor            *string             `json:"floor,omitempty"`
	RoomNumber       *string             `json:"room_number,omitempty"`
	Capacity         *int                `json:"capacity,omitempty"`
	Features         []string            `json:"features,omitempty"`
	RequiresApproval bool                `json:"requires_approval,omitempty"`
	IsPaidResource   bool                `json:"is_paid_resource,omitempty"`
	HourlyRate       float64             `json:"hourly_rate,omitempty"`
}

type CreateBookingRequest struct {
	ResourceID        string    `json:"resource_id" binding:"required,uuid"`
	StartTime         time.Time `json:"start_time" binding:"required"`
	EndTime           time.Time `json:"end_time" binding:"required"`
	Purpose           string    `json:"purpose" binding:"required"`
	Attendees         *int      `json:"attendees,omitempty"`
	SetupRequirements *string   `json:"setup_requirements,omitempty"`
	AVRequirements    *string   `json:"av_requirements,omitempty"`
	CateringRequired  bool      `json:"catering_required,omitempty"`
	CateringDetails   *string   `json:"catering_details,omitempty"`
}

type BookingApprovalRequest struct {
	Action string  `json:"action" binding:"required,oneof=approve deny"`
	Notes  *string `json:"notes,omitempty"`
}

// ============================================
// RESOURCE MANAGEMENT HANDLERS
// ============================================

// CreateResource creates a new bookable resource
func CreateResource(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantID := c.MustGet("tenant_id").(uuid.UUID)
		schoolID, _ := c.Get("school_id")
		userID := c.MustGet("user_id").(uuid.UUID)

		var req CreateResourceRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		resource := models.BookableResource{
			TenantID:              tenantID,
			ResourceCode:          req.ResourceCode,
			ResourceType:          req.ResourceType,
			Name:                  req.Name,
			Description:           req.Description,
			Building:              req.Building,
			Floor:                 req.Floor,
			RoomNumber:            req.RoomNumber,
			Capacity:              req.Capacity,
			Features:              req.Features,
			RequiresApproval:      req.RequiresApproval,
			IsPaidResource:        req.IsPaidResource,
			HourlyRate:            req.HourlyRate,
			IsActive:              true,
			IsAvailableForBooking: true,
		}

		if schoolID != nil {
			resource.SchoolID = schoolID.(uuid.UUID)
		}

		// Check for duplicate resource code
		var existing models.BookableResource
		if err := db.Where("tenant_id = ? AND resource_code = ?", tenantID, req.ResourceCode).First(&existing).Error; err == nil {
			c.JSON(http.StatusConflict, gin.H{"error": "Resource code already exists"})
			return
		}

		if err := db.Create(&resource).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create resource"})
			return
		}

		// Audit log
		createResourceAuditLog(db, tenantID, userID, "create_resource", resource.ID,
			map[string]interface{}{"code": req.ResourceCode, "name": req.Name, "type": req.ResourceType})

		c.JSON(http.StatusCreated, resource)
	}
}

// GetResources returns resources with filtering
func GetResources(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)

		var resources []models.BookableResource
		query := tenantDB.Where("deleted_at IS NULL")

		// Filter by type
		if resType := c.Query("type"); resType != "" {
			query = query.Where("resource_type = ?", resType)
		}

		// Filter by availability
		if available := c.Query("available"); available == "true" {
			query = query.Where("is_available_for_booking = ? AND is_active = ?", true, true)
		}

		// Filter by capacity
		if minCapacity := c.Query("min_capacity"); minCapacity != "" {
			if cap, err := strconv.Atoi(minCapacity); err == nil {
				query = query.Where("capacity >= ?", cap)
			}
		}

		// Filter by feature
		if feature := c.Query("feature"); feature != "" {
			query = query.Where("? = ANY(features)", feature)
		}

		// Filter by building
		if building := c.Query("building"); building != "" {
			query = query.Where("building = ?", building)
		}

		// Search by name
		if search := c.Query("search"); search != "" {
			query = query.Where("name ILIKE ?", "%"+search+"%")
		}

		if err := query.Order("name").Find(&resources).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch resources"})
			return
		}

		c.JSON(http.StatusOK, resources)
	}
}

// GetResource returns a single resource with schedules
func GetResource(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		resourceID := c.Param("id")

		var resource models.BookableResource
		if err := tenantDB.Preload("Schedules").
			Where("id = ? AND deleted_at IS NULL", resourceID).
			First(&resource).Error; err != nil {
			if err == gorm.ErrRecordNotFound {
				c.JSON(http.StatusNotFound, gin.H{"error": "Resource not found"})
				return
			}
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch resource"})
			return
		}

		c.JSON(http.StatusOK, resource)
	}
}

// UpdateResource updates a resource
func UpdateResource(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		userID := c.MustGet("user_id").(uuid.UUID)
		resourceID := c.Param("id")

		var resource models.BookableResource
		if err := tenantDB.Where("id = ? AND deleted_at IS NULL", resourceID).First(&resource).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Resource not found"})
			return
		}

		if err := c.ShouldBindJSON(&resource); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		if err := db.Save(&resource).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update resource"})
			return
		}

		// Audit log
		createResourceAuditLog(db, resource.TenantID, userID, "update_resource", resource.ID, nil)

		c.JSON(http.StatusOK, resource)
	}
}

// ============================================
// AVAILABILITY HANDLERS
// ============================================

// GetResourceAvailability returns availability for a resource
func GetResourceAvailability(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		resourceID := c.Param("id")

		// Parse date range
		startDate, err := time.Parse("2006-01-02", c.Query("start_date"))
		if err != nil {
			startDate = time.Now()
		}

		endDate, err := time.Parse("2006-01-02", c.Query("end_date"))
		if err != nil {
			endDate = startDate.AddDate(0, 0, 7) // Default to 7 days
		}

		// Get the resource
		var resource models.BookableResource
		if err := tenantDB.Where("id = ? AND deleted_at IS NULL", resourceID).First(&resource).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Resource not found"})
			return
		}

		// Get existing bookings in date range
		var bookings []models.ResourceBooking
		tenantDB.Where(`resource_id = ? AND status IN (?, ?, ?) AND 
			((start_time BETWEEN ? AND ?) OR (end_time BETWEEN ? AND ?) OR (start_time <= ? AND end_time >= ?))`,
			resourceID, models.BookingStatusConfirmed, models.BookingStatusApproved, models.BookingStatusInProgress,
			startDate, endDate, startDate, endDate, startDate, endDate).
			Find(&bookings)

		// Get maintenance schedules
		var maintenance []models.ResourceMaintenance
		tenantDB.Where(`resource_id = ? AND status IN (?, ?) AND 
			((scheduled_start BETWEEN ? AND ?) OR (scheduled_end BETWEEN ? AND ?) OR (scheduled_start <= ? AND scheduled_end >= ?))`,
			resourceID, models.MaintenanceStatusScheduled, models.MaintenanceStatusInProgress,
			startDate, endDate, startDate, endDate, startDate, endDate).
			Find(&maintenance)

		// Build availability slots
		type TimeSlot struct {
			StartTime time.Time  `json:"start_time"`
			EndTime   time.Time  `json:"end_time"`
			Status    string     `json:"status"` // available, booked, maintenance
			BookingID *uuid.UUID `json:"booking_id,omitempty"`
		}

		var slots []TimeSlot

		// Simple implementation: return booked slots
		for _, booking := range bookings {
			slots = append(slots, TimeSlot{
				StartTime: booking.StartTime,
				EndTime:   booking.EndTime,
				Status:    "booked",
				BookingID: &booking.ID,
			})
		}

		for _, m := range maintenance {
			slots = append(slots, TimeSlot{
				StartTime: m.ScheduledStart,
				EndTime:   m.ScheduledEnd,
				Status:    "maintenance",
			})
		}

		c.JSON(http.StatusOK, gin.H{
			"resource":     resource,
			"start_date":   startDate,
			"end_date":     endDate,
			"booked_slots": slots,
		})
	}
}

// CheckResourceConflict checks if a booking conflicts with existing ones
func CheckResourceConflict(db *gorm.DB, resourceID uuid.UUID, startTime, endTime time.Time, excludeBookingID *uuid.UUID) (bool, string) {
	var conflicts int64

	query := db.Model(&models.ResourceBooking{}).
		Where(`resource_id = ? AND status IN (?, ?, ?) AND 
			((start_time < ? AND end_time > ?) OR (start_time >= ? AND start_time < ?))`,
			resourceID, models.BookingStatusConfirmed, models.BookingStatusApproved, models.BookingStatusInProgress,
			endTime, startTime, startTime, endTime)

	if excludeBookingID != nil {
		query = query.Where("id != ?", *excludeBookingID)
	}

	query.Count(&conflicts)

	if conflicts > 0 {
		return true, "Time slot conflicts with existing booking"
	}

	// Check maintenance
	var maintConflicts int64
	db.Model(&models.ResourceMaintenance{}).
		Where(`resource_id = ? AND status IN (?, ?) AND affects_bookings = ? AND 
			((scheduled_start < ? AND scheduled_end > ?) OR (scheduled_start >= ? AND scheduled_start < ?))`,
			resourceID, models.MaintenanceStatusScheduled, models.MaintenanceStatusInProgress, true,
			endTime, startTime, startTime, endTime).
		Count(&maintConflicts)

	if maintConflicts > 0 {
		return true, "Time slot conflicts with scheduled maintenance"
	}

	return false, ""
}

// ============================================
// BOOKING HANDLERS
// ============================================

// CreateBooking creates a new resource booking
func CreateBooking(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantID := c.MustGet("tenant_id").(uuid.UUID)
		schoolID, _ := c.Get("school_id")
		userID := c.MustGet("user_id").(uuid.UUID)
		userRole := c.MustGet("role").(string)

		var req CreateBookingRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		resourceID, _ := uuid.Parse(req.ResourceID)

		// Get resource details
		var resource models.BookableResource
		if err := db.Where("id = ? AND tenant_id = ? AND is_active = ?",
			resourceID, tenantID, true).First(&resource).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Resource not found or inactive"})
			return
		}

		// Check availability
		if !resource.IsAvailableForBooking {
			c.JSON(http.StatusForbidden, gin.H{"error": "Resource is not available for booking"})
			return
		}

		// Validate booking time
		if req.StartTime.Before(time.Now()) {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Cannot book in the past"})
			return
		}

		if req.EndTime.Before(req.StartTime) {
			c.JSON(http.StatusBadRequest, gin.H{"error": "End time must be after start time"})
			return
		}

		duration := req.EndTime.Sub(req.StartTime)
		durationMinutes := int(duration.Minutes())

		// Check min/max duration
		if durationMinutes < resource.MinBookingDurationMinutes {
			c.JSON(http.StatusBadRequest, gin.H{
				"error": fmt.Sprintf("Minimum booking duration is %d minutes", resource.MinBookingDurationMinutes),
			})
			return
		}

		if resource.MaxBookingDurationHours > 0 && duration > time.Duration(resource.MaxBookingDurationHours)*time.Hour {
			c.JSON(http.StatusBadRequest, gin.H{
				"error": fmt.Sprintf("Maximum booking duration is %d hours", resource.MaxBookingDurationHours),
			})
			return
		}

		// Check advance booking
		advanceBooking := req.StartTime.Sub(time.Now())
		if advanceBooking.Hours() < float64(resource.MinAdvanceBookingHours) {
			c.JSON(http.StatusBadRequest, gin.H{
				"error": fmt.Sprintf("Must book at least %d hours in advance", resource.MinAdvanceBookingHours),
			})
			return
		}

		if resource.MaxAdvanceBookingDays > 0 && advanceBooking.Hours() > float64(resource.MaxAdvanceBookingDays*24) {
			c.JSON(http.StatusBadRequest, gin.H{
				"error": fmt.Sprintf("Can only book up to %d days in advance", resource.MaxAdvanceBookingDays),
			})
			return
		}

		// Check for conflicts
		hasConflict, conflictMsg := CheckResourceConflict(db, resourceID, req.StartTime, req.EndTime, nil)
		if hasConflict {
			c.JSON(http.StatusConflict, gin.H{"error": conflictMsg})
			return
		}

		// Calculate cost
		var totalAmount float64
		isBillable := false
		if resource.IsPaidResource && resource.HourlyRate > 0 {
			isBillable = true
			hours := duration.Hours()
			totalAmount = hours * resource.HourlyRate
			if resource.CleaningFee > 0 {
				totalAmount += resource.CleaningFee
			}
		}

		// Determine status
		status := models.BookingStatusConfirmed
		if resource.RequiresApproval {
			// Check if user can auto-approve
			canAutoApprove := false
			for _, role := range resource.ApprovalRoles {
				if role == userRole {
					canAutoApprove = true
					break
				}
			}
			if !canAutoApprove {
				status = models.BookingStatusPending
			}
		}

		booking := models.ResourceBooking{
			TenantID:          tenantID,
			ResourceID:        resourceID,
			BookedBy:          userID,
			BookerType:        userRole,
			BookingType:       models.BookingTypeOneTime,
			Purpose:           req.Purpose,
			Attendees:         req.Attendees,
			StartTime:         req.StartTime,
			EndTime:           req.EndTime,
			DurationMinutes:   durationMinutes,
			Status:            status,
			IsBillable:        isBillable,
			TotalAmount:       totalAmount,
			SetupRequirements: req.SetupRequirements,
			AVRequirements:    req.AVRequirements,
			CateringRequired:  req.CateringRequired,
			CateringDetails:   req.CateringDetails,
			HasConflicts:      false,
		}

		if schoolID != nil {
			booking.SchoolID = schoolID.(uuid.UUID)
		}

		if status == models.BookingStatusConfirmed {
			booking.ApprovedBy = &userID
			now := time.Now()
			booking.ApprovedAt = &now
		}

		if err := db.Create(&booking).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create booking"})
			return
		}

		// Update resource stats
		db.Model(&resource).Updates(map[string]interface{}{
			"total_bookings":      gorm.Expr("total_bookings + 1"),
			"total_booking_hours": gorm.Expr("total_booking_hours + ?", duration.Hours()),
			"last_booked_at":      time.Now(),
		})

		// Audit log
		createResourceAuditLog(db, tenantID, userID, "create_booking", booking.ID,
			map[string]interface{}{
				"resource_id": resourceID,
				"start_time":  req.StartTime,
				"end_time":    req.EndTime,
				"status":      status,
			})

		message := "Booking created successfully"
		if status == models.BookingStatusPending {
			message = "Booking created and pending approval"
		}

		c.JSON(http.StatusCreated, gin.H{
			"booking": booking,
			"message": message,
		})
	}
}

// GetBookings returns bookings with filtering
func GetBookings(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)

		var bookings []models.ResourceBooking
		query := tenantDB.Preload("Resource").Preload("Booker")

		// Filter by resource
		if resourceID := c.Query("resource_id"); resourceID != "" {
			query = query.Where("resource_id = ?", resourceID)
		}

		// Filter by status
		if status := c.Query("status"); status != "" {
			query = query.Where("status = ?", status)
		}

		// Filter by booker
		if bookerID := c.Query("booked_by"); bookerID != "" {
			query = query.Where("booked_by = ?", bookerID)
		}

		// Date range
		if from := c.Query("from"); from != "" {
			query = query.Where("start_time >= ?", from)
		}
		if to := c.Query("to"); to != "" {
			query = query.Where("end_time <= ?", to)
		}

		// My bookings
		if c.Query("mine") == "true" {
			userID, _ := c.Get("user_id")
			query = query.Where("booked_by = ?", userID)
		}

		// Pending approval
		if c.Query("pending_approval") == "true" {
			query = query.Where("status = ?", models.BookingStatusPending)
		}

		if err := query.Order("start_time DESC").Find(&bookings).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch bookings"})
			return
		}

		c.JSON(http.StatusOK, bookings)
	}
}

// GetBooking returns a single booking
func GetBooking(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		bookingID := c.Param("id")

		var booking models.ResourceBooking
		if err := tenantDB.Preload("Resource").Preload("Booker").Preload("Approver").
			Where("id = ?", bookingID).First(&booking).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Booking not found"})
			return
		}

		c.JSON(http.StatusOK, booking)
	}
}

// UpdateBooking updates a booking
func UpdateBooking(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		userID := c.MustGet("user_id").(uuid.UUID)
		bookingID := c.Param("id")

		var booking models.ResourceBooking
		if err := tenantDB.Where("id = ?", bookingID).First(&booking).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Booking not found"})
			return
		}

		// Check ownership or admin
		role, _ := c.Get("role")
		if booking.BookedBy != userID && role != string(models.RoleAdmin) && role != string(models.RoleInstituteOwner) {
			c.JSON(http.StatusForbidden, gin.H{"error": "Cannot update this booking"})
			return
		}

		var req CreateBookingRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		resourceID, _ := uuid.Parse(req.ResourceID)

		// Check for conflicts (excluding this booking)
		hasConflict, conflictMsg := CheckResourceConflict(db, resourceID, req.StartTime, req.EndTime, &booking.ID)
		if hasConflict {
			c.JSON(http.StatusConflict, gin.H{"error": conflictMsg})
			return
		}

		// Update fields
		booking.StartTime = req.StartTime
		booking.EndTime = req.EndTime
		booking.DurationMinutes = int(req.EndTime.Sub(req.StartTime).Minutes())
		booking.Purpose = req.Purpose
		booking.Attendees = req.Attendees
		booking.SetupRequirements = req.SetupRequirements
		booking.AVRequirements = req.AVRequirements

		if err := db.Save(&booking).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update booking"})
			return
		}

		// Audit log
		createResourceAuditLog(db, booking.TenantID, userID, "update_booking", booking.ID, nil)

		c.JSON(http.StatusOK, booking)
	}
}

// CancelBooking cancels a booking
func CancelBooking(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		userID := c.MustGet("user_id").(uuid.UUID)
		bookingID := c.Param("id")

		var booking models.ResourceBooking
		if err := tenantDB.Where("id = ?", bookingID).First(&booking).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Booking not found"})
			return
		}

		// Check ownership or admin
		role, _ := c.Get("role")
		if booking.BookedBy != userID && role != string(models.RoleAdmin) && role != string(models.RoleInstituteOwner) {
			c.JSON(http.StatusForbidden, gin.H{"error": "Cannot cancel this booking"})
			return
		}

		// Check if already cancelled or completed
		if booking.Status == models.BookingStatusCancelled || booking.Status == models.BookingStatusCompleted {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Booking is already " + string(booking.Status)})
			return
		}

		var req struct {
			Reason string `json:"reason,omitempty"`
		}
		c.ShouldBindJSON(&req)

		now := time.Now()
		booking.Status = models.BookingStatusCancelled
		booking.CancelledBy = &userID
		booking.CancelledAt = &now
		if req.Reason != "" {
			booking.CancellationReason = &req.Reason
		}

		db.Save(&booking)

		// Audit log
		createResourceAuditLog(db, booking.TenantID, userID, "cancel_booking", booking.ID,
			map[string]interface{}{"reason": req.Reason})

		c.JSON(http.StatusOK, gin.H{"message": "Booking cancelled successfully"})
	}
}

// ============================================
// BOOKING APPROVAL WORKFLOW
// ============================================

// ProcessBookingApproval approves or denies a booking
func ProcessBookingApproval(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		userID := c.MustGet("user_id").(uuid.UUID)
		bookingID := c.Param("id")

		var req BookingApprovalRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		var booking models.ResourceBooking
		if err := tenantDB.Preload("Resource").Where("id = ? AND status = ?", bookingID, models.BookingStatusPending).First(&booking).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Pending booking not found"})
			return
		}

		now := time.Now()
		booking.ApprovedBy = &userID
		booking.ApprovedAt = &now
		if req.Notes != nil {
			booking.ApprovalNotes = req.Notes
		}

		if req.Action == "approve" {
			booking.Status = models.BookingStatusApproved
		} else {
			booking.Status = models.BookingStatusDenied
		}

		db.Save(&booking)

		// Audit log
		createResourceAuditLog(db, booking.TenantID, userID, "booking_"+req.Action, booking.ID,
			map[string]interface{}{"notes": req.Notes})

		message := "Booking approved"
		if req.Action == "deny" {
			message = "Booking denied"
		}

		c.JSON(http.StatusOK, gin.H{
			"booking": booking,
			"message": message,
		})
	}
}

// GetPendingApprovals returns bookings pending approval
func GetPendingApprovals(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)

		var bookings []models.ResourceBooking
		if err := tenantDB.Preload("Resource").Preload("Booker").
			Where("status = ?", models.BookingStatusPending).
			Order("submitted_at ASC").
			Find(&bookings).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch pending bookings"})
			return
		}

		c.JSON(http.StatusOK, bookings)
	}
}

// ============================================
// CHECK-IN/CHECK-OUT HANDLERS
// ============================================

// CheckInBooking marks a booking as checked in
func CheckInBooking(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		userID := c.MustGet("user_id").(uuid.UUID)
		bookingID := c.Param("id")

		var booking models.ResourceBooking
		if err := tenantDB.Where("id = ? AND status = ?", bookingID, models.BookingStatusApproved).First(&booking).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Approved booking not found"})
			return
		}

		now := time.Now()
		booking.Status = models.BookingStatusInProgress
		booking.CheckedInAt = &now
		booking.CheckedInBy = &userID

		db.Save(&booking)

		// Audit log
		createResourceAuditLog(db, booking.TenantID, userID, "booking_checkin", booking.ID, nil)

		c.JSON(http.StatusOK, gin.H{
			"booking": booking,
			"message": "Booking checked in successfully",
		})
	}
}

// CheckOutBooking marks a booking as completed
func CheckOutBooking(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		userID := c.MustGet("user_id").(uuid.UUID)
		bookingID := c.Param("id")

		var booking models.ResourceBooking
		if err := tenantDB.Where("id = ? AND status = ?", bookingID, models.BookingStatusInProgress).First(&booking).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "In-progress booking not found"})
			return
		}

		now := time.Now()
		booking.Status = models.BookingStatusCompleted
		booking.CheckedOutAt = &now
		booking.CheckedOutBy = &userID

		db.Save(&booking)

		// Audit log
		createResourceAuditLog(db, booking.TenantID, userID, "booking_checkout", booking.ID, nil)

		c.JSON(http.StatusOK, gin.H{
			"booking": booking,
			"message": "Booking completed successfully",
		})
	}
}

// ============================================
// BILLING HANDLERS
// ============================================

// GenerateBookingInvoice generates an invoice for a paid booking
func GenerateBookingInvoice(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		userID := c.MustGet("user_id").(uuid.UUID)
		bookingID := c.Param("id")

		var booking models.ResourceBooking
		if err := tenantDB.Preload("Resource").Where("id = ?", bookingID).First(&booking).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Booking not found"})
			return
		}

		if !booking.IsBillable || booking.TotalAmount == 0 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Booking is not billable"})
			return
		}

		// TODO: Integrate with finance module to create actual invoice
		// For now, just update the booking record

		booking.BillingStatus = "invoiced"
		db.Save(&booking)

		// Audit log
		createResourceAuditLog(db, booking.TenantID, userID, "generate_booking_invoice", booking.ID,
			map[string]interface{}{"amount": booking.TotalAmount})

		c.JSON(http.StatusOK, gin.H{
			"booking": booking,
			"message": "Invoice generated (placeholder - integrate with finance module)",
		})
	}
}

// GetBookingBillingSummary returns billing summary for bookings
func GetBookingBillingSummary(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)

		var summary struct {
			TotalBookings   int64   `json:"total_bookings"`
			TotalRevenue    float64 `json:"total_revenue"`
			PendingInvoices int64   `json:"pending_invoices"`
			PendingAmount   float64 `json:"pending_amount"`
		}

		// Get date range
		startDate := c.DefaultQuery("start_date", time.Now().AddDate(0, -1, 0).Format("2006-01-02"))
		endDate := c.DefaultQuery("end_date", time.Now().Format("2006-01-02"))

		tenantDB.Model(&models.ResourceBooking{}).
			Where("is_billable = ? AND start_time BETWEEN ? AND ?", true, startDate, endDate).
			Select("COUNT(*), COALESCE(SUM(total_amount), 0)").
			Row().
			Scan(&summary.TotalBookings, &summary.TotalRevenue)

		tenantDB.Model(&models.ResourceBooking{}).
			Where("is_billable = ? AND billing_status = ?", true, "pending").
			Select("COUNT(*), COALESCE(SUM(total_amount), 0)").
			Row().
			Scan(&summary.PendingInvoices, &summary.PendingAmount)

		c.JSON(http.StatusOK, summary)
	}
}

// ============================================
// MAINTENANCE HANDLERS
// ============================================

// CreateMaintenanceSchedule schedules maintenance for a resource
func CreateMaintenanceSchedule(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantID := c.MustGet("tenant_id").(uuid.UUID)
		schoolID, _ := c.Get("school_id")
		userID := c.MustGet("user_id").(uuid.UUID)

		var req struct {
			ResourceID      string    `json:"resource_id" binding:"required,uuid"`
			MaintenanceType string    `json:"maintenance_type" binding:"required"`
			Title           string    `json:"title" binding:"required"`
			Description     string    `json:"description"`
			ScheduledStart  time.Time `json:"scheduled_start" binding:"required"`
			ScheduledEnd    time.Time `json:"scheduled_end" binding:"required"`
			AffectsBookings bool      `json:"affects_bookings"`
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		resourceID, _ := uuid.Parse(req.ResourceID)

		// Check for booking conflicts
		if req.AffectsBookings {
			var conflictCount int64
			db.Model(&models.ResourceBooking{}).
				Where(`resource_id = ? AND status IN (?, ?) AND 
					((start_time < ? AND end_time > ?) OR (start_time >= ? AND start_time < ?))`,
					resourceID, models.BookingStatusConfirmed, models.BookingStatusApproved,
					req.ScheduledEnd, req.ScheduledStart, req.ScheduledStart, req.ScheduledEnd).
				Count(&conflictCount)

			if conflictCount > 0 {
				c.JSON(http.StatusConflict, gin.H{
					"error":            "Maintenance conflicts with existing bookings",
					"conflicts":        conflictCount,
					"affects_bookings": true,
				})
				return
			}
		}

		maintenance := models.ResourceMaintenance{
			TenantID:        tenantID,
			ResourceID:      resourceID,
			MaintenanceType: req.MaintenanceType,
			Title:           req.Title,
			Description:     req.Description,
			Status:          models.MaintenanceStatusScheduled,
			ScheduledStart:  req.ScheduledStart,
			ScheduledEnd:    req.ScheduledEnd,
			AffectsBookings: req.AffectsBookings,
		}

		if schoolID != nil {
			maintenance.SchoolID = schoolID.(uuid.UUID)
		}

		if err := db.Create(&maintenance).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to schedule maintenance"})
			return
		}

		// Update resource next maintenance date
		db.Model(&models.BookableResource{}).
			Where("id = ?", resourceID).
			Update("next_scheduled_maintenance", req.ScheduledStart)

		// Audit log
		createResourceAuditLog(db, tenantID, userID, "schedule_maintenance", maintenance.ID,
			map[string]interface{}{
				"resource_id":      resourceID,
				"start":            req.ScheduledStart,
				"end":              req.ScheduledEnd,
				"affects_bookings": req.AffectsBookings,
			})

		c.JSON(http.StatusCreated, maintenance)
	}
}

// GetMaintenanceSchedule returns maintenance schedule
func GetMaintenanceSchedule(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)

		var maintenance []models.ResourceMaintenance
		query := tenantDB.Preload("Resource")

		// Filter by resource
		if resourceID := c.Query("resource_id"); resourceID != "" {
			query = query.Where("resource_id = ?", resourceID)
		}

		// Filter by status
		if status := c.Query("status"); status != "" {
			query = query.Where("status = ?", status)
		}

		// Date range
		if from := c.Query("from"); from != "" {
			query = query.Where("scheduled_start >= ?", from)
		}
		if to := c.Query("to"); to != "" {
			query = query.Where("scheduled_end <= ?", to)
		}

		if err := query.Order("scheduled_start").Find(&maintenance).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch maintenance schedule"})
			return
		}

		c.JSON(http.StatusOK, maintenance)
	}
}

// ============================================
// UTILITY FUNCTIONS
// ============================================

func createResourceAuditLog(db *gorm.DB, tenantID, userID uuid.UUID, action string, entityID uuid.UUID, details map[string]interface{}) {
	auditLog := models.AuditLog{
		TenantID:   tenantID,
		UserID:     &userID,
		Action:     action,
		Resource:   "resource_booking",
		ResourceID: &entityID,
		NewValues:  details,
	}
	db.Create(&auditLog)
}

// SetupResourceRoutes registers all resource booking module routes
func SetupResourceRoutes(router *gin.RouterGroup, db *gorm.DB) {
	// Resources
	resources := router.Group("/resources")
	{
		resources.GET("", GetResources(db))
		resources.POST("", middleware.RequireRole("admin", "institute_owner"), CreateResource(db))
		resources.GET("/:id", GetResource(db))
		resources.PUT("/:id", middleware.RequireRole("admin", "institute_owner"), UpdateResource(db))
		resources.GET("/:id/availability", GetResourceAvailability(db))
	}

	// Bookings
	bookings := router.Group("/resource-bookings")
	{
		bookings.GET("", GetBookings(db))
		bookings.POST("", CreateBooking(db))
		bookings.GET("/:id", GetBooking(db))
		bookings.PUT("/:id", UpdateBooking(db))
		bookings.DELETE("/:id", CancelBooking(db))

		// Check-in/out
		bookings.POST("/:id/checkin", middleware.RequireRole("admin", "institute_owner"), CheckInBooking(db))
		bookings.POST("/:id/checkout", middleware.RequireRole("admin", "institute_owner"), CheckOutBooking(db))

		// Billing
		bookings.POST("/:id/invoice", middleware.RequireRole("admin", "institute_owner"), GenerateBookingInvoice(db))
	}

	// Approvals
	approvals := router.Group("/resource-approvals")
	{
		approvals.GET("/pending", middleware.RequireRole("admin", "institute_owner"), GetPendingApprovals(db))
		approvals.POST("/:id", middleware.RequireRole("admin", "institute_owner"), ProcessBookingApproval(db))
	}

	// Maintenance
	maintenance := router.Group("/resource-maintenance")
	{
		maintenance.GET("", GetMaintenanceSchedule(db))
		maintenance.POST("", middleware.RequireRole("admin", "institute_owner"), CreateMaintenanceSchedule(db))
	}

	// Billing Reports
	billing := router.Group("/resource-billing")
	{
		billing.GET("/summary", middleware.RequireRole("admin", "institute_owner"), GetBookingBillingSummary(db))
	}
}
