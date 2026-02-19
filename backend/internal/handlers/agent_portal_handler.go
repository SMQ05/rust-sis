package handlers

import (
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/sis/backend/internal/models"
	"gorm.io/gorm"
)

// Agent registration request
type AgentRegisterRequest struct {
	Email     string `json:"email" binding:"required,email"`
	Password  string `json:"password" binding:"required,min=8"`
	Name      string `json:"name" binding:"required"`
	Phone     string `json:"phone"`
	Company   string `json:"company"`
}

// Agent login request
type AgentLoginRequest struct {
	Email    string `json:"email" binding:"required,email"`
	Password string `json:"password" binding:"required"`
}

// Referral submission request
type SubmitReferralRequest struct {
	StudentFirstName string `json:"student_first_name" binding:"required"`
	StudentLastName  string `json:"student_last_name" binding:"required"`
	StudentEmail     string `json:"student_email"`
	StudentPhone     string `json:"student_phone"`
	GradeApplying    string `json:"grade_applying" binding:"required"`
	AcademicYear     string `json:"academic_year" binding:"required"`
	ParentName       string `json:"parent_name"`
	ParentEmail      string `json:"parent_email"`
	ParentPhone      string `json:"parent_phone"`
	Notes            string `json:"notes"`
}

// Payout request
type PayoutRequest struct {
	Amount   float64       `json:"amount" binding:"required,gt=0"`
	Method   string        `json:"method" binding:"required"` // bank_transfer, paypal, check
	BankDetails models.JSONB `json:"bank_details"`
}

// Agent magic link request
type AgentMagicLinkRequest struct {
	Email string `json:"email" binding:"required,email"`
}

// GenerateReferralCode creates a unique referral code
func generateReferralCode(name string) string {
	// Get first 3 letters of name (uppercase)
	prefix := strings.ToUpper(name)
	if len(prefix) > 3 {
		prefix = prefix[:3]
	}
	
	// Generate random 4 digits
	b := make([]byte, 2)
	rand.Read(b)
	suffix := hex.EncodeToString(b)[:4]
	
	return prefix + suffix
}

// RegisterAgent handles agent registration
func RegisterAgent(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req AgentRegisterRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// Check if email already exists
		var existingAgent models.Agent
		if err := db.Where("email = ?", req.Email).First(&existingAgent).Error; err == nil {
			c.JSON(http.StatusConflict, gin.H{"error": "Email already registered"})
			return
		}

		// Generate unique referral code
		referralCode := generateReferralCode(req.Name)
		for {
			var count int64
			db.Model(&models.Agent{}).Where("referral_code = ?", referralCode).Count(&count)
			if count == 0 {
				break
			}
			// Regenerate if exists
			b := make([]byte, 2)
			rand.Read(b)
			referralCode = generateReferralCode(req.Name) + hex.EncodeToString(b)[:2]
		}

		// TODO: Hash password properly
		passwordHash := req.Password // In production, use bcrypt

		// Create agent
		agent := models.Agent{
			Email:          req.Email,
			PasswordHash:   passwordHash,
			Name:           req.Name,
			Phone:          req.Phone,
			Company:        req.Company,
			CommissionRate: 10.0, // Default 10%
			Status:         models.AgentStatusPending,
			ReferralCode:   referralCode,
		}

		if err := db.Create(&agent).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create agent account"})
			return
		}

		c.JSON(http.StatusCreated, gin.H{
			"message":       "Registration successful. Your account is pending approval.",
			"agent_id":      agent.ID,
			"status":        agent.Status,
			"referral_code": agent.ReferralCode,
		})
	}
}

// LoginAgent handles agent login
func LoginAgent(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req AgentLoginRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// Find agent by email
		var agent models.Agent
		if err := db.Where("email = ?", req.Email).First(&agent).Error; err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid credentials"})
			return
		}

		// Check if account is active
		if agent.Status != models.AgentStatusActive {
			c.JSON(http.StatusForbidden, gin.H{
				"error":  "Account is not active",
				"status": agent.Status,
			})
			return
		}

		// Verify password (in production, use bcrypt.CompareHashAndPassword)
		if agent.PasswordHash != req.Password {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid credentials"})
			return
		}

		// Generate session token
		sessionBytes := make([]byte, 32)
		rand.Read(sessionBytes)
		sessionToken := hex.EncodeToString(sessionBytes)

		// Store session
		session := models.AgentSession{
			Token:     sessionToken,
			AgentID:   agent.ID,
			ExpiresAt: time.Now().Add(24 * time.Hour),
		}
		db.Create(&session)

		// Update last login
		now := time.Now()
		agent.LastLoginAt = &now
		db.Save(&agent)

		c.JSON(http.StatusOK, gin.H{
			"success":       true,
			"session_token": sessionToken,
			"agent": gin.H{
				"id":               agent.ID,
				"name":             agent.Name,
				"email":            agent.Email,
				"company":          agent.Company,
				"commission_rate":  agent.CommissionRate,
				"referral_code":    agent.ReferralCode,
				"total_referrals":  agent.TotalReferrals,
				"total_enrolled":   agent.TotalEnrolled,
				"total_commission": agent.TotalCommission,
				"status":           agent.Status,
			},
		})
	}
}

// RequestAgentMagicLink sends a magic link for agent login
func RequestAgentMagicLink(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req AgentMagicLinkRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// Find agent by email
		var agent models.Agent
		if err := db.Where("email = ? AND status = ?", req.Email, models.AgentStatusActive).First(&agent).Error; err != nil {
			// Don't reveal if email exists
			c.JSON(http.StatusOK, gin.H{
				"success": true,
				"message": "If an account exists with this email, you will receive a login link shortly.",
			})
			return
		}

		// Generate magic link token
		tokenBytes := make([]byte, 32)
		rand.Read(tokenBytes)
		token := hex.EncodeToString(tokenBytes)

		// Store token (reuse MagicLink model with agent reference stored differently)
		// For now, create a session that can be activated by the token
		session := models.AgentSession{
			Token:     token,
			AgentID:   agent.ID,
			ExpiresAt: time.Now().Add(1 * time.Hour),
		}
		db.Create(&session)

		c.JSON(http.StatusOK, gin.H{
			"success": true,
			"message": "If an account exists with this email, you will receive a login link shortly.",
			// Remove in production:
			"debug_token": token,
		})
	}
}

// VerifyAgentMagicLink validates magic link and returns session
func VerifyAgentMagicLink(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		token := c.Param("token")
		if token == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Token required"})
			return
		}

		// Find valid session
		var session models.AgentSession
		if err := db.Where("token = ? AND expires_at > ?", token, time.Now()).First(&session).Error; err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid or expired link"})
			return
		}

		// Get agent
		var agent models.Agent
		if err := db.First(&agent, session.AgentID).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Agent not found"})
			return
		}

		// Generate new session token for continued use
		sessionBytes := make([]byte, 32)
		rand.Read(sessionBytes)
		newSessionToken := hex.EncodeToString(sessionBytes)

		// Update session
		session.Token = newSessionToken
		session.ExpiresAt = time.Now().Add(24 * time.Hour)
		db.Save(&session)

		// Update last login
		now := time.Now()
		agent.LastLoginAt = &now
		db.Save(&agent)

		c.JSON(http.StatusOK, gin.H{
			"success":       true,
			"session_token": newSessionToken,
			"agent": gin.H{
				"id":               agent.ID,
				"name":             agent.Name,
				"email":            agent.Email,
				"company":          agent.Company,
				"commission_rate":  agent.CommissionRate,
				"referral_code":    agent.ReferralCode,
				"total_referrals":  agent.TotalReferrals,
				"total_enrolled":   agent.TotalEnrolled,
				"total_commission": agent.TotalCommission,
				"status":           agent.Status,
			},
		})
	}
}

// GetAgentDashboard returns agent dashboard stats
func GetAgentDashboard(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		agent, err := getAgentFromSession(c, db)
		if err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{"error": err.Error()})
			return
		}

		// Calculate stats
		var totalReferrals int64
		db.Model(&models.Referral{}).Where("agent_id = ?", agent.ID).Count(&totalReferrals)

		var enrolledCount int64
		db.Model(&models.Referral{}).Where("agent_id = ? AND status = ?", agent.ID, models.ReferralStatusEnrolled).Count(&enrolledCount)

		var pendingCount int64
		db.Model(&models.Referral{}).Where("agent_id = ? AND status = ?", agent.ID, models.ReferralStatusSubmitted).Count(&pendingCount)

		// Get recent referrals
		var recentReferrals []models.Referral
		db.Where("agent_id = ?", agent.ID).Order("created_at DESC").Limit(5).Find(&recentReferrals)

		// Calculate monthly stats
		now := time.Now()
		firstOfMonth := time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, now.Location())
		
		var monthlyReferrals int64
		db.Model(&models.Referral{}).Where("agent_id = ? AND created_at >= ?", agent.ID, firstOfMonth).Count(&monthlyReferrals)

		var monthlyCommission float64
		db.Model(&models.CommissionEntry{}).Where("agent_id = ? AND type = ? AND created_at >= ?", agent.ID, "earned", firstOfMonth).Select("COALESCE(SUM(amount), 0)").Scan(&monthlyCommission)

		c.JSON(http.StatusOK, gin.H{
			"agent": gin.H{
				"id":                agent.ID,
				"name":              agent.Name,
				"email":             agent.Email,
				"company":           agent.Company,
				"commission_rate":   agent.CommissionRate,
				"referral_code":     agent.ReferralCode,
			},
			"stats": gin.H{
				"total_referrals":    totalReferrals,
				"enrolled_count":     enrolledCount,
				"pending_count":      pendingCount,
				"conversion_rate":    calculateConversionRate(int(totalReferrals), int(enrolledCount)),
				"total_commission":   agent.TotalCommission,
				"pending_commission": agent.PendingCommission,
				"monthly_referrals":  monthlyReferrals,
				"monthly_commission": monthlyCommission,
			},
			"recent_referrals": recentReferrals,
		})
	}
}

// GetReferrals returns all referrals for an agent
func GetReferrals(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		agent, err := getAgentFromSession(c, db)
		if err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{"error": err.Error()})
			return
		}

		// Parse query params
		status := c.Query("status")
		limit := c.DefaultQuery("limit", "50")
		offset := c.DefaultQuery("offset", "0")

		query := db.Where("agent_id = ?", agent.ID)
		if status != "" {
			query = query.Where("status = ?", status)
		}

		var referrals []models.Referral
		if err := query.Order("created_at DESC").Limit(parseInt(limit)).Offset(parseInt(offset)).Find(&referrals).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch referrals"})
			return
		}

		// Get total count
		var total int64
		db.Model(&models.Referral{}).Where("agent_id = ?", agent.ID).Count(&total)

		c.JSON(http.StatusOK, gin.H{
			"referrals": referrals,
			"total":     total,
			"limit":     parseInt(limit),
			"offset":    parseInt(offset),
		})
	}
}

// GetReferral returns a single referral detail
func GetReferral(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		agent, err := getAgentFromSession(c, db)
		if err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{"error": err.Error()})
			return
		}

		referralID := c.Param("id")
		referralUUID, err := uuid.Parse(referralID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid referral ID"})
			return
		}

		var referral models.Referral
		if err := db.Where("id = ? AND agent_id = ?", referralUUID, agent.ID).First(&referral).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Referral not found"})
			return
		}

		// Get associated lead if exists
		var lead *models.Lead
		if referral.LeadID != nil {
			db.First(&lead, *referral.LeadID)
		}

		c.JSON(http.StatusOK, gin.H{
			"referral": referral,
			"lead":     lead,
		})
	}
}

// SubmitReferral creates a new referral
func SubmitReferral(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		agent, err := getAgentFromSession(c, db)
		if err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{"error": err.Error()})
			return
		}

		var req SubmitReferralRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// Create referral
		referral := models.Referral{
			AgentID:          agent.ID,
			SchoolID:         getDefaultSchoolID(db), // Get first active school
			StudentFirstName: req.StudentFirstName,
			StudentLastName:  req.StudentLastName,
			StudentEmail:     req.StudentEmail,
			StudentPhone:     req.StudentPhone,
			GradeApplying:    req.GradeApplying,
			AcademicYear:     req.AcademicYear,
			ParentName:       req.ParentName,
			ParentEmail:      req.ParentEmail,
			ParentPhone:      req.ParentPhone,
			Notes:            req.Notes,
			Status:           models.ReferralStatusSubmitted,
			ReferralCode:     agent.ReferralCode,
			CommissionRate:   agent.CommissionRate,
			SourceIP:         c.ClientIP(),
			SourceUserAgent:  c.Request.UserAgent(),
		}

		if err := db.Create(&referral).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create referral"})
			return
		}

		// Update agent stats
		agent.TotalReferrals++
		db.Save(&agent)

		// TODO: Create lead from referral data
		// TODO: Send notification to school admissions team

		c.JSON(http.StatusCreated, gin.H{
			"message":    "Referral submitted successfully",
			"referral":   referral,
			"referral_id": referral.ID,
		})
	}
}

// GetCommissions returns commission history
func GetCommissions(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		agent, err := getAgentFromSession(c, db)
		if err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{"error": err.Error()})
			return
		}

		// Parse query params
		entryType := c.Query("type")
		limit := c.DefaultQuery("limit", "50")
		offset := c.DefaultQuery("offset", "0")

		query := db.Where("agent_id = ?", agent.ID).Preload("Referral")
		if entryType != "" {
			query = query.Where("type = ?", entryType)
		}

		var entries []models.CommissionEntry
		if err := query.Order("created_at DESC").Limit(parseInt(limit)).Offset(parseInt(offset)).Find(&entries).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch commissions"})
			return
		}

		// Calculate totals
		var totalEarned, totalPaid float64
		db.Model(&models.CommissionEntry{}).Where("agent_id = ? AND type = ?", agent.ID, "earned").Select("COALESCE(SUM(amount), 0)").Scan(&totalEarned)
		db.Model(&models.CommissionEntry{}).Where("agent_id = ? AND type = ?", agent.ID, "paid").Select("COALESCE(SUM(amount), 0)").Scan(&totalPaid)

		c.JSON(http.StatusOK, gin.H{
			"commissions":   entries,
			"total_earned":  totalEarned,
			"total_paid":    totalPaid,
			"balance":       totalEarned - totalPaid,
		})
	}
}

// GetPayouts returns payout history
func GetPayouts(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		agent, err := getAgentFromSession(c, db)
		if err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{"error": err.Error()})
			return
		}

		var payouts []models.AgentPayout
		if err := db.Where("agent_id = ?", agent.ID).Order("created_at DESC").Find(&payouts).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch payouts"})
			return
		}

		c.JSON(http.StatusOK, gin.H{"payouts": payouts})
	}
}

// RequestPayout handles payout request
func RequestPayout(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		agent, err := getAgentFromSession(c, db)
		if err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{"error": err.Error()})
			return
		}

		var req PayoutRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// Check minimum payout threshold (e.g., $100)
		minimumPayout := 100.0
		if agent.PendingCommission < minimumPayout {
			c.JSON(http.StatusBadRequest, gin.H{
				"error": fmt.Sprintf("Minimum payout amount is $%.2f", minimumPayout),
			})
			return
		}

		// Check requested amount
		if req.Amount > agent.PendingCommission {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Requested amount exceeds available balance"})
			return
		}

		// Create payout request
		payout := models.AgentPayout{
			AgentID:       agent.ID,
			Amount:        req.Amount,
			Currency:      "USD",
			Status:        "pending",
			Method:        req.Method,
			BankDetails:   req.BankDetails,
			RequestedAt:   time.Now(),
		}

		if err := db.Create(&payout).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create payout request"})
			return
		}

		// Deduct from pending commission
		agent.PendingCommission -= req.Amount
		db.Save(&agent)

		// Create commission entry
		entry := models.CommissionEntry{
			AgentID:     agent.ID,
			Type:        "payout",
			Amount:      -req.Amount, // Negative for payout
			Currency:    "USD",
			Description: fmt.Sprintf("Payout request #%s", payout.ID.String()[:8]),
			PayoutID:    &payout.ID,
		}
		db.Create(&entry)

		c.JSON(http.StatusCreated, gin.H{
			"message":   "Payout request submitted successfully",
			"payout":    payout,
			"payout_id": payout.ID,
		})
	}
}

// GetMarketingMaterials returns available marketing materials
func GetMarketingMaterials(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		agent, err := getAgentFromSession(c, db)
		if err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{"error": err.Error()})
			return
		}

		var materials []models.MarketingMaterial
		query := db.Where("is_active = ?", true)
		
		// Filter by tenant or school
		if agent.TenantID != uuid.Nil {
			query = query.Where("tenant_id = ? OR school_id IS NULL", agent.TenantID)
		}

		if err := query.Order("category, created_at DESC").Find(&materials).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch marketing materials"})
			return
		}

		c.JSON(http.StatusOK, gin.H{
			"materials": materials,
			"referral_link": fmt.Sprintf("?ref=%s", agent.ReferralCode),
		})
	}
}

// Helper functions

func getAgentFromSession(c *gin.Context, db *gorm.DB) (*models.Agent, error) {
	sessionToken := c.GetHeader("X-Agent-Token")
	if sessionToken == "" {
		return nil, fmt.Errorf("Session token required")
	}

	// Validate session
	var session models.AgentSession
	if err := db.Where("token = ? AND expires_at > ?", sessionToken, time.Now()).First(&session).Error; err != nil {
		return nil, fmt.Errorf("Session expired or invalid")
	}

	// Get agent
	var agent models.Agent
	if err := db.First(&agent, session.AgentID).Error; err != nil {
		return nil, fmt.Errorf("Agent not found")
	}

	// Check if account is active
	if agent.Status != models.AgentStatusActive {
		return nil, fmt.Errorf("Account is not active")
	}

	return &agent, nil
}

func calculateConversionRate(total, enrolled int) float64 {
	if total == 0 {
		return 0
	}
	return float64(enrolled) / float64(total) * 100
}

func parseInt(s string) int {
	var result int
	fmt.Sscanf(s, "%d", &result)
	if result < 0 {
		result = 0
	}
	return result
}

func getDefaultSchoolID(db *gorm.DB) uuid.UUID {
	var school models.School
	if err := db.Where("is_active = ?", true).First(&school).Error; err == nil {
		return school.ID
	}
	return uuid.Nil
}
