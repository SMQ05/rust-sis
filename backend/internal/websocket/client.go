package websocket

import (
	"encoding/json"
	"log"
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
	"github.com/gorilla/websocket"
	"github.com/sis/backend/internal/middleware"
)

const (
	// Time allowed to write a message to the peer
	writeWait = 10 * time.Second

	// Time allowed to read the next pong message from the peer
	pongWait = 60 * time.Second

	// Send pings to peer with this period (must be less than pongWait)
	pingPeriod = (pongWait * 9) / 10

	// Maximum message size allowed from peer
	maxMessageSize = 512 * 1024 // 512KB
)

var upgrader = websocket.Upgrader{
	ReadBufferSize:  1024,
	WriteBufferSize: 1024,
	CheckOrigin: func(r *http.Request) bool {
		// Allow all origins in development
		// In production, this should be configured properly
		return true
	},
}

// Client represents a single WebSocket connection
type Client struct {
	Hub      *Hub
	Conn     *websocket.Conn
	Send     chan []byte
	UserID   uuid.UUID
	SchoolID uuid.UUID
	Role     string
	UserName string
}

// readPump pumps messages from the WebSocket connection to the hub
func (c *Client) readPump() {
	defer func() {
		c.Hub.unregister <- c
		c.Conn.Close()
	}()

	c.Conn.SetReadLimit(maxMessageSize)
	c.Conn.SetReadDeadline(time.Now().Add(pongWait))
	c.Conn.SetPongHandler(func(string) error {
		c.Conn.SetReadDeadline(time.Now().Add(pongWait))
		return nil
	})

	for {
		_, message, err := c.Conn.ReadMessage()
		if err != nil {
			if websocket.IsUnexpectedCloseError(err, websocket.CloseGoingAway, websocket.CloseAbnormalClosure) {
				log.Printf("WebSocket error: %v", err)
			}
			break
		}

		// Handle incoming message
		c.handleMessage(message)
	}
}

// writePump pumps messages from the hub to the WebSocket connection
func (c *Client) writePump() {
	ticker := time.NewTicker(pingPeriod)
	defer func() {
		ticker.Stop()
		c.Conn.Close()
	}()

	for {
		select {
		case message, ok := <-c.Send:
			c.Conn.SetWriteDeadline(time.Now().Add(writeWait))
			if !ok {
				// The hub closed the channel
				c.Conn.WriteMessage(websocket.CloseMessage, []byte{})
				return
			}

			w, err := c.Conn.NextWriter(websocket.TextMessage)
			if err != nil {
				return
			}
			w.Write(message)

			// Add queued messages to the current websocket message
			n := len(c.Send)
			for i := 0; i < n; i++ {
				w.Write([]byte{'\n'})
				w.Write(<-c.Send)
			}

			if err := w.Close(); err != nil {
				return
			}

		case <-ticker.C:
			c.Conn.SetWriteDeadline(time.Now().Add(writeWait))
			if err := c.Conn.WriteMessage(websocket.PingMessage, nil); err != nil {
				return
			}
		}
	}
}

// handleMessage processes incoming messages from the client
func (c *Client) handleMessage(message []byte) {
	var msg WebSocketMessage
	if err := json.Unmarshal(message, &msg); err != nil {
		log.Printf("Failed to unmarshal message: %v", err)
		return
	}

	switch msg.Type {
	case MessageTypePing:
		c.handlePing(msg.Payload)
	case MessageTypeTypingStart, MessageTypeTypingStop:
		// Broadcast typing events to school room
		c.Hub.BroadcastToSchool(c.SchoolID, message, c.UserID)
	default:
		// For other messages, just acknowledge receipt
		// The actual lead operations should go through REST API
		log.Printf("Received message type: %s from user %s", msg.Type, c.UserID)
	}
}

// handlePing responds with a pong message
func (c *Client) handlePing(payload json.RawMessage) {
	var ping PingPayload
	if err := json.Unmarshal(payload, &ping); err != nil {
		ping.Timestamp = time.Now().UnixMilli()
	}

	pong := PongPayload{
		Timestamp:  ping.Timestamp,
		ServerTime: time.Now().UnixMilli(),
	}

	msg, err := NewWebSocketMessage(MessageTypePong, pong)
	if err != nil {
		return
	}

	msgBytes, _ := json.Marshal(msg)
	c.Send <- msgBytes
}

// ServeWs handles WebSocket requests from clients
func ServeWs(hub *Hub, jwtSecret string) gin.HandlerFunc {
	return func(c *gin.Context) {
		// Extract token from query parameter
		tokenString := c.Query("token")
		if tokenString == "" {
			// Try to get from Authorization header as fallback
			authHeader := c.GetHeader("Authorization")
			tokenString = strings.TrimPrefix(authHeader, "Bearer ")
		}

		if tokenString == "" {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Token required"})
			return
		}

		// Validate JWT token
		claims := &middleware.Claims{}
		token, err := jwt.ParseWithClaims(tokenString, claims, func(token *jwt.Token) (interface{}, error) {
			return []byte(jwtSecret), nil
		})

		if err != nil || !token.Valid {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid or expired token"})
			return
		}

		// Upgrade HTTP connection to WebSocket
		conn, err := upgrader.Upgrade(c.Writer, c.Request, nil)
		if err != nil {
			log.Printf("Failed to upgrade connection: %v", err)
			return
		}

		// Create client
		schoolID := uuid.Nil
		if claims.SchoolID != nil {
			schoolID = *claims.SchoolID
		}

		client := &Client{
			Hub:      hub,
			Conn:     conn,
			Send:     make(chan []byte, 256),
			UserID:   claims.UserID,
			SchoolID: schoolID,
			Role:     claims.Role,
			UserName: claims.Email, // Can be enhanced to use actual name
		}

		// Register client with hub
		client.Hub.register <- client

		// Send connected message
		connectedPayload := ConnectedPayload{
			UserID:   claims.UserID,
			SchoolID: schoolID,
			Role:     claims.Role,
			Message:  "Connected to real-time updates",
		}

		msg, err := NewWebSocketMessage(MessageTypeConnected, connectedPayload)
		if err == nil {
			msg.UserID = claims.UserID
			msg.SchoolID = schoolID
			msgBytes, _ := json.Marshal(msg)
			client.Send <- msgBytes

			// Broadcast user joined to other users in the same school
			userJoinedPayload := UserPresencePayload{
				UserID:   claims.UserID,
				UserName: claims.Email,
				Role:     claims.Role,
				SchoolID: schoolID,
			}
			joinedMsg, _ := NewWebSocketMessage(MessageTypeUserJoined, userJoinedPayload)
			joinedMsgBytes, _ := json.Marshal(joinedMsg)
			hub.BroadcastToSchool(schoolID, joinedMsgBytes, claims.UserID)
		}

		// Start goroutines for reading and writing
		go client.writePump()
		go client.readPump()
	}
}
