package audit

import (
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// AuditEvent - Write to outbox table, processed async
type AuditEvent struct {
	ID            uuid.UUID              `json:"id" gorm:"type:uuid;primary_key;default:uuid_generate_v4()"`
	TenantID      uuid.UUID              `json:"tenant_id" gorm:"type:uuid;not null;index"`
	UserID        *uuid.UUID             `json:"user_id,omitempty" gorm:"type:uuid;index"`
	EntityType    string                 `json:"entity_type" gorm:"size:50;not null;index"` // "student", "grade", "user"
	EntityID      uuid.UUID              `json:"entity_id" gorm:"type:uuid;not null;index"`
	Action        string                 `json:"action" gorm:"size:20;not null"` // "create", "update", "delete", "soft_delete"
	Diff          map[string]interface{} `json:"diff" gorm:"serializer:json"`    // Changed fields only
	IPAddress     string                 `json:"ip_address" gorm:"type:inet"`
	UserAgent     string                 `json:"user_agent" gorm:"type:text"`
	Timestamp     time.Time              `json:"timestamp" gorm:"default:NOW()"`
	Processed     bool                   `json:"processed" gorm:"default:false;index"`
}

func (AuditEvent) TableName() string {
	return "audit_events"
}

// DataArchive - Cold storage for deleted data
type DataArchive struct {
	ID            uuid.UUID              `json:"id" gorm:"type:uuid;primary_key;default:uuid_generate_v4()"`
	TenantID      uuid.UUID              `json:"tenant_id" gorm:"type:uuid;not null;index"`
	OriginalTable string                 `json:"original_table" gorm:"size:63;not null"`
	OriginalID    uuid.UUID              `json:"original_id" gorm:"type:uuid;not null"`
	Snapshot      map[string]interface{} `json:"snapshot" gorm:"serializer:json"` // Full record at deletion
	DeletedBy     uuid.UUID              `json:"deleted_by" gorm:"type:uuid"`
	DeletedAt     time.Time              `json:"deleted_at" gorm:"default:NOW()"`
}

func (DataArchive) TableName() string {
	return "data_archives"
}

// LogAudit helper function
func LogAudit(db *gorm.DB, event AuditEvent) error {
	return db.Create(&event).Error
}
