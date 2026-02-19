package messaging

import (
	"encoding/json"
	"fmt"
	"log"
	"time"

	"github.com/google/uuid"
	"github.com/rabbitmq/amqp091-go"
	"github.com/sis/backend/internal/models"
	"gorm.io/gorm"
)

// NotificationService handles notification processing and delivery
type NotificationService struct {
	rabbitmq    *RabbitMQ
	db          *gorm.DB
	consumerTag string
	isRunning   bool
	stopChan    chan struct{}
	workers     int
}

// NewNotificationService creates a new notification service
func NewNotificationService(rabbitmq *RabbitMQ, db *gorm.DB) *NotificationService {
	return &NotificationService{
		rabbitmq:    rabbitmq,
		db:          db,
		consumerTag: fmt.Sprintf("notification-service-%s", uuid.New().String()[:8]),
		stopChan:    make(chan struct{}),
		workers:     5, // Number of concurrent workers
	}
}

// StartConsumer starts the notification consumer with multiple workers
func (s *NotificationService) StartConsumer() error {
	if s.isRunning {
		return fmt.Errorf("consumer is already running")
	}

	deliveries, err := s.rabbitmq.ConsumeNotifications()
	if err != nil {
		return fmt.Errorf("failed to start consuming: %w", err)
	}

	s.isRunning = true
	log.Printf("🚀 Notification service started with %d workers", s.workers)

	// Start worker pool
	for i := 0; i < s.workers; i++ {
		go s.worker(i, deliveries)
	}

	return nil
}

// Stop stops the notification consumer
func (s *NotificationService) Stop() {
	if !s.isRunning {
		return
	}

	s.isRunning = false
	close(s.stopChan)
	log.Println("🛑 Notification service stopped")
}

// worker processes messages from the delivery channel
func (s *NotificationService) worker(id int, deliveries <-chan amqp091.Delivery) {
	log.Printf("👷 Worker %d started", id)
	
	for {
		select {
		case <-s.stopChan:
			log.Printf("👷 Worker %d stopped", id)
			return
			
		case delivery, ok := <-deliveries:
			if !ok {
				log.Printf("👷 Worker %d: delivery channel closed", id)
				return
			}
			
			if err := s.processDelivery(delivery); err != nil {
				log.Printf("❌ Worker %d: error processing delivery: %v", id, err)
			}
		}
	}
}

// processDelivery processes a single delivery
func (s *NotificationService) processDelivery(delivery amqp091.Delivery) error {
	var message NotificationMessage
	if err := json.Unmarshal(delivery.Body, &message); err != nil {
		// Invalid message format, reject without requeue
		s.rabbitmq.Nack(delivery.DeliveryTag, false)
		return fmt.Errorf("failed to unmarshal message: %w", err)
	}

	// Process the notification
	if err := s.ProcessNotification(&message); err != nil {
		log.Printf("❌ Failed to process notification %s: %v", message.ID, err)
		
		// Check if we should retry
		retryCount := getRetryCount(delivery.Headers)
		if retryCount < 3 {
			// Requeue for retry
			s.rabbitmq.Nack(delivery.DeliveryTag, true)
			return nil
		}
		
		// Max retries reached, reject and send to DLQ
		s.rabbitmq.Nack(delivery.DeliveryTag, false)
		return nil
	}

	// Successfully processed, acknowledge
	if err := s.rabbitmq.Ack(delivery.DeliveryTag); err != nil {
		return fmt.Errorf("failed to ack message: %w", err)
	}

	return nil
}

// getRetryCount extracts retry count from message headers
func getRetryCount(headers amqp091.Table) int {
	if headers == nil {
		return 0
	}
	
	if count, ok := headers["x-retry-count"].(int64); ok {
		return int(count)
	}
	if count, ok := headers["x-retry-count"].(int32); ok {
		return int(count)
	}
	return 0
}

// ProcessNotification handles the actual notification logic
func (s *NotificationService) ProcessNotification(message *NotificationMessage) error {
	log.Printf("📧 Processing notification %s of type %s for lead %s", 
		message.ID, message.Type, message.LeadID)

	// Fetch lead details
	var lead models.Lead
	if err := s.db.Where("id = ? AND deleted_at IS NULL", message.LeadID).
		Preload("School").
		First(&lead).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			// Lead deleted, mark as processed
			return nil
		}
		return fmt.Errorf("failed to fetch lead: %w", err)
	}

	// Fetch notification config for school
	var config models.NotificationConfig
	if err := s.db.Where("school_id = ? AND is_enabled = true", message.SchoolID).
		First(&config).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			log.Printf("⚠️ No notification config found for school %s", message.SchoolID)
			return nil // No config means no notification needed
		}
		return fmt.Errorf("failed to fetch notification config: %w", err)
	}

	// Check quota
	if config.QuotaUsed >= config.MonthlyQuota {
		log.Printf("⚠️ Monthly quota exceeded for school %s", message.SchoolID)
		return fmt.Errorf("monthly quota exceeded")
	}

	// Process based on notification type
	switch message.Type {
	case NotificationTypeFollowUpReminder:
		return s.processFollowUpReminder(&lead, message, &config)
	case NotificationTypeApplicationDeadline:
		return s.processApplicationDeadline(&lead, message, &config)
	case NotificationTypePaymentReminder:
		return s.processPaymentReminder(&lead, message, &config)
	case NotificationTypeDocumentReminder:
		return s.processDocumentReminder(&lead, message, &config)
	case NotificationTypeStatusUpdate:
		return s.processStatusUpdate(&lead, message, &config)
	case NotificationTypeWelcomeMessage:
		return s.processWelcomeMessage(&lead, message, &config)
	case NotificationTypeApprovalRequest:
		return s.processApprovalRequest(message, &config)
	default:
		return fmt.Errorf("unknown notification type: %s", message.Type)
	}
}

// processFollowUpReminder handles follow-up reminder notifications
func (s *NotificationService) processFollowUpReminder(lead *models.Lead, message *NotificationMessage, config *models.NotificationConfig) error {
	// Build notification content
	subject := fmt.Sprintf("Follow-up Reminder: %s %s", lead.FirstName, lead.LastName)
	body := fmt.Sprintf("This is a reminder to follow up with %s %s regarding their inquiry for grade %s.",
		lead.FirstName, lead.LastName, lead.GradeApplying)

	if lead.AssignedTo != nil {
		body += fmt.Sprintf("\n\nAssigned to: %s %s", lead.AssignedTo.FirstName, lead.AssignedTo.LastName)
	}

	// Use payload subject/body if provided
	if message.Payload.Subject != "" {
		subject = message.Payload.Subject
	}
	if message.Payload.Body != "" {
		body = message.Payload.Body
	}

	// Send notification through configured channels
	return s.sendNotification(lead, config, subject, body, message.Payload.Channels)
}

// processApplicationDeadline handles application deadline notifications
func (s *NotificationService) processApplicationDeadline(lead *models.Lead, message *NotificationMessage, config *models.NotificationConfig) error {
	// Fetch application details
	var application models.Application
	if err := s.db.Where("lead_id = ?", lead.ID).First(&application).Error; err != nil {
		return fmt.Errorf("failed to fetch application: %w", err)
	}

	subject := "Application Deadline Approaching"
	body := fmt.Sprintf("Dear %s,\n\nYour application for grade %s is incomplete. Please complete it before the deadline.",
		lead.FirstName, lead.GradeApplying)

	return s.sendNotification(lead, config, subject, body, message.Payload.Channels)
}

// processPaymentReminder handles payment reminder notifications
func (s *NotificationService) processPaymentReminder(lead *models.Lead, message *NotificationMessage, config *models.NotificationConfig) error {
	subject := "Payment Reminder"
	body := fmt.Sprintf("Dear %s,\n\nThis is a friendly reminder about the pending payment for your application.",
		lead.FirstName)

	return s.sendNotification(lead, config, subject, body, message.Payload.Channels)
}

// processDocumentReminder handles document reminder notifications
func (s *NotificationService) processDocumentReminder(lead *models.Lead, message *NotificationMessage, config *models.NotificationConfig) error {
	subject := "Documents Required"
	body := fmt.Sprintf("Dear %s,\n\nPlease upload the required documents to complete your application.",
		lead.FirstName)

	return s.sendNotification(lead, config, subject, body, message.Payload.Channels)
}

// processStatusUpdate handles status update notifications
func (s *NotificationService) processStatusUpdate(lead *models.Lead, message *NotificationMessage, config *models.NotificationConfig) error {
	subject := "Application Status Update"
	body := fmt.Sprintf("Dear %s,\n\nThere has been an update to your application. Please check your portal for details.",
		lead.FirstName)

	return s.sendNotification(lead, config, subject, body, message.Payload.Channels)
}

// processWelcomeMessage handles welcome notifications
func (s *NotificationService) processWelcomeMessage(lead *models.Lead, message *NotificationMessage, config *models.NotificationConfig) error {
	schoolName := ""
	if lead.School != nil {
		schoolName = lead.School.Name
	}
	
	subject := fmt.Sprintf("Welcome to %s!", schoolName)
	body := fmt.Sprintf("Dear %s,\n\nThank you for your interest in %s. We have received your inquiry and will contact you shortly.",
		lead.FirstName, schoolName)

	return s.sendNotification(lead, config, subject, body, message.Payload.Channels)
}

// processApprovalRequest handles approval request notifications
func (s *NotificationService) processApprovalRequest(message *NotificationMessage, config *models.NotificationConfig) error {
	// Fetch approval workflow details
	var workflow models.ApprovalWorkflow
	if err := s.db.Where("id = ?", message.LeadID).First(&workflow).Error; err != nil {
		return fmt.Errorf("failed to fetch workflow: %w", err)
	}

	// Fetch requestor details
	var requestor models.User
	if err := s.db.Where("id = ?", workflow.RequestorUserID).First(&requestor).Error; err != nil {
		return fmt.Errorf("failed to fetch requestor: %w", err)
	}

	subject := "Approval Request"
	body := fmt.Sprintf("An approval request has been submitted by %s %s for %s action on %s.",
		requestor.FirstName, requestor.LastName, workflow.Action, workflow.EntityType)

	// Find approvers for this school
	var approvers []models.User
	s.db.Where("school_id = ? AND role IN ?", message.SchoolID, []models.UserRole{models.RoleInstituteOwner, models.RoleCampusHead}).
		Find(&approvers)

	sentCount := 0
	for _, approver := range approvers {
		// Send to each approver
		log.Printf("📧 Sending approval request to %s %s", approver.FirstName, approver.LastName)
		// Use message payload channels or default to email
		channels := message.Payload.Channels
		if len(channels) == 0 {
			channels = []string{string(models.ChannelEmail)}
		}
		
		for _, channel := range channels {
			switch channel {
			case string(models.ChannelEmail):
				if approver.Email != "" {
					s.sendEmail(approver.Email, subject, body, config)
					sentCount++
				}
			}
		}
	}

	// Update quota
	s.db.Model(config).Update("quota_used", gorm.Expr("quota_used + ?", sentCount))

	return nil
}

// sendNotification sends notification through configured channels
func (s *NotificationService) sendNotification(lead *models.Lead, config *models.NotificationConfig, subject, body string, channels []string) error {
	// Determine channels to use
	if len(channels) == 0 {
		channels = []string{string(models.ChannelEmail)}
	}

	for _, channel := range channels {
		switch channel {
		case string(models.ChannelEmail):
			if lead.Email != "" {
				s.sendEmail(lead.Email, subject, body, config)
			}
		case string(models.ChannelSMS):
			if lead.Phone != "" {
				s.sendSMS(lead.Phone, body, config)
			}
		case string(models.ChannelWhatsApp):
			if lead.Phone != "" {
				s.sendWhatsApp(lead.Phone, body, config)
			}
		}
	}

	// Update quota
	return s.db.Model(config).Update("quota_used", gorm.Expr("quota_used + ?", len(channels))).Error
}

// sendEmail sends an email notification
func (s *NotificationService) sendEmail(to, subject, body string, config *models.NotificationConfig) error {
	// TODO: Integrate with email provider (SendGrid, AWS SES, etc.)
	log.Printf("📧 [EMAIL] To: %s, Subject: %s", to, subject)
	return nil
}

// sendSMS sends an SMS notification
func (s *NotificationService) sendSMS(to, body string, config *models.NotificationConfig) error {
	// TODO: Integrate with SMS provider (Twilio, etc.)
	log.Printf("📱 [SMS] To: %s, Body: %s", to, body[:min(len(body), 50)])
	return nil
}

// sendWhatsApp sends a WhatsApp notification
func (s *NotificationService) sendWhatsApp(to, body string, config *models.NotificationConfig) error {
	// TODO: Integrate with WhatsApp Business API
	log.Printf("💬 [WhatsApp] To: %s, Body: %s", to, body[:min(len(body), 50)])
	return nil
}

// ScheduleNotification schedules a notification for later delivery
func (s *NotificationService) ScheduleNotification(leadID, schoolID uuid.UUID, notificationType NotificationType, payload NotificationPayload, scheduledAt time.Time) error {
	message := &NotificationMessage{
		ID:          uuid.New(),
		LeadID:      leadID,
		SchoolID:    schoolID,
		Type:        notificationType,
		Payload:     payload,
		ScheduledAt: &scheduledAt,
		CreatedAt:   time.Now(),
	}

	delay := time.Until(scheduledAt)
	if delay <= 0 {
		// Immediate delivery
		return s.rabbitmq.PublishNotification(message)
	}

	// Delayed delivery
	return s.rabbitmq.PublishDelayedNotification(message, delay)
}

// SendImmediateNotification sends a notification immediately
func (s *NotificationService) SendImmediateNotification(leadID, schoolID uuid.UUID, notificationType NotificationType, payload NotificationPayload) error {
	message := &NotificationMessage{
		ID:        uuid.New(),
		LeadID:    leadID,
		SchoolID:  schoolID,
		Type:      notificationType,
		Payload:   payload,
		CreatedAt: time.Now(),
	}

	return s.rabbitmq.PublishNotification(message)
}

// GetQueueStats returns statistics about the notification queues
func (s *NotificationService) GetQueueStats() (map[string]interface{}, error) {
	notificationCount, err := s.rabbitmq.GetMessageCount(NotificationsQueue)
	if err != nil {
		return nil, fmt.Errorf("failed to get notification count: %w", err)
	}

	delayedCount, err := s.rabbitmq.GetMessageCount(DelayedQueue)
	if err != nil {
		return nil, fmt.Errorf("failed to get delayed count: %w", err)
	}

	dlqCount, err := s.rabbitmq.GetMessageCount(DeadLetterQueue)
	if err != nil {
		return nil, fmt.Errorf("failed to get dlq count: %w", err)
	}

	return map[string]interface{}{
		"notifications_pending": notificationCount,
		"delayed_pending":       delayedCount,
		"dead_letter_count":     dlqCount,
		"is_connected":          s.rabbitmq.IsConnected(),
	}, nil
}

func min(a, b int) int {
	if a < b {
		return a
	}
	return b
}

// NotificationRepository provides database operations for notifications
type NotificationRepository struct {
	db *gorm.DB
}

// NewNotificationRepository creates a new notification repository
func NewNotificationRepository(db *gorm.DB) *NotificationRepository {
	return &NotificationRepository{db: db}
}

// ScheduledNotification represents a scheduled notification record in the database
type ScheduledNotification struct {
	ID          uuid.UUID        `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	LeadID      uuid.UUID        `gorm:"type:uuid;not null;index" json:"lead_id"`
	SchoolID    uuid.UUID        `gorm:"type:uuid;not null;index" json:"school_id"`
	Type        NotificationType `gorm:"type:varchar(50);not null" json:"type"`
	Payload     JSONB            `gorm:"type:jsonb" json:"payload"`
	ScheduledAt time.Time        `gorm:"not null;index" json:"scheduled_at"`
	SentAt      *time.Time       `json:"sent_at,omitempty"`
	CancelledAt *time.Time       `json:"cancelled_at,omitempty"`
	CreatedAt   time.Time        `json:"created_at"`
	UpdatedAt   time.Time        `json:"updated_at"`
}

// TableName returns the table name for ScheduledNotification
func (ScheduledNotification) TableName() string {
	return "scheduled_notifications"
}

// CreateScheduledNotification creates a record for a scheduled notification
func (r *NotificationRepository) CreateScheduledNotification(notification *ScheduledNotification) error {
	return r.db.Create(notification).Error
}

// GetScheduledNotificationsForLead returns pending notifications for a lead
func (r *NotificationRepository) GetScheduledNotificationsForLead(leadID uuid.UUID) ([]ScheduledNotification, error) {
	var notifications []ScheduledNotification
	err := r.db.Where("lead_id = ? AND sent_at IS NULL AND cancelled_at IS NULL", leadID).
		Order("scheduled_at ASC").
		Find(&notifications).Error
	return notifications, err
}

// GetScheduledNotificationByID returns a notification by ID
func (r *NotificationRepository) GetScheduledNotificationByID(id uuid.UUID) (*ScheduledNotification, error) {
	var notification ScheduledNotification
	err := r.db.Where("id = ?", id).First(&notification).Error
	if err != nil {
		return nil, err
	}
	return &notification, nil
}

// MarkAsSent marks a notification as sent
func (r *NotificationRepository) MarkAsSent(id uuid.UUID) error {
	now := time.Now()
	return r.db.Model(&ScheduledNotification{}).
		Where("id = ?", id).
		Update("sent_at", now).Error
}

// CancelNotification cancels a scheduled notification
func (r *NotificationRepository) CancelNotification(id uuid.UUID) error {
	now := time.Now()
	return r.db.Model(&ScheduledNotification{}).
		Where("id = ? AND sent_at IS NULL AND cancelled_at IS NULL", id).
		Update("cancelled_at", now).Error
}

// CancelNotificationsForLead cancels all pending notifications for a lead
func (r *NotificationRepository) CancelNotificationsForLead(leadID uuid.UUID) error {
	now := time.Now()
	return r.db.Model(&ScheduledNotification{}).
		Where("lead_id = ? AND sent_at IS NULL AND cancelled_at IS NULL", leadID).
		Update("cancelled_at", now).Error
}

// GetPendingNotificationsBefore returns notifications scheduled before a given time
func (r *NotificationRepository) GetPendingNotificationsBefore(before time.Time) ([]ScheduledNotification, error) {
	var notifications []ScheduledNotification
	err := r.db.Where("scheduled_at <= ? AND sent_at IS NULL AND cancelled_at IS NULL", before).
		Find(&notifications).Error
	return notifications, err
}

// JSONB type for PostgreSQL JSONB columns
type JSONB map[string]interface{}

// Value implements the driver.Valuer interface
func (j JSONB) Value() (interface{}, error) {
	if j == nil {
		return nil, nil
	}
	return json.Marshal(j)
}

// Scan implements the sql.Scanner interface
func (j *JSONB) Scan(value interface{}) error {
	if value == nil {
		*j = nil
		return nil
	}
	bytes, ok := value.([]byte)
	if !ok {
		return fmt.Errorf("type assertion to []byte failed")
	}
	return json.Unmarshal(bytes, j)
}
