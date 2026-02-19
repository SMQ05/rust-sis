package models

import (
	"time"

	"github.com/google/uuid"
	"github.com/lib/pq"
	"gorm.io/gorm"
)

// PipelineStage represents a column in the Kanban board
type PipelineStage struct {
	ID              uuid.UUID `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	TenantID        uuid.UUID `gorm:"type:uuid;not null;index" json:"tenant_id"`
	Name            string    `gorm:"size:100;not null" json:"name"` // "Inquiry", "Applied", "Interview", "Accepted", "Enrolled"
	Color           string    `gorm:"size:20" json:"color"`          // Hex color
	Position        int       `gorm:"not null" json:"position"`      // Order
	IsSystem        bool      `gorm:"default:false" json:"is_system"`
	RequiresPayment bool      `gorm:"default:false" json:"requires_payment"`
	FormSchema      JSONB     `gorm:"type:jsonb" json:"form_schema,omitempty"`
}

// Applicant represents a potential student
type Applicant struct {
	ID       uuid.UUID `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	TenantID uuid.UUID `gorm:"type:uuid;not null;index" json:"tenant_id"`

	// Pipeline State
	CurrentStageID  uuid.UUID  `gorm:"type:uuid;not null;index" json:"current_stage_id"`
	PreviousStageID *uuid.UUID `gorm:"type:uuid" json:"previous_stage_id,omitempty"`
	StageChangedAt  time.Time  `gorm:"default:NOW()" json:"stage_changed_at"`

	// Lead Info
	Score     int    `gorm:"default:0" json:"score"`
	Source    string `gorm:"size:100" json:"source"` // Website, Referral, Agent
	UTMParams JSONB  `gorm:"type:jsonb" json:"utm_params,omitempty"`

	// Personal Data (PII)
	FirstName   string     `gorm:"size:100;not null" json:"first_name"`
	LastName    string     `gorm:"size:100;not null" json:"last_name"`
	Email       string     `gorm:"size:255;not null;index" json:"email"`
	Phone       string     `gorm:"size:50" json:"phone"`
	DateOfBirth *time.Time `json:"date_of_birth,omitempty"`
	Gender      string     `gorm:"size:20" json:"gender"`
	Address     JSONB      `gorm:"type:jsonb" json:"address,omitempty"`

	// Academic History
	PreviousSchool string `gorm:"size:255" json:"previous_school"`
	PreviousGrades JSONB  `gorm:"type:jsonb" json:"previous_grades,omitempty"`

	// Documents
	DocumentIDs pq.StringArray `gorm:"type:text[]" json:"document_ids,omitempty"`

	// Metadata
	AppliedAt   time.Time  `gorm:"default:NOW()" json:"applied_at"`
	SubmittedAt *time.Time `json:"submitted_at,omitempty"`
	PaidAt      *time.Time `json:"paid_at,omitempty"`
	EnrolledAt  *time.Time `json:"enrolled_at,omitempty"`

	// Status
	Status     string     `gorm:"size:50;default:'active'" json:"status"` // active, withdrawn, duplicate, enrolled
	AssignedTo *uuid.UUID `gorm:"type:uuid;index" json:"assigned_to,omitempty"`

	// Soft Delete
	DeletedAt gorm.DeletedAt `gorm:"index" json:"deleted_at,omitempty"`
	DeletedBy *uuid.UUID     `gorm:"type:uuid" json:"deleted_by,omitempty"`
}

// StageTransition records the history of stage moves
type StageTransition struct {
	ID          uuid.UUID  `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	ApplicantID uuid.UUID  `gorm:"type:uuid;not null;index" json:"applicant_id"`
	FromStageID *uuid.UUID `gorm:"type:uuid" json:"from_stage_id,omitempty"`
	ToStageID   uuid.UUID  `gorm:"type:uuid;not null" json:"to_stage_id"`
	ChangedBy   *uuid.UUID `gorm:"type:uuid" json:"changed_by,omitempty"` // Null for system or public form
	Note        string     `gorm:"type:text" json:"note,omitempty"`
	CreatedAt   time.Time  `gorm:"default:NOW()" json:"created_at"`
}
