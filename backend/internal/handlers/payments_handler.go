package handlers

import (
	"context"
	"io"
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/sis/backend/internal/models"
	"github.com/sis/backend/internal/payments"
	"gorm.io/gorm"
)

// PaymentServiceInstance holds the payment service instance
var PaymentServiceInstance *payments.PaymentService

// InitializePaymentService initializes the payment service with configuration
func InitializePaymentService(db *gorm.DB, config *payments.ProviderConfig, baseURL string) error {
	service, err := payments.NewPaymentService(db, config, baseURL)
	if err != nil {
		return err
	}
	PaymentServiceInstance = service
	return nil
}

// CreatePaymentIntentRequest for initiating a payment
type CreatePaymentIntentRequest struct {
	ApplicationID string                 `json:"application_id" binding:"required"`
	ProviderID    string                 `json:"provider_id" binding:"required"`
	Amount        float64                `json:"amount"`
	Currency      string                 `json:"currency"`
	DiscountCode  string                 `json:"discount_code,omitempty"`
	ReturnURL     string                 `json:"return_url,omitempty"`
	CancelURL     string                 `json:"cancel_url,omitempty"`
	Metadata      map[string]interface{} `json:"metadata,omitempty"`
}

// PaymentIntentResponse returned after creating a payment intent
type PaymentIntentResponse struct {
	PaymentID     string  `json:"payment_id"`
	ClientSecret  string  `json:"client_secret,omitempty"`
	RedirectURL   string  `json:"redirect_url,omitempty"`
	Amount        float64 `json:"amount"`
	Currency      string  `json:"currency"`
	PaymentMethod string  `json:"payment_method"`
	Status        string  `json:"status"`
	PublishableKey string `json:"publishable_key,omitempty"`
}

// CreatePaymentIntent initiates a payment for an application fee
func CreatePaymentIntent(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		if PaymentServiceInstance == nil {
			c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Payment service not initialized"})
			return
		}

		var req CreatePaymentIntentRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		schoolID := c.GetString("school_id")

		// Verify application exists and belongs to school
		var application models.Application
		if err := db.Where("id = ? AND school_id = ?", req.ApplicationID, schoolID).First(&application).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Application not found"})
			return
		}

		// Get payment provider
		var provider models.PaymentProvider
		if err := db.Where("id = ? AND is_enabled_by_owner = true", req.ProviderID).First(&provider).Error; err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Payment provider not available"})
			return
		}

		// Determine amount (use application fee or provided amount)
		amount := req.Amount
		if amount == 0 {
			amount = application.ApplicationFee
		}
		if amount <= 0 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid payment amount"})
			return
		}

		currency := req.Currency
		if currency == "" {
			currency = "USD"
		}

		// Build payment parameters
		params := payments.PaymentParams{
			ApplicationID: req.ApplicationID,
			SchoolID:      schoolID,
			ProviderID:    req.ProviderID,
			Amount:        amount,
			Currency:      currency,
			Description:   "Application Fee",
			DiscountCode:  req.DiscountCode,
			ReturnURL:     req.ReturnURL,
			CancelURL:     req.CancelURL,
			Metadata:      req.Metadata,
		}

		// Get user ID if available
		if userID, exists := c.Get("user_id"); exists {
			params.UserID = userID.(string)
		}

		// Process payment
		ctx := context.Background()
		result, err := PaymentServiceInstance.ProcessPayment(ctx, payments.PaymentMethod(provider.ProviderType), params)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}

		// Build response
		response := PaymentIntentResponse{
			PaymentID:     result.TransactionID,
			Amount:        result.Amount,
			Currency:      result.Currency,
			PaymentMethod: string(result.Provider),
			Status:        string(result.Status),
		}

		if result.Provider == payments.PaymentMethodStripe {
			response.ClientSecret = result.ClientSecret
			if pk, ok := result.Metadata["publishable_key"]; ok {
				response.PublishableKey = pk.(string)
			}
		} else if result.Provider == payments.PaymentMethodPayPal {
			response.RedirectURL = result.RedirectURL
		}

		c.JSON(http.StatusOK, response)
	}
}

// ConfirmPaymentRequest for confirming a payment
type ConfirmPaymentRequest struct {
	PaymentID     string `json:"payment_id" binding:"required"`
	PaymentMethod string `json:"payment_method" binding:"required"`
}

// ConfirmPayment confirms and finalizes a payment
func ConfirmPayment(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		if PaymentServiceInstance == nil {
			c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Payment service not initialized"})
			return
		}

		var req ConfirmPaymentRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		ctx := context.Background()
		result, err := PaymentServiceInstance.ConfirmPayment(ctx, req.PaymentID, payments.PaymentMethod(req.PaymentMethod))
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}

		// Generate receipt if payment completed
		var receiptURL string
		if result.Status == payments.PaymentStatusCompleted {
			receiptURL, _ = PaymentServiceInstance.GenerateReceipt(ctx, req.PaymentID)
		}

		c.JSON(http.StatusOK, gin.H{
			"success":      true,
			"payment_id":   result.TransactionID,
			"status":       result.Status,
			"amount":       result.Amount,
			"currency":     result.Currency,
			"receipt_url":  receiptURL,
		})
	}
}

// GetPaymentStatus returns the current status of a payment
func GetPaymentStatus(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		if PaymentServiceInstance == nil {
			c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Payment service not initialized"})
			return
		}

		paymentID := c.Param("id")

		ctx := context.Background()
		transaction, err := PaymentServiceInstance.GetTransactionByID(ctx, paymentID)
		if err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Payment not found"})
			return
		}

		c.JSON(http.StatusOK, gin.H{
			"payment_id":  transaction.ID.String(),
			"amount":      transaction.Amount,
			"currency":    transaction.Currency,
			"status":      transaction.Status,
			"provider":    transaction.PaymentMethod,
			"receipt_url": transaction.ReceiptURL,
			"created_at":  transaction.CreatedAt,
			"paid_at":     transaction.PaidAt,
		})
	}
}

// GetActivePaymentProviders returns enabled payment providers for the school
func GetActivePaymentProviders(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID := c.GetString("school_id")
		tenantID := c.GetString("tenant_id")

		var providers []models.PaymentProvider
		query := db.Where("is_enabled_by_owner = true")

		// Filter by school if applicable
		if schoolID != "" {
			query = query.Where("school_id IS NULL OR school_id = ?", schoolID)
		} else {
			query = query.Where("tenant_id = ?", tenantID)
		}

		if err := query.Find(&providers).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch providers"})
			return
		}

		// Return active providers with safe fields only
		result := make([]gin.H, 0, len(providers))
		for _, p := range providers {
			if p.IsActiveForSchool || p.SchoolID == nil {
				result = append(result, gin.H{
					"id":            p.ID.String(),
					"provider_type": p.ProviderType,
					"display_name":  p.DisplayName,
					"description":   p.Description,
					"logo_url":      p.LogoURL,
					"is_sandbox":    p.IsSandbox,
				})
			}
		}

		c.JSON(http.StatusOK, result)
	}
}

// RefundRequest represents a refund request
type RefundRequestBody struct {
	Amount            float64 `json:"amount"` // 0 or omitted for full refund
	Reason            string  `json:"reason" binding:"required"`
	ReasonDescription string  `json:"reason_description,omitempty"`
}

// ProcessRefund handles refund requests
func ProcessRefund(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		if PaymentServiceInstance == nil {
			c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Payment service not initialized"})
			return
		}

		transactionID := c.Param("id")
		userID, _ := c.Get("user_id")

		var req RefundRequestBody
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// Verify transaction exists
		var transaction models.PaymentTransaction
		if err := db.Where("id = ?", transactionID).First(&transaction).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Transaction not found"})
			return
		}

		// Check if user has permission (school admin or business owner)
		schoolID := c.GetString("school_id")
		role := c.GetString("role")
		if role != string(models.RoleBusinessOwner) && transaction.SchoolID.String() != schoolID {
			c.JSON(http.StatusForbidden, gin.H{"error": "Access denied"})
			return
		}

		ctx := context.Background()
		result, err := PaymentServiceInstance.ProcessRefund(
			ctx,
			transactionID,
			req.Amount,
			payments.RefundReason(req.Reason),
			req.ReasonDescription,
		)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}

		// Create audit log
		db.Create(&models.ProviderAuditLog{
			TenantID:   transaction.TenantID,
			UserID:     userID.(uuid.UUID),
			ProviderID: transaction.ID,
			Action:     "refund_processed",
			NewValue:   models.JSONB{"refund_id": result.RefundID, "amount": result.Amount},
			IPAddress:  c.ClientIP(),
		})

		c.JSON(http.StatusOK, gin.H{
			"success":      true,
			"refund_id":    result.RefundID,
			"transaction_id": result.TransactionID,
			"amount":       result.Amount,
			"currency":     result.Currency,
			"status":       result.Status,
			"processed_at": result.ProcessedAt,
		})
	}
}

// GetPaymentReceipt downloads a receipt PDF
func GetPaymentReceipt(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		if PaymentServiceInstance == nil {
			c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Payment service not initialized"})
			return
		}

		transactionID := c.Param("id")

		// Verify transaction belongs to user's school
		var transaction models.PaymentTransaction
		if err := db.Where("id = ?", transactionID).First(&transaction).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Transaction not found"})
			return
		}

		schoolID := c.GetString("school_id")
		if transaction.SchoolID.String() != schoolID {
			c.JSON(http.StatusForbidden, gin.H{"error": "Access denied"})
			return
		}

		// Get receipt
		url, data, err := PaymentServiceInstance.GetReceipt(transactionID)
		if err != nil {
			// Try to generate receipt if not exists
			ctx := context.Background()
			_, genErr := PaymentServiceInstance.GenerateReceipt(ctx, transactionID)
			if genErr != nil {
				c.JSON(http.StatusNotFound, gin.H{"error": "Receipt not available"})
				return
			}
			url, data, err = PaymentServiceInstance.GetReceipt(transactionID)
			if err != nil {
				c.JSON(http.StatusNotFound, gin.H{"error": "Receipt not available"})
				return
			}
		}

		// Determine content type
		contentType := "application/pdf"
		filename := "receipt.pdf"
		if len(url) > 5 && url[len(url)-5:] == ".html" {
			contentType = "text/html"
			filename = "receipt.html"
		}

		c.Header("Content-Type", contentType)
		c.Header("Content-Disposition", "attachment; filename=\""+filename+"\"")
		c.Data(http.StatusOK, contentType, data)
	}
}

// GetPaymentHistoryRequest represents filters for payment history
type GetPaymentHistoryRequest struct {
	Status    string    `form:"status"`
	Provider  string    `form:"provider"`
	StartDate time.Time `form:"start_date"`
	EndDate   time.Time `form:"end_date"`
	MinAmount float64   `form:"min_amount"`
	MaxAmount float64   `form:"max_amount"`
	Limit     int       `form:"limit,default=20"`
	Offset    int       `form:"offset,default=0"`
}

// GetPaymentHistory returns payment history with filters
func GetPaymentHistory(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		if PaymentServiceInstance == nil {
			c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Payment service not initialized"})
			return
		}

		var req GetPaymentHistoryRequest
		if err := c.ShouldBindQuery(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		schoolID := c.GetString("school_id")
		schoolUUID, _ := uuid.Parse(schoolID)

		filter := payments.TransactionFilter{
			SchoolID: &schoolUUID,
			Limit:    req.Limit,
			Offset:   req.Offset,
		}

		if req.Status != "" {
			status := payments.PaymentStatus(req.Status)
			filter.Status = &status
		}

		if req.Provider != "" {
			provider := payments.PaymentMethod(req.Provider)
			filter.Provider = &provider
		}

		if !req.StartDate.IsZero() {
			filter.StartDate = &req.StartDate
		}

		if !req.EndDate.IsZero() {
			filter.EndDate = &req.EndDate
		}

		if req.MinAmount > 0 {
			filter.MinAmount = &req.MinAmount
		}

		if req.MaxAmount > 0 {
			filter.MaxAmount = &req.MaxAmount
		}

		ctx := context.Background()
		transactions, total, err := PaymentServiceInstance.GetTransactionHistory(ctx, filter)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}

		c.JSON(http.StatusOK, gin.H{
			"transactions": transactions,
			"total":        total,
			"limit":        req.Limit,
			"offset":       req.Offset,
		})
	}
}

// StripeWebhook handles Stripe webhook events
func StripeWebhook(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		if PaymentServiceInstance == nil {
			c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Payment service not initialized"})
			return
		}

		// Read the request body
		payload, err := io.ReadAll(c.Request.Body)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Failed to read request body"})
			return
		}

		// Get headers
		headers := map[string]string{
			"Stripe-Signature": c.GetHeader("Stripe-Signature"),
		}

		// Process webhook
		ctx := context.Background()
		if err := PaymentServiceInstance.HandleWebhook(ctx, payments.PaymentMethodStripe, payload, headers); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		c.JSON(http.StatusOK, gin.H{"received": true})
	}
}

// PayPalWebhook handles PayPal webhook events
func PayPalWebhook(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		if PaymentServiceInstance == nil {
			c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Payment service not initialized"})
			return
		}

		// Read the request body
		payload, err := io.ReadAll(c.Request.Body)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Failed to read request body"})
			return
		}

		// Get headers
		headers := map[string]string{
			"PAYPAL-TRANSMISSION-ID":   c.GetHeader("PAYPAL-TRANSMISSION-ID"),
			"PAYPAL-CERT-URL":          c.GetHeader("PAYPAL-CERT-URL"),
			"PAYPAL-AUTH-ALGO":         c.GetHeader("PAYPAL-AUTH-ALGO"),
			"PAYPAL-TRANSMISSION-SIG":  c.GetHeader("PAYPAL-TRANSMISSION-SIG"),
			"PAYPAL-TRANSMISSION-TIME": c.GetHeader("PAYPAL-TRANSMISSION-TIME"),
		}

		// Process webhook
		ctx := context.Background()
		if err := PaymentServiceInstance.HandleWebhook(ctx, payments.PaymentMethodPayPal, payload, headers); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		c.JSON(http.StatusOK, gin.H{"received": true})
	}
}

// GetApplicationPayments returns payment history for an application
func GetApplicationPayments(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		if PaymentServiceInstance == nil {
			c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Payment service not initialized"})
			return
		}

		applicationID := c.Param("id")
		schoolID := c.GetString("school_id")

		// Verify application belongs to school
		var application models.Application
		if err := db.Where("id = ? AND school_id = ?", applicationID, schoolID).First(&application).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Application not found"})
			return
		}

		appUUID, _ := uuid.Parse(applicationID)
		ctx := context.Background()
		payments, err := PaymentServiceInstance.GetApplicationPayments(ctx, appUUID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}

		c.JSON(http.StatusOK, payments)
	}
}

// ---- Fee Estimation Endpoints ----

// EstimateFeesRequest represents a request to estimate fees
type EstimateFeesRequest struct {
	Grade           string `json:"grade,omitempty"`
	Program         string `json:"program,omitempty"`
	IncludeOptional bool   `json:"include_optional"`
	DiscountCode    string `json:"discount_code,omitempty"`
}

// EstimateFees returns a fee estimate for the current school
func EstimateFees(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		if PaymentServiceInstance == nil {
			c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Payment service not initialized"})
			return
		}

		schoolID := c.GetString("school_id")
		if schoolID == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School ID required"})
			return
		}

		var req EstimateFeesRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		estimateReq := payments.FeeEstimateRequest{
			SchoolID:         schoolID,
			Grade:            req.Grade,
			Program:          req.Program,
			IncludeOptional:  req.IncludeOptional,
			DiscountCode:     req.DiscountCode,
		}

		result, err := PaymentServiceInstance.EstimateFees(estimateReq)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}

		c.JSON(http.StatusOK, result)
	}
}

// GetApplicationFee returns the application fee for an application
func GetApplicationFee(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		if PaymentServiceInstance == nil {
			c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Payment service not initialized"})
			return
		}

		applicationID := c.Param("id")
		schoolID := c.GetString("school_id")

		// Get application to determine grade
		var application models.Application
		if err := db.Where("id = ? AND school_id = ?", applicationID, schoolID).First(&application).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Application not found"})
			return
		}

		// Get grade from application
		grade := ""
		if application.Lead != nil {
			grade = application.Lead.GradeApplying
		}

		schoolUUID, _ := uuid.Parse(schoolID)
		result, err := PaymentServiceInstance.CalculateApplicationFee(schoolUUID, grade)
		if err != nil {
			c.JSON(http.StatusOK, gin.H{
				"application_id": applicationID,
				"amount":         application.ApplicationFee,
				"currency":       "USD",
				"note":           "Using default application fee",
			})
			return
		}

		c.JSON(http.StatusOK, gin.H{
			"application_id": applicationID,
			"amount":         result.TotalAmount,
			"currency":       result.Currency,
			"grade":          grade,
		})
	}
}

// GetAvailablePaymentMethods returns available payment methods for current school
func GetAvailablePaymentMethods(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		if PaymentServiceInstance == nil {
			c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Payment service not initialized"})
			return
		}

		providers := PaymentServiceInstance.GetAvailableProviders()
		
		result := make([]gin.H, len(providers))
		for i, p := range providers {
			result[i] = gin.H{
				"code":        string(p),
				"name":        getProviderDisplayName(p),
				"is_configured": true,
			}
		}

		c.JSON(http.StatusOK, gin.H{
			"providers": result,
		})
	}
}

func getProviderDisplayName(provider payments.PaymentMethod) string {
	switch provider {
	case payments.PaymentMethodStripe:
		return "Credit/Debit Card (Stripe)"
	case payments.PaymentMethodPayPal:
		return "PayPal"
	case payments.PaymentMethodEasypaisa:
		return "Easypaisa"
	case payments.PaymentMethodJazzCash:
		return "JazzCash"
	case payments.PaymentMethodBank:
		return "Bank Transfer"
	default:
		return string(provider)
	}
}

// GetRefundHistory returns refund history for a transaction
func GetRefundHistory(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		transactionID := c.Param("id")
		schoolID := c.GetString("school_id")

		// Verify transaction belongs to school
		var transaction models.PaymentTransaction
		if err := db.Where("id = ? AND school_id = ?", transactionID, schoolID).First(&transaction).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Transaction not found"})
			return
		}

		// Get refund requests
		var refunds []models.RefundRequest
		if err := db.Where("transaction_id = ?", transactionID).
			Order("created_at DESC").
			Find(&refunds).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch refunds"})
			return
		}

		c.JSON(http.StatusOK, refunds)
	}
}

// CapturePayPalOrder captures a PayPal order after approval
func CapturePayPalOrder(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		if PaymentServiceInstance == nil {
			c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Payment service not initialized"})
			return
		}

		orderID := c.Query("token") // PayPal returns the order ID as 'token' param
		if orderID == "" {
			orderID = c.Query("order_id")
		}

		if orderID == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Order ID required"})
			return
		}

		// Find transaction by PayPal Order ID
		var transaction models.PaymentTransaction
		if err := db.Where("paypal_order_id = ?", orderID).First(&transaction).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Order not found"})
			return
		}

		// Confirm the payment
		ctx := context.Background()
		result, err := PaymentServiceInstance.ConfirmPayment(ctx, transaction.ID.String(), payments.PaymentMethodPayPal)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}

		// Generate receipt if successful
		var receiptURL string
		if result.Status == payments.PaymentStatusCompleted {
			receiptURL, _ = PaymentServiceInstance.GenerateReceipt(ctx, transaction.ID.String())
		}

		// Return HTML response that closes the popup and notifies parent
		c.Header("Content-Type", "text/html")
		c.String(http.StatusOK, `<!DOCTYPE html>
<html>
<head>
	<title>Payment Complete</title>
	<script>
		if (window.opener) {
			window.opener.postMessage({
				type: 'PAYMENT_COMPLETE',
				status: '%s',
				payment_id: '%s',
				receipt_url: '%s'
			}, '*');
			setTimeout(function() { window.close(); }, 2000);
		} else {
			document.body.innerHTML = '<h1>Payment %s!</h1><p>You can close this window.</p>';
		}
	</script>
</head>
<body>
	<h1>Processing Payment...</h1>
	<p>Please wait while we complete your payment.</p>
</body>
</html>`, result.Status, result.TransactionID, receiptURL, result.Status)
	}
}

// PayPalCancel handles PayPal payment cancellation
func PayPalCancel(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		orderID := c.Query("token")
		if orderID == "" {
			orderID = c.Query("order_id")
		}

		// Find and update transaction
		var transaction models.PaymentTransaction
		if err := db.Where("paypal_order_id = ?", orderID).First(&transaction).Error; err == nil {
			transaction.Status = models.PaymentStatusCancelled
			db.Save(&transaction)
		}

		// Return cancellation page
		c.Header("Content-Type", "text/html")
		c.String(http.StatusOK, `<!DOCTYPE html>
<html>
<head>
	<title>Payment Cancelled</title>
	<script>
		if (window.opener) {
			window.opener.postMessage({
				type: 'PAYMENT_CANCELLED'
			}, '*');
			setTimeout(function() { window.close(); }, 2000);
		}
	</script>
</head>
<body>
	<h1>Payment Cancelled</h1>
	<p>You have cancelled the payment. You can close this window.</p>
</body>
</html>`)
	}
}

// Helper function to parse pagination params
func getPaginationParams(c *gin.Context) (limit, offset int) {
	limitStr := c.DefaultQuery("limit", "20")
	offsetStr := c.DefaultQuery("offset", "0")

	limit, _ = strconv.Atoi(limitStr)
	offset, _ = strconv.Atoi(offsetStr)

	if limit <= 0 || limit > 100 {
		limit = 20
	}
	if offset < 0 {
		offset = 0
	}

	return limit, offset
}
