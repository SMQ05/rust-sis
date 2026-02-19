package analytics

import (
	"errors"
	"math"
	"time"

	"github.com/google/uuid"
	"github.com/sis/backend/internal/models"
	"gorm.io/gorm"
)

// PredictiveModel provides ML-based forecasting for enrollment analytics
type PredictiveModel struct {
	db *gorm.DB
}

// NewPredictiveModel creates a new predictive model instance
func NewPredictiveModel(db *gorm.DB) *PredictiveModel {
	return &PredictiveModel{db: db}
}

// ConfidenceRange represents the confidence interval for predictions
type ConfidenceRange struct {
	Lower int `json:"lower"`
	Upper int `json:"upper"`
}

// SeasonalFactor represents seasonality impact for a specific period
type SeasonalFactor struct {
	Period    string  `json:"period"`
	Factor    float64 `json:"factor"`    // Multiplier (e.g., 1.2 means 20% above average)
	Strength  float64 `json:"strength"`  // 0-1 indicating how strong the pattern is
}

// ForecastResult contains enrollment forecast data
type ForecastResult struct {
	Period               string           `json:"period"`
	PredictedLeads       int              `json:"predicted_leads"`
	PredictedEnrollments int              `json:"predicted_enrollments"`
	ConfidenceInterval   ConfidenceRange  `json:"confidence_interval"`
	ConversionForecast   float64          `json:"conversion_forecast"`
	TrendDirection       string           `json:"trend_direction"` // up, down, stable
	SeasonalityFactors   []SeasonalFactor `json:"seasonality_factors"`
}

// RevenueForecast contains revenue prediction data
type RevenueForecast struct {
	Period              string          `json:"period"`
	PredictedRevenue    float64         `json:"predicted_revenue"`
	ConfidenceInterval  ConfidenceRange `json:"confidence_interval"`
	BreakdownBySource   map[string]float64 `json:"breakdown_by_source"`
	GrowthRate          float64         `json:"growth_rate"`
	TrendDirection      string          `json:"trend_direction"`
}

// ConversionProbability represents the likelihood of a lead converting
type ConversionProbability struct {
	LeadID              string             `json:"lead_id"`
	Probability         float64            `json:"probability"`          // 0-1
	ConfidenceScore     float64            `json:"confidence_score"`     // 0-1
	EstimatedDays       int                `json:"estimated_days"`       // Estimated days to conversion
	Factors             map[string]float64 `json:"factors"`              // Contributing factors
	RecommendedAction   string             `json:"recommended_action"`
}

// AtRiskLead represents a lead that might go cold
type AtRiskLead struct {
	LeadID          string    `json:"lead_id"`
	Name            string    `json:"name"`
	Email           string    `json:"email"`
	Phone           string    `json:"phone"`
	Status          string    `json:"status"`
	DaysSinceLastContact int  `json:"days_since_last_contact"`
	RiskScore       float64   `json:"risk_score"`       // 0-1, higher is more at risk
	RiskFactors     []string  `json:"risk_factors"`
	LastActivityAt  time.Time `json:"last_activity_at"`
}

// TrendAnalysis contains historical trend information
type TrendAnalysis struct {
	Period          string             `json:"period"`
	Direction       string             `json:"direction"`       // up, down, stable
	Slope           float64            `json:"slope"`
	ChangePercent   float64            `json:"change_percent"`
	RSquared        float64            `json:"r_squared"`       // Goodness of fit
	Seasonality     []SeasonalFactor   `json:"seasonality"`
	HistoricalData  []TimeSeriesPoint  `json:"historical_data"`
}

// TimeSeriesPoint represents a single data point in time
type TimeSeriesPoint struct {
	Date  string  `json:"date"`
	Value float64 `json:"value"`
}

// SeasonalityPattern represents detected seasonal patterns
type SeasonalityPattern struct {
	PatternType     string           `json:"pattern_type"`     // monthly, weekly, quarterly
	Strength        float64          `json:"strength"`         // 0-1
	PeakPeriods     []string         `json:"peak_periods"`
	LowPeriods      []string         `json:"low_periods"`
	Factors         []SeasonalFactor `json:"factors"`
	Recommendation  string           `json:"recommendation"`
}

// ForecastEnrollments predicts enrollments for the next N days
func (pm *PredictiveModel) ForecastEnrollments(schoolID string, days int) (*ForecastResult, error) {
	if days <= 0 {
		days = 30
	}

	schoolUUID, err := uuid.Parse(schoolID)
	if err != nil {
		return nil, errors.New("invalid school ID")
	}

	// Get historical lead data for the past 90 days
	historicalData, err := pm.getHistoricalLeadData(schoolUUID, 90)
	if err != nil {
		return nil, err
	}

	// Build forecasting model using linear regression
	lr := &LinearRegression{}
	x := make([]float64, len(historicalData))
	y := make([]float64, len(historicalData))
	for i, d := range historicalData {
		x[i] = float64(i)
		y[i] = d.Value
	}
	lr.Fit(x, y)

	// Predict next value
	nextX := float64(len(historicalData))
	predictedLeads := lr.Predict(nextX)
	if predictedLeads < 0 {
		predictedLeads = 0
	}

	// Calculate confidence interval
	predictions := make([]float64, len(y))
	for i := range x {
		predictions[i] = lr.Predict(x[i])
	}
	ci := CalculateConfidenceInterval(predictions, y, 1.96)

	// Calculate conversion rate forecast
	conversionRate := pm.calculateHistoricalConversionRate(schoolUUID)
	predictedEnrollments := predictedLeads * conversionRate

	// Determine trend direction
	trendThreshold := Mean(y) * 0.05 // 5% of average as threshold
	trend := AnalyzeTrend(lr.Slope, trendThreshold)

	// Detect seasonality
	seasonality := pm.detectSeasonality(schoolUUID)

	return &ForecastResult{
		Period:               time.Now().AddDate(0, 0, days).Format("2006-01-02"),
		PredictedLeads:       int(math.Round(predictedLeads)),
		PredictedEnrollments: int(math.Round(predictedEnrollments)),
		ConfidenceInterval: ConfidenceRange{
			Lower: int(math.Max(0, math.Round(predictedLeads+ci.Lower))),
			Upper: int(math.Round(predictedLeads + ci.Upper)),
		},
		ConversionForecast: conversionRate * 100,
		TrendDirection:     string(trend),
		SeasonalityFactors: seasonality,
	}, nil
}

// ForecastRevenue predicts revenue for the next N months
func (pm *PredictiveModel) ForecastRevenue(schoolID string, months int) (*RevenueForecast, error) {
	if months <= 0 {
		months = 3
	}

	schoolUUID, err := uuid.Parse(schoolID)
	if err != nil {
		return nil, errors.New("invalid school ID")
	}

	// Get historical revenue data
	historicalRevenue, err := pm.getHistoricalRevenueData(schoolUUID, months*3) // 3x months of history
	if err != nil {
		return nil, err
	}

	if len(historicalRevenue) == 0 {
		// No historical data, return conservative estimate
		return &RevenueForecast{
			Period:             time.Now().AddDate(0, months, 0).Format("2006-01-02"),
			PredictedRevenue:   0,
			ConfidenceInterval: ConfidenceRange{Lower: 0, Upper: 0},
			BreakdownBySource:  make(map[string]float64),
			GrowthRate:         0,
			TrendDirection:     "stable",
		}, nil
	}

	// Apply linear regression
	lr := &LinearRegression{}
	x := make([]float64, len(historicalRevenue))
	y := make([]float64, len(historicalRevenue))
	for i, d := range historicalRevenue {
		x[i] = float64(i)
		y[i] = d.Value
	}
	lr.Fit(x, y)

	// Predict future revenue
	nextX := float64(len(historicalRevenue))
	predictedRevenue := lr.Predict(nextX)
	if predictedRevenue < 0 {
		predictedRevenue = 0
	}

	// Calculate confidence interval
	predictions := make([]float64, len(y))
	for i := range x {
		predictions[i] = lr.Predict(x[i])
	}
	ci := CalculateConfidenceInterval(predictions, y, 1.96)

	// Calculate growth rate
	growthRate := 0.0
	if len(y) > 1 && y[0] > 0 {
		growthRate = ((y[len(y)-1] - y[0]) / y[0]) * 100
	}

	// Get breakdown by source
	breakdown := pm.getRevenueBreakdownBySource(schoolUUID)

	// Determine trend
	trendThreshold := Mean(y) * 0.05
	trend := AnalyzeTrend(lr.Slope, trendThreshold)

	return &RevenueForecast{
		Period:           time.Now().AddDate(0, months, 0).Format("2006-01-02"),
		PredictedRevenue: predictedRevenue,
		ConfidenceInterval: ConfidenceRange{
			Lower: int(math.Max(0, predictedRevenue+ci.Lower)),
			Upper: int(predictedRevenue + ci.Upper),
		},
		BreakdownBySource: breakdown,
		GrowthRate:        growthRate,
		TrendDirection:    string(trend),
	}, nil
}

// CalculateConversionProbability calculates the probability that a specific lead will enroll
func (pm *PredictiveModel) CalculateConversionProbability(leadID string) (*ConversionProbability, error) {
	leadUUID, err := uuid.Parse(leadID)
	if err != nil {
		return nil, errors.New("invalid lead ID")
	}

	var lead models.Lead
	if err := pm.db.Where("id = ?", leadUUID).First(&lead).Error; err != nil {
		return nil, err
	}

	// Base probability: historical conversion rate for the school
	baseProbability := pm.calculateHistoricalConversionRate(lead.SchoolID)

	// Calculate factors
	factors := make(map[string]float64)

	// Source quality factor
	factors["source_quality"] = pm.getSourceQualityFactor(string(lead.Source))

	// Recency factor (how recent was the inquiry)
	daysSinceInquiry := time.Since(lead.CreatedAt).Hours() / 24
	factors["recency"] = pm.calculateRecencyFactor(daysSinceInquiry)

	// Grade level factor (some grades may have higher demand)
	factors["grade_demand"] = pm.getGradeDemandFactor(lead.GradeApplying)

	// Engagement factor (based on last contact)
	engagementScore := pm.calculateEngagementScore(&lead)
	factors["engagement"] = engagementScore

	// Status progression factor
	factors["status_progression"] = pm.getStatusProgressionFactor(string(lead.Status))

	// Calculate final probability
	probability := baseProbability
	for _, factor := range factors {
		probability *= factor
	}

	// Clamp between 0.01 and 0.99
	if probability < 0.01 {
		probability = 0.01
	}
	if probability > 0.99 {
		probability = 0.99
	}

	// Calculate confidence score based on data quality
	confidenceScore := pm.calculateConfidenceScore(&lead, factors)

	// Estimate days to conversion
	estimatedDays := pm.estimateDaysToConversion(probability, string(lead.Status))

	// Determine recommended action
	recommendedAction := pm.getRecommendedAction(probability, string(lead.Status), engagementScore)

	return &ConversionProbability{
		LeadID:            leadID,
		Probability:       probability,
		ConfidenceScore:   confidenceScore,
		EstimatedDays:     estimatedDays,
		Factors:           factors,
		RecommendedAction: recommendedAction,
	}, nil
}

// IdentifyAtRiskLeads finds leads that are likely to go cold
func (pm *PredictiveModel) IdentifyAtRiskLeads(schoolID string) ([]AtRiskLead, error) {
	schoolUUID, err := uuid.Parse(schoolID)
	if err != nil {
		return nil, errors.New("invalid school ID")
	}

	// Get leads that haven't been contacted recently
	var leads []models.Lead
	cutoffDate := time.Now().AddDate(0, 0, -7) // 7 days ago

	query := pm.db.Where("school_id = ?", schoolUUID).
		Where("status NOT IN ?", []string{"enrolled", "rejected"}).
		Where("(last_contact_at IS NULL OR last_contact_at < ?)", cutoffDate)

	if err := query.Find(&leads).Error; err != nil {
		return nil, err
	}

	var atRiskLeads []AtRiskLead
	for _, lead := range leads {
		riskScore, riskFactors := pm.calculateRiskScore(&lead)
		
		// Only include leads with significant risk
		if riskScore > 0.3 {
			daysSinceContact := 999
			if lead.LastContactAt != nil {
				daysSinceContact = int(time.Since(*lead.LastContactAt).Hours() / 24)
			}

			lastActivity := lead.CreatedAt
			if lead.LastContactAt != nil {
				lastActivity = *lead.LastContactAt
			}

			atRiskLeads = append(atRiskLeads, AtRiskLead{
				LeadID:               lead.ID.String(),
				Name:                 lead.FirstName + " " + lead.LastName,
				Email:                lead.Email,
				Phone:                lead.Phone,
				Status:               string(lead.Status),
				DaysSinceLastContact: daysSinceContact,
				RiskScore:            riskScore,
				RiskFactors:          riskFactors,
				LastActivityAt:       lastActivity,
			})
		}
	}

	return atRiskLeads, nil
}

// CalculateTrends analyzes historical trends for the specified period
func (pm *PredictiveModel) CalculateTrends(schoolID string, period string) (*TrendAnalysis, error) {
	schoolUUID, err := uuid.Parse(schoolID)
	if err != nil {
		return nil, errors.New("invalid school ID")
	}

	// Determine days based on period
	days := 30
	switch period {
	case "7d", "week":
		days = 7
	case "30d", "month":
		days = 30
	case "90d", "quarter":
		days = 90
	case "365d", "year":
		days = 365
	}

	// Get historical data
	historicalData, err := pm.getHistoricalLeadData(schoolUUID, days)
	if err != nil {
		return nil, err
	}

	if len(historicalData) < 2 {
		return &TrendAnalysis{
			Period:         period,
			Direction:      "stable",
			Slope:          0,
			ChangePercent:  0,
			RSquared:       0,
			Seasonality:    []SeasonalFactor{},
			HistoricalData: historicalData,
		}, nil
	}

	// Apply linear regression
	lr := &LinearRegression{}
	x := make([]float64, len(historicalData))
	y := make([]float64, len(historicalData))
	for i, d := range historicalData {
		x[i] = float64(i)
		y[i] = d.Value
	}
	lr.Fit(x, y)

	// Calculate predictions for R²
	predictions := make([]float64, len(y))
	for i := range x {
		predictions[i] = lr.Predict(x[i])
	}
	rSquared := CalculateRSquared(y, predictions)

	// Calculate change percent
	changePercent := 0.0
	if len(y) > 1 && y[0] > 0 {
		changePercent = ((y[len(y)-1] - y[0]) / y[0]) * 100
	}

	// Determine trend direction
	trendThreshold := Mean(y) * 0.02 // 2% threshold
	direction := AnalyzeTrend(lr.Slope, trendThreshold)

	// Detect seasonality
	seasonality := pm.detectSeasonality(schoolUUID)

	return &TrendAnalysis{
		Period:         period,
		Direction:      string(direction),
		Slope:          lr.Slope,
		ChangePercent:  changePercent,
		RSquared:       rSquared,
		Seasonality:    seasonality,
		HistoricalData: historicalData,
	}, nil
}

// DetectSeasonality identifies seasonal patterns in enrollment data
func (pm *PredictiveModel) DetectSeasonality(schoolID string) (*SeasonalityPattern, error) {
	schoolUUID, err := uuid.Parse(schoolID)
	if err != nil {
		return nil, errors.New("invalid school ID")
	}

	seasonality := pm.detectSeasonality(schoolUUID)

	// Find peak and low periods
	var peakPeriods, lowPeriods []string
	for _, factor := range seasonality {
		if factor.Factor > 1.2 {
			peakPeriods = append(peakPeriods, factor.Period)
		} else if factor.Factor < 0.8 {
			lowPeriods = append(lowPeriods, factor.Period)
		}
	}

	// Calculate overall seasonality strength
	strength := 0.0
	if len(seasonality) > 0 {
		var totalDeviation float64
		for _, factor := range seasonality {
			totalDeviation += math.Abs(factor.Factor - 1.0)
		}
		strength = math.Min(1.0, totalDeviation/float64(len(seasonality)))
	}

	// Generate recommendation
	recommendation := pm.generateSeasonalityRecommendation(peakPeriods, lowPeriods, strength)

	return &SeasonalityPattern{
		PatternType:    "monthly",
		Strength:       strength,
		PeakPeriods:    peakPeriods,
		LowPeriods:     lowPeriods,
		Factors:        seasonality,
		Recommendation: recommendation,
	}, nil
}

// Helper methods

func (pm *PredictiveModel) getHistoricalLeadData(schoolID uuid.UUID, days int) ([]TimeSeriesPoint, error) {
	type DailyCount struct {
		Date  string
		Count float64
	}
	var results []DailyCount

	err := pm.db.Model(&models.Lead{}).
		Select("DATE(created_at) as date, COUNT(*) as count").
		Where("school_id = ?", schoolID).
		Where("created_at >= ?", time.Now().AddDate(0, 0, -days)).
		Group("DATE(created_at)").
		Order("date").
		Scan(&results).Error

	if err != nil {
		return nil, err
	}

	points := make([]TimeSeriesPoint, len(results))
	for i, r := range results {
		points[i] = TimeSeriesPoint{Date: r.Date, Value: r.Count}
	}

	return points, nil
}

func (pm *PredictiveModel) getHistoricalEnrollmentData(schoolID uuid.UUID, days int) ([]TimeSeriesPoint, error) {
	type DailyCount struct {
		Date  string
		Count float64
	}
	var results []DailyCount

	err := pm.db.Model(&models.Lead{}).
		Select("DATE(updated_at) as date, COUNT(*) as count").
		Where("school_id = ?", schoolID).
		Where("status = ?", models.LeadStatusEnrolled).
		Where("updated_at >= ?", time.Now().AddDate(0, 0, -days)).
		Group("DATE(updated_at)").
		Order("date").
		Scan(&results).Error

	if err != nil {
		return nil, err
	}

	points := make([]TimeSeriesPoint, len(results))
	for i, r := range results {
		points[i] = TimeSeriesPoint{Date: r.Date, Value: r.Count}
	}

	return points, nil
}

func (pm *PredictiveModel) getHistoricalRevenueData(schoolID uuid.UUID, monthsBack int) ([]TimeSeriesPoint, error) {
	type MonthlyRevenue struct {
		Month   string
		Revenue float64
	}
	var results []MonthlyRevenue

	err := pm.db.Model(&models.PaymentTransaction{}).
		Select("DATE_TRUNC('month', created_at) as month, SUM(amount) as revenue").
		Where("school_id = ?", schoolID).
		Where("status = ?", models.PaymentStatusCompleted).
		Where("created_at >= ?", time.Now().AddDate(0, -monthsBack, 0)).
		Group("DATE_TRUNC('month', created_at)").
		Order("month").
		Scan(&results).Error

	if err != nil {
		return nil, err
	}

	points := make([]TimeSeriesPoint, len(results))
	for i, r := range results {
		points[i] = TimeSeriesPoint{Date: r.Month, Value: r.Revenue}
	}

	return points, nil
}

func (pm *PredictiveModel) calculateHistoricalConversionRate(schoolID uuid.UUID) float64 {
	var total, enrolled int64

	pm.db.Model(&models.Lead{}).
		Where("school_id = ?", schoolID).
		Where("deleted_at IS NULL").
		Count(&total)

	pm.db.Model(&models.Lead{}).
		Where("school_id = ?", schoolID).
		Where("status = ?", models.LeadStatusEnrolled).
		Count(&enrolled)

	if total == 0 {
		return 0.15 // Default 15% conversion rate
	}

	return float64(enrolled) / float64(total)
}

func (pm *PredictiveModel) getSourceQualityFactor(source string) float64 {
	// Quality multipliers based on typical conversion rates by source
	factors := map[string]float64{
		"referral":      1.5,  // Highest quality
		"walk_in":       1.4,
		"website":       1.0,  // Baseline
		"widget":        0.9,
		"event":         0.85,
		"advertisement": 0.8,
		"other":         0.75,
	}

	if factor, ok := factors[source]; ok {
		return factor
	}
	return 0.8
}

func (pm *PredictiveModel) calculateRecencyFactor(daysSinceInquiry float64) float64 {
	// Fresh leads convert better
	if daysSinceInquiry <= 1 {
		return 1.3
	} else if daysSinceInquiry <= 3 {
		return 1.1
	} else if daysSinceInquiry <= 7 {
		return 1.0
	} else if daysSinceInquiry <= 14 {
		return 0.85
	} else if daysSinceInquiry <= 30 {
		return 0.7
	}
	return 0.5 // Older leads are less likely to convert
}

func (pm *PredictiveModel) getGradeDemandFactor(grade string) float64 {
	// Some grades may have higher demand
	highDemand := map[string]bool{
		"Kindergarten": true,
		"KG":           true,
		"1":            true,
		"2":            true,
	}
	lowDemand := map[string]bool{
		"11": true,
		"12": true,
	}

	if highDemand[grade] {
		return 1.15
	}
	if lowDemand[grade] {
		return 0.9
	}
	return 1.0
}

func (pm *PredictiveModel) calculateEngagementScore(lead *models.Lead) float64 {
	score := 1.0

	// Check for email
	if lead.Email != "" {
		score += 0.1
	}

	// Check for phone
	if lead.Phone != "" {
		score += 0.1
	}

	// Recent contact bonus
	if lead.LastContactAt != nil {
		daysSince := time.Since(*lead.LastContactAt).Hours() / 24
		if daysSince <= 3 {
			score += 0.2
		} else if daysSince <= 7 {
			score += 0.1
		}
	}

	// Has student info
	if lead.StudentFirstName != "" {
		score += 0.1
	}

	return score
}

func (pm *PredictiveModel) getStatusProgressionFactor(status string) float64 {
	factors := map[string]float64{
		"new":       0.6,
		"contacted": 0.75,
		"qualified": 1.2,
		"applied":   1.8,
		"enrolled":  2.0,
		"rejected":  0.0,
	}

	if factor, ok := factors[status]; ok {
		return factor
	}
	return 0.5
}

func (pm *PredictiveModel) calculateConfidenceScore(lead *models.Lead, factors map[string]float64) float64 {
	score := 0.5 // Base confidence

	// Increase confidence with more data
	if lead.Email != "" {
		score += 0.1
	}
	if lead.Phone != "" {
		score += 0.1
	}
	if lead.Source != "" {
		score += 0.1
	}
	if lead.GradeApplying != "" {
		score += 0.1
	}

	// Factor consistency increases confidence
	var factorValues []float64
	for _, v := range factors {
		factorValues = append(factorValues, v)
	}
	if len(factorValues) > 1 {
		stdDev := StandardDeviation(factorValues)
		// Lower variance = higher confidence
		if stdDev < 0.2 {
			score += 0.1
		}
	}

	if score > 1.0 {
		return 1.0
	}
	return score
}

func (pm *PredictiveModel) estimateDaysToConversion(probability float64, status string) int {
	// Base days by status
	baseDays := map[string]int{
		"new":       30,
		"contacted": 21,
		"qualified": 14,
		"applied":   7,
		"enrolled":  0,
	}

	base, ok := baseDays[status]
	if !ok {
		base = 30
	}

	// Adjust by probability
	if probability > 0.8 {
		return int(float64(base) * 0.5)
	} else if probability > 0.6 {
		return int(float64(base) * 0.75)
	} else if probability < 0.2 {
		return base * 2
	}

	return base
}

func (pm *PredictiveModel) getRecommendedAction(probability float64, status string, engagement float64) string {
	if probability > 0.7 {
		return "High priority - Schedule application review"
	} else if probability > 0.4 {
		if engagement < 1.2 {
			return "Send follow-up email with program information"
		}
		return "Schedule campus tour"
	} else {
		if status == "new" {
			return "Make initial contact call"
		}
		return "Re-engage with special offer or event invitation"
	}
}

func (pm *PredictiveModel) calculateRiskScore(lead *models.Lead) (float64, []string) {
	var riskFactors []string
	score := 0.0

	// Days since last contact
	if lead.LastContactAt == nil {
		score += 0.3
		riskFactors = append(riskFactors, "never_contacted")
	} else {
		daysSince := time.Since(*lead.LastContactAt).Hours() / 24
		if daysSince > 14 {
			score += 0.4
			riskFactors = append(riskFactors, "no_contact_14_days")
		} else if daysSince > 7 {
			score += 0.2
			riskFactors = append(riskFactors, "no_contact_7_days")
		}
	}

	// Stuck in status
	daysInStatus := time.Since(lead.CreatedAt).Hours() / 24
	if string(lead.Status) == "new" && daysInStatus > 3 {
		score += 0.2
		riskFactors = append(riskFactors, "new_for_3_days")
	}

	// Missing contact info
	if lead.Email == "" && lead.Phone == "" {
		score += 0.3
		riskFactors = append(riskFactors, "missing_contact_info")
	}

	// Past next follow-up date
	if lead.NextFollowUpAt != nil && lead.NextFollowUpAt.Before(time.Now()) {
		score += 0.15
		riskFactors = append(riskFactors, "overdue_followup")
	}

	return math.Min(score, 1.0), riskFactors
}

func (pm *PredictiveModel) detectSeasonality(schoolID uuid.UUID) []SeasonalFactor {
	// Get monthly enrollment patterns
	type MonthlyCount struct {
		Month string
		Count float64
	}
	var results []MonthlyCount

	pm.db.Model(&models.Lead{}).
		Select("TO_CHAR(created_at, 'Month') as month, COUNT(*) as count").
		Where("school_id = ?", schoolID).
		Where("created_at >= ?", time.Now().AddDate(-1, 0, 0)).
		Group("TO_CHAR(created_at, 'Month')").
		Scan(&results)

	if len(results) == 0 {
		return []SeasonalFactor{}
	}

	// Calculate average
	var total float64
	for _, r := range results {
		total += r.Count
	}
	avg := total / float64(len(results))

	// Calculate factors
	factors := make([]SeasonalFactor, len(results))
	for i, r := range results {
		factor := 1.0
		if avg > 0 {
			factor = r.Count / avg
		}
		strength := math.Min(1.0, math.Abs(factor-1.0)*2)
		factors[i] = SeasonalFactor{
			Period:   r.Month,
			Factor:   factor,
			Strength: strength,
		}
	}

	return factors
}

func (pm *PredictiveModel) getRevenueBreakdownBySource(schoolID uuid.UUID) map[string]float64 {
	breakdown := make(map[string]float64)

	// This would typically join with leads/applications to get source info
	// For now, return a placeholder structure
	return breakdown
}

func (pm *PredictiveModel) generateSeasonalityRecommendation(peakPeriods, lowPeriods []string, strength float64) string {
	if strength < 0.3 {
		return "No strong seasonal patterns detected. Maintain consistent marketing efforts."
	}

	if len(peakPeriods) > 0 {
		return "Strong seasonal patterns detected. Increase marketing budget before peak periods and plan for capacity during high-demand months."
	}

	if len(lowPeriods) > 0 {
		return "Enrollment dips detected in certain months. Consider running special promotions during low periods."
	}

	return "Monitor seasonal trends and adjust recruitment strategies accordingly."
}
