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
	// 1. Duplicate Detection (Simple exact match for now, fuzzy later)
	var existing models.Applicant
	if err := s.db.Where("email = ? AND tenant_id = ?", applicant.Email, applicant.TenantID).First(&existing).Error; err == nil {
		return fmt.Errorf("applicant with email %s already exists", applicant.Email)
	}

	// 2. Set Default Stage if not provided
	if applicant.CurrentStageID == uuid.Nil {
		var defaultStage models.PipelineStage
		if err := s.db.Where("tenant_id = ? AND name = ?", applicant.TenantID, "Inquiry").First(&defaultStage).Error; err != nil {
			// Fallback or error if stages not seeded
			return fmt.Errorf("default stage 'Inquiry' not found")
		}
		applicant.CurrentStageID = defaultStage.ID
	}

	// 3. Round Robin Assignment (Simplified)
	// In real impl, query users with role 'admission_staff' and pick next
	// applicant.AssignedTo = s.getNextAvailableAgent(applicant.TenantID)

	// 4. Transaction
	return s.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(applicant).Error; err != nil {
			return err
		}

		// Record initial transition
		transition := &models.StageTransition{
			ApplicantID: applicant.ID,
			ToStageID:   applicant.CurrentStageID,
			Note:        "Initial creation",
		}
		if err := tx.Create(transition).Error; err != nil {
			return err
		}

		return nil
	})
}

// MoveApplicant handles Kanban drag-and-drop
func (s *Service) MoveApplicant(ctx context.Context, applicantID uuid.UUID, targetStageID uuid.UUID, userID uuid.UUID, note string) error {
	var applicant models.Applicant
	if err := s.db.First(&applicant, applicantID).Error; err != nil {
		return err
	}

	oldStageID := applicant.CurrentStageID
	if oldStageID == targetStageID {
		return nil // No change
	}

	// Verify Target Stage exists
	var targetStage models.PipelineStage
	if err := s.db.First(&targetStage, targetStageID).Error; err != nil {
		return err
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
			ApplicantID: applicantID,
			FromStageID: &oldStageID,
			ToStageID:   targetStageID,
			ChangedBy:   &userID,
			Note:        note,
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
