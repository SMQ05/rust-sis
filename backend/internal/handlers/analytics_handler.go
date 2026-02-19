package handlers

import (
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/sis/backend/internal/analytics"
	"github.com/sis/backend/internal/models"
	"gorm.io/gorm"
)

// FunnelStage represents a stage in the admissions funnel
type FunnelStage struct {
	Stage          string  `json:"stage"`
	Count          int     `json:"count"`
	PreviousCount  int     `json:"previous_count,omitempty"`
	ConversionRate float64 `json:"conversion_rate"`
}

// FunnelAnalytics represents the complete funnel data
type FunnelAnalytics struct {
	Stages         []FunnelStage        `json:"stages"`
	TotalLeads     int                  `json:"total_leads"`
	TotalEnrolled  int                  `json:"total_enrolled"`
	OverallRate    float64              `json:"overall_conversion_rate"`
	BySource       map[string]int       `json:"by_source"`
	ByGrade        map[string]int       `json:"by_grade"`
	RecentActivity []RecentActivityItem `json:"recent_activity"`
}

// RecentActivityItem represents recent pipeline activity
type RecentActivityItem struct {
	LeadID    string    `json:"lead_id"`
	Name      string    `json:"name"`
	Action    string    `json:"action"`
	Timestamp time.Time `json:"timestamp"`
}

// TimeSeriesPoint represents a data point over time
type TimeSeriesPoint struct {
	Date  string `json:"date"`
	Count int    `json:"count"`
}

// GetFunnelAnalytics returns funnel conversion metrics
func GetFunnelAnalytics(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID := c.GetString("school_id")
		tenantID := c.GetString("tenant_id")

		// Build base query
		baseQuery := db.Model(&models.Lead{}).Where("deleted_at IS NULL")
		if schoolID != "" {
			baseQuery = baseQuery.Where("school_id = ?", schoolID)
		} else {
			var schoolIDs []string
			db.Model(&models.School{}).Where("tenant_id = ?", tenantID).Pluck("id", &schoolIDs)
			baseQuery = baseQuery.Where("school_id IN ?", schoolIDs)
		}

		// Get counts by stage
		stageOrder := []string{"new", "contacted", "qualified", "applied", "enrolled", "rejected"}
		stages := []FunnelStage{}

		var totalLeads int64
		baseQuery.Count(&totalLeads)

		prevCount := int(totalLeads)
		for _, stage := range stageOrder {
			var count int64
			baseQuery.Where("status = ?", stage).Count(&count)

			convRate := float64(0)
			if prevCount > 0 {
				convRate = float64(count) / float64(prevCount) * 100
			}

			stages = append(stages, FunnelStage{
				Stage:          stage,
				Count:          int(count),
				PreviousCount:  prevCount,
				ConversionRate: convRate,
			})

			if stage != "rejected" && count > 0 {
				prevCount = int(count)
			}
		}

		// Get breakdown by source
		type SourceCount struct {
			Source string `json:"source"`
			Count  int    `json:"count"`
		}
		var sourceCounts []SourceCount
		db.Model(&models.Lead{}).
			Select("source, COUNT(*) as count").
			Where("deleted_at IS NULL").
			Group("source").
			Scan(&sourceCounts)

		bySource := make(map[string]int)
		for _, sc := range sourceCounts {
			bySource[sc.Source] = sc.Count
		}

		// Get breakdown by grade
		type GradeCount struct {
			Grade string `json:"grade"`
			Count int    `json:"count"`
		}
		var gradeCounts []GradeCount
		db.Model(&models.Lead{}).
			Select("grade_applying as grade, COUNT(*) as count").
			Where("deleted_at IS NULL AND grade_applying IS NOT NULL AND grade_applying != ''").
			Group("grade_applying").
			Scan(&gradeCounts)

		byGrade := make(map[string]int)
		for _, gc := range gradeCounts {
			byGrade[gc.Grade] = gc.Count
		}

		// Get enrolled count
		var enrolled int64
		baseQuery.Where("status = ?", "enrolled").Count(&enrolled)

		// Overall conversion rate
		overallRate := float64(0)
		if totalLeads > 0 {
			overallRate = float64(enrolled) / float64(totalLeads) * 100
		}

		analytics := FunnelAnalytics{
			Stages:        stages,
			TotalLeads:    int(totalLeads),
			TotalEnrolled: int(enrolled),
			OverallRate:   overallRate,
			BySource:      bySource,
			ByGrade:       byGrade,
		}

		c.JSON(http.StatusOK, analytics)
	}
}

// GetLeadsTimeline returns lead count over time
func GetLeadsTimeline(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID := c.GetString("school_id")
		period := c.DefaultQuery("period", "30") // days

		// Get daily lead counts for the period
		type DailyCount struct {
			Date  string `json:"date"`
			Count int    `json:"count"`
		}
		var dailyCounts []DailyCount

		query := db.Model(&models.Lead{}).
			Select("DATE(created_at) as date, COUNT(*) as count").
			Where("deleted_at IS NULL").
			Where("created_at >= NOW() - INTERVAL '" + period + " days'")

		if schoolID != "" {
			query = query.Where("school_id = ?", schoolID)
		}

		query.Group("DATE(created_at)").
			Order("date").
			Scan(&dailyCounts)

		timeline := make([]TimeSeriesPoint, len(dailyCounts))
		for i, dc := range dailyCounts {
			timeline[i] = TimeSeriesPoint{Date: dc.Date, Count: dc.Count}
		}

		c.JSON(http.StatusOK, timeline)
	}
}

// GetApplicationsBreakdown returns application status breakdown
func GetApplicationsBreakdown(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID := c.GetString("school_id")

		type StatusCount struct {
			Status string `json:"status"`
			Count  int    `json:"count"`
		}
		var statusCounts []StatusCount

		query := db.Model(&models.Application{})
		if schoolID != "" {
			query = query.Where("school_id = ?", schoolID)
		}

		query.Select("status, COUNT(*) as count").
			Group("status").
			Scan(&statusCounts)

		result := make(map[string]int)
		for _, sc := range statusCounts {
			result[sc.Status] = sc.Count
		}

		c.JSON(http.StatusOK, result)
	}
}

// GetConversionMetrics returns key conversion metrics
func GetConversionMetrics(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID := c.GetString("school_id")

		// Build base query
		query := db.Model(&models.Lead{}).Where("deleted_at IS NULL")
		if schoolID != "" {
			query = query.Where("school_id = ?", schoolID)
		}

		var total, contacted, qualified, applied, enrolled int64
		query.Count(&total)
		query.Where("status = ?", "contacted").Count(&contacted)
		query.Where("status = ?", "qualified").Count(&qualified)
		query.Where("status = ?", "applied").Count(&applied)
		query.Where("status = ?", "enrolled").Count(&enrolled)

		// Calculate metrics
		metrics := map[string]interface{}{
			"total_leads":             total,
			"contact_rate":            calculateRate(contacted, total),
			"qualification_rate":      calculateRate(qualified, contacted),
			"application_rate":        calculateRate(applied, qualified),
			"enrollment_rate":         calculateRate(enrolled, applied),
			"overall_conversion_rate": calculateRate(enrolled, total),
			"average_days_to_enroll":  14, // TODO: Calculate actual average
			"leads_this_week":         0,  // TODO: Calculate
			"enrollments_this_month":  0,  // TODO: Calculate
		}

		c.JSON(http.StatusOK, metrics)
	}
}

// ============== PREDICTIVE ANALYTICS ENDPOINTS ==============

// GetForecast returns enrollment forecast for the next N days
func GetForecast(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID := c.GetString("school_id")
		if schoolID == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School ID is required"})
			return
		}

		days, err := strconv.Atoi(c.DefaultQuery("days", "30"))
		if err != nil || days <= 0 {
			days = 30
		}

		model := analytics.NewPredictiveModel(db)
		forecast, err := model.ForecastEnrollments(schoolID, days)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}

		c.JSON(http.StatusOK, forecast)
	}
}

// GetRevenueForecast returns revenue forecast for the next N months
func GetRevenueForecast(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID := c.GetString("school_id")
		if schoolID == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School ID is required"})
			return
		}

		months, err := strconv.Atoi(c.DefaultQuery("months", "3"))
		if err != nil || months <= 0 {
			months = 3
		}

		model := analytics.NewPredictiveModel(db)
		forecast, err := model.ForecastRevenue(schoolID, months)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}

		c.JSON(http.StatusOK, forecast)
	}
}

// GetAtRiskLeads returns leads that are at risk of going cold
func GetAtRiskLeads(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID := c.GetString("school_id")
		if schoolID == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School ID is required"})
			return
		}

		model := analytics.NewPredictiveModel(db)
		leads, err := model.IdentifyAtRiskLeads(schoolID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}

		c.JSON(http.StatusOK, leads)
	}
}

// GetLeadConversionProbability returns conversion probability for a specific lead
func GetLeadConversionProbability(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		leadID := c.Param("id")
		if leadID == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Lead ID is required"})
			return
		}

		// Validate UUID
		if _, err := uuid.Parse(leadID); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid lead ID"})
			return
		}

		model := analytics.NewPredictiveModel(db)
		probability, err := model.CalculateConversionProbability(leadID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}

		c.JSON(http.StatusOK, probability)
	}
}

// GetTrends returns trend analysis for the specified period
func GetTrends(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID := c.GetString("school_id")
		if schoolID == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School ID is required"})
			return
		}

		period := c.DefaultQuery("period", "30d")
		validPeriods := map[string]bool{
			"7d": true, "week": true,
			"30d": true, "month": true,
			"90d": true, "quarter": true,
			"365d": true, "year": true,
		}
		if !validPeriods[period] {
			period = "30d"
		}

		model := analytics.NewPredictiveModel(db)
		trends, err := model.CalculateTrends(schoolID, period)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}

		c.JSON(http.StatusOK, trends)
	}
}

// GetSeasonality returns seasonality patterns
func GetSeasonality(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID := c.GetString("school_id")
		if schoolID == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School ID is required"})
			return
		}

		model := analytics.NewPredictiveModel(db)
		seasonality, err := model.DetectSeasonality(schoolID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}

		c.JSON(http.StatusOK, seasonality)
	}
}

// GetPredictiveOverview returns a summary of all predictive analytics
func GetPredictiveOverview(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID := c.GetString("school_id")
		if schoolID == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School ID is required"})
			return
		}

		model := analytics.NewPredictiveModel(db)

		// Get forecast
		forecast, err := model.ForecastEnrollments(schoolID, 30)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}

		// Get at-risk leads
		atRiskLeads, err := model.IdentifyAtRiskLeads(schoolID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}

		// Get trends
		trends, err := model.CalculateTrends(schoolID, "30d")
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}

		// Get seasonality
		seasonality, err := model.DetectSeasonality(schoolID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}

		overview := gin.H{
			"forecast":     forecast,
			"at_risk_count": len(atRiskLeads),
			"at_risk_leads": atRiskLeads,
			"trends":       trends,
			"seasonality":  seasonality,
		}

		c.JSON(http.StatusOK, overview)
	}
}

func calculateRate(numerator, denominator int64) float64 {
	if denominator == 0 {
		return 0
	}
	return float64(numerator) / float64(denominator) * 100
}
