package models

import (
	"time"

	"github.com/google/uuid"
)

// SubscriptionPlan represents a subscription tier
type SubscriptionPlan struct {
	ID              uuid.UUID        `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	Name            string           `gorm:"size:100;not null" json:"name"`
	Tier            SubscriptionTier `gorm:"type:varchar(20);not null;default:'free'" json:"tier"`
	MaxStudents     int              `gorm:"type:integer;not null;default:100" json:"max_students"`
	MaxCampuses     int              `gorm:"type:integer;not null;default:1" json:"max_campuses"`
	Features        JSONB            `gorm:"type:jsonb;not null;default:'{}'" json:"features"`
	PricePerStudent float64          `gorm:"type:decimal(10,2);default:0" json:"price_per_student"`
	CreatedAt       time.Time        `json:"created_at"`
	UpdatedAt       time.Time        `json:"updated_at"`
}

// Updated Tenant model matching new schema
type Tenant struct {
	ID                       uuid.UUID         `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	Subdomain                string            `gorm:"size:63;unique;not null" json:"subdomain"`
	Name                     string            `gorm:"size:255;not null" json:"name"`
	SubscriptionPlanID       *uuid.UUID        `gorm:"type:uuid" json:"subscription_plan_id,omitempty"`
	SubscriptionPlan         *SubscriptionPlan `gorm:"foreignKey:SubscriptionPlanID" json:"subscription_plan,omitempty"`
	SubscriptionTier         SubscriptionTier  `gorm:"type:varchar(50);check:subscription_tier IN ('free', 'starter', 'professional', 'enterprise')" json:"subscription_tier"`
	FeatureOverrides         JSONB             `gorm:"type:jsonb;default:'{}'" json:"feature_overrides"`
	NotificationQuotaMonthly int               `gorm:"type:integer;default:1000" json:"notification_quota_monthly"`
	NotificationQuotaUsed    int               `gorm:"type:integer;default:0" json:"notification_quota_used"`
	FeatureFlags             JSONB             `gorm:"type:jsonb;default:'{}'" json:"feature_flags"`
	DBSchema                 string            `gorm:"column:db_schema;size:63;not null" json:"db_schema"`
	APIKeyEncrypted          *string           `gorm:"type:text" json:"-"`
	IsActive                 bool              `gorm:"default:true" json:"is_active"`
	CreatedAt                time.Time         `gorm:"default:NOW()" json:"created_at"`
	DeletedAt                *time.Time        `gorm:"index" json:"deleted_at,omitempty"`
}

func (Tenant) TableName() string {
	return "tenants"
}
