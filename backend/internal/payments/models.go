package payments

import (
	"time"

	"github.com/google/uuid"
)

// PaymentMethod represents the payment provider type
type PaymentMethod string

const (
	PaymentMethodStripe    PaymentMethod = "stripe"
	PaymentMethodPayPal    PaymentMethod = "paypal"
	PaymentMethodEasypaisa PaymentMethod = "easypaisa"
	PaymentMethodJazzCash  PaymentMethod = "jazzcash"
	PaymentMethodBank      PaymentMethod = "bank_transfer"
	PaymentMethodCard      PaymentMethod = "card_local"
	PaymentMethodCash      PaymentMethod = "cash"
)

// PaymentStatus represents the status of a payment
type PaymentStatus string

const (
	PaymentStatusPending    PaymentStatus = "pending"
	PaymentStatusProcessing PaymentStatus = "processing"
	PaymentStatusCompleted  PaymentStatus = "completed"
	PaymentStatusFailed     PaymentStatus = "failed"
	PaymentStatusCancelled  PaymentStatus = "cancelled"
	PaymentStatusRefunded   PaymentStatus = "refunded"
	PaymentStatusPartialRefunded PaymentStatus = "partial_refunded"
)

// RefundReason represents the reason for a refund
type RefundReason string

const (
	RefundReasonDuplicate       RefundReason = "duplicate"
	RefundReasonFraudulent      RefundReason = "fraudulent"
	RefundReasonRequestedByCustomer RefundReason = "requested_by_customer"
	RefundReasonApplicationWithdrawn RefundReason = "application_withdrawn"
	RefundReasonAdmissionCancelled   RefundReason = "admission_cancelled"
	RefundReasonOther             RefundReason = "other"
)

// PaymentResult contains the result of a payment operation
type PaymentResult struct {
	TransactionID       string                 `json:"transaction_id"`
	Provider            PaymentMethod          `json:"provider"`
	ProviderTransactionID string               `json:"provider_transaction_id"`
	ClientSecret        string                 `json:"client_secret,omitempty"`
	RedirectURL         string                 `json:"redirect_url,omitempty"`
	Amount              float64                `json:"amount"`
	Currency            string                 `json:"currency"`
	Status              PaymentStatus          `json:"status"`
	Metadata            map[string]interface{} `json:"metadata,omitempty"`
	CreatedAt           time.Time              `json:"created_at"`
}

// RefundResult contains the result of a refund operation
type RefundResult struct {
	RefundID              string        `json:"refund_id"`
	TransactionID         string        `json:"transaction_id"`
	ProviderRefundID      string        `json:"provider_refund_id"`
	Amount                float64       `json:"amount"`
	Currency              string        `json:"currency"`
	Status                string        `json:"status"`
	Reason                RefundReason  `json:"reason"`
	ProcessedAt           time.Time     `json:"processed_at"`
}

// ReceiptData contains all information needed for a receipt
type ReceiptData struct {
	ReceiptID           string    `json:"receipt_id"`
	TransactionID       string    `json:"transaction_id"`
	Provider            string    `json:"provider"`
	ProviderReceiptID   string    `json:"provider_receipt_id"`
	Amount              float64   `json:"amount"`
	Currency            string    `json:"currency"`
	Status              string    `json:"status"`
	PayerName           string    `json:"payer_name"`
	PayerEmail          string    `json:"payer_email"`
	SchoolName          string    `json:"school_name"`
	SchoolAddress       string    `json:"school_address"`
	SchoolLogoURL       string    `json:"school_logo_url"`
	ApplicationID       *string   `json:"application_id,omitempty"`
	StudentName         string    `json:"student_name"`
	PaymentMethod       string    `json:"payment_method"`
	Last4Digits         string    `json:"last4_digits,omitempty"`
	CardBrand           string    `json:"card_brand,omitempty"`
	PaidAt              time.Time `json:"paid_at"`
	ReceiptURL          string    `json:"receipt_url"`
	GeneratedAt         time.Time `json:"generated_at"`
}

// Transaction represents a payment transaction record
type Transaction struct {
	ID                      uuid.UUID      `json:"id"`
	SchoolID                uuid.UUID      `json:"school_id"`
	TenantID                uuid.UUID      `json:"tenant_id"`
	ApplicationID           *uuid.UUID     `json:"application_id,omitempty"`
	UserID                  *uuid.UUID     `json:"user_id,omitempty"`
	Amount                  float64        `json:"amount"`
	Currency                string         `json:"currency"`
	PaymentMethod           PaymentMethod  `json:"payment_method"`
	Status                  PaymentStatus  `json:"status"`
	StripePaymentIntentID   *string        `json:"stripe_payment_intent_id,omitempty"`
	PayPalOrderID           *string        `json:"paypal_order_id,omitempty"`
	ProviderTransactionID   *string        `json:"provider_transaction_id,omitempty"`
	ReceiptURL              *string        `json:"receipt_url,omitempty"`
	FailureReason           *string        `json:"failure_reason,omitempty"`
	Metadata                map[string]interface{} `json:"metadata,omitempty"`
	CreatedAt               time.Time      `json:"created_at"`
	UpdatedAt               time.Time      `json:"updated_at"`
	PaidAt                  *time.Time     `json:"paid_at,omitempty"`
}

// RefundRequest represents a refund request
type RefundRequest struct {
	ID                uuid.UUID     `json:"id"`
	TransactionID     uuid.UUID     `json:"transaction_id"`
	Amount            float64       `json:"amount"`
	Currency          string        `json:"currency"`
	Reason            RefundReason  `json:"reason"`
	ReasonDescription *string       `json:"reason_description,omitempty"`
	RequestedBy       uuid.UUID     `json:"requested_by"`
	ApprovedBy        *uuid.UUID    `json:"approved_by,omitempty"`
	Status            string        `json:"status"`
	StripeRefundID    *string       `json:"stripe_refund_id,omitempty"`
	PayPalRefundID    *string       `json:"paypal_refund_id,omitempty"`
	ProviderRefundID  *string       `json:"provider_refund_id,omitempty"`
	ProcessedAt       *time.Time    `json:"processed_at,omitempty"`
	CreatedAt         time.Time     `json:"created_at"`
	UpdatedAt         time.Time     `json:"updated_at"`
}

// FeeItem represents a fee schedule item
type FeeItem struct {
	ID          uuid.UUID `json:"id"`
	SchoolID    uuid.UUID `json:"school_id"`
	Name        string    `json:"name"`
	Description *string   `json:"description,omitempty"`
	GradeLevel  *string   `json:"grade_level,omitempty"`
	Program     *string   `json:"program,omitempty"`
	Amount      float64   `json:"amount"`
	Currency    string    `json:"currency"`
	IsActive    bool      `json:"is_active"`
	DueDate     *time.Time `json:"due_date,omitempty"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
}

// DiscountCode represents a discount that can be applied to fees
type DiscountCode struct {
	ID              uuid.UUID `json:"id"`
	SchoolID        uuid.UUID `json:"school_id"`
	Code            string    `json:"code"`
	Description     string    `json:"description"`
	DiscountType    string    `json:"discount_type"` // percentage, fixed_amount
	DiscountValue   float64   `json:"discount_value"`
	MaxUses         *int      `json:"max_uses,omitempty"`
	UsesCount       int       `json:"uses_count"`
	ValidFrom       time.Time `json:"valid_from"`
	ValidUntil      *time.Time `json:"valid_until,omitempty"`
	ApplicableGrades []string `json:"applicable_grades,omitempty"`
	IsActive        bool      `json:"is_active"`
	CreatedAt       time.Time `json:"created_at"`
	UpdatedAt       time.Time `json:"updated_at"`
}

// TransactionFilter represents filters for querying transactions
type TransactionFilter struct {
	SchoolID      *uuid.UUID
	TenantID      *uuid.UUID
	UserID        *uuid.UUID
	ApplicationID *uuid.UUID
	Status        *PaymentStatus
	Provider      *PaymentMethod
	StartDate     *time.Time
	EndDate       *time.Time
	MinAmount     *float64
	MaxAmount     *float64
	Limit         int
	Offset        int
}

// PaymentParams contains parameters for creating a payment
type PaymentParams struct {
	ApplicationID string                 `json:"application_id"`
	UserID        string                 `json:"user_id,omitempty"`
	SchoolID      string                 `json:"school_id"`
	ProviderID    string                 `json:"provider_id"`
	Amount        float64                `json:"amount"`
	Currency      string                 `json:"currency"`
	Description   string                 `json:"description,omitempty"`
	DiscountCode  string                 `json:"discount_code,omitempty"`
	ReturnURL     string                 `json:"return_url,omitempty"`
	CancelURL     string                 `json:"cancel_url,omitempty"`
	Metadata      map[string]interface{} `json:"metadata,omitempty"`
}

// WebhookPayload contains webhook data from payment providers
type WebhookPayload struct {
	Provider  PaymentMethod
	Payload   []byte
	Signature string
	Headers   map[string]string
}

// ProviderConfig contains configuration for payment providers
type ProviderConfig struct {
	StripeSecretKey      string
	StripePublishableKey string
	StripeWebhookSecret  string
	PayPalClientID       string
	PayPalClientSecret   string
	PayPalWebhookID      string
	PayPalSandbox        bool
}
