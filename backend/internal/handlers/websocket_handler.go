package handlers

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/sis/backend/internal/websocket"
)

// WebSocketHandler holds the WebSocket hub instance
type WebSocketHandler struct {
	Hub       *websocket.Hub
	JWTSecret string
}

// NewWebSocketHandler creates a new WebSocket handler
func NewWebSocketHandler(hub *websocket.Hub, jwtSecret string) *WebSocketHandler {
	return &WebSocketHandler{
		Hub:       hub,
		JWTSecret: jwtSecret,
	}
}

// HandleWebSocket upgrades HTTP connection to WebSocket
// @Summary WebSocket endpoint for real-time updates
// @Description Connect to WebSocket for real-time lead updates. Pass JWT token as query parameter: ?token=<jwt>
// @Tags WebSocket
// @Accept json
// @Produce json
// @Param token query string true "JWT Token"
// @Success 101 {string} string "Switching Protocols"
// @Failure 401 {object} map[string]string "Unauthorized"
// @Router /ws [get]
func (h *WebSocketHandler) HandleWebSocket(c *gin.Context) {
	websocket.ServeWs(h.Hub, h.JWTSecret)(c)
}

// GetOnlineUsers returns the list of online users for the current school
// @Summary Get online users
// @Description Get the list of users currently connected via WebSocket for this school
// @Tags WebSocket
// @Produce json
// @Success 200 {object} map[string]interface{}
// @Router /leads/online-users [get]
func GetOnlineUsers(hub *websocket.Hub) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolIDStr := c.GetString("school_id")
		if schoolIDStr == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School ID required"})
			return
		}

		schoolID, err := uuid.Parse(schoolIDStr)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid school ID"})
			return
		}

		count := hub.GetOnlineCount(schoolID)
		users := hub.GetOnlineUsers(schoolID)

		c.JSON(http.StatusOK, gin.H{
			"count": count,
			"users": users,
		})
	}
}
