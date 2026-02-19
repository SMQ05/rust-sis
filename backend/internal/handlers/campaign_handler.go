package handlers

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/sis/backend/internal/models"

	// "github.com/sis/backend/internal/services" // Module does not exist yet
	"gorm.io/gorm"
)

// CreateCampaign creates a new campaign
func CreateCampaign(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var campaign models.Campaign
		if err := c.ShouldBindJSON(&campaign); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		if err := db.Create(&campaign).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create campaign"})
			return
		}

		// Create steps if provided
		if len(campaign.Steps) > 0 {
			for i := range campaign.Steps {
				campaign.Steps[i].CampaignID = campaign.ID
				db.Create(&campaign.Steps[i])
			}
		}

		c.JSON(http.StatusCreated, campaign)
	}
}

// GetLeadCampaigns returns campaign progress for a specific lead
func GetLeadCampaigns(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		leadID := c.Param("id")
		var progress []models.LeadCampaignProgress
		if err := db.Where("lead_id = ?", leadID).Find(&progress).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch lead campaigns"})
			return
		}
		c.JSON(http.StatusOK, progress)
	}
}

/*
// ManuallyTriggerCampaign allows manually adding a lead to a campaign
func ManuallyTriggerCampaign(svc *services.CampaignService, db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req struct {
			LeadID     string `json:"lead_id"`
			CampaignID string `json:"campaign_id"`
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// Logic to manually enroll
		// This should reuse service logic but for now simplified
		// ...
		c.JSON(http.StatusOK, gin.H{"message": "Campaign triggered manually (stub)"})
	}
}
*/
