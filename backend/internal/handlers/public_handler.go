package handlers

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

// GetWidgetConfig returns configuration for a public widget
func GetWidgetConfig(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		slug := c.Param("slug")
		// Stub implementation
		c.JSON(http.StatusOK, gin.H{
			"slug":   slug,
			"name":   "Contact Widget",
			"fields": []string{"name", "email", "message"},
		})
	}
}

// SubmitPublicInquiry handles public form submissions
func SubmitPublicInquiry(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		// Stub implementation
		c.JSON(http.StatusOK, gin.H{"status": "received"})
	}
}
