package admissions

import (
	"context"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/sis/backend/internal/models"
	"gorm.io/gorm"
)

type Service struct {
	db *gorm.DB
}

func NewService(db *gorm.DB) *Service {
	return &Service{db: db}
}

// CreateApplicant handles new lead creation
func (s *Service) CreateApplicant(ctx context.Context, applicant *models.Applicant) error {
	// Validate required fields
	if applicant.TenantID == uuid.Nil {
		return fmt.Errorf("tenant_id is required")
	}
	if applicant.Email == "" {
		return fmt.Errorf("email is required")
	}

	// 1. Duplicate Detection (Simple exact match for now, fuzzy later)
	var existing models.Applicant
	if err := s.db.Where("email = ? AND tenant_id = ?", applicant.Email, applicant.TenantID).First(&existing).Error; err == nil {
		return fmt.Errorf("applicant with email %s already exists", applicant.Email)
	}

	// 2. Set Default Stage if not provided
	if applicant.CurrentStageID == uuid.Nil {
		var defaultStage models.PipelineStage
		if err := s.db.Where("tenant_id = ? AND name = ?", applicant.TenantID, "Inquiry").First(&defaultStage).Error; err != nil {
			return fmt.Errorf("default stage 'Inquiry' not found")
		}
		applicant.CurrentStageID = defaultStage.ID
	}

	// 3. Ensure ID is set
	if applicant.ID == uuid.Nil {
		applicant.ID = uuid.New()
	}

	// 4. Set timestamps
	if applicant.AppliedAt.IsZero() {
		applicant.AppliedAt = time.Now()
	}
	applicant.StageChangedAt = time.Now()

	// 5. Transaction
	return s.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(applicant).Error; err != nil {
			return err
		}

		// Record initial transition
		transition := &models.StageTransition{
			ID:          uuid.New(),
			ApplicantID: applicant.ID,
			ToStageID:   applicant.CurrentStageID,
			Note:        "Initial creation",
			CreatedAt:   time.Now(),
		}
		if err := tx.Create(transition).Error; err != nil {
			return err
		}

		return nil
	})
}

// MoveApplicant handles Kanban drag-and-drop with tenant isolation
func (s *Service) MoveApplicant(ctx context.Context, applicantID uuid.UUID, targetStageID uuid.UUID, userID uuid.UUID, note string) error {
	var applicant models.Applicant
	if err := s.db.First(&applicant, "id = ?", applicantID).Error; err != nil {
		return fmt.Errorf("applicant not found: %w", err)
	}

	oldStageID := applicant.CurrentStageID
	if oldStageID == targetStageID {
		return nil // No change
	}

	// Verify Target Stage exists and belongs to the same tenant
	var targetStage models.PipelineStage
	if err := s.db.Where("id = ? AND tenant_id = ?", targetStageID, applicant.TenantID).First(&targetStage).Error; err != nil {
		return fmt.Errorf("target stage not found or not in same tenant")
	}

	// Business rules: check payment requirement for stage transitions
	if targetStage.RequiresPayment && applicant.PaidAt == nil {
		return fmt.Errorf("payment_required: this stage requires fee payment before proceeding")
	}

	return s.db.Transaction(func(tx *gorm.DB) error {
		// Update Applicant
		updates := map[string]interface{}{
			"current_stage_id":  targetStageID,
			"previous_stage_id": oldStageID,
			"stage_changed_at":  time.Now(),
		}

		if err := tx.Model(&applicant).Updates(updates).Error; err != nil {
			return err
		}

		// Record Transition
		transition := &models.StageTransition{
			ID:          uuid.New(),
			ApplicantID: applicantID,
			FromStageID: &oldStageID,
			ToStageID:   targetStageID,
			ChangedBy:   &userID,
			Note:        note,
			CreatedAt:   time.Now(),
		}
		if err := tx.Create(transition).Error; err != nil {
			return err
		}

		return nil
	})
}

// GetPipeline returns stages with applicants for Kanban
func (s *Service) GetPipeline(ctx context.Context, tenantID uuid.UUID) ([]models.PipelineStage, error) {
	var stages []models.PipelineStage
	// Basic fetch, ideally we'd fetch applicants separately or preload efficiently
	if err := s.db.Where("tenant_id = ?", tenantID).Order("position ASC").Find(&stages).Error; err != nil {
		return nil, err
	}
	return stages, nil
}
