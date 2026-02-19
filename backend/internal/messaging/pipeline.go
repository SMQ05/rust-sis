package messaging

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"sync"
	"time"

	"github.com/google/uuid"
	"github.com/gorilla/websocket"
	"github.com/sis/backend/internal/integrations"
	"github.com/sis/backend/internal/models"
	"gorm.io/gorm"
)

// NotificationPipeline manages the complete notification flow with fallback
type NotificationPipeline struct {
	db           *gorm.DB
	wsHub        *WebSocketHub
	smsManager   *integrations.SMSManager
	emailManager *integrations.EmailManager
	whatsapp     *WhatsAppClient
	quotaGuard   *QuotaGuard
	mu           sync.RWMutex
}

// WebSocketHub manages WebSocket connections for real-time notifications
type WebSocketHub struct {
	clients    map[uuid.UUID]*Client
	Broadcast  chan *RealTimeNotification
	Register   chan *Client
	Unregister chan *Client
	mu         sync.RWMutex
}

// Client represents a WebSocket client
type Client struct {
	ID     uuid.UUID
	UserID uuid.UUID
	Role   models.UserRole
	Conn   *websocket.Conn
	Send   chan []byte
	Hub    *WebSocketHub
}

// RealTimeNotification represents a real-time notification
type RealTimeNotification struct {
	ID        uuid.UUID              `json:"id"`
	UserID    uuid.UUID              `json:"user_id"`
	Type      string                 `json:"type"`
	Title     string                 `json:"title"`
	Message   string                 `json:"message"`
	Data      map[string]interface{} `json:"data,omitempty"`
	Priority  string                 `json:"priority"` // high, normal, low
	Read      bool                   `json:"read"`
	CreatedAt time.Time              `json:"created_at"`
}

// QuotaGuard manages notification quotas
type QuotaGuard struct {
	db         *gorm.DB
	threshold  float64 // percentage threshold for warnings
	mu         sync.RWMutex
	quotaCache map[uuid.UUID]*QuotaInfo
}

// QuotaInfo stores quota information
type QuotaInfo struct {
	MonthlyQuota int
	QuotaUsed    int
	LastUpdated  time.Time
}

// NewNotificationPipeline creates a new notification pipeline
func NewNotificationPipeline(db *gorm.DB, wsHub *WebSocketHub) *NotificationPipeline {
	return &NotificationPipeline{
		db:           db,
		wsHub:        wsHub,
		smsManager:   integrations.NewSMSManager(),
		emailManager: integrations.NewEmailManager(),
		quotaGuard:   NewQuotaGuard(db, 80.0),
	}
}

// NewWebSocketHub creates a new WebSocket hub
func NewWebSocketHub() *WebSocketHub {
	return &WebSocketHub{
		clients:    make(map[uuid.UUID]*Client),
		Broadcast:  make(chan *RealTimeNotification, 256),
		Register:   make(chan *Client),
		Unregister: make(chan *Client),
	}
}

// Run starts the WebSocket hub
func (h *WebSocketHub) Run() {
	for {
		select {
		case client := <-h.Register:
			h.mu.Lock()
			h.clients[client.UserID] = client
			h.mu.Unlock()
			log.Printf("✅ WebSocket client registered: %s", client.UserID)

		case client := <-h.Unregister:
			h.mu.Lock()
			if _, ok := h.clients[client.UserID]; ok {
				delete(h.clients, client.UserID)
				close(client.Send)
			}
			h.mu.Unlock()
			log.Printf("❌ WebSocket client unregistered: %s", client.UserID)

		case notification := <-h.Broadcast:
			h.mu.RLock()
			client, ok := h.clients[notification.UserID]
			h.mu.RUnlock()

			if ok {
				data, _ := json.Marshal(notification)
				select {
				case client.Send <- data:
				default:
					// Client's send channel is full, disconnect
					h.Unregister <- client
				}
			}
		}
	}
}

// BroadcastToUser sends a notification to a specific user
func (h *WebSocketHub) BroadcastToUser(userID uuid.UUID, notification *RealTimeNotification) {
	notification.ID = uuid.New()
	notification.CreatedAt = time.Now()
	h.Broadcast <- notification
}

// BroadcastToRole sends a notification to all users with a specific role
func (h *WebSocketHub) BroadcastToRole(role models.UserRole, notification *RealTimeNotification) {
	h.mu.RLock()
	defer h.mu.RUnlock()

	for _, client := range h.clients {
		if client.Role == role {
			notifCopy := *notification
			notifCopy.ID = uuid.New()
			notifCopy.UserID = client.UserID
			notifCopy.CreatedAt = time.Now()
			data, _ := json.Marshal(notifCopy)

			select {
			case client.Send <- data:
			default:
				// Channel full, skip
			}
		}
	}
}

// NewQuotaGuard creates a new quota guard
func NewQuotaGuard(db *gorm.DB, threshold float64) *QuotaGuard {
	return &QuotaGuard{
		db:         db,
		threshold:  threshold,
		quotaCache: make(map[uuid.UUID]*QuotaInfo),
	}
}

// CheckQuota checks if the school has quota available
func (q *QuotaGuard) CheckQuota(schoolID uuid.UUID) (bool, error) {
	q.mu.RLock()
	info, ok := q.quotaCache[schoolID]
	q.mu.RUnlock()

	// Refresh cache if older than 1 minute
	if !ok || time.Since(info.LastUpdated) > time.Minute {
		var configs []models.NotificationConfig
		if err := q.db.Where("school_id = ? AND is_enabled = true", schoolID).Find(&configs).Error; err != nil {
			return false, err
		}

		totalQuota := 0
		totalUsed := 0
		for _, config := range configs {
			totalQuota += config.MonthlyQuota
			totalUsed += config.QuotaUsed
		}

		info = &QuotaInfo{
			MonthlyQuota: totalQuota,
			QuotaUsed:    totalUsed,
			LastUpdated:  time.Now(),
		}

		q.mu.Lock()
		q.quotaCache[schoolID] = info
		q.mu.Unlock()
	}

	if info.MonthlyQuota == 0 {
		return true, nil // No quota limit
	}

	usagePercent := float64(info.QuotaUsed) / float64(info.MonthlyQuota) * 100
	return usagePercent < q.threshold, nil
}

// IncrementQuota increments the quota used for a school
func (q *QuotaGuard) IncrementQuota(schoolID uuid.UUID, amount int) error {
	q.mu.Lock()
	defer q.mu.Unlock()

	if info, ok := q.quotaCache[schoolID]; ok {
		info.QuotaUsed += amount
	}

	return q.db.Model(&models.NotificationConfig{}).
		Where("school_id = ?", schoolID).
		Update("quota_used", gorm.Expr("quota_used + ?", amount)).Error
}

// NotificationRequest represents a notification request
type NotificationRequest struct {
	ID          uuid.UUID
	TenantID    uuid.UUID
	SchoolID    uuid.UUID
	RecipientID uuid.UUID
	Type        string
	Channels    []models.NotificationChannel
	Priority    string
	Data        map[string]interface{}
	TemplateID  string
}

// NotificationResult represents the result of sending a notification
type NotificationResult struct {
	NotificationID uuid.UUID
	Channel        models.NotificationChannel
	Status         string
	Error          error
	SentAt         time.Time
}

// SendNotification sends a notification with fallback logic
func (p *NotificationPipeline) SendNotification(ctx context.Context, req *NotificationRequest) ([]NotificationResult, error) {
	// Check quota
	canSend, err := p.quotaGuard.CheckQuota(req.SchoolID)
	if err != nil {
		return nil, fmt.Errorf("failed to check quota: %w", err)
	}
	if !canSend {
		return nil, fmt.Errorf("quota exceeded for school %s", req.SchoolID)
	}

	// Get recipient details
	recipient, err := p.getRecipient(ctx, req.RecipientID)
	if err != nil {
		return nil, fmt.Errorf("failed to get recipient: %w", err)
	}

	// Get notification configs for school
	configs, err := p.getNotificationConfigs(ctx, req.SchoolID)
	if err != nil {
		return nil, fmt.Errorf("failed to get notification configs: %w", err)
	}

	// Determine channels to use
	channels := p.determineChannels(req.Channels, configs)
	if len(channels) == 0 {
		channels = []models.NotificationChannel{
			models.ChannelWhatsApp,
			models.ChannelSMS,
			models.ChannelEmail,
			models.ChannelPush,
		}
	}

	// Try each channel in order until one succeeds
	results := make([]NotificationResult, 0, len(channels))
	sentCount := 0

	for _, channel := range channels {
		if sentCount > 0 && req.Priority != "high" {
			// Only send to one channel unless high priority
			break
		}

		config := p.getConfigForChannel(configs, channel)
		if config == nil || !config.IsEnabled {
			results = append(results, NotificationResult{
				NotificationID: req.ID,
				Channel:        channel,
				Status:         "skipped",
				SentAt:         time.Now(),
			})
			continue
		}

		result := p.sendViaChannel(ctx, req, recipient, channel, config)
		results = append(results, result)

		if result.Error == nil {
			sentCount++
		}
	}

	// Update quota
	if sentCount > 0 {
		p.quotaGuard.IncrementQuota(req.SchoolID, sentCount)
	}

	// Send real-time push notification if user is online
	p.sendRealTimeNotification(req, recipient)

	return results, nil
}

// sendViaChannel sends a notification via a specific channel
func (p *NotificationPipeline) sendViaChannel(ctx context.Context, req *NotificationRequest, recipient *Recipient,
	channel models.NotificationChannel, config *models.NotificationConfig) NotificationResult {

	result := NotificationResult{
		NotificationID: req.ID,
		Channel:        channel,
		SentAt:         time.Now(),
	}

	switch channel {
	case models.ChannelWhatsApp:
		if recipient.Phone == "" {
			result.Status = "skipped"
			result.Error = fmt.Errorf("no phone number for recipient")
			return result
		}
		err := p.sendWhatsApp(ctx, recipient.Phone, req, config)
		if err != nil {
			result.Status = "failed"
			result.Error = err
		} else {
			result.Status = "sent"
		}

	case models.ChannelSMS:
		if recipient.Phone == "" {
			result.Status = "skipped"
			result.Error = fmt.Errorf("no phone number for recipient")
			return result
		}
		err := p.sendSMS(ctx, recipient.Phone, req, config)
		if err != nil {
			result.Status = "failed"
			result.Error = err
		} else {
			result.Status = "sent"
		}

	case models.ChannelEmail:
		if recipient.Email == "" {
			result.Status = "skipped"
			result.Error = fmt.Errorf("no email for recipient")
			return result
		}
		err := p.sendEmail(ctx, recipient.Email, req, config)
		if err != nil {
			result.Status = "failed"
			result.Error = err
		} else {
			result.Status = "sent"
		}

	case models.ChannelPush:
		result.Status = "queued"
		// Push is handled by WebSocket in real-time
	}

	return result
}

// Recipient represents a notification recipient
type Recipient struct {
	ID        uuid.UUID
	Email     string
	Phone     string
	PushToken string
}

// getRecipient gets recipient details
func (p *NotificationPipeline) getRecipient(ctx context.Context, userID uuid.UUID) (*Recipient, error) {
	var user models.User
	if err := p.db.Where("id = ?", userID).First(&user).Error; err != nil {
		return nil, err
	}

	recipient := &Recipient{
		ID:    user.ID,
		Email: user.Email,
	}

	if user.Phone != nil {
		recipient.Phone = *user.Phone
	}

	return recipient, nil
}

// getNotificationConfigs gets notification configs for a school
func (p *NotificationPipeline) getNotificationConfigs(ctx context.Context, schoolID uuid.UUID) ([]models.NotificationConfig, error) {
	var configs []models.NotificationConfig
	err := p.db.Where("school_id = ? AND is_enabled = true", schoolID).
		Order("priority ASC").
		Find(&configs).Error
	return configs, err
}

// determineChannels determines which channels to use
func (p *NotificationPipeline) determineChannels(requested []models.NotificationChannel, configs []models.NotificationConfig) []models.NotificationChannel {
	if len(requested) > 0 {
		return requested
	}

	// Use configured channels in priority order
	channels := make([]models.NotificationChannel, 0, len(configs))
	for _, config := range configs {
		channels = append(channels, config.Channel)
	}
	return channels
}

// getConfigForChannel gets config for a specific channel
func (p *NotificationPipeline) getConfigForChannel(configs []models.NotificationConfig, channel models.NotificationChannel) *models.NotificationConfig {
	for _, config := range configs {
		if config.Channel == channel {
			return &config
		}
	}
	return nil
}

// sendWhatsApp sends a WhatsApp message
func (p *NotificationPipeline) sendWhatsApp(ctx context.Context, phone string, req *NotificationRequest, config *models.NotificationConfig) error {
	// TODO: Implement WhatsApp Business API integration
	log.Printf("📱 [WhatsApp] To: %s, Type: %s", phone, req.Type)
	return nil
}

// sendSMS sends an SMS
func (p *NotificationPipeline) sendSMS(ctx context.Context, phone string, req *NotificationRequest, config *models.NotificationConfig) error {
	message := &integrations.SMSMessage{
		To:   phone,
		Body: p.renderMessage(req),
	}

	provider := integrations.SMSProvider(ProviderLocal)
	if config.Provider != nil {
		provider = integrations.SMSProvider(*config.Provider)
	}

	client, err := p.smsManager.GetProvider(provider)
	if err != nil {
		return err
	}

	_, err = client.SendSMS(ctx, message)
	return err
}

// sendEmail sends an email
func (p *NotificationPipeline) sendEmail(ctx context.Context, email string, req *NotificationRequest, config *models.NotificationConfig) error {
	subject, body := p.renderEmail(req)

	message := &integrations.EmailMessage{
		To:      []string{email},
		Subject: subject,
		Body:    body,
	}

	provider := integrations.EmailProvider(integrations.ProviderSMTP)
	if config.Provider != nil {
		provider = integrations.EmailProvider(*config.Provider)
	}

	client, err := p.emailManager.GetProvider(provider)
	if err != nil {
		return err
	}

	_, err = client.SendEmail(ctx, message)
	return err
}

// sendRealTimeNotification sends a real-time notification via WebSocket
func (p *NotificationPipeline) sendRealTimeNotification(req *NotificationRequest, recipient *Recipient) {
	if p.wsHub == nil {
		return
	}

	notification := &RealTimeNotification{
		UserID:   req.RecipientID,
		Type:     req.Type,
		Title:    p.getNotificationTitle(req),
		Message:  p.renderMessage(req),
		Data:     req.Data,
		Priority: req.Priority,
		Read:     false,
	}

	p.wsHub.BroadcastToUser(req.RecipientID, notification)
}

// renderMessage renders the notification message
func (p *NotificationPipeline) renderMessage(req *NotificationRequest) string {
	// Simple template rendering - in production, use proper templates
	switch req.Type {
	case "assignment_due":
		return fmt.Sprintf("Assignment due: %s", req.Data["assignment_title"])
	case "grade_posted":
		return fmt.Sprintf("New grade posted for %s", req.Data["course_name"])
	case "attendance_alert":
		return fmt.Sprintf("Attendance alert: %s", req.Data["status"])
	case "fee_reminder":
		return fmt.Sprintf("Fee reminder: %s due", req.Data["amount"])
	default:
		if msg, ok := req.Data["message"].(string); ok {
			return msg
		}
		return "You have a new notification"
	}
}

// renderEmail renders the email content
func (p *NotificationPipeline) renderEmail(req *NotificationRequest) (subject, body string) {
	switch req.Type {
	case "assignment_due":
		return "Assignment Due Reminder", fmt.Sprintf("Your assignment %s is due soon.", req.Data["assignment_title"])
	case "grade_posted":
		return "New Grade Posted", fmt.Sprintf("A new grade has been posted for %s.", req.Data["course_name"])
	case "attendance_alert":
		return "Attendance Alert", fmt.Sprintf("Attendance status: %s", req.Data["status"])
	case "fee_reminder":
		return "Fee Payment Reminder", fmt.Sprintf("Please pay %s by %s.", req.Data["amount"], req.Data["due_date"])
	default:
		if msg, ok := req.Data["message"].(string); ok {
			return "Notification", msg
		}
		return "Notification", "You have a new notification"
	}
}

// getNotificationTitle returns a title for the notification
func (p *NotificationPipeline) getNotificationTitle(req *NotificationRequest) string {
	switch req.Type {
	case "assignment_due":
		return "Assignment Due"
	case "grade_posted":
		return "Grade Posted"
	case "attendance_alert":
		return "Attendance Alert"
	case "fee_reminder":
		return "Fee Reminder"
	case "announcement":
		return "New Announcement"
	default:
		return "Notification"
	}
}

// Provider constants for internal use
const (
	ProviderLocal = "local"
)

// WhatsAppClient is a placeholder for WhatsApp integration
type WhatsAppClient struct{}

// ReadPump pumps messages from the WebSocket connection to the hub
func (c *Client) ReadPump() {
	defer func() {
		c.Hub.Unregister <- c
		c.Conn.Close()
	}()

	c.Conn.SetReadLimit(512 * 1024) // 512KB
	c.Conn.SetReadDeadline(time.Now().Add(60 * time.Second))
	c.Conn.SetPongHandler(func(string) error {
		c.Conn.SetReadDeadline(time.Now().Add(60 * time.Second))
		return nil
	})

	for {
		_, _, err := c.Conn.ReadMessage()
		if err != nil {
			if websocket.IsUnexpectedCloseError(err, websocket.CloseGoingAway, websocket.CloseAbnormalClosure) {
				log.Printf("WebSocket error: %v", err)
			}
			break
		}
	}
}

// WritePump pumps messages from the hub to the WebSocket connection
func (c *Client) WritePump() {
	ticker := time.NewTicker(54 * time.Second)
	defer func() {
		ticker.Stop()
		c.Conn.Close()
	}()

	for {
		select {
		case message, ok := <-c.Send:
			c.Conn.SetWriteDeadline(time.Now().Add(10 * time.Second))
			if !ok {
				c.Conn.WriteMessage(websocket.CloseMessage, []byte{})
				return
			}

			c.Conn.WriteMessage(websocket.TextMessage, message)

		case <-ticker.C:
			c.Conn.SetWriteDeadline(time.Now().Add(10 * time.Second))
			if err := c.Conn.WriteMessage(websocket.PingMessage, nil); err != nil {
				return
			}
		}
	}
}
