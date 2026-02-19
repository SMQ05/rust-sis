package messaging

import (
	"context"
	"fmt"
	"log"
	"time"

	"github.com/google/uuid"
	"github.com/sis/backend/internal/models"
	"gorm.io/gorm"
)

// FollowUpScheduler manages follow-up reminder scheduling
type FollowUpScheduler struct {
	db          *gorm.DB
	service     *NotificationService
	repository  *NotificationRepository
	isRunning   bool
	stopChan    chan struct{}
	interval    time.Duration
}

// NewFollowUpScheduler creates a new follow-up scheduler
func NewFollowUpScheduler(db *gorm.DB, service *NotificationService) *FollowUpScheduler {
	return &FollowUpScheduler{
		db:         db,
		service:    service,
		repository: NewNotificationRepository(db),
		stopChan:   make(chan struct{}),
		interval:   5 * time.Minute, // Check every 5 minutes
	}
}

// SetInterval sets the check interval (useful for testing)
func (s *FollowUpScheduler) SetInterval(interval time.Duration) {
	s.interval = interval
}

// Start starts the scheduler background job
func (s *FollowUpScheduler) Start() {
	if s.isRunning {
		return
	}

	s.isRunning = true
	log.Println("🚀 Follow-up scheduler started")

	// Run immediately
	go s.checkAndSchedule()

	// Then run on interval
	ticker := time.NewTicker(s.interval)
	go func() {
		for {
			select {
			case <-ticker.C:
				s.checkAndSchedule()
			case <-s.stopChan:
				ticker.Stop()
				return
			}
		}
	}()
}

// Stop stops the scheduler
func (s *FollowUpScheduler) Stop() {
	if !s.isRunning {
		return
	}

	s.isRunning = false
	close(s.stopChan)
	log.Println("🛑 Follow-up scheduler stopped")
}

// checkAndSchedule checks for leads needing reminders and schedules them
func (s *FollowUpScheduler) checkAndSchedule() {
	log.Println("🔍 Checking for leads needing follow-up reminders...")

	now := time.Now()
	
	// Find leads with next_follow_up_at in the past and not yet contacted
	var leads []models.Lead
	err := s.db.Where("next_follow_up_at <= ? AND next_follow_up_at > ?", now, now.Add(-24*time.Hour)).
		Where("deleted_at IS NULL").
		Where("status IN ?", []models.LeadStatus{models.LeadStatusNew, models.LeadStatusContacted}).
		Find(&leads).Error

	if err != nil {
		log.Printf("❌ Failed to fetch leads for follow-up: %v", err)
		return
	}

	log.Printf("📋 Found %d leads needing follow-up reminders", len(leads))

	for _, lead := range leads {
		if err := s.ScheduleFollowUpReminder(lead.ID, lead.SchoolID, *lead.NextFollowUpAt); err != nil {
			log.Printf("❌ Failed to schedule reminder for lead %s: %v", lead.ID, err)
		}
	}

	// Also check for any scheduled notifications that need to be published
	s.publishPendingNotifications()
}

// ScheduleFollowUpReminder schedules a follow-up reminder for a lead
func (s *FollowUpScheduler) ScheduleFollowUpReminder(leadID, schoolID uuid.UUID, scheduledAt time.Time) error {
	// Check if a reminder is already scheduled for this lead
	existing, err := s.repository.GetScheduledNotificationsForLead(leadID)
	if err != nil {
		return fmt.Errorf("failed to check existing notifications: %w", err)
	}

	for _, n := range existing {
		if n.Type == NotificationTypeFollowUpReminder {
			// Already scheduled, don't duplicate
			return nil
		}
	}

	// Fetch lead details for personalized message
	var lead models.Lead
	if err := s.db.Where("id = ?", leadID).First(&lead).Error; err != nil {
		return fmt.Errorf("failed to fetch lead: %w", err)
	}

	// Create database record
	notification := &ScheduledNotification{
		LeadID:      leadID,
		SchoolID:    schoolID,
		Type:        NotificationTypeFollowUpReminder,
		Payload:     JSONB{
			"subject": fmt.Sprintf("Follow-up Reminder: %s %s", lead.FirstName, lead.LastName),
			"body":    fmt.Sprintf("Time to follow up with %s %s", lead.FirstName, lead.LastName),
		},
		ScheduledAt: scheduledAt,
	}

	if err := s.repository.CreateScheduledNotification(notification); err != nil {
		return fmt.Errorf("failed to create scheduled notification record: %w", err)
	}

	// Schedule via RabbitMQ
	payload := NotificationPayload{
		Subject:  fmt.Sprintf("Follow-up Reminder: %s %s", lead.FirstName, lead.LastName),
		Body:     fmt.Sprintf("Time to follow up with %s %s", lead.FirstName, lead.LastName),
		Channels: []string{string(models.ChannelEmail)},
	}

	if err := s.service.ScheduleNotification(leadID, schoolID, NotificationTypeFollowUpReminder, payload, scheduledAt); err != nil {
		return fmt.Errorf("failed to schedule notification: %w", err)
	}

	log.Printf("✅ Scheduled follow-up reminder for lead %s at %s", leadID, scheduledAt)
	return nil
}

// CancelScheduledReminder cancels a pending reminder by ID
func (s *FollowUpScheduler) CancelScheduledReminder(notificationID uuid.UUID) error {
	if err := s.repository.CancelNotification(notificationID); err != nil {
		return fmt.Errorf("failed to cancel notification: %w", err)
	}

	log.Printf("✅ Cancelled scheduled reminder %s", notificationID)
	return nil
}

// CancelRemindersForLead cancels all pending reminders for a lead
func (s *FollowUpScheduler) CancelRemindersForLead(leadID uuid.UUID) error {
	if err := s.repository.CancelNotificationsForLead(leadID); err != nil {
		return fmt.Errorf("failed to cancel notifications for lead: %w", err)
	}

	log.Printf("✅ Cancelled all reminders for lead %s", leadID)
	return nil
}

// publishPendingNotifications publishes notifications that are due
func (s *FollowUpScheduler) publishPendingNotifications() {
	now := time.Now()
	
	notifications, err := s.repository.GetPendingNotificationsBefore(now)
	if err != nil {
		log.Printf("❌ Failed to fetch pending notifications: %v", err)
		return
	}

	for _, notification := range notifications {
		payload := NotificationPayload{
			Subject: notification.Payload["subject"].(string),
			Body:    notification.Payload["body"].(string),
			Channels: []string{string(models.ChannelEmail)},
		}

		if err := s.service.SendImmediateNotification(
			notification.LeadID,
			notification.SchoolID,
			notification.Type,
			payload,
		); err != nil {
			log.Printf("❌ Failed to publish notification %s: %v", notification.ID, err)
			continue
		}

		// Mark as sent
		if err := s.repository.MarkAsSent(notification.ID); err != nil {
			log.Printf("❌ Failed to mark notification %s as sent: %v", notification.ID, err)
		}
	}

	if len(notifications) > 0 {
		log.Printf("📤 Published %d pending notifications", len(notifications))
	}
}

// GetScheduledReminders returns scheduled reminders for a lead
func (s *FollowUpScheduler) GetScheduledReminders(leadID uuid.UUID) ([]ScheduledNotification, error) {
	return s.repository.GetScheduledNotificationsForLead(leadID)
}

// GetReminderByID returns a reminder by ID
func (s *FollowUpScheduler) GetReminderByID(id uuid.UUID) (*ScheduledNotification, error) {
	return s.repository.GetScheduledNotificationByID(id)
}

// ReminderStats holds statistics about reminders
type ReminderStats struct {
	TotalScheduled    int64     `json:"total_scheduled"`
	TotalSent         int64     `json:"total_sent"`
	TotalCancelled    int64     `json:"total_cancelled"`
	PendingCount      int64     `json:"pending_count"`
	OverdueCount      int64     `json:"overdue_count"`
}

// GetStats returns statistics about reminders
func (s *FollowUpScheduler) GetStats(schoolID uuid.UUID) (*ReminderStats, error) {
	stats := &ReminderStats{}

	// Total scheduled
	s.db.Model(&ScheduledNotification{}).
		Where("school_id = ?", schoolID).
		Count(&stats.TotalScheduled)

	// Total sent
	s.db.Model(&ScheduledNotification{}).
		Where("school_id = ? AND sent_at IS NOT NULL", schoolID).
		Count(&stats.TotalSent)

	// Total cancelled
	s.db.Model(&ScheduledNotification{}).
		Where("school_id = ? AND cancelled_at IS NOT NULL", schoolID).
		Count(&stats.TotalCancelled)

	// Pending count
	s.db.Model(&ScheduledNotification{}).
		Where("school_id = ? AND sent_at IS NULL AND cancelled_at IS NULL AND scheduled_at > ?", schoolID, time.Now()).
		Count(&stats.PendingCount)

	// Overdue count
	s.db.Model(&ScheduledNotification{}).
		Where("school_id = ? AND sent_at IS NULL AND cancelled_at IS NULL AND scheduled_at <= ?", schoolID, time.Now()).
		Count(&stats.OverdueCount)

	return stats, nil
}

// AutoScheduleFollowUps automatically schedules follow-ups for new leads
func (s *FollowUpScheduler) AutoScheduleFollowUps(ctx context.Context) {
	ticker := time.NewTicker(1 * time.Hour)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			s.scheduleAutoFollowUps()
		}
	}
}

// scheduleAutoFollowUps schedules automatic follow-ups for leads that don't have one
func (s *FollowUpScheduler) scheduleAutoFollowUps() {
	// Find new leads without a next_follow_up_at set
	var leads []models.Lead
	nextFollowUp := time.Now().Add(24 * time.Hour) // Default: 24 hours

	err := s.db.Where("next_follow_up_at IS NULL").
		Where("status = ?", models.LeadStatusNew).
		Where("deleted_at IS NULL").
		Where("created_at <= ?", time.Now().Add(-1*time.Hour)). // Leads older than 1 hour
		Find(&leads).Error

	if err != nil {
		log.Printf("❌ Failed to fetch leads for auto-scheduling: %v", err)
		return
	}

	for _, lead := range leads {
		// Update lead with next follow-up
		s.db.Model(&lead).Update("next_follow_up_at", nextFollowUp)
		
		// Schedule reminder
		if err := s.ScheduleFollowUpReminder(lead.ID, lead.SchoolID, nextFollowUp); err != nil {
			log.Printf("❌ Failed to auto-schedule follow-up for lead %s: %v", lead.ID, err)
		}
	}

	if len(leads) > 0 {
		log.Printf("✅ Auto-scheduled follow-ups for %d new leads", len(leads))
	}
}

// RescheduleMissedFollowUps reschedules follow-ups that were missed
func (s *FollowUpScheduler) RescheduleMissedFollowUps() error {
	// Find leads with overdue follow-ups
	var leads []models.Lead
	
	err := s.db.Where("next_follow_up_at < ?", time.Now().Add(-1*time.Hour)).
		Where("deleted_at IS NULL").
		Where("status IN ?", []models.LeadStatus{models.LeadStatusNew, models.LeadStatusContacted}).
		Find(&leads).Error

	if err != nil {
		return fmt.Errorf("failed to fetch missed follow-ups: %w", err)
	}

	rescheduledCount := 0
	for _, lead := range leads {
		// Check if reminder already sent
		notifications, _ := s.repository.GetScheduledNotificationsForLead(lead.ID)
		sent := false
		for _, n := range notifications {
			if n.Type == NotificationTypeFollowUpReminder && n.SentAt != nil {
				sent = true
				break
			}
		}

		if !sent {
			// Reschedule for now + 1 hour
			newTime := time.Now().Add(1 * time.Hour)
			s.db.Model(&lead).Update("next_follow_up_at", newTime)
			
			if err := s.ScheduleFollowUpReminder(lead.ID, lead.SchoolID, newTime); err != nil {
				log.Printf("❌ Failed to reschedule follow-up for lead %s: %v", lead.ID, err)
				continue
			}
			rescheduledCount++
		}
	}

	if rescheduledCount > 0 {
		log.Printf("✅ Rescheduled %d missed follow-ups", rescheduledCount)
	}

	return nil
}
