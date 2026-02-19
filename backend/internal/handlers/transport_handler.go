package handlers

import (
	"encoding/json"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/lib/pq"
	"github.com/sis/backend/internal/middleware"
	"github.com/sis/backend/internal/models"
	"gorm.io/gorm"
)

// ==================== Request/Response Types ====================

// CreateTransportRouteRequest for creating a new transport route
type CreateTransportRouteRequest struct {
	RouteNumber    string     `json:"route_number" binding:"required"`
	RouteName      string     `json:"route_name" binding:"required"`
	VehicleNumber  string     `json:"vehicle_number" binding:"required"`
	VehicleType    string     `json:"vehicle_type" binding:"required,oneof=bus van car"`
	DriverID       *uuid.UUID `json:"driver_id,omitempty"`
	DriverName     string     `json:"driver_name" binding:"required"`
	DriverPhone    *string    `json:"driver_phone,omitempty"`
	AssistantName  *string    `json:"assistant_name,omitempty"`
	AssistantPhone *string    `json:"assistant_phone,omitempty"`
	Capacity       int        `json:"capacity" binding:"required,min=1"`
	GPSDeviceID    *string    `json:"gps_device_id,omitempty"`
	RouteStartTime *time.Time `json:"route_start_time,omitempty"`
	RouteEndTime   *time.Time `json:"route_end_time,omitempty"`
	Stops          []StopInfo `json:"stops" binding:"required,min=1"`
}

// StopInfo represents a bus stop
type StopInfo struct {
	StopID        string     `json:"stop_id"`
	StopName      string     `json:"stop_name"`
	Latitude      float64    `json:"latitude"`
	Longitude     float64    `json:"longitude"`
	ScheduledTime *time.Time `json:"scheduled_time,omitempty"`
	Address       string     `json:"address,omitempty"`
}

// UpdateTransportRouteRequest for updating a route
type UpdateTransportRouteRequest struct {
	RouteNumber    string     `json:"route_number,omitempty"`
	RouteName      string     `json:"route_name,omitempty"`
	VehicleNumber  string     `json:"vehicle_number,omitempty"`
	DriverID       *uuid.UUID `json:"driver_id,omitempty"`
	DriverName     string     `json:"driver_name,omitempty"`
	DriverPhone    *string    `json:"driver_phone,omitempty"`
	AssistantName  *string    `json:"assistant_name,omitempty"`
	AssistantPhone *string    `json:"assistant_phone,omitempty"`
	Capacity       int        `json:"capacity,omitempty"`
	GPSDeviceID    *string    `json:"gps_device_id,omitempty"`
	RouteStartTime *time.Time `json:"route_start_time,omitempty"`
	RouteEndTime   *time.Time `json:"route_end_time,omitempty"`
	Stops          []StopInfo `json:"stops,omitempty"`
	IsActive       *bool      `json:"is_active,omitempty"`
}

// UpdateGPSLocationRequest for updating route location
type UpdateGPSLocationRequest struct {
	Latitude  float64 `json:"latitude" binding:"required"`
	Longitude float64 `json:"longitude" binding:"required"`
}

// CreateTransportAlertRequest for creating a new alert
type CreateTransportAlertRequest struct {
	RouteID          uuid.UUID                 `json:"route_id" binding:"required"`
	AlertType        models.TransportAlertType `json:"alert_type" binding:"required,oneof=delay breakdown route_change emergency arrival"`
	Severity         string                    `json:"severity" binding:"required,oneof=info warning critical"`
	Title            string                    `json:"title" binding:"required"`
	Message          string                    `json:"message" binding:"required"`
	AffectedStudents []uuid.UUID               `json:"affected_students,omitempty"`
	EstimatedDelay   *int                      `json:"estimated_delay_minutes,omitempty"`
	LocationLat      *float64                  `json:"location_lat,omitempty"`
	LocationLng      *float64                  `json:"location_lng,omitempty"`
}

// ResolveTransportAlertRequest for resolving an alert
type ResolveTransportAlertRequest struct {
	ResolutionNotes string `json:"resolution_notes,omitempty"`
}

// AssignStudentToRouteRequest for assigning a student to a route
type AssignStudentToRouteRequest struct {
	StudentID        uuid.UUID  `json:"student_id" binding:"required"`
	PickupStopID     string     `json:"pickup_stop_id" binding:"required"`
	DropoffStopID    string     `json:"dropoff_stop_id" binding:"required"`
	PickupTime       *time.Time `json:"pickup_time,omitempty"`
	DropoffTime      *time.Time `json:"dropoff_time,omitempty"`
	EffectiveFrom    time.Time  `json:"effective_from" binding:"required"`
	EffectiveUntil   *time.Time `json:"effective_until,omitempty"`
	SpecialNeeds     *string    `json:"special_needs,omitempty"`
	EmergencyContact *string    `json:"emergency_contact,omitempty"`
}

// TransportRouteResponse includes route info with current status
type TransportRouteResponse struct {
	models.TransportRoute
	CurrentOccupancy int                     `json:"current_occupancy"`
	ActiveAlerts     []models.TransportAlert `json:"active_alerts,omitempty"`
}

// StudentTransportInfo provides transport info for a student
type StudentTransportInfo struct {
	StudentID        uuid.UUID                          `json:"student_id"`
	Route            *models.TransportRoute             `json:"route,omitempty"`
	Assignment       *models.StudentTransportAssignment `json:"assignment,omitempty"`
	PickupStop       *StopInfo                          `json:"pickup_stop,omitempty"`
	DropoffStop      *StopInfo                          `json:"dropoff_stop,omitempty"`
	CurrentLocation  *GPSLocation                       `json:"current_location,omitempty"`
	ActiveAlerts     []models.TransportAlert            `json:"active_alerts,omitempty"`
	EstimatedArrival *time.Time                         `json:"estimated_arrival,omitempty"`
}

// GPSLocation represents a GPS coordinate
type GPSLocation struct {
	Latitude  float64   `json:"latitude"`
	Longitude float64   `json:"longitude"`
	Timestamp time.Time `json:"timestamp"`
}

// ==================== Transport Route Handlers ====================

// GetTransportRoutes returns all transport routes for the school
func GetTransportRoutes(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")

		if schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		query := db.Where("school_id = ?", schoolID)

		// Filter by active status
		if active := c.Query("active"); active != "" {
			isActive := active == "true"
			query = query.Where("is_active = ?", isActive)
		}

		var routes []models.TransportRoute
		if err := query.Order("route_number").Find(&routes).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch transport routes"})
			return
		}

		// Enhance with occupancy and alerts
		var responses []TransportRouteResponse
		for _, route := range routes {
			resp := TransportRouteResponse{
				TransportRoute: route,
			}

			// Get current occupancy
			var occupancy int64
			db.Model(&models.StudentTransportAssignment{}).
				Where("route_id = ? AND is_active = true", route.ID).
				Count(&occupancy)
			resp.CurrentOccupancy = int(occupancy)

			// Get active alerts
			var alerts []models.TransportAlert
			db.Where("route_id = ? AND resolved_at IS NULL", route.ID).
				Order("created_at DESC").
				Find(&alerts)
			resp.ActiveAlerts = alerts

			responses = append(responses, resp)
		}

		c.JSON(http.StatusOK, responses)
	}
}

// GetTransportRoute returns a single transport route
func GetTransportRoute(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		routeID := c.Param("id")

		if schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		var route models.TransportRoute
		if err := db.Where("id = ? AND school_id = ?", routeID, schoolID).First(&route).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Transport route not found"})
			return
		}

		resp := TransportRouteResponse{
			TransportRoute: route,
		}

		// Get current occupancy
		var occupancy int64
		db.Model(&models.StudentTransportAssignment{}).
			Where("route_id = ? AND is_active = true", route.ID).
			Count(&occupancy)
		resp.CurrentOccupancy = int(occupancy)

		// Get active alerts
		var alerts []models.TransportAlert
		db.Where("route_id = ? AND resolved_at IS NULL", route.ID).
			Order("created_at DESC").
			Find(&alerts)
		resp.ActiveAlerts = alerts

		c.JSON(http.StatusOK, resp)
	}
}

// CreateTransportRoute creates a new transport route
func CreateTransportRoute(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")

		if schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		var req CreateTransportRouteRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		var stopsArray models.JSONBArray
		stopsBytes, _ := json.Marshal(req.Stops)
		json.Unmarshal(stopsBytes, &stopsArray)

		route := models.TransportRoute{
			SchoolID:       schoolID.(uuid.UUID),
			RouteNumber:    req.RouteNumber,
			RouteName:      req.RouteName,
			VehicleNumber:  req.VehicleNumber,
			VehicleType:    req.VehicleType,
			DriverID:       req.DriverID,
			DriverName:     req.DriverName,
			DriverPhone:    req.DriverPhone,
			AssistantName:  req.AssistantName,
			AssistantPhone: req.AssistantPhone,
			Capacity:       req.Capacity,
			GPSDeviceID:    req.GPSDeviceID,
			RouteStartTime: req.RouteStartTime,
			RouteEndTime:   req.RouteEndTime,
			Stops:          stopsArray,
			IsActive:       true,
		}

		if err := db.Create(&route).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create transport route"})
			return
		}

		c.JSON(http.StatusCreated, route)
	}
}

// UpdateTransportRoute updates a transport route
func UpdateTransportRoute(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		routeID := c.Param("id")

		if schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		var route models.TransportRoute
		if err := db.Where("id = ? AND school_id = ?", routeID, schoolID).First(&route).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Transport route not found"})
			return
		}

		var req UpdateTransportRouteRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		updates := make(map[string]interface{})

		if req.RouteNumber != "" {
			updates["route_number"] = req.RouteNumber
		}
		if req.RouteName != "" {
			updates["route_name"] = req.RouteName
		}
		if req.VehicleNumber != "" {
			updates["vehicle_number"] = req.VehicleNumber
		}
		if req.DriverID != nil {
			updates["driver_id"] = *req.DriverID
		}
		if req.DriverName != "" {
			updates["driver_name"] = req.DriverName
		}
		if req.DriverPhone != nil {
			updates["driver_phone"] = *req.DriverPhone
		}
		if req.AssistantName != nil {
			updates["assistant_name"] = *req.AssistantName
		}
		if req.AssistantPhone != nil {
			updates["assistant_phone"] = *req.AssistantPhone
		}
		if req.Capacity > 0 {
			updates["capacity"] = req.Capacity
		}
		if req.GPSDeviceID != nil {
			updates["gps_device_id"] = *req.GPSDeviceID
		}
		if req.RouteStartTime != nil {
			updates["route_start_time"] = *req.RouteStartTime
		}
		if req.RouteEndTime != nil {
			updates["route_end_time"] = *req.RouteEndTime
		}
		if req.Stops != nil {
			updates["stops"] = req.Stops
		}
		if req.IsActive != nil {
			updates["is_active"] = *req.IsActive
		}

		if err := db.Model(&route).Updates(updates).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update transport route"})
			return
		}

		c.JSON(http.StatusOK, route)
	}
}

// DeleteTransportRoute soft-deletes a transport route
func DeleteTransportRoute(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		routeID := c.Param("id")

		if schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		var route models.TransportRoute
		if err := db.Where("id = ? AND school_id = ?", routeID, schoolID).First(&route).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Transport route not found"})
			return
		}

		if err := db.Model(&route).Update("is_active", false).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to delete transport route"})
			return
		}

		c.JSON(http.StatusOK, gin.H{"message": "Transport route deleted successfully"})
	}
}

// UpdateGPSLocation updates the current GPS location of a route
func UpdateGPSLocation(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		routeID := c.Param("id")

		if schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		var route models.TransportRoute
		if err := db.Where("id = ? AND school_id = ?", routeID, schoolID).First(&route).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Transport route not found"})
			return
		}

		var req UpdateGPSLocationRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		updates := map[string]interface{}{
			"current_latitude":  req.Latitude,
			"current_longitude": req.Longitude,
			"last_location_at":  time.Now(),
			"gps_device_active": true,
		}

		if err := db.Model(&route).Updates(updates).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update GPS location"})
			return
		}

		c.JSON(http.StatusOK, gin.H{
			"message": "GPS location updated",
			"location": GPSLocation{
				Latitude:  req.Latitude,
				Longitude: req.Longitude,
				Timestamp: time.Now(),
			},
		})
	}
}

// GetRouteGPSLocation returns the current GPS location of a route
func GetRouteGPSLocation(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		routeID := c.Param("id")

		if schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		var route models.TransportRoute
		if err := db.Where("id = ? AND school_id = ?", routeID, schoolID).First(&route).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Transport route not found"})
			return
		}

		if route.CurrentLatitude == nil || route.CurrentLongitude == nil {
			c.JSON(http.StatusOK, gin.H{
				"message":    "No GPS location available",
				"gps_active": route.GPSDeviceActive,
			})
			return
		}

		c.JSON(http.StatusOK, GPSLocation{
			Latitude:  *route.CurrentLatitude,
			Longitude: *route.CurrentLongitude,
			Timestamp: *route.LastLocationAt,
		})
	}
}

// ==================== Transport Alert Handlers ====================

// GetTransportAlerts returns transport alerts with filters
func GetTransportAlerts(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		role, _ := c.Get("role")
		userID, _ := c.Get("user_id")

		if schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		// Parse query parameters
		routeID := c.Query("route_id")
		alertType := c.Query("alert_type")
		activeOnly := c.Query("active_only") == "true"

		query := db.Where("school_id = ?", schoolID)

		// For parents, only show alerts affecting their children
		if role.(string) == string(models.RoleParent) {
			// Get parent's children
			var childIDs []uuid.UUID
			db.Model(&models.ParentChildLink{}).Where("parent_id = ?", userID).Pluck("child_id", &childIDs)

			// Get routes for these children
			var routeIDs []uuid.UUID
			db.Model(&models.StudentTransportAssignment{}).
				Where("student_id IN ? AND is_active = true", childIDs).
				Pluck("route_id", &routeIDs)

			if len(routeIDs) > 0 {
				query = query.Where("route_id IN ?", routeIDs)
			} else {
				c.JSON(http.StatusOK, []models.TransportAlert{})
				return
			}
		}

		if routeID != "" {
			query = query.Where("route_id = ?", routeID)
		}
		if alertType != "" {
			query = query.Where("alert_type = ?", alertType)
		}
		if activeOnly {
			query = query.Where("resolved_at IS NULL")
		}

		var alerts []models.TransportAlert
		if err := query.Order("created_at DESC").Find(&alerts).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch transport alerts"})
			return
		}

		c.JSON(http.StatusOK, alerts)
	}
}

// CreateTransportAlert creates a new transport alert
func CreateTransportAlert(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		createdBy, _ := c.Get("user_id")

		if schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		var req CreateTransportAlertRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		affectedStudents := make(pq.StringArray, len(req.AffectedStudents))
		for i, id := range req.AffectedStudents {
			affectedStudents[i] = id.String()
		}

		alert := models.TransportAlert{
			SchoolID:         schoolID.(uuid.UUID),
			RouteID:          req.RouteID,
			AlertType:        req.AlertType,
			Severity:         req.Severity,
			Title:            req.Title,
			Message:          req.Message,
			AffectedStudents: affectedStudents,
			EstimatedDelay:   req.EstimatedDelay,
			LocationLat:      req.LocationLat,
			LocationLng:      req.LocationLng,
		}

		if err := db.Create(&alert).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create transport alert"})
			return
		}

		// Notify affected parents
		go notifyParentsOfTransportAlert(db, alert, createdBy.(uuid.UUID))

		c.JSON(http.StatusCreated, alert)
	}
}

// ResolveTransportAlert resolves a transport alert
func ResolveTransportAlert(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		resolvedBy, _ := c.Get("user_id")
		alertID := c.Param("id")

		if schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		var alert models.TransportAlert
		if err := db.Where("id = ? AND school_id = ?", alertID, schoolID).First(&alert).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Transport alert not found"})
			return
		}

		var req ResolveTransportAlertRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		updates := map[string]interface{}{
			"resolved_at":      time.Now(),
			"resolved_by":      resolvedBy.(uuid.UUID),
			"resolution_notes": req.ResolutionNotes,
		}

		if err := db.Model(&alert).Updates(updates).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to resolve transport alert"})
			return
		}

		c.JSON(http.StatusOK, alert)
	}
}

// ==================== Student Transport Assignment Handlers ====================

// GetStudentTransport returns transport information for a student
func GetStudentTransport(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		role, _ := c.Get("role")
		userID, _ := c.Get("user_id")
		studentID := c.Param("student_id")

		if schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		studentUUID, err := uuid.Parse(studentID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid student ID"})
			return
		}

		// Parents can only view their own children's transport
		if role.(string) == string(models.RoleParent) {
			var link models.ParentChildLink
			if err := db.Where("parent_id = ? AND child_id = ?", userID, studentUUID).First(&link).Error; err != nil {
				c.JSON(http.StatusForbidden, gin.H{"error": "You can only view your own children's transport information"})
				return
			}
		}

		// Get student's transport assignment
		var assignment models.StudentTransportAssignment
		err = db.Where("student_id = ? AND school_id = ? AND is_active = true", studentUUID, schoolID).
			First(&assignment).Error

		if err != nil {
			c.JSON(http.StatusOK, StudentTransportInfo{
				StudentID: studentUUID,
			})
			return
		}

		// Get route information
		var route models.TransportRoute
		db.Where("id = ?", assignment.RouteID).First(&route)

		// Get stop information
		var pickupStop, dropoffStop *StopInfo
		for _, stop := range route.Stops {
			stopInfo := StopInfo{
				StopID:    stop["stop_id"].(string),
				StopName:  stop["stop_name"].(string),
				Latitude:  stop["latitude"].(float64),
				Longitude: stop["longitude"].(float64),
			}
			if stopInfo.StopID == assignment.PickupStopID {
				pickupStop = &stopInfo
			}
			if stopInfo.StopID == assignment.DropoffStopID {
				dropoffStop = &stopInfo
			}
		}

		// Get active alerts for this route
		var alerts []models.TransportAlert
		db.Where("route_id = ? AND resolved_at IS NULL", route.ID).Find(&alerts)

		// Get current location
		var currentLocation *GPSLocation
		if route.CurrentLatitude != nil && route.CurrentLongitude != nil {
			currentLocation = &GPSLocation{
				Latitude:  *route.CurrentLatitude,
				Longitude: *route.CurrentLongitude,
				Timestamp: *route.LastLocationAt,
			}
		}

		c.JSON(http.StatusOK, StudentTransportInfo{
			StudentID:       studentUUID,
			Route:           &route,
			Assignment:      &assignment,
			PickupStop:      pickupStop,
			DropoffStop:     dropoffStop,
			CurrentLocation: currentLocation,
			ActiveAlerts:    alerts,
		})
	}
}

// AssignStudentToRoute assigns a student to a transport route
func AssignStudentToRoute(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")

		if schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		var req AssignStudentToRouteRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// Deactivate existing assignment
		db.Model(&models.StudentTransportAssignment{}).
			Where("student_id = ? AND school_id = ? AND is_active = true", req.StudentID, schoolID).
			Update("is_active", false)

		assignment := models.StudentTransportAssignment{
			SchoolID:         schoolID.(uuid.UUID),
			StudentID:        req.StudentID,
			RouteID:          uuid.MustParse(c.Param("id")),
			PickupStopID:     req.PickupStopID,
			DropoffStopID:    req.DropoffStopID,
			PickupTime:       req.PickupTime,
			DropoffTime:      req.DropoffTime,
			EffectiveFrom:    req.EffectiveFrom,
			EffectiveUntil:   req.EffectiveUntil,
			IsActive:         true,
			SpecialNeeds:     req.SpecialNeeds,
			EmergencyContact: req.EmergencyContact,
		}

		if err := db.Create(&assignment).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to assign student to route"})
			return
		}

		c.JSON(http.StatusCreated, assignment)
	}
}

// RemoveStudentFromRoute removes a student from a transport route
func RemoveStudentFromRoute(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		studentID := c.Param("student_id")
		routeID := c.Param("id")

		if schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		result := db.Model(&models.StudentTransportAssignment{}).
			Where("route_id = ? AND student_id = ? AND school_id = ? AND is_active = true", routeID, studentID, schoolID).
			Update("is_active", false)

		if result.RowsAffected == 0 {
			c.JSON(http.StatusNotFound, gin.H{"error": "Assignment not found"})
			return
		}

		c.JSON(http.StatusOK, gin.H{"message": "Student removed from route successfully"})
	}
}

// ==================== Helper Functions ====================

func notifyParentsOfTransportAlert(db *gorm.DB, alert models.TransportAlert, createdBy uuid.UUID) {
	var affectedStudentIDs []uuid.UUID

	// If specific students are affected, use those
	if len(alert.AffectedStudents) > 0 {
		for _, idStr := range alert.AffectedStudents {
			if id, err := uuid.Parse(idStr); err == nil {
				affectedStudentIDs = append(affectedStudentIDs, id)
			}
		}
	} else {
		// Otherwise, get all students on this route
		db.Model(&models.StudentTransportAssignment{}).
			Where("route_id = ? AND is_active = true", alert.RouteID).
			Pluck("student_id", &affectedStudentIDs)
	}

	// Mark as sent
	now := time.Now()
	db.Model(&alert).Updates(map[string]interface{}{
		"sent_to_parents": true,
		"sent_at":         now,
	})

	// TODO: Send actual notifications to parents via RabbitMQ
}

// SetupTransportHandlers registers all transport-related routes
func SetupTransportHandlers(router *gin.RouterGroup, db *gorm.DB) {
	// Routes
	router.GET("/routes", GetTransportRoutes(db))
	router.GET("/routes/:id", GetTransportRoute(db))
	router.POST("/routes", middleware.RequireRole("admin", "institute_owner"), CreateTransportRoute(db))
	router.PUT("/routes/:id", middleware.RequireRole("admin", "institute_owner"), UpdateTransportRoute(db))
	router.DELETE("/routes/:id", middleware.RequireRole("admin", "institute_owner"), DeleteTransportRoute(db))

	// GPS tracking
	router.PUT("/routes/:id/location", UpdateGPSLocation(db))
	router.GET("/routes/:id/location", GetRouteGPSLocation(db))

	// Alerts
	router.GET("/alerts", GetTransportAlerts(db))
	router.POST("/alerts", middleware.RequireRole("admin", "institute_owner", "teacher"), CreateTransportAlert(db))
	router.PUT("/alerts/:id/resolve", middleware.RequireRole("admin", "institute_owner", "teacher"), ResolveTransportAlert(db))

	// Student assignments
	router.GET("/student/:student_id", GetStudentTransport(db))
	router.POST("/routes/:id/students", middleware.RequireRole("admin", "institute_owner"), AssignStudentToRoute(db))
	router.DELETE("/routes/:id/students/:student_id", middleware.RequireRole("admin", "institute_owner"), RemoveStudentFromRoute(db))
}
