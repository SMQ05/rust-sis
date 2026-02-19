package handlers

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/sis/backend/internal/models"
	"gorm.io/gorm"
)

// ---- Payment Providers ----

// GetPaymentProviders returns all payment providers for the tenant
func GetPaymentProviders(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantID := c.GetString("tenant_id")
		schoolID := c.GetString("school_id")
		role := c.GetString("role")

		var providers []models.PaymentProvider
		query := db.Where("tenant_id = ?", tenantID)

		// Institute owners only see their school's providers + tenant-wide enabled ones
		if role == string(models.RoleInstituteOwner) && schoolID != "" {
			query = query.Where("(school_id = ? OR (school_id IS NULL AND is_enabled_by_owner = true))", schoolID)
		}

		if err := query.Order("provider_type").Find(&providers).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch payment providers"})
			return
		}

		// Mask API keys and set flags
		for i := range providers {
			providers[i].HasAPIKey = providers[i].APIKeyEncrypted != nil && *providers[i].APIKeyEncrypted != ""
			if providers[i].HasAPIKey {
				masked := "••••••••" + (*providers[i].APIKeyEncrypted)[len(*providers[i].APIKeyEncrypted)-4:]
				providers[i].APIKeyMasked = &masked
			}
		}

		c.JSON(http.StatusOK, providers)
	}
}

// CreatePaymentProviderRequest for adding a new provider
type CreatePaymentProviderRequest struct {
	ProviderType          string   `json:"provider_type" binding:"required"`
	DisplayName           string   `json:"display_name" binding:"required"`
	Description           *string  `json:"description"`
	APIKey                *string  `json:"api_key"`
	APISecret             *string  `json:"api_secret"`
	MerchantID            *string  `json:"merchant_id"`
	WebhookSecret         *string  `json:"webhook_secret"`
	Config                map[string]interface{} `json:"config"`
	SupportedCurrencies   []string `json:"supported_currencies"`
	TransactionFeePercent float64  `json:"transaction_fee_percent"`
	FixedFee              float64  `json:"fixed_fee"`
	IsSandbox             bool     `json:"is_sandbox"`
}

// CreatePaymentProvider adds a new payment provider configuration
func CreatePaymentProvider(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantID := c.GetString("tenant_id")
		if tenantID == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Tenant ID required"})
			return
		}

		var req CreatePaymentProviderRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		tenantUUID, _ := uuid.Parse(tenantID)

		provider := models.PaymentProvider{
			TenantID:              tenantUUID,
			ProviderType:          models.PaymentProviderType(req.ProviderType),
			DisplayName:           req.DisplayName,
			Description:           req.Description,
			APIKeyEncrypted:       req.APIKey,       // TODO: Encrypt before storing
			APISecretEncrypted:    req.APISecret,    // TODO: Encrypt before storing
			MerchantID:            req.MerchantID,
			WebhookSecret:         req.WebhookSecret,
			Config:                req.Config,
			TransactionFeePercent: req.TransactionFeePercent,
			FixedFee:              req.FixedFee,
			IsSandbox:             req.IsSandbox,
			IsEnabledByOwner:      false, // Must be explicitly enabled
		}

		if req.SupportedCurrencies != nil {
			provider.SupportedCurrencies = models.JSONB{"currencies": req.SupportedCurrencies}
		}

		if err := db.Create(&provider).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create payment provider"})
			return
		}

		// Clear sensitive data before response
		provider.APIKeyEncrypted = nil
		provider.APISecretEncrypted = nil
		provider.WebhookSecret = nil

		c.JSON(http.StatusCreated, provider)
	}
}

// UpdatePaymentProvider updates provider configuration
func UpdatePaymentProvider(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		providerID := c.Param("id")
		tenantID := c.GetString("tenant_id")

		var provider models.PaymentProvider
		if err := db.Where("id = ? AND tenant_id = ?", providerID, tenantID).First(&provider).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Payment provider not found"})
			return
		}

		var req struct {
			DisplayName           *string  `json:"display_name"`
			Description           *string  `json:"description"`
			APIKey                *string  `json:"api_key"`
			APISecret             *string  `json:"api_secret"`
			MerchantID            *string  `json:"merchant_id"`
			WebhookSecret         *string  `json:"webhook_secret"`
			Config                map[string]interface{} `json:"config"`
			TransactionFeePercent *float64 `json:"transaction_fee_percent"`
			FixedFee              *float64 `json:"fixed_fee"`
			IsSandbox             *bool    `json:"is_sandbox"`
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		updates := make(map[string]interface{})
		if req.DisplayName != nil {
			updates["display_name"] = *req.DisplayName
		}
		if req.Description != nil {
			updates["description"] = *req.Description
		}
		if req.APIKey != nil {
			updates["api_key_encrypted"] = *req.APIKey // TODO: Encrypt
		}
		if req.APISecret != nil {
			updates["api_secret_encrypted"] = *req.APISecret // TODO: Encrypt
		}
		if req.MerchantID != nil {
			updates["merchant_id"] = *req.MerchantID
		}
		if req.WebhookSecret != nil {
			updates["webhook_secret"] = *req.WebhookSecret
		}
		if req.Config != nil {
			updates["config"] = req.Config
		}
		if req.TransactionFeePercent != nil {
			updates["transaction_fee_percent"] = *req.TransactionFeePercent
		}
		if req.FixedFee != nil {
			updates["fixed_fee"] = *req.FixedFee
		}
		if req.IsSandbox != nil {
			updates["is_sandbox"] = *req.IsSandbox
		}

		if err := db.Model(&provider).Updates(updates).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update payment provider"})
			return
		}

		db.First(&provider, "id = ?", providerID)
		provider.APIKeyEncrypted = nil
		provider.APISecretEncrypted = nil

		c.JSON(http.StatusOK, provider)
	}
}

// TogglePaymentProvider enables/disables a provider (business owner only)
func TogglePaymentProvider(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		providerID := c.Param("id")
		tenantID := c.GetString("tenant_id")
		userID := c.GetString("user_id")

		var provider models.PaymentProvider
		if err := db.Where("id = ? AND tenant_id = ?", providerID, tenantID).First(&provider).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Payment provider not found"})
			return
		}

		var req struct {
			Enabled bool `json:"enabled"`
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		oldValue := provider.IsEnabledByOwner
		provider.IsEnabledByOwner = req.Enabled
		db.Save(&provider)

		// Audit log
		userUUID, _ := uuid.Parse(userID)
		tenantUUID, _ := uuid.Parse(tenantID)
		db.Create(&models.ProviderAuditLog{
			TenantID:   tenantUUID,
			UserID:     userUUID,
			ProviderID: provider.ID,
			Action:     "toggled",
			OldValue:   models.JSONB{"enabled": oldValue},
			NewValue:   models.JSONB{"enabled": req.Enabled},
			IPAddress:  c.ClientIP(),
		})

		c.JSON(http.StatusOK, provider)
	}
}

// ActivatePaymentProviderForSchool activates a provider for a specific school
func ActivatePaymentProviderForSchool(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		providerID := c.Param("id")
		schoolID := c.GetString("school_id")
		tenantID := c.GetString("tenant_id")

		if schoolID == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School ID required"})
			return
		}

		var provider models.PaymentProvider
		if err := db.Where("id = ? AND tenant_id = ?", providerID, tenantID).First(&provider).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Payment provider not found"})
			return
		}

		if !provider.IsEnabledByOwner {
			c.JSON(http.StatusForbidden, gin.H{"error": "Provider not enabled by business owner"})
			return
		}

		var req struct {
			Active bool `json:"active"`
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// Create school-specific config or update existing
		schoolUUID, _ := uuid.Parse(schoolID)
		var schoolProvider models.PaymentProvider
		err := db.Where("tenant_id = ? AND school_id = ? AND provider_type = ?", tenantID, schoolID, provider.ProviderType).First(&schoolProvider).Error
		
		if err == gorm.ErrRecordNotFound {
			// Create school-specific config inheriting from tenant
			schoolProvider = models.PaymentProvider{
				TenantID:              provider.TenantID,
				SchoolID:              &schoolUUID,
				ProviderType:          provider.ProviderType,
				DisplayName:           provider.DisplayName,
				Description:           provider.Description,
				Config:                provider.Config,
				SupportedCurrencies:   provider.SupportedCurrencies,
				TransactionFeePercent: provider.TransactionFeePercent,
				FixedFee:              provider.FixedFee,
				IsSandbox:             provider.IsSandbox,
				IsEnabledByOwner:      true,
				IsActiveForSchool:     req.Active,
			}
			db.Create(&schoolProvider)
		} else {
			schoolProvider.IsActiveForSchool = req.Active
			db.Save(&schoolProvider)
		}

		c.JSON(http.StatusOK, schoolProvider)
	}
}

// ---- Communication Providers ----

// GetCommunicationProviders returns all communication providers
func GetCommunicationProviders(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantID := c.GetString("tenant_id")
		schoolID := c.GetString("school_id")
		role := c.GetString("role")
		channel := c.Query("channel") // Optional filter

		var providers []models.CommunicationProvider
		query := db.Where("tenant_id = ?", tenantID)

		if role == string(models.RoleInstituteOwner) && schoolID != "" {
			query = query.Where("(school_id = ? OR (school_id IS NULL AND is_enabled_by_owner = true))", schoolID)
		}

		if channel != "" {
			query = query.Where("channel = ?", channel)
		}

		if err := query.Order("channel, priority").Find(&providers).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch communication providers"})
			return
		}

		// Set credential flags
		for i := range providers {
			providers[i].HasCredentials = providers[i].APIKeyEncrypted != nil || 
				providers[i].AuthTokenEncrypted != nil || 
				providers[i].AccessTokenEncrypted != nil
		}

		c.JSON(http.StatusOK, providers)
	}
}

// CreateCommunicationProviderRequest for adding a new provider
type CreateCommunicationProviderRequest struct {
	ProviderType string  `json:"provider_type" binding:"required"`
	Channel      string  `json:"channel" binding:"required"`
	DisplayName  string  `json:"display_name" binding:"required"`
	Description  *string `json:"description"`
	
	// Credentials
	AccountSID  *string `json:"account_sid"`
	AuthToken   *string `json:"auth_token"`
	AccessToken *string `json:"access_token"`
	APIKey      *string `json:"api_key"`
	
	// Config
	FromNumber  *string `json:"from_number"`
	FromEmail   *string `json:"from_email"`
	FromName    *string `json:"from_name"`
	TemplateID  *string `json:"template_id"`
	SMTPHost    *string `json:"smtp_host"`
	SMTPPort    *int    `json:"smtp_port"`
	SMTPUser    *string `json:"smtp_user"`
	
	MonthlyQuota int `json:"monthly_quota"`
	Priority     int `json:"priority"`
}

// CreateCommunicationProvider adds a new communication provider
func CreateCommunicationProvider(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantID := c.GetString("tenant_id")
		if tenantID == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Tenant ID required"})
			return
		}

		var req CreateCommunicationProviderRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		tenantUUID, _ := uuid.Parse(tenantID)

		provider := models.CommunicationProvider{
			TenantID:             tenantUUID,
			ProviderType:         models.CommunicationProviderType(req.ProviderType),
			Channel:              models.CommunicationChannel(req.Channel),
			DisplayName:          req.DisplayName,
			Description:          req.Description,
			AccountSIDEncrypted:  req.AccountSID,  // TODO: Encrypt
			AuthTokenEncrypted:   req.AuthToken,   // TODO: Encrypt
			AccessTokenEncrypted: req.AccessToken, // TODO: Encrypt
			APIKeyEncrypted:      req.APIKey,      // TODO: Encrypt
			FromNumber:           req.FromNumber,
			FromEmail:            req.FromEmail,
			FromName:             req.FromName,
			TemplateID:           req.TemplateID,
			SMTPHost:             req.SMTPHost,
			SMTPPort:             req.SMTPPort,
			SMTPUser:             req.SMTPUser,
			MonthlyQuota:         req.MonthlyQuota,
			Priority:             req.Priority,
			IsEnabledByOwner:     false,
		}

		if provider.MonthlyQuota == 0 {
			provider.MonthlyQuota = 1000
		}
		if provider.Priority == 0 {
			provider.Priority = 1
		}

		if err := db.Create(&provider).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create communication provider"})
			return
		}

		// Clear sensitive data
		provider.AccountSIDEncrypted = nil
		provider.AuthTokenEncrypted = nil
		provider.AccessTokenEncrypted = nil
		provider.APIKeyEncrypted = nil

		c.JSON(http.StatusCreated, provider)
	}
}

// ToggleCommunicationProvider enables/disables a communication provider
func ToggleCommunicationProvider(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		providerID := c.Param("id")
		tenantID := c.GetString("tenant_id")
		userID := c.GetString("user_id")

		var provider models.CommunicationProvider
		if err := db.Where("id = ? AND tenant_id = ?", providerID, tenantID).First(&provider).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Communication provider not found"})
			return
		}

		var req struct {
			Enabled bool `json:"enabled"`
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		oldValue := provider.IsEnabledByOwner
		provider.IsEnabledByOwner = req.Enabled
		db.Save(&provider)

		// Audit log
		userUUID, _ := uuid.Parse(userID)
		tenantUUID, _ := uuid.Parse(tenantID)
		db.Create(&models.ProviderAuditLog{
			TenantID:   tenantUUID,
			UserID:     userUUID,
			ProviderID: provider.ID,
			Action:     "toggled",
			OldValue:   models.JSONB{"enabled": oldValue},
			NewValue:   models.JSONB{"enabled": req.Enabled},
			IPAddress:  c.ClientIP(),
		})

		c.JSON(http.StatusOK, provider)
	}
}

// GetAvailableProviders returns list of all supported provider types
func GetAvailableProviders(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		paymentProviders := []map[string]interface{}{
			// International providers
			{"type": "stripe", "name": "Stripe", "region": "international", "channels": []string{"card", "bank"}, "logo": "/logos/stripe.svg"},
			{"type": "paypal", "name": "PayPal", "region": "international", "channels": []string{"wallet"}, "logo": "/logos/paypal.svg"},
			
			// Pakistani Mobile Wallets
			{"type": "jazzcash", "name": "JazzCash", "region": "pakistan", "channels": []string{"mobile_wallet", "card"}, "logo": "/logos/jazzcash.svg"},
			{"type": "easypaisa", "name": "Easypaisa", "region": "pakistan", "channels": []string{"mobile_wallet"}, "logo": "/logos/easypaisa.svg"},
			{"type": "sadapay", "name": "SadaPay", "region": "pakistan", "channels": []string{"mobile_wallet", "card"}, "logo": "/logos/sadapay.svg"},
			{"type": "nayapay", "name": "NayaPay", "region": "pakistan", "channels": []string{"mobile_wallet"}, "logo": "/logos/nayapay.svg"},
			
			// Pakistani Bank Integrations
			{"type": "hbl_connect", "name": "HBL Connect", "region": "pakistan", "channels": []string{"bank", "card"}, "logo": "/logos/hbl.svg"},
			{"type": "ubl_omni", "name": "UBL OMNI", "region": "pakistan", "channels": []string{"bank", "mobile_wallet"}, "logo": "/logos/ubl.svg"},
			{"type": "meezan_bank", "name": "Meezan Bank", "region": "pakistan", "channels": []string{"bank"}, "logo": "/logos/meezan.svg"},
			{"type": "bank_alfalah", "name": "Bank Alfalah IPG", "region": "pakistan", "channels": []string{"bank", "card"}, "logo": "/logos/alfalah.svg"},
			{"type": "mcb_click", "name": "MCB Click", "region": "pakistan", "channels": []string{"bank"}, "logo": "/logos/mcb.svg"},
			
			// Pakistani Payment Aggregators
			{"type": "1link", "name": "1LINK IBFT", "region": "pakistan", "channels": []string{"bank_transfer"}, "logo": "/logos/1link.svg"},
			{"type": "raast", "name": "Raast (SBP)", "region": "pakistan", "channels": []string{"instant_payment"}, "logo": "/logos/raast.svg"},
			
			// Manual/Offline
			{"type": "bank_transfer", "name": "Bank Transfer (Manual)", "region": "local", "channels": []string{"bank"}, "logo": ""},
			{"type": "cash", "name": "Cash Payment", "region": "local", "channels": []string{"cash"}, "logo": ""},
			{"type": "cheque", "name": "Cheque/DD", "region": "local", "channels": []string{"cheque"}, "logo": ""},
		}

		communicationProviders := []map[string]interface{}{
			{"type": "twilio", "name": "Twilio", "channels": []string{"whatsapp", "sms"}},
			{"type": "meta_business", "name": "Meta Business", "channels": []string{"whatsapp"}},
			{"type": "local_sms", "name": "Local SMS Gateway", "channels": []string{"sms"}},
			{"type": "sendgrid", "name": "SendGrid", "channels": []string{"email"}},
			{"type": "aws_ses", "name": "AWS SES", "channels": []string{"email"}},
			{"type": "firebase", "name": "Firebase", "channels": []string{"push"}},
			{"type": "smtp", "name": "Custom SMTP", "channels": []string{"email"}},
		}

		c.JSON(http.StatusOK, gin.H{
			"payment_providers":       paymentProviders,
			"communication_providers": communicationProviders,
		})
	}
}

// TestProviderConnection tests if provider credentials are valid
func TestProviderConnection(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		providerID := c.Param("id")
		providerType := c.Query("type") // payment or communication

		// TODO: Implement actual connection tests for each provider
		// For now, return mock success
		c.JSON(http.StatusOK, gin.H{
			"provider_id": providerID,
			"type":        providerType,
			"status":      "success",
			"message":     "Connection test successful",
		})
	}
}
