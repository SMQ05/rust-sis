package workflow

import (
	"context"
	"log"
	"time"

	"github.com/sis/backend/internal/models"
	"gorm.io/gorm"
)

type Scheduler struct {
	db      *gorm.DB
	service *Service
}

func NewScheduler(db *gorm.DB, service *Service) *Scheduler {
	return &Scheduler{
		db:      db,
		service: service,
	}
}

// Start runs the scheduler in a goroutine
func (s *Scheduler) Start(ctx context.Context) {
	ticker := time.NewTicker(1 * time.Hour)
	go func() {
		for {
			select {
			case <-ctx.Done():
				return
			case <-ticker.C:
				s.ProcessExpiredWorkflows(ctx)
			}
		}
	}()
}

func (s *Scheduler) ProcessExpiredWorkflows(ctx context.Context) {
	var expired []models.ApprovalWorkflow

	// Find pending workflows that have expired
	err := s.db.Where("status = ? AND expires_at < ?", models.StatusPending, time.Now()).
		Find(&expired).Error

	if err != nil {
		log.Printf("Error finding expired workflows: %v", err)
		return
	}

	for _, w := range expired {
		log.Printf("Expiring workflow %s", w.ID)

		// Auto-reject / Expire
		// We can use the service to transition to a status "expired" if we add it, or just "denied" with notes

		// Using transaction directly for simplicity here
		s.db.Transaction(func(tx *gorm.DB) error {
			tx.Model(&w).Updates(map[string]interface{}{
				"status":           "expired", // Assuming string or custom enum handling
				"resolution_notes": "Auto-expired by system scheduler",
				"decided_at":       time.Now(),
			})

			// If we had locked the user, unlock them here
			if w.Type == "soft_delete_user" {
				// tx.Model(&models.User{}).Where("id = ?", w.EntityID).Update("status", "active")
			}

			// Notify Requestor (TODO)

			return nil
		})
	}
}
