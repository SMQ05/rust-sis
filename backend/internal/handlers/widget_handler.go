package handlers

import (
	"context"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/sis/backend/internal/domain/admissions"
	"github.com/sis/backend/internal/models"
	"gorm.io/gorm"
)

type WidgetHandler struct {
	db                *gorm.DB
	admissionsService *admissions.Service
}

func NewWidgetHandler(db *gorm.DB, service *admissions.Service) *WidgetHandler {
	return &WidgetHandler{
		db:                db,
		admissionsService: service,
	}
}

// GetFormConfig returns the form schema and theme for a tenant
func (h *WidgetHandler) GetFormConfig(c *gin.Context) {
	tenantSubdomain := c.Query("tenant")
	if tenantSubdomain == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "tenant_subdomain_required"})
		return
	}

	var tenant models.Tenant
	if err := h.db.Where("subdomain = ?", tenantSubdomain).First(&tenant).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "tenant_not_found"})
		return
	}

	// Get form schema for "Inquiry" stage
	var stage models.PipelineStage
	if err := h.db.Where("tenant_id = ? AND name = ?", tenant.ID, "Inquiry").First(&stage).Error; err != nil {
		// Return default schema if not configured
		c.JSON(http.StatusOK, gin.H{
			"tenantId": tenant.ID,
			"formSchema": map[string]interface{}{
				"fields": []string{"firstName", "lastName", "email", "phone", "message"},
			},
			"theme":          map[string]string{"primary": "#1976d2"},
			"submitEndpoint": "/public/v1/applicants",
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"tenantId":       tenant.ID,
		"formSchema":     stage.FormSchema,
		"theme":          map[string]string{"primary": stage.Color}, // Use stage color or tenant branding
		"submitEndpoint": "/public/v1/applicants",
	})
}

// PublicSubmit handles form submissions from the widget
func (h *WidgetHandler) PublicSubmit(c *gin.Context) {
	var dto models.Applicant
	if err := c.ShouldBindJSON(&dto); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Basic validation
	if dto.TenantID == uuid.Nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "tenant_id_required"})
		return
	}

	// Rate limiting check should be here (middleware or redis)

	// Create Applicant
	// We need a context with nothing in it, essentially, since it's public
	ctx := context.Background()

	err := h.admissionsService.CreateApplicant(ctx, &dto)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"success":         true,
		"referenceNumber": dto.ID,
		"message":         "Application submitted successfully",
	})
}
