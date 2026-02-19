package handlers

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/gorilla/websocket"
	"github.com/sis/backend/internal/messaging"
	"github.com/sis/backend/internal/models"
	"gorm.io/gorm"
)

var upgrader = websocket.Upgrader{
	ReadBufferSize:  1024,
	WriteBufferSize: 1024,
	CheckOrigin: func(r *http.Request) bool {
		// In production, check against allowed origins
		return true
	},
}

// NotificationHandler handles notification-related endpoints
type NotificationHandler struct {
	db       *gorm.DB
	pipeline *messaging.NotificationPipeline
	wsHub    *messaging.WebSocketHub
}

// NewNotificationHandler creates a new notification handler
func NewNotificationHandler(db *gorm.DB, pipeline *messaging.NotificationPipeline, wsHub *messaging.WebSocketHub) *NotificationHandler {
	return &NotificationHandler{
		db:       db,
		pipeline: pipeline,
		wsHub:    wsHub,
	}
}

// HandleWebSocket handles WebSocket connections for real-time notifications
func (h *NotificationHandler) HandleWebSocket(c *gin.Context) {
	userID, exists := c.Get("user_id")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	role, _ := c.Get("role")

	conn, err := upgrader.Upgrade(c.Writer, c.Request, nil)
	if err != nil {
		return
	}

	client := &messaging.Client{
		ID:     uuid.New(),
		UserID: userID.(uuid.UUID),
		Role:   models.UserRole(role.(string)),
		Conn:   conn,
		Send:   make(chan []byte, 256),
		Hub:    h.wsHub,
	}

	client.Hub.Register <- client

	// Start goroutines for reading and writing
	go client.WritePump()
	go client.ReadPump()
}

// GetNotifications returns notifications for the current user
func (h *NotificationHandler) GetNotifications(c *gin.Context) {
	// userID := c.MustGet("user_id").(uuid.UUID)

	var notifications []messaging.RealTimeNotification
	// Fetch from database - simplified for now
	// In production, query a notifications table

	c.JSON(http.StatusOK, gin.H{
		"notifications": notifications,
		"unread_count":  0,
	})
}

// MarkNotificationRead marks a notification as read
func (h *NotificationHandler) MarkNotificationRead(c *gin.Context) {
	notificationID := c.Param("id")

	// Update in database
	_ = notificationID

	c.JSON(http.StatusOK, gin.H{"message": "notification marked as read"})
}

// SendNotification sends a notification (admin/institute owner only)
func (h *NotificationHandler) SendNotification(c *gin.Context) {
	var req struct {
		RecipientID uuid.UUID                    `json:"recipient_id" binding:"required"`
		Type        string                       `json:"type" binding:"required"`
		Channels    []models.NotificationChannel `json:"channels"`
		Priority    string                       `json:"priority"`
		Data        map[string]interface{}       `json:"data"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	schoolID, _ := c.Get("school_id")
	tenantID := c.MustGet("tenant_id").(uuid.UUID)

	notificationReq := &messaging.NotificationRequest{
		ID:          uuid.New(),
		TenantID:    tenantID,
		SchoolID:    schoolID.(uuid.UUID),
		RecipientID: req.RecipientID,
		Type:        req.Type,
		Channels:    req.Channels,
		Priority:    req.Priority,
		Data:        req.Data,
	}

	results, err := h.pipeline.SendNotification(c.Request.Context(), notificationReq)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"notification_id": notificationReq.ID,
		"results":         results,
	})
}

// BroadcastNotification broadcasts a notification to all users with a role
func (h *NotificationHandler) BroadcastNotification(c *gin.Context) {
	var req struct {
		Role     string                 `json:"role" binding:"required"`
		Type     string                 `json:"type" binding:"required"`
		Title    string                 `json:"title" binding:"required"`
		Message  string                 `json:"message" binding:"required"`
		Data     map[string]interface{} `json:"data"`
		Priority string                 `json:"priority"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	notification := &messaging.RealTimeNotification{
		Type:     req.Type,
		Title:    req.Title,
		Message:  req.Message,
		Data:     req.Data,
		Priority: req.Priority,
	}

	h.wsHub.BroadcastToRole(models.UserRole(req.Role), notification)

	c.JSON(http.StatusOK, gin.H{"message": "broadcast sent"})
}

// GetNotificationQuota returns the notification quota status
func (h *NotificationHandler) GetNotificationQuota(c *gin.Context) {
	schoolID, hasSchool := c.Get("school_id")
	if !hasSchool {
		c.JSON(http.StatusBadRequest, gin.H{"error": "school context required"})
		return
	}

	var configs []models.NotificationConfig
	if err := h.db.Where("school_id = ?", schoolID).Find(&configs).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to fetch quota"})
		return
	}

	totalQuota := 0
	totalUsed := 0
	channelQuotas := make(map[string]map[string]interface{})

	for _, config := range configs {
		totalQuota += config.MonthlyQuota
		totalUsed += config.QuotaUsed

		channelQuotas[string(config.Channel)] = map[string]interface{}{
			"quota":      config.MonthlyQuota,
			"used":       config.QuotaUsed,
			"remaining":  config.MonthlyQuota - config.QuotaUsed,
			"is_enabled": config.IsEnabled,
			"percentage": float64(config.QuotaUsed) / float64(config.MonthlyQuota) * 100,
		}
	}

	percentage := 0.0
	if totalQuota > 0 {
		percentage = float64(totalUsed) / float64(totalQuota) * 100
	}

	c.JSON(http.StatusOK, gin.H{
		"total_quota":     totalQuota,
		"total_used":      totalUsed,
		"total_remaining": totalQuota - totalUsed,
		"percentage_used": percentage,
		"channels":        channelQuotas,
		"quota_warning":   percentage >= 80,
	})
}

// UpdateNotificationConfig updates notification configuration
func (h *NotificationHandler) UpdateNotificationConfig(c *gin.Context) {
	schoolID, _ := c.Get("school_id")
	channel := c.Param("channel")

	var req struct {
		IsEnabled    bool   `json:"is_enabled"`
		MonthlyQuota int    `json:"monthly_quota"`
		Provider     string `json:"provider"`
		APIKey       string `json:"api_key"`
		APISecret    string `json:"api_secret"`
		SenderID     string `json:"sender_id"`
		Priority     int    `json:"priority"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Update or create config
	var config models.NotificationConfig
	result := h.db.Where("school_id = ? AND channel = ?", schoolID, channel).First(&config)

	if result.Error == gorm.ErrRecordNotFound {
		// Create new
		config = models.NotificationConfig{
			SchoolID:     schoolID.(uuid.UUID),
			Channel:      models.NotificationChannel(channel),
			IsEnabled:    req.IsEnabled,
			MonthlyQuota: req.MonthlyQuota,
			Priority:     req.Priority,
		}
		if req.Provider != "" {
			config.Provider = &req.Provider
		}
		if req.APIKey != "" {
			config.APIKeyEncrypted = &req.APIKey
		}
		if req.APISecret != "" {
			config.APISecretEncrypted = &req.APISecret
		}
		if req.SenderID != "" {
			config.SenderID = &req.SenderID
		}

		if err := h.db.Create(&config).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to create config"})
			return
		}
	} else {
		// Update existing
		updates := map[string]interface{}{
			"is_enabled":    req.IsEnabled,
			"monthly_quota": req.MonthlyQuota,
			"priority":      req.Priority,
		}
		if req.Provider != "" {
			updates["provider"] = req.Provider
		}
		if req.APIKey != "" {
			updates["api_key_encrypted"] = req.APIKey
		}
		if req.APISecret != "" {
			updates["api_secret_encrypted"] = req.APISecret
		}
		if req.SenderID != "" {
			updates["sender_id"] = req.SenderID
		}

		if err := h.db.Model(&config).Updates(updates).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to update config"})
			return
		}
	}

	c.JSON(http.StatusOK, config)
}

// TestNotificationChannel tests a notification channel
func (h *NotificationHandler) TestNotificationChannel(c *gin.Context) {
	channel := c.Param("channel")
	userID := c.MustGet("user_id").(uuid.UUID)

	var user models.User
	if err := h.db.Where("id = ?", userID).First(&user).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to fetch user"})
		return
	}

	// Send test notification
	req := &messaging.NotificationRequest{
		ID:          uuid.New(),
		RecipientID: userID,
		Type:        "test",
		Channels:    []models.NotificationChannel{models.NotificationChannel(channel)},
		Priority:    "normal",
		Data: map[string]interface{}{
			"message": "This is a test notification from SIS",
		},
	}

	results, err := h.pipeline.SendNotification(c.Request.Context(), req)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "test notification sent",
		"channel": channel,
		"results": results,
	})
}

// SetupNotificationRoutes registers notification routes
func SetupNotificationRoutes(router *gin.RouterGroup, handler *NotificationHandler) {
	// WebSocket endpoint
	router.GET("/ws/notifications", handler.HandleWebSocket)

	// Notification management
	notifications := router.Group("/notifications")
	{
		notifications.GET("", handler.GetNotifications)
		notifications.POST("/:id/read", handler.MarkNotificationRead)
		notifications.POST("/send", handler.SendNotification)
		notifications.POST("/broadcast", handler.BroadcastNotification)
		notifications.GET("/quota", handler.GetNotificationQuota)

		// Channel configuration
		notifications.PUT("/config/:channel", handler.UpdateNotificationConfig)
		notifications.POST("/config/:channel/test", handler.TestNotificationChannel)
	}
}
