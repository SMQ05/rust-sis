package websocket

import (
	"encoding/json"
	"time"

	"github.com/google/uuid"
	"github.com/sis/backend/internal/models"
)

// MessageType represents the type of WebSocket message
type MessageType string

const (
	// Lead events
	MessageTypeLeadUpdated MessageType = "LEAD_UPDATED"
	MessageTypeLeadCreated MessageType = "LEAD_CREATED"
	MessageTypeLeadDeleted MessageType = "LEAD_DELETED"
	MessageTypeLeadMoved   MessageType = "LEAD_MOVED"

	// Connection events
	MessageTypeConnected    MessageType = "CONNECTED"
	MessageTypeDisconnected MessageType = "DISCONNECTED"
	MessageTypeError        MessageType = "ERROR"
	MessageTypePing         MessageType = "PING"
	MessageTypePong         MessageType = "PONG"

	// User presence events
	MessageTypeUserJoined  MessageType = "USER_JOINED"
	MessageTypeUserLeft    MessageType = "USER_LEFT"
	MessageTypeTypingStart MessageType = "TYPING_START"
	MessageTypeTypingStop  MessageType = "TYPING_STOP"
)

// WebSocketMessage is the base message structure
type WebSocketMessage struct {
	Type      MessageType     `json:"type"`
	Payload   json.RawMessage `json:"payload"`
	Timestamp time.Time       `json:"timestamp"`
	UserID    uuid.UUID       `json:"user_id,omitempty"`
	SchoolID  uuid.UUID       `json:"school_id,omitempty"`
}

// NewWebSocketMessage creates a new WebSocket message
func NewWebSocketMessage(msgType MessageType, payload interface{}) (*WebSocketMessage, error) {
	payloadBytes, err := json.Marshal(payload)
	if err != nil {
		return nil, err
	}

	return &WebSocketMessage{
		Type:      msgType,
		Payload:   payloadBytes,
		Timestamp: time.Now().UTC(),
	}, nil
}

// LeadUpdatePayload contains data for lead update events
type LeadUpdatePayload struct {
	Lead   models.Lead `json:"lead"`
	UserID uuid.UUID   `json:"user_id"`
	// ChangedFields contains the names of fields that were modified
	ChangedFields []string `json:"changed_fields,omitempty"`
}

// LeadCreatePayload contains data for lead creation events
type LeadCreatePayload struct {
	Lead   models.Lead `json:"lead"`
	UserID uuid.UUID   `json:"user_id"`
}

// LeadDeletePayload contains data for lead deletion events
type LeadDeletePayload struct {
	LeadID      uuid.UUID `json:"lead_id"`
	UserID      uuid.UUID `json:"user_id"`
	StudentName string    `json:"student_name,omitempty"`
}

// LeadMovePayload contains data for lead status change (Kanban move) events
type LeadMovePayload struct {
	LeadID    uuid.UUID         `json:"lead_id"`
	OldStatus models.LeadStatus `json:"old_status"`
	NewStatus models.LeadStatus `json:"new_status"`
	UserID    uuid.UUID         `json:"user_id"`
	UserName  string            `json:"user_name,omitempty"`
	Lead      *models.Lead      `json:"lead,omitempty"`
}

// ConnectedPayload sent when client connects successfully
type ConnectedPayload struct {
	UserID   uuid.UUID `json:"user_id"`
	SchoolID uuid.UUID `json:"school_id"`
	Role     string    `json:"role"`
	Message  string    `json:"message"`
}

// ErrorPayload for error messages
type ErrorPayload struct {
	Code    string `json:"code"`
	Message string `json:"message"`
}

// UserPresencePayload for user join/leave events
type UserPresencePayload struct {
	UserID   uuid.UUID `json:"user_id"`
	UserName string    `json:"user_name"`
	Role     string    `json:"role"`
	SchoolID uuid.UUID `json:"school_id"`
}

// TypingPayload for typing indicators
type TypingPayload struct {
	UserID   uuid.UUID `json:"user_id"`
	UserName string    `json:"user_name"`
	LeadID   uuid.UUID `json:"lead_id,omitempty"`
}

// PingPayload for heartbeat
type PingPayload struct {
	Timestamp int64 `json:"timestamp"`
}

// PongPayload for heartbeat response
type PongPayload struct {
	Timestamp  int64 `json:"timestamp"`
	ServerTime int64 `json:"server_time"`
}
