package websocket

import (
	"encoding/json"
	"log"
	"sync"

	"github.com/google/uuid"
)

// Hub maintains the set of active clients and broadcasts messages to them
type Hub struct {
	// Registered clients by userID
	clients map[uuid.UUID]*Client

	// Registered clients by schoolID (room)
	rooms map[uuid.UUID]map[uuid.UUID]*Client

	// Inbound messages from the clients
	broadcast chan []byte

	// Register requests from the clients
	register chan *Client

	// Unregister requests from clients
	unregister chan *Client

	// Mutex for thread-safe operations
	mu sync.RWMutex
}

// NewHub creates a new Hub instance
func NewHub() *Hub {
	return &Hub{
		clients:    make(map[uuid.UUID]*Client),
		rooms:      make(map[uuid.UUID]map[uuid.UUID]*Client),
		broadcast:  make(chan []byte),
		register:   make(chan *Client),
		unregister: make(chan *Client),
	}
}

// Run starts the hub's main loop
func (h *Hub) Run() {
	for {
		select {
		case client := <-h.register:
			h.mu.Lock()
			// Add to global clients map
			h.clients[client.UserID] = client

			// Add to school room
			if client.SchoolID != uuid.Nil {
				if h.rooms[client.SchoolID] == nil {
					h.rooms[client.SchoolID] = make(map[uuid.UUID]*Client)
				}
				h.rooms[client.SchoolID][client.UserID] = client
			}
			h.mu.Unlock()

			log.Printf("WebSocket: User %s connected (school: %s, role: %s)",
				client.UserID, client.SchoolID, client.Role)

		case client := <-h.unregister:
			h.mu.Lock()
			if _, ok := h.clients[client.UserID]; ok {
				delete(h.clients, client.UserID)
				close(client.Send)

				// Remove from school room
				if client.SchoolID != uuid.Nil {
					if room, ok := h.rooms[client.SchoolID]; ok {
						delete(room, client.UserID)
						if len(room) == 0 {
							delete(h.rooms, client.SchoolID)
						}
					}
				}

				// Broadcast user left to other users in the same school
				userLeftPayload := UserPresencePayload{
					UserID:   client.UserID,
					UserName: client.UserName,
					Role:     client.Role,
					SchoolID: client.SchoolID,
				}
				leftMsg, _ := NewWebSocketMessage(MessageTypeUserLeft, userLeftPayload)
				leftMsgBytes, _ := json.Marshal(leftMsg)
				h.mu.Unlock()

				if client.SchoolID != uuid.Nil {
					h.BroadcastToSchool(client.SchoolID, leftMsgBytes, client.UserID)
				}

				log.Printf("WebSocket: User %s disconnected", client.UserID)
			} else {
				h.mu.Unlock()
			}

		case message := <-h.broadcast:
			h.mu.RLock()
			clients := make([]*Client, 0, len(h.clients))
			for _, client := range h.clients {
				clients = append(clients, client)
			}
			h.mu.RUnlock()

			for _, client := range clients {
				select {
				case client.Send <- message:
				default:
					// Client's send channel is full, close and remove
					h.mu.Lock()
					close(client.Send)
					delete(h.clients, client.UserID)
					if room, ok := h.rooms[client.SchoolID]; ok {
						delete(room, client.UserID)
					}
					h.mu.Unlock()
				}
			}
		}
	}
}

// Register adds a client to the hub
func (h *Hub) Register(client *Client) {
	h.register <- client
}

// Unregister removes a client from the hub
func (h *Hub) Unregister(client *Client) {
	h.unregister <- client
}

// BroadcastToSchool sends a message to all clients in a school room except the sender
func (h *Hub) BroadcastToSchool(schoolID uuid.UUID, message []byte, excludeUserID uuid.UUID) {
	h.mu.RLock()
	room, ok := h.rooms[schoolID]
	h.mu.RUnlock()

	if !ok {
		return
	}

	for userID, client := range room {
		if userID == excludeUserID {
			continue
		}
		select {
		case client.Send <- message:
		default:
			// Client's send channel is full
			go h.Unregister(client)
		}
	}
}

// BroadcastToUser sends a message to a specific user
func (h *Hub) BroadcastToUser(userID uuid.UUID, message []byte) {
	h.mu.RLock()
	client, ok := h.clients[userID]
	h.mu.RUnlock()

	if !ok {
		return
	}

	select {
	case client.Send <- message:
	default:
		// Client's send channel is full
		go h.Unregister(client)
	}
}

// BroadcastToAll sends a message to all connected clients
func (h *Hub) BroadcastToAll(message []byte) {
	h.broadcast <- message
}

// GetOnlineUsers returns the list of online user IDs for a school
func (h *Hub) GetOnlineUsers(schoolID uuid.UUID) []uuid.UUID {
	h.mu.RLock()
	defer h.mu.RUnlock()

	room, ok := h.rooms[schoolID]
	if !ok {
		return []uuid.UUID{}
	}

	users := make([]uuid.UUID, 0, len(room))
	for userID := range room {
		users = append(users, userID)
	}
	return users
}

// GetOnlineCount returns the number of online users for a school
func (h *Hub) GetOnlineCount(schoolID uuid.UUID) int {
	h.mu.RLock()
	defer h.mu.RUnlock()

	if room, ok := h.rooms[schoolID]; ok {
		return len(room)
	}
	return 0
}

// IsUserOnline checks if a user is currently connected
func (h *Hub) IsUserOnline(userID uuid.UUID) bool {
	h.mu.RLock()
	defer h.mu.RUnlock()

	_, ok := h.clients[userID]
	return ok
}

// BroadcastLeadUpdated broadcasts a lead update to all users in the same school
func (h *Hub) BroadcastLeadUpdated(schoolID, userID uuid.UUID, payload LeadUpdatePayload) {
	msg, err := NewWebSocketMessage(MessageTypeLeadUpdated, payload)
	if err != nil {
		log.Printf("Failed to create lead updated message: %v", err)
		return
	}
	msg.UserID = userID
	msg.SchoolID = schoolID

	msgBytes, _ := json.Marshal(msg)
	h.BroadcastToSchool(schoolID, msgBytes, userID)
}

// BroadcastLeadCreated broadcasts a lead creation to all users in the same school
func (h *Hub) BroadcastLeadCreated(schoolID, userID uuid.UUID, payload LeadCreatePayload) {
	msg, err := NewWebSocketMessage(MessageTypeLeadCreated, payload)
	if err != nil {
		log.Printf("Failed to create lead created message: %v", err)
		return
	}
	msg.UserID = userID
	msg.SchoolID = schoolID

	msgBytes, _ := json.Marshal(msg)
	h.BroadcastToSchool(schoolID, msgBytes, userID)
}

// BroadcastLeadDeleted broadcasts a lead deletion to all users in the same school
func (h *Hub) BroadcastLeadDeleted(schoolID, userID uuid.UUID, payload LeadDeletePayload) {
	msg, err := NewWebSocketMessage(MessageTypeLeadDeleted, payload)
	if err != nil {
		log.Printf("Failed to create lead deleted message: %v", err)
		return
	}
	msg.UserID = userID
	msg.SchoolID = schoolID

	msgBytes, _ := json.Marshal(msg)
	h.BroadcastToSchool(schoolID, msgBytes, userID)
}

// BroadcastLeadMoved broadcasts a lead move (status change) to all users in the same school
func (h *Hub) BroadcastLeadMoved(schoolID, userID uuid.UUID, payload LeadMovePayload) {
	msg, err := NewWebSocketMessage(MessageTypeLeadMoved, payload)
	if err != nil {
		log.Printf("Failed to create lead moved message: %v", err)
		return
	}
	msg.UserID = userID
	msg.SchoolID = schoolID

	msgBytes, _ := json.Marshal(msg)
	h.BroadcastToSchool(schoolID, msgBytes, userID)
}
