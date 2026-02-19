package workflow

import (
	"context"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/sis/backend/internal/models"
	"gorm.io/gorm"
)

type Service struct {
	db     *gorm.DB
	engine *WorkflowEngine
}

func NewService(db *gorm.DB) *Service {
	return &Service{
		db:     db,
		engine: NewWorkflowEngine(),
	}
}

// RequestSoftDelete initiates a soft delete workflow for a user
func (s *Service) RequestSoftDelete(
	ctx context.Context,
	requestorID uuid.UUID,
	targetUserID uuid.UUID,
	reason string,
) (*models.ApprovalWorkflow, error) {
	// 1. Validation Logic
	// Verify requestor is Admin (usually done in handler but double check if needed)
	// Verify target user exists

	var user models.User
	if err := s.db.WithContext(ctx).First(&user, targetUserID).Error; err != nil {
		return nil, fmt.Errorf("target user not found")
	}

	// 2. Create Workflow
	workflow := &models.ApprovalWorkflow{
		ID:              uuid.New(),
		TenantID:        user.TenantID,
		Type:            "soft_delete_user",
		Status:          models.StatusPending,
		RequestorUserID: requestorID, // Caller must ensure this matches context
		RequestorRole:   "admin",     // Simplified for now
		EntityType:      "user",
		EntityID:        targetUserID,
		RequestReason:   reason,
		ExpiresAt:       time.Now().Add(7 * 24 * time.Hour),
		EntitySnapshot:  map[string]interface{}{"user_email": user.Email, "user_role": user.Role},
	}

	// 3. Saga Transaction
	err := s.db.Transaction(func(tx *gorm.DB) error {
		// Log intent
		if err := tx.Create(workflow).Error; err != nil {
			return err
		}

		// Soft Lock User (Optional, depending on requirements)
		// e.g. tx.Model(&user).Update("status", "pending_deletion")

		return nil
	})

	return workflow, err
}

// ProcessApproval handles the approval/rejection logic
func (s *Service) ProcessApproval(
	ctx context.Context,
	workflowID uuid.UUID,
	approverID uuid.UUID,
	action models.ApprovalStatus, // Approved or Denied
	notes string,
) error {
	var workflow models.ApprovalWorkflow
	if err := s.db.First(&workflow, workflowID).Error; err != nil {
		return err
	}

	// State Transition Check
	if err := s.engine.CanTransitionTo(workflow.Status, action); err != nil {
		return err
	}

	return s.db.Transaction(func(tx *gorm.DB) error {
		now := time.Now()

		// Update Workflow
		updates := map[string]interface{}{
			"status":           action,
			"approver_user_id": approverID,
			"resolution_notes": notes,
			"decided_at":       now,
		}

		if err := tx.Model(&workflow).Updates(updates).Error; err != nil {
			return err
		}

		// Execute Side Effects
		if action == models.StatusApproved {
			if workflow.Type == "soft_delete_user" {
				// Perform Soft Delete
				if err := tx.Model(&models.User{}).
					Where("id = ?", workflow.EntityID).
					Updates(map[string]interface{}{
						"deleted_at": now,
						"deleted_by": approverID,
						"is_active":  false,
					}).Error; err != nil {
					return err
				}
			}
		}

		// Audit Log (could be async)
		// s.audit.Log(...)

		return nil
	})
}
