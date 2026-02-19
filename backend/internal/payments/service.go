package payments

import (
	"context"
	"errors"
	"fmt"
	"log"
	"time"

	"github.com/google/uuid"
	"github.com/sis/backend/internal/models"
	"gorm.io/gorm"
)

// PaymentService provides the main payment processing functionality
type PaymentService struct {
	db            *gorm.DB
	stripeClient  *StripeClient
	paypalClient  *PayPalClient
	receiptManager *ReceiptManager
	feeCalculator *ApplicationFeeCalculator
	config        *ProviderConfig
}

// NewPaymentService creates a new payment service
func NewPaymentService(db *gorm.DB, config *ProviderConfig, receiptBaseURL string) (*PaymentService, error) {
	service := &PaymentService{
		db:             db,
		config:         config,
		feeCalculator:  NewApplicationFeeCalculator(db),
		receiptManager: NewReceiptManager("./templates", "./uploads/receipts", receiptBaseURL),
	}

	// Initialize Stripe client if configured
	if config.StripeSecretKey != "" {
		service.stripeClient = NewStripeClient(
			config.StripeSecretKey,
			config.StripeWebhookSecret,
		)
	}

	// Initialize PayPal client if configured
	if config.PayPalClientID != "" && config.PayPalClientSecret != "" {
		service.paypalClient = NewPayPalClient(
			config.PayPalClientID,
			config.PayPalClientSecret,
			config.PayPalWebhookID,
			config.PayPalSandbox,
		)
	}

	return service, nil
}

// ProcessPayment initiates a payment with the specified provider
func (s *PaymentService) ProcessPayment(ctx context.Context, provider PaymentMethod, params PaymentParams) (*PaymentResult, error) {
	switch provider {
	case PaymentMethodStripe:
		return s.processStripePayment(ctx, params)
	case PaymentMethodPayPal:
		return s.processPayPalPayment(ctx, params)
	default:
		return nil, fmt.Errorf("unsupported payment provider: %s", provider)
	}
}

// processStripePayment handles Stripe payment processing
func (s *PaymentService) processStripePayment(ctx context.Context, params PaymentParams) (*PaymentResult, error) {
	if s.stripeClient == nil {
		return nil, errors.New("Stripe is not configured")
	}

	// Parse IDs
	schoolID, err := uuid.Parse(params.SchoolID)
	if err != nil {
		return nil, fmt.Errorf("invalid school ID: %w", err)
	}

	var appID *uuid.UUID
	if params.ApplicationID != "" {
		parsed, err := uuid.Parse(params.ApplicationID)
		if err != nil {
			return nil, fmt.Errorf("invalid application ID: %w", err)
		}
		appID = &parsed
	}

	// Create payment transaction record
	transaction := &models.PaymentTransaction{
		ID:            uuid.New(),
		SchoolID:      schoolID,
		ApplicationID: appID,
		Amount:        params.Amount,
		Currency:      params.Currency,
		PaymentMethod: models.PaymentMethodStripe,
		Status:        models.PaymentStatusPending,
	}

	if err := s.db.Create(transaction).Error; err != nil {
		return nil, fmt.Errorf("failed to create payment transaction: %w", err)
	}

	// Create Stripe PaymentIntent
	metadata := map[string]interface{}{
		"transaction_id": transaction.ID.String(),
		"school_id":      params.SchoolID,
		"application_id": params.ApplicationID,
	}
	for k, v := range params.Metadata {
		metadata[k] = v
	}

	pi, err := s.stripeClient.CreatePaymentIntent(params.Amount, params.Currency, metadata)
	if err != nil {
		transaction.Status = models.PaymentStatusFailed
		transaction.FailureReason = stringPtr(err.Error())
		s.db.Save(transaction)
		return nil, fmt.Errorf("failed to create Stripe payment intent: %w", err)
	}

	// Update transaction with Stripe PaymentIntent ID
	transaction.StripePaymentIntentID = stringPtr(pi.ID)
	if err := s.db.Save(transaction).Error; err != nil {
		return nil, fmt.Errorf("failed to update transaction: %w", err)
	}

	return &PaymentResult{
		TransactionID:         transaction.ID.String(),
		Provider:              PaymentMethodStripe,
		ProviderTransactionID: pi.ID,
		ClientSecret:          pi.ClientSecret,
		Amount:                params.Amount,
		Currency:              params.Currency,
		Status:                PaymentStatusPending,
		Metadata: map[string]interface{}{
			"publishable_key": s.config.StripePublishableKey,
		},
		CreatedAt: time.Now(),
	}, nil
}

// processPayPalPayment handles PayPal payment processing
func (s *PaymentService) processPayPalPayment(ctx context.Context, params PaymentParams) (*PaymentResult, error) {
	if s.paypalClient == nil {
		return nil, errors.New("PayPal is not configured")
	}

	// Parse IDs
	schoolID, err := uuid.Parse(params.SchoolID)
	if err != nil {
		return nil, fmt.Errorf("invalid school ID: %w", err)
	}

	var appID *uuid.UUID
	if params.ApplicationID != "" {
		parsed, err := uuid.Parse(params.ApplicationID)
		if err != nil {
			return nil, fmt.Errorf("invalid application ID: %w", err)
		}
		appID = &parsed
	}

	// Create payment transaction record
	transaction := &models.PaymentTransaction{
		ID:            uuid.New(),
		SchoolID:      schoolID,
		ApplicationID: appID,
		Amount:        params.Amount,
		Currency:      params.Currency,
		PaymentMethod: models.PaymentMethodPayPal,
		Status:        models.PaymentStatusPending,
	}

	if err := s.db.Create(transaction).Error; err != nil {
		return nil, fmt.Errorf("failed to create payment transaction: %w", err)
	}

	// Create PayPal Order
	metadata := map[string]interface{}{
		"return_url": params.ReturnURL,
		"cancel_url": params.CancelURL,
	}

	order, err := s.paypalClient.CreateOrder(
		params.Amount,
		params.Currency,
		params.Description,
		transaction.ID.String(),
		metadata,
	)
	if err != nil {
		transaction.Status = models.PaymentStatusFailed
		transaction.FailureReason = stringPtr(err.Error())
		s.db.Save(transaction)
		return nil, fmt.Errorf("failed to create PayPal order: %w", err)
	}

	// Update transaction with PayPal Order ID
	transaction.PayPalOrderID = stringPtr(order.ID)
	if err := s.db.Save(transaction).Error; err != nil {
		return nil, fmt.Errorf("failed to update transaction: %w", err)
	}

	// Get approval URL
	approvalURL := s.paypalClient.GetApprovalURL(order)

	return &PaymentResult{
		TransactionID:         transaction.ID.String(),
		Provider:              PaymentMethodPayPal,
		ProviderTransactionID: order.ID,
		RedirectURL:           approvalURL,
		Amount:                params.Amount,
		Currency:              params.Currency,
		Status:                MapPayPalStatus(order.Status),
		Metadata: map[string]interface{}{
			"order_status": order.Status,
		},
		CreatedAt: time.Now(),
	}, nil
}

// ConfirmPayment confirms and captures a payment
func (s *PaymentService) ConfirmPayment(ctx context.Context, transactionID string, provider PaymentMethod) (*PaymentResult, error) {
	// Get transaction
	var transaction models.PaymentTransaction
	if err := s.db.Where("id = ?", transactionID).First(&transaction).Error; err != nil {
		return nil, fmt.Errorf("transaction not found: %w", err)
	}

	switch provider {
	case PaymentMethodStripe:
		if transaction.StripePaymentIntentID == nil {
			return nil, errors.New("no Stripe payment intent found for transaction")
		}
		return s.confirmStripePayment(ctx, &transaction)
	case PaymentMethodPayPal:
		if transaction.PayPalOrderID == nil {
			return nil, errors.New("no PayPal order found for transaction")
		}
		return s.confirmPayPalPayment(ctx, &transaction)
	default:
		return nil, fmt.Errorf("unsupported provider: %s", provider)
	}
}

// confirmStripePayment confirms a Stripe payment
func (s *PaymentService) confirmStripePayment(ctx context.Context, transaction *models.PaymentTransaction) (*PaymentResult, error) {
	if s.stripeClient == nil {
		return nil, errors.New("Stripe is not configured")
	}

	pi, err := s.stripeClient.ConfirmPaymentIntent(*transaction.StripePaymentIntentID)
	if err != nil {
		return nil, fmt.Errorf("failed to confirm payment: %w", err)
	}

	status := MapStripeStatus(pi.Status)
	transaction.Status = models.PaymentStatus(status)
	
	if status == PaymentStatusCompleted {
		now := time.Now()
		transaction.PaidAt = &now
	}

	if err := s.db.Save(transaction).Error; err != nil {
		return nil, fmt.Errorf("failed to update transaction: %w", err)
	}

	return &PaymentResult{
		TransactionID:         transaction.ID.String(),
		Provider:              PaymentMethodStripe,
		ProviderTransactionID: pi.ID,
		Amount:                transaction.Amount,
		Currency:              transaction.Currency,
		Status:                status,
		CreatedAt:             transaction.CreatedAt,
	}, nil
}

// confirmPayPalPayment captures a PayPal order
func (s *PaymentService) confirmPayPalPayment(ctx context.Context, transaction *models.PaymentTransaction) (*PaymentResult, error) {
	if s.paypalClient == nil {
		return nil, errors.New("PayPal is not configured")
	}

	capture, err := s.paypalClient.CaptureOrder(*transaction.PayPalOrderID)
	if err != nil {
		return nil, fmt.Errorf("failed to capture order: %w", err)
	}

	status := PaymentStatusCompleted
	if capture.Status != "COMPLETED" {
		status = PaymentStatusProcessing
	}

	transaction.Status = models.PaymentStatus(status)
	now := time.Now()
	transaction.PaidAt = &now

	if err := s.db.Save(transaction).Error; err != nil {
		return nil, fmt.Errorf("failed to update transaction: %w", err)
	}

	return &PaymentResult{
		TransactionID:         transaction.ID.String(),
		Provider:              PaymentMethodPayPal,
		ProviderTransactionID: capture.ID,
		Amount:                transaction.Amount,
		Currency:              transaction.Currency,
		Status:                status,
		CreatedAt:             transaction.CreatedAt,
	}, nil
}

// ProcessRefund processes a refund for a transaction
func (s *PaymentService) ProcessRefund(ctx context.Context, transactionID string, amount float64, reason RefundReason, reasonDescription string) (*RefundResult, error) {
	// Get transaction
	var transaction models.PaymentTransaction
	if err := s.db.Where("id = ?", transactionID).First(&transaction).Error; err != nil {
		return nil, fmt.Errorf("transaction not found: %w", err)
	}

	// Validate transaction is eligible for refund
	if transaction.Status != models.PaymentStatusCompleted {
		return nil, errors.New("only completed transactions can be refunded")
	}

	// Validate refund amount
	if amount <= 0 {
		amount = transaction.Amount // Full refund
	}
	if amount > transaction.Amount {
		return nil, errors.New("refund amount cannot exceed transaction amount")
	}

	// Create refund record
	refundRecord := &models.RefundRequest{
		ID:                uuid.New(),
		TransactionID:     transaction.ID,
		Amount:            amount,
		Currency:          transaction.Currency,
		Reason:            string(reason),
		RequestedBy:       uuid.Nil, // Will be set by handler
		ReasonDescription: stringPtr(reasonDescription),
		Status:            "pending",
		CreatedAt:         time.Now(),
		UpdatedAt:         time.Now(),
	}

	if err := s.db.Create(refundRecord).Error; err != nil {
		return nil, fmt.Errorf("failed to create refund record: %w", err)
	}

	// Process refund based on payment method
	switch PaymentMethod(transaction.PaymentMethod) {
	case PaymentMethodStripe:
		return s.processStripeRefund(ctx, &transaction, refundRecord, amount, reason)
	case PaymentMethodPayPal:
		return s.processPayPalRefund(ctx, &transaction, refundRecord, amount, reason, reasonDescription)
	default:
		return nil, fmt.Errorf("refunds not supported for payment method: %s", transaction.PaymentMethod)
	}
}

// processStripeRefund processes a Stripe refund
func (s *PaymentService) processStripeRefund(ctx context.Context, transaction *models.PaymentTransaction, 
	refundRecord *models.RefundRequest, amount float64, reason RefundReason) (*RefundResult, error) {
	
	if s.stripeClient == nil {
		return nil, errors.New("Stripe is not configured")
	}

	if transaction.StripePaymentIntentID == nil {
		return nil, errors.New("no Stripe payment intent found")
	}

	ref, err := s.stripeClient.CreateRefund(*transaction.StripePaymentIntentID, amount, reason)
	if err != nil {
		refundRecord.Status = "failed"
		refundRecord.ReasonDescription = stringPtr(err.Error())
		s.db.Save(refundRecord)
		return nil, fmt.Errorf("failed to process Stripe refund: %w", err)
	}

	// Update refund record
	refundRecord.Status = string(ref.Status)
	refundRecord.StripeRefundID = stringPtr(ref.ID)
	refundRecord.ProviderRefundID = stringPtr(ref.ID)
	now := time.Now()
	refundRecord.ProcessedAt = &now
	s.db.Save(refundRecord)

	// Update transaction status
	if amount >= transaction.Amount {
		transaction.Status = models.PaymentStatusRefunded
	} else {
		transaction.Status = models.PaymentStatus(string(PaymentStatusPartialRefunded))
	}
	s.db.Save(transaction)

	return &RefundResult{
		RefundID:         refundRecord.ID.String(),
		TransactionID:    transaction.ID.String(),
		ProviderRefundID: ref.ID,
		Amount:           amount,
		Currency:         transaction.Currency,
		Status:           string(ref.Status),
		Reason:           reason,
		ProcessedAt:      now,
	}, nil
}

// processPayPalRefund processes a PayPal refund
func (s *PaymentService) processPayPalRefund(ctx context.Context, transaction *models.PaymentTransaction,
	refundRecord *models.RefundRequest, amount float64, reason RefundReason, reasonDescription string) (*RefundResult, error) {
	
	if s.paypalClient == nil {
		return nil, errors.New("PayPal is not configured")
	}

	if transaction.PayPalOrderID == nil {
		return nil, errors.New("no PayPal order found")
	}

	// Get capture ID from order
	captureID, err := s.paypalClient.GetCaptureIDFromOrder(*transaction.PayPalOrderID)
	if err != nil {
		return nil, fmt.Errorf("failed to get capture ID: %w", err)
	}

	ref, err := s.paypalClient.RefundOrder(captureID, amount, transaction.Currency, reasonDescription)
	if err != nil {
		refundRecord.Status = "failed"
		refundRecord.ReasonDescription = stringPtr(err.Error())
		s.db.Save(refundRecord)
		return nil, fmt.Errorf("failed to process PayPal refund: %w", err)
	}

	// Update refund record
	refundRecord.Status = ref.Status
	refundRecord.PayPalRefundID = stringPtr(ref.ID)
	refundRecord.ProviderRefundID = stringPtr(ref.ID)
	now := time.Now()
	refundRecord.ProcessedAt = &now
	s.db.Save(refundRecord)

	// Update transaction status
	if amount >= transaction.Amount {
		transaction.Status = models.PaymentStatusRefunded
	} else {
		transaction.Status = models.PaymentStatus(string(PaymentStatusPartialRefunded))
	}
	s.db.Save(transaction)

	return &RefundResult{
		RefundID:         refundRecord.ID.String(),
		TransactionID:    transaction.ID.String(),
		ProviderRefundID: ref.ID,
		Amount:           amount,
		Currency:         transaction.Currency,
		Status:           ref.Status,
		Reason:           reason,
		ProcessedAt:      now,
	}, nil
}

// GenerateReceipt generates and stores a receipt for a transaction
func (s *PaymentService) GenerateReceipt(ctx context.Context, transactionID string) (string, error) {
	// Get transaction with related data
	var transaction models.PaymentTransaction
	if err := s.db.Where("id = ?", transactionID).First(&transaction).Error; err != nil {
		return "", fmt.Errorf("transaction not found: %w", err)
	}

	// Get school info
	var school models.School
	if err := s.db.Where("id = ?", transaction.SchoolID).First(&school).Error; err != nil {
		return "", fmt.Errorf("school not found: %w", err)
	}

	// Get payer info (from application or user)
	payerName := ""
	payerEmail := ""
	studentName := ""

	if transaction.ApplicationID != nil {
		var application models.Application
		if err := s.db.Preload("Lead").Where("id = ?", transaction.ApplicationID).First(&application).Error; err == nil {
			if application.Lead != nil {
				payerName = application.Lead.FirstName + " " + application.Lead.LastName
				payerEmail = application.Lead.Email
				studentName = application.Lead.StudentFirstName + " " + application.Lead.StudentLastName
			}
		}
	}

	// Create receipt data
	receiptData := &ReceiptData{
		ReceiptID:     GenerateReceiptID(),
		TransactionID: transaction.ID.String(),
		Provider:      string(transaction.PaymentMethod),
		Amount:        transaction.Amount,
		Currency:      transaction.Currency,
		Status:        string(transaction.Status),
		PayerName:     payerName,
		PayerEmail:    payerEmail,
		SchoolName:    school.Name,
		SchoolAddress: stringPtrValue(school.Address),
		SchoolLogoURL: stringPtrValue(school.LogoURL),
		StudentName:   studentName,
		PaymentMethod: string(transaction.PaymentMethod),
		PaidAt:        transaction.UpdatedAt,
		GeneratedAt:   time.Now(),
	}

	// Get payment method details if available
	if PaymentMethod(transaction.PaymentMethod) == PaymentMethodStripe && transaction.StripePaymentIntentID != nil {
		if s.stripeClient != nil {
			details, err := s.stripeClient.GetPaymentMethodDetails(*transaction.StripePaymentIntentID)
			if err == nil {
				receiptData.Last4Digits = details.Last4
				receiptData.CardBrand = details.CardBrand
			}
		}
	}

	// Convert transaction to internal type
	internalTx := &Transaction{
		ID:            transaction.ID,
		SchoolID:      transaction.SchoolID,
		Amount:        transaction.Amount,
		Currency:      transaction.Currency,
		PaymentMethod: PaymentMethod(transaction.PaymentMethod),
		Status:        PaymentStatus(transaction.Status),
		CreatedAt:     transaction.CreatedAt,
		UpdatedAt:     transaction.UpdatedAt,
	}

	// Generate and store receipt
	result, err := s.receiptManager.GenerateAndStore(internalTx, receiptData)
	if err != nil {
		return "", fmt.Errorf("failed to generate receipt: %w", err)
	}

	// Update transaction with receipt URL
	transaction.ReceiptURL = stringPtr(result.PDFURL)
	if err := s.db.Save(&transaction).Error; err != nil {
		log.Printf("Warning: failed to update transaction with receipt URL: %v", err)
	}

	return result.PDFURL, nil
}

// GetReceipt retrieves a receipt for download
func (s *PaymentService) GetReceipt(transactionID string) (string, []byte, error) {
	return s.receiptManager.GetReceipt(transactionID)
}

// HandleWebhook processes webhook events from payment providers
func (s *PaymentService) HandleWebhook(ctx context.Context, provider PaymentMethod, payload []byte, headers map[string]string) error {
	switch provider {
	case PaymentMethodStripe:
		return s.handleStripeWebhook(ctx, payload, headers)
	case PaymentMethodPayPal:
		return s.handlePayPalWebhook(ctx, payload, headers)
	default:
		return fmt.Errorf("unsupported provider for webhook: %s", provider)
	}
}

// handleStripeWebhook processes Stripe webhook events
func (s *PaymentService) handleStripeWebhook(ctx context.Context, payload []byte, headers map[string]string) error {
	if s.stripeClient == nil {
		return errors.New("Stripe is not configured")
	}

	signature := headers["Stripe-Signature"]
	if signature == "" {
		return errors.New("missing Stripe signature header")
	}

	event, err := s.stripeClient.ConstructEvent(payload, signature)
	if err != nil {
		return fmt.Errorf("failed to construct event: %w", err)
	}

	update, err := s.stripeClient.HandleWebhookEvent(event)
	if err != nil {
		return fmt.Errorf("failed to handle webhook event: %w", err)
	}

	if update == nil {
		return nil // Event type not handled
	}

	// Update transaction in database
	return s.updateTransactionFromWebhook(ctx, update)
}

// handlePayPalWebhook processes PayPal webhook events
func (s *PaymentService) handlePayPalWebhook(ctx context.Context, payload []byte, headers map[string]string) error {
	if s.paypalClient == nil {
		return errors.New("PayPal is not configured")
	}

	// Verify webhook signature
	if err := s.paypalClient.VerifyWebhookSignature(headers, payload); err != nil {
		return fmt.Errorf("webhook signature verification failed: %w", err)
	}

	// Parse event
	event, err := s.paypalClient.ParseWebhookEvent(payload)
	if err != nil {
		return fmt.Errorf("failed to parse webhook event: %w", err)
	}

	update, err := s.paypalClient.HandleWebhookEvent(event)
	if err != nil {
		return fmt.Errorf("failed to handle webhook event: %w", err)
	}

	if update == nil {
		return nil // Event type not handled
	}

	// Update transaction in database
	return s.updateTransactionFromWebhook(ctx, update)
}

// updateTransactionFromWebhook updates transaction based on webhook update info
func (s *PaymentService) updateTransactionFromWebhook(ctx context.Context, update *TransactionUpdate) error {
	// Find transaction by provider transaction ID
	var transaction models.PaymentTransaction
	
	query := s.db.Where("payment_method = ?", string(update.Provider))
	if update.Provider == PaymentMethodStripe {
		query = query.Where("stripe_payment_intent_id = ?", update.ProviderTransactionID)
	} else if update.Provider == PaymentMethodPayPal {
		query = query.Where("paypal_order_id = ?", update.ProviderTransactionID)
	}

	if err := query.First(&transaction).Error; err != nil {
		return fmt.Errorf("transaction not found for provider ID %s: %w", update.ProviderTransactionID, err)
	}

	// Update transaction
	oldStatus := transaction.Status
	transaction.Status = models.PaymentStatus(update.Status)
	
	if update.FailureReason != "" {
		transaction.FailureReason = stringPtr(update.FailureReason)
	}

	// Store metadata
	if update.Metadata != nil {
		transaction.Metadata = models.JSONB(update.Metadata)
	}

	// Update paid timestamp if completed
	if update.Status == PaymentStatusCompleted && oldStatus != models.PaymentStatusCompleted {
		now := time.Now()
		transaction.PaidAt = &now
		
		// Update application fee status if linked
		if transaction.ApplicationID != nil {
			s.db.Model(&models.Application{}).
				Where("id = ?", transaction.ApplicationID).
				Update("fee_payment_status", "paid")
		}
	}

	if err := s.db.Save(&transaction).Error; err != nil {
		return fmt.Errorf("failed to update transaction: %w", err)
	}

	log.Printf("Transaction %s updated via webhook: %s -> %s", 
		transaction.ID, oldStatus, transaction.Status)

	return nil
}

// GetTransactionHistory retrieves transaction history with filters
func (s *PaymentService) GetTransactionHistory(ctx context.Context, filter TransactionFilter) ([]Transaction, int64, error) {
	query := s.db.Model(&models.PaymentTransaction{})

	// Apply filters
	if filter.SchoolID != nil {
		query = query.Where("school_id = ?", *filter.SchoolID)
	}
	if filter.UserID != nil {
		query = query.Where("user_id = ?", *filter.UserID)
	}
	if filter.ApplicationID != nil {
		query = query.Where("application_id = ?", *filter.ApplicationID)
	}
	if filter.Status != nil {
		query = query.Where("status = ?", *filter.Status)
	}
	if filter.Provider != nil {
		query = query.Where("payment_method = ?", *filter.Provider)
	}
	if filter.StartDate != nil {
		query = query.Where("created_at >= ?", *filter.StartDate)
	}
	if filter.EndDate != nil {
		query = query.Where("created_at <= ?", *filter.EndDate)
	}
	if filter.MinAmount != nil {
		query = query.Where("amount >= ?", *filter.MinAmount)
	}
	if filter.MaxAmount != nil {
		query = query.Where("amount <= ?", *filter.MaxAmount)
	}

	// Get total count
	var total int64
	if err := query.Count(&total).Error; err != nil {
		return nil, 0, fmt.Errorf("failed to count transactions: %w", err)
	}

	// Apply pagination
	if filter.Limit > 0 {
		query = query.Limit(filter.Limit)
	}
	if filter.Offset > 0 {
		query = query.Offset(filter.Offset)
	}

	// Execute query
	var dbTransactions []models.PaymentTransaction
	if err := query.Order("created_at DESC").Find(&dbTransactions).Error; err != nil {
		return nil, 0, fmt.Errorf("failed to fetch transactions: %w", err)
	}

	// Convert to internal type
	transactions := make([]Transaction, len(dbTransactions))
	for i, t := range dbTransactions {
		transactions[i] = Transaction{
			ID:                    t.ID,
			SchoolID:              t.SchoolID,
			TenantID:              t.TenantID,
			ApplicationID:         t.ApplicationID,
			UserID:                t.UserID,
			Amount:                t.Amount,
			Currency:              t.Currency,
			PaymentMethod:         PaymentMethod(t.PaymentMethod),
			Status:                PaymentStatus(t.Status),
			StripePaymentIntentID: t.StripePaymentIntentID,
			PayPalOrderID:         t.PayPalOrderID,
			ProviderTransactionID: t.ProviderTransactionID,
			ReceiptURL:            t.ReceiptURL,
			FailureReason:         t.FailureReason,
			Metadata:              t.Metadata,
			CreatedAt:             t.CreatedAt,
			UpdatedAt:             t.UpdatedAt,
		}
	}

	return transactions, total, nil
}

// GetTransactionByID retrieves a single transaction by ID
func (s *PaymentService) GetTransactionByID(ctx context.Context, transactionID string) (*Transaction, error) {
	var transaction models.PaymentTransaction
	if err := s.db.Where("id = ?", transactionID).First(&transaction).Error; err != nil {
		return nil, fmt.Errorf("transaction not found: %w", err)
	}

	return &Transaction{
		ID:                    transaction.ID,
		SchoolID:              transaction.SchoolID,
		TenantID:              transaction.TenantID,
		ApplicationID:         transaction.ApplicationID,
		UserID:                transaction.UserID,
		Amount:                transaction.Amount,
		Currency:              transaction.Currency,
		PaymentMethod:         PaymentMethod(transaction.PaymentMethod),
		Status:                PaymentStatus(transaction.Status),
		StripePaymentIntentID: transaction.StripePaymentIntentID,
		PayPalOrderID:         transaction.PayPalOrderID,
		ProviderTransactionID: transaction.ProviderTransactionID,
		ReceiptURL:            transaction.ReceiptURL,
		FailureReason:         transaction.FailureReason,
		Metadata:              transaction.Metadata,
		CreatedAt:             transaction.CreatedAt,
		UpdatedAt:             transaction.UpdatedAt,
	}, nil
}

// GetApplicationPayments retrieves all payments for an application
func (s *PaymentService) GetApplicationPayments(ctx context.Context, applicationID uuid.UUID) ([]Transaction, error) {
	filter := TransactionFilter{
		ApplicationID: &applicationID,
	}
	transactions, _, err := s.GetTransactionHistory(ctx, filter)
	return transactions, err
}

// CalculateApplicationFee calculates the fee for an application
func (s *PaymentService) CalculateApplicationFee(schoolID uuid.UUID, grade string) (*FeeCalculationResult, error) {
	amount, currency, err := s.feeCalculator.CalculateApplicationFee(schoolID, grade)
	if err != nil {
		return nil, err
	}

	return &FeeCalculationResult{
		SchoolID:    schoolID,
		Grade:       grade,
		TotalAmount: amount,
		Currency:    currency,
	}, nil
}

// EstimateFees provides a fee estimate
func (s *PaymentService) EstimateFees(req FeeEstimateRequest) (*FeeEstimateResponse, error) {
	return s.feeCalculator.EstimateFees(req)
}

// Helper functions
func stringPtr(s string) *string {
	return &s
}

func stringPtrValue(s *string) string {
	if s == nil {
		return ""
	}
	return *s
}

// IsProviderAvailable checks if a payment provider is configured
func (s *PaymentService) IsProviderAvailable(provider PaymentMethod) bool {
	switch provider {
	case PaymentMethodStripe:
		return s.stripeClient != nil
	case PaymentMethodPayPal:
		return s.paypalClient != nil
	default:
		return false
	}
}

// GetAvailableProviders returns a list of configured payment providers
func (s *PaymentService) GetAvailableProviders() []PaymentMethod {
	var providers []PaymentMethod
	if s.stripeClient != nil {
		providers = append(providers, PaymentMethodStripe)
	}
	if s.paypalClient != nil {
		providers = append(providers, PaymentMethodPayPal)
	}
	return providers
}
