package handlers

import (
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/sis/backend/internal/models"
	"gorm.io/gorm"
)

// CreateApplicationRequest for starting an application
type CreateApplicationRequest struct {
	LeadID   string `json:"lead_id" binding:"required"`
	FormData map[string]interface{} `json:"form_data"`
}

// UpdateApplicationRequest for updating application data
type UpdateApplicationRequest struct {
	FormData   map[string]interface{} `json:"form_data"`
	Status     *string `json:"status"`
	ReviewNotes *string `json:"review_notes"`
}

// GetApplications returns all applications for the current school
func GetApplications(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID := c.GetString("school_id")
		tenantID := c.GetString("tenant_id")

		var applications []models.Application
		query := db.Where("deleted_at IS NULL").Preload("Lead").Preload("Documents")

		if schoolID != "" {
			query = query.Where("school_id = ?", schoolID)
		} else {
			var schoolIDs []uuid.UUID
			db.Model(&models.School{}).Where("tenant_id = ? AND deleted_at IS NULL", tenantID).Pluck("id", &schoolIDs)
			query = query.Where("school_id IN ?", schoolIDs)
		}

		// Optional status filter
		if status := c.Query("status"); status != "" {
			query = query.Where("status = ?", status)
		}

		if err := query.Order("created_at DESC").Find(&applications).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch applications"})
			return
		}

		c.JSON(http.StatusOK, applications)
	}
}

// GetApplication returns a single application by ID
func GetApplication(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		appID := c.Param("id")

		var application models.Application
		if err := db.Where("id = ? AND deleted_at IS NULL", appID).
			Preload("Lead").
			Preload("Documents").
			First(&application).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Application not found"})
			return
		}

		c.JSON(http.StatusOK, application)
	}
}

// CreateApplication creates a new application from a lead
func CreateApplication(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req CreateApplicationRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// Verify lead exists
		var lead models.Lead
		if err := db.Where("id = ? AND deleted_at IS NULL", req.LeadID).First(&lead).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Lead not found"})
			return
		}

		// Check if application already exists for this lead
		var existingApp models.Application
		if err := db.Where("lead_id = ? AND deleted_at IS NULL", req.LeadID).First(&existingApp).Error; err == nil {
			c.JSON(http.StatusConflict, gin.H{"error": "Application already exists for this lead", "application_id": existingApp.ID})
			return
		}

		leadUUID, _ := uuid.Parse(req.LeadID)
		formDataJSON := models.JSONB{}
		if req.FormData != nil {
			formDataJSON = req.FormData
		}

		application := models.Application{
			LeadID:       leadUUID,
			SchoolID:     lead.SchoolID,
			FormDataJSON: formDataJSON,
			Status:       models.AppStatusDraft,
		}

		if err := db.Create(&application).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create application"})
			return
		}

		// Update lead status to "applied"
		db.Model(&lead).Update("status", models.LeadStatusApplied)

		c.JSON(http.StatusCreated, application)
	}
}

// UpdateApplication updates an existing application
func UpdateApplication(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		appID := c.Param("id")

		var application models.Application
		if err := db.Where("id = ? AND deleted_at IS NULL", appID).First(&application).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Application not found"})
			return
		}

		var req UpdateApplicationRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		updates := make(map[string]interface{})
		if req.FormData != nil {
			updates["form_data_json"] = req.FormData
		}
		if req.Status != nil {
			updates["status"] = *req.Status
			if *req.Status == string(models.AppStatusSubmitted) {
				now := time.Now()
				updates["submitted_at"] = now
			}
		}
		if req.ReviewNotes != nil {
			updates["review_notes"] = *req.ReviewNotes
		}

		if err := db.Model(&application).Updates(updates).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update application"})
			return
		}

		db.First(&application, "id = ?", appID)
		c.JSON(http.StatusOK, application)
	}
}

// SubmitApplication marks an application as submitted
func SubmitApplication(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		appID := c.Param("id")
		userID := c.GetString("user_id")

		var application models.Application
		if err := db.Where("id = ? AND deleted_at IS NULL", appID).First(&application).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Application not found"})
			return
		}

		if application.Status != models.AppStatusDraft {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Application already submitted"})
			return
		}

		now := time.Now()
		if err := db.Model(&application).Updates(map[string]interface{}{
			"status":       models.AppStatusSubmitted,
			"submitted_at": now,
		}).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to submit application"})
			return
		}

		// Log in audit
		userUUID, _ := uuid.Parse(userID)
		db.Create(&models.AuditLog{
			TenantID:   application.SchoolID,
			Action:     "application.submitted",
			Resource:   "application",
			ResourceID: &application.ID,
			UserID:     &userUUID,
			NewValues:  models.JSONB{"status": "submitted"},
		})

		db.First(&application, "id = ?", appID)
		c.JSON(http.StatusOK, application)
	}
}

// ReviewApplication allows admin to approve/reject an application
func ReviewApplication(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		appID := c.Param("id")
		userID := c.GetString("user_id")

		var application models.Application
		if err := db.Where("id = ? AND deleted_at IS NULL", appID).First(&application).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Application not found"})
			return
		}

		var req struct {
			Action      string  `json:"action" binding:"required"` // approve, reject, waitlist
			ReviewNotes *string `json:"review_notes"`
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		var newStatus models.ApplicationStatus
		switch req.Action {
		case "approve":
			newStatus = models.AppStatusApproved
		case "reject":
			newStatus = models.AppStatusRejected
		case "waitlist":
			newStatus = models.AppStatusWaitlisted
		default:
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid action"})
			return
		}

		now := time.Now()
		userUUID, _ := uuid.Parse(userID)

		updates := map[string]interface{}{
			"status":         newStatus,
			"reviewed_at":    now,
			"reviewed_by_id": userUUID,
		}
		if req.ReviewNotes != nil {
			updates["review_notes"] = *req.ReviewNotes
		}

		if err := db.Model(&application).Updates(updates).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to review application"})
			return
		}

		// If approved, update lead to enrolled
		if newStatus == models.AppStatusApproved {
			db.Model(&models.Lead{}).Where("id = ?", application.LeadID).Update("status", models.LeadStatusEnrolled)
		} else if newStatus == models.AppStatusRejected {
			db.Model(&models.Lead{}).Where("id = ?", application.LeadID).Update("status", models.LeadStatusRejected)
		}

		db.First(&application, "id = ?", appID)
		c.JSON(http.StatusOK, application)
	}
}

// GetFormTemplates returns all form templates for a school
func GetFormTemplates(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID := c.GetString("school_id")

		var templates []models.FormTemplate
		query := db.Where("deleted_at IS NULL")
		if schoolID != "" {
			query = query.Where("school_id = ?", schoolID)
		}

		if err := query.Order("created_at DESC").Find(&templates).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch form templates"})
			return
		}

		c.JSON(http.StatusOK, templates)
	}
}

// GetFormTemplate returns a single form template
func GetFormTemplate(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		templateID := c.Param("id")

		var template models.FormTemplate
		if err := db.Where("id = ? AND deleted_at IS NULL", templateID).First(&template).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Form template not found"})
			return
		}

		c.JSON(http.StatusOK, template)
	}
}

// CreateFormTemplate creates a new form template
func CreateFormTemplate(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID := c.GetString("school_id")
		if schoolID == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School ID required"})
			return
		}

		var req struct {
			Name        string                   `json:"name" binding:"required"`
			Description *string                  `json:"description"`
			Fields      []map[string]interface{} `json:"fields" binding:"required"`
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		schoolUUID, _ := uuid.Parse(schoolID)
		template := models.FormTemplate{
			SchoolID:    schoolUUID,
			Name:        req.Name,
			Description: req.Description,
			FieldsJSON:  req.Fields,
			IsActive:    true,
		}

		if err := db.Create(&template).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create form template"})
			return
		}

		c.JSON(http.StatusCreated, template)
	}
}

// UpdateFormTemplate updates an existing form template
func UpdateFormTemplate(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		templateID := c.Param("id")

		var template models.FormTemplate
		if err := db.Where("id = ? AND deleted_at IS NULL", templateID).First(&template).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Form template not found"})
			return
		}

		var req struct {
			Name        *string                  `json:"name"`
			Description *string                  `json:"description"`
			Fields      []map[string]interface{} `json:"fields"`
			IsActive    *bool                    `json:"is_active"`
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		updates := make(map[string]interface{})
		if req.Name != nil {
			updates["name"] = *req.Name
		}
		if req.Description != nil {
			updates["description"] = *req.Description
		}
		if req.Fields != nil {
			updates["fields_json"] = req.Fields
		}
		if req.IsActive != nil {
			updates["is_active"] = *req.IsActive
		}

		if err := db.Model(&template).Updates(updates).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update form template"})
			return
		}

		db.First(&template, "id = ?", templateID)
		c.JSON(http.StatusOK, template)
	}
}
