package workflow

import (
	"fmt"

	"github.com/sis/backend/internal/models"
)

type WorkflowType string

const (
	WorkflowSoftDeleteUser  WorkflowType = "soft_delete_user"
	WorkflowGradeOverride   WorkflowType = "grade_override"
	WorkflowFinancialWaiver WorkflowType = "financial_waiver"
)

// Re-defining statuses here or using models.ApprovalStatus if possible.
// Using models.ApprovalStatus to ensure consistency.

// WorkflowEngine handles state transitions
type WorkflowEngine struct{}

func NewWorkflowEngine() *WorkflowEngine {
	return &WorkflowEngine{}
}

// CanTransitionTo checks if a state transition is valid
func (we *WorkflowEngine) CanTransitionTo(currentStatus models.ApprovalStatus, newStatus models.ApprovalStatus) error {
	transitions := map[models.ApprovalStatus][]models.ApprovalStatus{
		models.StatusPending:  {models.StatusApproved, models.StatusDenied, "expired"}, // "expired" might not be in ApprovalStatus enum yet, checking models
		models.StatusApproved: {},
		models.StatusDenied:   {},
		// models.StatusExpired:  {}, // Assuming I'll add Expired to enum
	}

	validNext, ok := transitions[currentStatus]
	if !ok {
		// If current status is unknown or terminal (and not in map), no transitions allowed
		return fmt.Errorf("invalid current status or terminal state: %s", currentStatus)
	}

	for _, valid := range validNext {
		if valid == newStatus {
			return nil
		}
	}

	// Special case: Expired is not in models.ApprovalStatus enum yet, so I might need to add it or handle it as string comparison if enum is string.
	// models.ApprovalStatus is string.
	if newStatus == "expired" && currentStatus == models.StatusPending {
		return nil
	}

	return fmt.Errorf("cannot transition from %s to %s", currentStatus, newStatus)
}
