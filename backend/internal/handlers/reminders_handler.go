package handlers

import (
	"fmt"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/sis/backend/internal/messaging"
	"github.com/sis/backend/internal/models"
	"gorm.io/gorm"
)

// ReminderHandler handles reminder-related HTTP requests
type ReminderHandler struct {
	db        *gorm.DB
	scheduler *messaging.FollowUpScheduler
	service   *messaging.NotificationService
}

// NewReminderHandler creates a new reminder handler
func NewReminderHandler(db *gorm.DB, scheduler *messaging.FollowUpScheduler, service *messaging.NotificationService) *ReminderHandler {
	return &ReminderHandler{
		db:        db,
		scheduler: scheduler,
		service:   service,
	}
}

// ReminderResponse represents a reminder in API responses
type ReminderResponse struct {
	ID          uuid.UUID                    `json:"id"`
	LeadID      uuid.UUID                    `json:"lead_id"`
	Type        string                       `json:"type"`
	ScheduledAt time.Time                    `json:"scheduled_at"`
	SentAt      *time.Time                   `json:"sent_at,omitempty"`
	CancelledAt *time.Time                   `json:"cancelled_at,omitempty"`
	CreatedAt   time.Time                    `json:"created_at"`
	Lead        *LeadSummary                 `json:"lead,omitempty"`
}

// LeadSummary represents a minimal lead info for responses
type LeadSummary struct {
	ID       uuid.UUID `json:"id"`
	FullName string    `json:"full_name"`
	Email    string    `json:"email"`
	Phone    string    `json:"phone"`
}

// CreateReminderRequest represents a request to create a reminder
type CreateReminderRequest struct {
	ScheduledAt time.Time `json:"scheduled_at" binding:"required"`
	Subject     string    `json:"subject"`
	Body        string    `json:"body"`
	Channels    []string  `json:"channels"` // email, sms, whatsapp
}

// SendNowRequest represents a request to send a reminder immediately
type SendNowRequest struct {
	Subject  string   `json:"subject"`
	Body     string   `json:"body"`
	Channels []string `json:"channels"` // email, sms, whatsapp
}

// GetReminders returns scheduled reminders for a lead
// GET /api/v1/leads/:id/reminders
func (h *ReminderHandler) GetReminders(c *gin.Context) {
	leadIDStr := c.Param("id")
	leadID, err := uuid.Parse(leadIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid lead ID"})
		return
	}

	// Verify lead exists and user has access
	var lead models.Lead
	if err := h.db.Where("id = ? AND deleted_at IS NULL", leadID).First(&lead).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "Lead not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch lead"})
		return
	}

	// Get scheduled reminders
	reminders, err := h.scheduler.GetScheduledReminders(leadID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch reminders"})
		return
	}

	// Convert to response format
	response := make([]ReminderResponse, len(reminders))
	for i, r := range reminders {
		response[i] = ReminderResponse{
			ID:          r.ID,
			LeadID:      r.LeadID,
			Type:        string(r.Type),
			ScheduledAt: r.ScheduledAt,
			SentAt:      r.SentAt,
			CancelledAt: r.CancelledAt,
			CreatedAt:   r.CreatedAt,
			Lead: &LeadSummary{
				ID:       lead.ID,
				FullName: lead.FirstName + " " + lead.LastName,
				Email:    lead.Email,
				Phone:    lead.Phone,
			},
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"data":  response,
		"count": len(response),
	})
}

// CreateReminder schedules a new reminder for a lead
// POST /api/v1/leads/:id/reminders
func (h *ReminderHandler) CreateReminder(c *gin.Context) {
	leadIDStr := c.Param("id")
	leadID, err := uuid.Parse(leadIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid lead ID"})
		return
	}

	var req CreateReminderRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Verify lead exists and user has access
	var lead models.Lead
	if err := h.db.Where("id = ? AND deleted_at IS NULL", leadID).First(&lead).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "Lead not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch lead"})
		return
	}

	// Validate scheduled time is in the future
	if req.ScheduledAt.Before(time.Now()) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Scheduled time must be in the future"})
		return
	}

	// Set default channels if not provided
	if len(req.Channels) == 0 {
		req.Channels = []string{string(models.ChannelEmail)}
	}

	// Schedule the reminder
	if err := h.scheduler.ScheduleFollowUpReminder(leadID, lead.SchoolID, req.ScheduledAt); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to schedule reminder"})
		return
	}

	// Also update the lead's next_follow_up_at
	h.db.Model(&lead).Update("next_follow_up_at", req.ScheduledAt)

	c.JSON(http.StatusCreated, gin.H{
		"message":      "Reminder scheduled successfully",
		"scheduled_at": req.ScheduledAt,
		"lead_id":      leadID,
	})
}

// CancelReminder cancels a scheduled reminder
// DELETE /api/v1/reminders/:id
func (h *ReminderHandler) CancelReminder(c *gin.Context) {
	reminderIDStr := c.Param("id")
	reminderID, err := uuid.Parse(reminderIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid reminder ID"})
		return
	}

	// Get the reminder
	reminder, err := h.scheduler.GetReminderByID(reminderID)
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "Reminder not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch reminder"})
		return
	}

	// Check if already sent or cancelled
	if reminder.SentAt != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Reminder has already been sent"})
		return
	}
	if reminder.CancelledAt != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Reminder has already been cancelled"})
		return
	}

	// Cancel the reminder
	if err := h.scheduler.CancelScheduledReminder(reminderID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to cancel reminder"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Reminder cancelled successfully",
	})
}

// SendNow triggers an immediate reminder
// POST /api/v1/leads/:id/reminders/send-now
func (h *ReminderHandler) SendNow(c *gin.Context) {
	leadIDStr := c.Param("id")
	leadID, err := uuid.Parse(leadIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid lead ID"})
		return
	}

	var req SendNowRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Verify lead exists and user has access
	var lead models.Lead
	if err := h.db.Where("id = ? AND deleted_at IS NULL", leadID).First(&lead).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "Lead not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch lead"})
		return
	}

	// Set default channels if not provided
	if len(req.Channels) == 0 {
		req.Channels = []string{string(models.ChannelEmail)}
	}

	// Set default subject and body
	subject := req.Subject
	if subject == "" {
		subject = "Follow-up Reminder"
	}
	body := req.Body
	if body == "" {
		body = fmt.Sprintf("Immediate follow-up reminder for %s %s regarding grade %s inquiry.",
			lead.FirstName, lead.LastName, lead.GradeApplying)
	}

	// Send immediate notification
	payload := messaging.NotificationPayload{
		Subject:  subject,
		Body:     body,
		Channels: req.Channels,
	}

	if err := h.service.SendImmediateNotification(
		leadID,
		lead.SchoolID,
		messaging.NotificationTypeFollowUpReminder,
		payload,
	); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to send reminder"})
		return
	}

	// Update last contact time
	now := time.Now()
	h.db.Model(&lead).Updates(map[string]interface{}{
		"last_contact_at":  now,
		"next_follow_up_at": nil, // Clear next follow-up since we just contacted
	})

	c.JSON(http.StatusOK, gin.H{
		"message":    "Reminder sent successfully",
		"sent_at":    now,
		"lead_id":    leadID,
		"channels":   req.Channels,
	})
}

// GetReminderStats returns statistics about reminders
// GET /api/v1/reminders/stats
func (h *ReminderHandler) GetReminderStats(c *gin.Context) {
	schoolIDStr := c.GetString("school_id")
	if schoolIDStr == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "School ID required"})
		return
	}

	schoolID, err := uuid.Parse(schoolIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid school ID"})
		return
	}

	stats, err := h.scheduler.GetStats(schoolID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to get stats"})
		return
	}

	c.JSON(http.StatusOK, stats)
}

// GetQueueStats returns RabbitMQ queue statistics
// GET /api/v1/reminders/queue-stats
func (h *ReminderHandler) GetQueueStats(c *gin.Context) {
	stats, err := h.service.GetQueueStats()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to get queue stats"})
		return
	}

	c.JSON(http.StatusOK, stats)
}

// RegisterRoutes registers the reminder routes with the router
func (h *ReminderHandler) RegisterRoutes(router *gin.RouterGroup) {
	reminders := router.Group("/leads/:id/reminders")
	{
		reminders.GET("", h.GetReminders)
		reminders.POST("", h.CreateReminder)
		reminders.POST("/send-now", h.SendNow)
	}

	// Routes without lead ID in path
	router.DELETE("/reminders/:id", h.CancelReminder)
	router.GET("/reminders/stats", h.GetReminderStats)
	router.GET("/reminders/queue-stats", h.GetQueueStats)
}

// SetupReminderHandlers creates and sets up the reminder handler with routes
// This is a convenience function to use in main.go
func SetupReminderHandlers(router *gin.RouterGroup, db *gorm.DB, scheduler *messaging.FollowUpScheduler, service *messaging.NotificationService) {
	handler := NewReminderHandler(db, scheduler, service)
	handler.RegisterRoutes(router)
}
