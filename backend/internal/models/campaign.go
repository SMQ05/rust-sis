package models

import (
	"time"

	"github.com/google/uuid"
)

// Campaign represents a marketing campaign
type Campaign struct {
	ID        uuid.UUID      `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	SchoolID  uuid.UUID      `gorm:"type:uuid;not null" json:"school_id"`
	Name      string         `gorm:"size:255;not null" json:"name"`
	Type      string         `gorm:"size:50;not null" json:"type"` // email, sms, whatsapp
	Status    string         `gorm:"size:20;default:'draft'" json:"status"`
	Steps     []CampaignStep `gorm:"foreignKey:CampaignID" json:"steps"`
	CreatedAt time.Time      `json:"created_at"`
	UpdatedAt time.Time      `json:"updated_at"`
}

// CampaignStep represents a step in a campaign
type CampaignStep struct {
	ID         uuid.UUID `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	CampaignID uuid.UUID `gorm:"type:uuid;not null" json:"campaign_id"`
	Name       string    `gorm:"size:255;not null" json:"name"`
	Type       string    `gorm:"size:50;not null" json:"type"` // message, delay, condition
	Content    JSONB     `gorm:"type:jsonb" json:"content"`
	Order      int       `gorm:"type:integer" json:"order"`
	CreatedAt  time.Time `json:"created_at"`
}

// LeadCampaignProgress tracks a lead's progress in a campaign
type LeadCampaignProgress struct {
	ID            uuid.UUID  `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	LeadID        uuid.UUID  `gorm:"type:uuid;not null" json:"lead_id"`
	CampaignID    uuid.UUID  `gorm:"type:uuid;not null" json:"campaign_id"`
	CurrentStepID *uuid.UUID `gorm:"type:uuid" json:"current_step_id"`
	Status        string     `gorm:"size:20;default:'active'" json:"status"` // active, completed, dropped
	StartedAt     time.Time  `gorm:"default:NOW()" json:"started_at"`
	LastActivity  time.Time  `gorm:"default:NOW()" json:"last_activity"`
}
