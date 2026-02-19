package sync

import (
	"time"

	"github.com/google/uuid"
	"github.com/sis/backend/internal/models"
)

type SyncStatus string

const (
	SyncStatusPending  SyncStatus = "pending"
	SyncStatusSynced   SyncStatus = "synced"
	SyncStatusConflict SyncStatus = "conflict"
	SyncStatusRejected SyncStatus = "rejected"
)

// LocalRecord represents a data payload from the client (Electron/Mobile)
type LocalRecord struct {
	ID           uuid.UUID    `json:"id"`                  // Client-side ID (UUID v4)
	GlobalID     *uuid.UUID   `json:"global_id,omitempty"` // Server-side ID (if synced)
	EntityType   string       `json:"entity_type"`         // "attendance", "grade"
	EntityID     uuid.UUID    `json:"entity_id"`           // The ID of the actual entity (if known) or temp ID
	TenantID     uuid.UUID    `json:"tenant_id"`
	UserID       uuid.UUID    `json:"user_id"` // Teacher/User who made change
	Payload      models.JSONB `json:"payload"`
	Checksum     string       `json:"checksum"`
	Version      int64        `json:"version"`     // Logical clock (Lamport)
	ModifiedAt   time.Time    `json:"modified_at"` // Client wall clock
	ServerTS     *time.Time   `json:"server_ts,omitempty"`
	Status       SyncStatus   `json:"status"`
	ConflictWith *uuid.UUID   `json:"conflict_with,omitempty"`
}

// ConflictRecord logs unresolved conflicts for manual resolution
type ConflictRecord struct {
	ID           uuid.UUID   `gorm:"type:uuid;primary_key"`
	LocalRecord  LocalRecord `gorm:"embedded;embeddedPrefix:local_"`
	ServerRecord LocalRecord `gorm:"embedded;embeddedPrefix:server_"`
	DetectedAt   time.Time
	Resolution   string // "pending", "resolved_local", "resolved_server"
}
