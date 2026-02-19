package handlers

import (
	"log"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/sis/backend/internal/models" // Assuming User/Tenant models are here
	"github.com/sis/backend/internal/sync"
	"gorm.io/gorm"
)

type SyncHandler struct {
	db       *gorm.DB
	resolver *sync.ConflictResolver
}

func NewSyncHandler(db *gorm.DB) *SyncHandler {
	return &SyncHandler{
		db:       db,
		resolver: sync.NewConflictResolver(),
	}
}

type SyncPushRequest struct {
	Records []sync.LocalRecord `json:"records"`
}

type SyncResponse struct {
	LocalID       uuid.UUID       `json:"local_id"`
	GlobalID      uuid.UUID       `json:"global_id"`
	Status        sync.SyncStatus `json:"status"`
	Version       int64           `json:"version"`
	ServerPayload models.JSONB    `json:"server_payload,omitempty"`
	ConflictID    *uuid.UUID      `json:"conflict_id,omitempty"`
	Message       string          `json:"message,omitempty"`
}

type SyncPushResponse struct {
	Results    []SyncResponse `json:"results"`
	ServerTime time.Time      `json:"server_time"`
}

func (h *SyncHandler) PushChanges(c *gin.Context) {
	var req SyncPushRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Context data from middleware (assuming Auth middleware sets these)
	// User extraction might need adjustment based on actual context keys
	userIDStr := c.GetString("user_id") // Assuming string or UUID in context
	userID, _ := uuid.Parse(userIDStr)

	tenantData, _ := c.Get("tenant") // Assuming tenant struct or map
	// Extract tenant ID... for now assuming we have it or can get it
	// In production code, safe assertions are needed
	tenantID := uuid.Nil
	if t, ok := tenantData.(models.Tenant); ok {
		tenantID = t.ID
	} else if tCtx, ok := tenantData.(map[string]interface{}); ok {
		// handle map
		_ = tCtx
	}

	responses := make([]SyncResponse, 0, len(req.Records))

	// Transaction handled inside loop or per batch?
	// Batch transaction is better for consistency.
	err := h.db.Transaction(func(tx *gorm.DB) error {
		for _, localRec := range req.Records {
			// Ensure record belongs to this tenant/user context security check
			localRec.TenantID = tenantID
			localRec.UserID = userID // Force overwrite with authenticated user? Or validate?

			resp := h.processSingleRecord(tx, localRec)
			responses = append(responses, resp)
		}
		return nil
	})

	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Sync transaction failed"})
		return
	}

	c.JSON(http.StatusOK, SyncPushResponse{
		Results:    responses,
		ServerTime: time.Now().UTC(),
	})
}

func (h *SyncHandler) processSingleRecord(tx *gorm.DB, local sync.LocalRecord) SyncResponse {
	// 1. Check if global record exists
	var serverRec sync.LocalRecord
	// We need to query by GlobalID if provided, or EntityID+Type unique constraint
	// If GlobalID is nil, it's a new insert attempt (or we check existence by other means)

	var err error
	if local.GlobalID != nil {
		err = tx.Where("global_id = ?", local.GlobalID).First(&serverRec).Error
	} else {
		// Try finding by EntityID + Type just in case
		err = tx.Where("entity_id = ? AND entity_type = ?", local.EntityID, local.EntityType).First(&serverRec).Error
	}

	if err == gorm.ErrRecordNotFound {
		// New record - insert
		newGlobalID := uuid.New()
		local.GlobalID = &newGlobalID
		local.Status = sync.SyncStatusSynced
		now := time.Now()
		local.ServerTS = &now

		if err := tx.Create(&local).Error; err != nil {
			log.Printf("Failed to create sync record: %v", err)
			return SyncResponse{LocalID: local.ID, Status: sync.SyncStatusRejected, Message: "Insert failed"}
		}

		// Apply to actual table (attendance/grades)
		// h.applyToDatabase(tx, local)

		return SyncResponse{
			LocalID:  local.ID, // Response uses Client's ID to map back
			GlobalID: *local.GlobalID,
			Status:   sync.SyncStatusSynced,
			Version:  local.Version,
		}
	} else if err != nil {
		return SyncResponse{LocalID: local.ID, Status: sync.SyncStatusRejected, Message: "DB error"}
	}

	// 2. Conflict detection
	if local.Version <= serverRec.Version {
		if local.Checksum == serverRec.Checksum {
			// Already synced or identical
			return SyncResponse{
				LocalID:  local.ID,
				GlobalID: *serverRec.GlobalID,
				Status:   sync.SyncStatusSynced,
				Version:  serverRec.Version,
			}
		}

		// Versions conflict or diverged
		strategy := h.resolver.GetStrategy(local.EntityType)
		resolution, _ := strategy.Resolve(local, serverRec)

		if !resolution.Resolved {
			// Manual Resolution Required
			conflictID := uuid.New()
			// Log conflict to DB...

			return SyncResponse{
				LocalID:       local.ID,
				GlobalID:      *serverRec.GlobalID,
				Status:        sync.SyncStatusConflict,
				ConflictID:    &conflictID,
				Message:       "Manual resolution required: " + resolution.Reason,
				ServerPayload: serverRec.Payload, // Send server version so client knows
			}
		}

		if resolution.Action == "accept_local" {
			// Update server record
			serverRec.Payload = local.Payload
			serverRec.Version = local.Version + 1 // Increment version
			serverRec.ModifiedAt = local.ModifiedAt

			// Update Sync Table
			tx.Save(&serverRec)
			// Apply to Business Table
			// h.applyToDatabase(tx, serverRec)

			return SyncResponse{
				LocalID:  local.ID,
				GlobalID: *serverRec.GlobalID, // Use existing GlobalID
				Status:   sync.SyncStatusSynced,
				Version:  serverRec.Version,
			}
		} else {
			// Accept Server (Reject Local)
			return SyncResponse{
				LocalID:       local.ID,
				GlobalID:      *serverRec.GlobalID,
				Status:        sync.SyncStatusSynced, // Client should update to server state
				Version:       serverRec.Version,
				ServerPayload: serverRec.Payload,
			}
		}
	}

	// 3. Local is strictly newer (local.Version > server.Version)
	// Fast-forward update
	serverRec.Payload = local.Payload
	serverRec.Version = local.Version
	serverRec.ModifiedAt = local.ModifiedAt

	tx.Save(&serverRec)
	// h.applyToDatabase(tx, serverRec)

	return SyncResponse{
		LocalID:  local.ID,
		GlobalID: *serverRec.GlobalID,
		Status:   sync.SyncStatusSynced,
		Version:  serverRec.Version,
	}
}

// Placeholder for applying changes to actual business tables
func (h *SyncHandler) applyToDatabase(tx *gorm.DB, record sync.LocalRecord) {
	// Logic to unmarshal payload and save to specific tables (Grades, Attendance, etc.)
}
