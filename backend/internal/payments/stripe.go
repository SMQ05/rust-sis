package payments

import (
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/stripe/stripe-go/v76"
	"github.com/stripe/stripe-go/v76/paymentintent"
	"github.com/stripe/stripe-go/v76/refund"
	"github.com/stripe/stripe-go/v76/webhook"
)

// StripeClient handles Stripe payment operations
type StripeClient struct {
	apiKey        string
	webhookSecret string
}

// NewStripeClient creates a new Stripe client
func NewStripeClient(secretKey, webhookSecret string) *StripeClient {
	stripe.Key = secretKey
	return &StripeClient{
		apiKey:        secretKey,
		webhookSecret: webhookSecret,
	}
}

// CreatePaymentIntent creates a new Stripe PaymentIntent
func (c *StripeClient) CreatePaymentIntent(amount float64, currency string, metadata map[string]interface{}) (*stripe.PaymentIntent, error) {
	if amount <= 0 {
		return nil, errors.New("amount must be greater than zero")
	}

	// Convert amount to cents (Stripe uses smallest currency unit)
	amountCents := int64(amount * 100)

	params := &stripe.PaymentIntentParams{
		Amount:   stripe.Int64(amountCents),
		Currency: stripe.String(currency),
		AutomaticPaymentMethods: &stripe.PaymentIntentAutomaticPaymentMethodsParams{
			Enabled: stripe.Bool(true),
		},
	}

	// Add metadata if provided
	if metadata != nil {
		params.Metadata = make(map[string]string)
		for key, value := range metadata {
			params.Metadata[key] = fmt.Sprintf("%v", value)
		}
	}

	pi, err := paymentintent.New(params)
	if err != nil {
		return nil, fmt.Errorf("failed to create payment intent: %w", err)
	}

	return pi, nil
}

// ConfirmPaymentIntent confirms a payment intent after payment method is attached
func (c *StripeClient) ConfirmPaymentIntent(paymentIntentID string) (*stripe.PaymentIntent, error) {
	if paymentIntentID == "" {
		return nil, errors.New("payment intent ID is required")
	}

	params := &stripe.PaymentIntentConfirmParams{}

	pi, err := paymentintent.Confirm(paymentIntentID, params)
	if err != nil {
		return nil, fmt.Errorf("failed to confirm payment intent: %w", err)
	}

	return pi, nil
}

// CancelPaymentIntent cancels a payment intent
func (c *StripeClient) CancelPaymentIntent(paymentIntentID string, cancellationReason string) (*stripe.PaymentIntent, error) {
	if paymentIntentID == "" {
		return nil, errors.New("payment intent ID is required")
	}

	params := &stripe.PaymentIntentCancelParams{}
	if cancellationReason != "" {
		params.CancellationReason = stripe.String(cancellationReason)
	}

	pi, err := paymentintent.Cancel(paymentIntentID, params)
	if err != nil {
		return nil, fmt.Errorf("failed to cancel payment intent: %w", err)
	}

	return pi, nil
}

// CreateRefund creates a refund for a payment intent
func (c *StripeClient) CreateRefund(paymentIntentID string, amount float64, reason RefundReason) (*stripe.Refund, error) {
	if paymentIntentID == "" {
		return nil, errors.New("payment intent ID is required")
	}

	params := &stripe.RefundParams{
		PaymentIntent: stripe.String(paymentIntentID),
	}

	// If amount is 0 or less, do a full refund
	if amount > 0 {
		params.Amount = stripe.Int64(int64(amount * 100))
	}

	// Map refund reason to Stripe reason
	if reason != "" {
		switch reason {
		case RefundReasonDuplicate:
			params.Reason = stripe.String(string(stripe.RefundReasonDuplicate))
		case RefundReasonFraudulent:
			params.Reason = stripe.String(string(stripe.RefundReasonFraudulent))
		case RefundReasonRequestedByCustomer:
			params.Reason = stripe.String(string(stripe.RefundReasonRequestedByCustomer))
		default:
			// For custom reasons, don't specify a Stripe reason
		}
	}

	ref, err := refund.New(params)
	if err != nil {
		return nil, fmt.Errorf("failed to create refund: %w", err)
	}

	return ref, nil
}

// GetPaymentIntent retrieves a payment intent by ID
func (c *StripeClient) GetPaymentIntent(paymentIntentID string) (*stripe.PaymentIntent, error) {
	if paymentIntentID == "" {
		return nil, errors.New("payment intent ID is required")
	}

	pi, err := paymentintent.Get(paymentIntentID, nil)
	if err != nil {
		return nil, fmt.Errorf("failed to get payment intent: %w", err)
	}

	return pi, nil
}

// ConstructEvent validates and constructs a webhook event from Stripe
func (c *StripeClient) ConstructEvent(payload []byte, signature string) (stripe.Event, error) {
	if c.webhookSecret == "" {
		return stripe.Event{}, errors.New("webhook secret is not configured")
	}

	event, err := webhook.ConstructEvent(payload, signature, c.webhookSecret)
	if err != nil {
		return stripe.Event{}, fmt.Errorf("failed to verify webhook signature: %w", err)
	}

	return event, nil
}

// HandleWebhookEvent processes a Stripe webhook event and returns transaction update info
func (c *StripeClient) HandleWebhookEvent(event stripe.Event) (*TransactionUpdate, error) {
	update := &TransactionUpdate{
		Provider: PaymentMethodStripe,
		RawEvent: event,
	}

	switch event.Type {
	case "payment_intent.succeeded":
		var pi stripe.PaymentIntent
		if err := json.Unmarshal(event.Data.Raw, &pi); err != nil {
			return nil, fmt.Errorf("failed to unmarshal payment intent: %w", err)
		}
		update.Status = PaymentStatusCompleted
		update.ProviderTransactionID = pi.ID
		update.PaidAt = time.Unix(pi.Created, 0)
		update.Amount = float64(pi.Amount) / 100
		update.Currency = string(pi.Currency)
		update.Metadata = map[string]interface{}{
			"payment_method_id": pi.PaymentMethod.ID,
		}

	case "payment_intent.payment_failed":
		var pi stripe.PaymentIntent
		if err := json.Unmarshal(event.Data.Raw, &pi); err != nil {
			return nil, fmt.Errorf("failed to unmarshal payment intent: %w", err)
		}
		update.Status = PaymentStatusFailed
		update.ProviderTransactionID = pi.ID
		if pi.LastPaymentError != nil {
			update.FailureReason = pi.LastPaymentError.Msg
		}

	case "payment_intent.canceled":
		var pi stripe.PaymentIntent
		if err := json.Unmarshal(event.Data.Raw, &pi); err != nil {
			return nil, fmt.Errorf("failed to unmarshal payment intent: %w", err)
		}
		update.Status = PaymentStatusCancelled
		update.ProviderTransactionID = pi.ID

	case "charge.refunded":
		var charge stripe.Charge
		if err := json.Unmarshal(event.Data.Raw, &charge); err != nil {
			return nil, fmt.Errorf("failed to unmarshal charge: %w", err)
		}
		update.Status = PaymentStatusRefunded
		update.ProviderTransactionID = charge.PaymentIntent.ID
		if len(charge.Refunds.Data) > 0 {
			update.Metadata = map[string]interface{}{
				"refund_id":     charge.Refunds.Data[0].ID,
				"refund_amount": float64(charge.AmountRefunded) / 100,
			}
		}

	default:
		return nil, fmt.Errorf("unhandled event type: %s", event.Type)
	}

	return update, nil
}

// GenerateReceipt generates a receipt URL for a Stripe payment
func (c *StripeClient) GenerateReceipt(paymentIntentID string) (string, error) {
	pi, err := c.GetPaymentIntent(paymentIntentID)
	if err != nil {
		return "", err
	}

	// Check if payment was successful
	if pi.Status != stripe.PaymentIntentStatusSucceeded {
		return "", errors.New("payment not completed")
	}

	// Generate receipt URL - in production this should be a custom receipt
	return fmt.Sprintf("https://dashboard.stripe.com/payments/%s", paymentIntentID), nil
}

// GetPaymentMethodDetails retrieves payment method details
func (c *StripeClient) GetPaymentMethodDetails(paymentIntentID string) (*PaymentMethodDetails, error) {
	pi, err := c.GetPaymentIntent(paymentIntentID)
	if err != nil {
		return nil, err
	}

	details := &PaymentMethodDetails{
		PaymentMethodID: pi.PaymentMethod.ID,
	}

	// Note: In production, you would fetch the PaymentMethod separately
	// using paymentmethod.Get(pi.PaymentMethod.ID, nil) to get full card details

	return details, nil
}

// TransactionUpdate contains information for updating a transaction after webhook
type TransactionUpdate struct {
	Status                PaymentStatus
	Provider              PaymentMethod
	ProviderTransactionID string
	Amount                float64
	Currency              string
	PaidAt                time.Time
	FailureReason         string
	Metadata              map[string]interface{}
	RawEvent              interface{}
}

// PaymentMethodDetails contains payment method information
type PaymentMethodDetails struct {
	PaymentMethodID string
	CardBrand       string
	Last4           string
	ExpiryMonth     int
	ExpiryYear      int
}

// MapStripeStatus maps Stripe payment intent status to our payment status
func MapStripeStatus(status stripe.PaymentIntentStatus) PaymentStatus {
	switch status {
	case stripe.PaymentIntentStatusSucceeded:
		return PaymentStatusCompleted
	case stripe.PaymentIntentStatusRequiresPaymentMethod,
		stripe.PaymentIntentStatusRequiresConfirmation,
		stripe.PaymentIntentStatusRequiresAction,
		stripe.PaymentIntentStatusProcessing:
		return PaymentStatusProcessing
	case stripe.PaymentIntentStatusCanceled:
		return PaymentStatusCancelled
	default:
		return PaymentStatusPending
	}
}

// CreatePaymentIntentForApplication creates a payment intent for an application fee
func (c *StripeClient) CreatePaymentIntentForApplication(applicationID uuid.UUID, schoolID uuid.UUID, 
	amount float64, currency, description string) (*stripe.PaymentIntent, error) {
	
	metadata := map[string]interface{}{
		"application_id": applicationID.String(),
		"school_id":      schoolID.String(),
		"description":    description,
	}

	return c.CreatePaymentIntent(amount, currency, metadata)
}
