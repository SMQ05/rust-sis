package models

import (
	"time"

	"github.com/google/uuid"
)

// PaymentProviderType represents supported payment gateway types
type PaymentProviderType string

const (
	PaymentProviderStripe    PaymentProviderType = "stripe"
	PaymentProviderPayPal    PaymentProviderType = "paypal"
	PaymentProviderEasypaisa PaymentProviderType = "easypaisa"
	PaymentProviderJazzCash  PaymentProviderType = "jazzcash"
	PaymentProviderBank      PaymentProviderType = "bank_transfer"
	PaymentProviderCard      PaymentProviderType = "card_local"
)

// PaymentProvider represents a configurable payment gateway
type PaymentProvider struct {
	ID       uuid.UUID `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	TenantID uuid.UUID `gorm:"type:uuid;not null;index" json:"tenant_id"`
	Tenant   *Tenant   `gorm:"foreignKey:TenantID" json:"tenant,omitempty"`
	SchoolID *uuid.UUID `gorm:"type:uuid;index" json:"school_id,omitempty"` // NULL = tenant-wide config
	School   *School    `gorm:"foreignKey:SchoolID" json:"school,omitempty"`

	// Provider identification
	ProviderType PaymentProviderType `gorm:"type:varchar(30);not null" json:"provider_type"`
	DisplayName  string              `gorm:"size:100;not null" json:"display_name"`
	Description  *string             `gorm:"type:text" json:"description,omitempty"`
	LogoURL      *string             `gorm:"type:text" json:"logo_url,omitempty"`

	// Encrypted credentials (never returned in API responses)
	APIKeyEncrypted    *string `gorm:"type:text" json:"-"`
	APISecretEncrypted *string `gorm:"type:text" json:"-"`
	MerchantID         *string `gorm:"size:255" json:"-"`
	WebhookSecret      *string `gorm:"type:text" json:"-"`

	// For display: masked versions
	APIKeyMasked *string `gorm:"-" json:"api_key_masked,omitempty"`
	HasAPIKey    bool    `gorm:"-" json:"has_api_key"`

	// Provider-specific configuration (callback URLs, sandbox mode, etc.)
	Config JSONB `gorm:"type:jsonb;default:'{}'" json:"config"`

	// Toggles
	IsEnabledByOwner  bool `gorm:"default:false" json:"is_enabled_by_owner"`  // Business owner toggle
	IsActiveForSchool bool `gorm:"default:false" json:"is_active_for_school"` // Institute owner activation

	// Supported currencies
	SupportedCurrencies JSONB `gorm:"type:jsonb;default:'[\"PKR\",\"USD\"]'" json:"supported_currencies"`

	// Fees
	TransactionFeePercent float64 `gorm:"type:decimal(5,2);default:0" json:"transaction_fee_percent"`
	FixedFee              float64 `gorm:"type:decimal(10,2);default:0" json:"fixed_fee"`

	// Environment
	IsSandbox bool `gorm:"default:true" json:"is_sandbox"`

	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

func (PaymentProvider) TableName() string {
	return "payment_providers"
}

// CommunicationProviderType represents supported messaging providers
type CommunicationProviderType string

const (
	CommProviderTwilio       CommunicationProviderType = "twilio"
	CommProviderMetaBusiness CommunicationProviderType = "meta_business"
	CommProviderLocalSMS     CommunicationProviderType = "local_sms"
	CommProviderSendGrid     CommunicationProviderType = "sendgrid"
	CommProviderAWSSES       CommunicationProviderType = "aws_ses"
	CommProviderFirebase     CommunicationProviderType = "firebase"
	CommProviderSMTP         CommunicationProviderType = "smtp"
)

// CommunicationChannel represents the channel type
type CommunicationChannel string

const (
	ChannelWhatsAppComm CommunicationChannel = "whatsapp"
	ChannelSMSComm      CommunicationChannel = "sms"
	ChannelEmailComm    CommunicationChannel = "email"
	ChannelPushComm     CommunicationChannel = "push"
)

// CommunicationProvider represents a configurable messaging provider
type CommunicationProvider struct {
	ID       uuid.UUID `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	TenantID uuid.UUID `gorm:"type:uuid;not null;index" json:"tenant_id"`
	Tenant   *Tenant   `gorm:"foreignKey:TenantID" json:"tenant,omitempty"`
	SchoolID *uuid.UUID `gorm:"type:uuid;index" json:"school_id,omitempty"`
	School   *School    `gorm:"foreignKey:SchoolID" json:"school,omitempty"`

	// Provider identification
	ProviderType CommunicationProviderType `gorm:"type:varchar(30);not null" json:"provider_type"`
	Channel      CommunicationChannel      `gorm:"type:varchar(20);not null" json:"channel"`
	DisplayName  string                    `gorm:"size:100;not null" json:"display_name"`
	Description  *string                   `gorm:"type:text" json:"description,omitempty"`

	// Encrypted credentials
	AccountSIDEncrypted  *string `gorm:"type:text" json:"-"` // Twilio Account SID
	AuthTokenEncrypted   *string `gorm:"type:text" json:"-"` // Twilio Auth Token / API Key
	AccessTokenEncrypted *string `gorm:"type:text" json:"-"` // Meta Business Token
	APIKeyEncrypted      *string `gorm:"type:text" json:"-"` // SendGrid/Firebase key
	
	// Display
	HasCredentials bool `gorm:"-" json:"has_credentials"`

	// Provider-specific config
	FromNumber   *string `gorm:"size:50" json:"from_number,omitempty"`   // SMS sender number
	FromEmail    *string `gorm:"size:255" json:"from_email,omitempty"`   // Email sender
	FromName     *string `gorm:"size:100" json:"from_name,omitempty"`    // Display name
	WebhookURL   *string `gorm:"type:text" json:"webhook_url,omitempty"` // Callback URL
	TemplateID   *string `gorm:"size:255" json:"template_id,omitempty"`  // WhatsApp template ID

	// SMTP specific
	SMTPHost *string `gorm:"size:255" json:"smtp_host,omitempty"`
	SMTPPort *int    `gorm:"type:integer" json:"smtp_port,omitempty"`
	SMTPUser *string `gorm:"size:255" json:"smtp_user,omitempty"`

	// Toggles
	IsEnabledByOwner  bool `gorm:"default:false" json:"is_enabled_by_owner"`
	IsActiveForSchool bool `gorm:"default:false" json:"is_active_for_school"`

	// Quotas
	MonthlyQuota int `gorm:"type:integer;default:1000" json:"monthly_quota"`
	QuotaUsed    int `gorm:"type:integer;default:0" json:"quota_used"`

	// Priority for fallback
	Priority int `gorm:"type:integer;default:1" json:"priority"`

	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

func (CommunicationProvider) TableName() string {
	return "communication_providers"
}

// ProviderAuditLog tracks changes to provider configurations
type ProviderAuditLog struct {
	ID         uuid.UUID `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	TenantID   uuid.UUID `gorm:"type:uuid;not null" json:"tenant_id"`
	UserID     uuid.UUID `gorm:"type:uuid;not null" json:"user_id"`
	ProviderID uuid.UUID `gorm:"type:uuid;not null" json:"provider_id"`
	Action     string    `gorm:"size:50;not null" json:"action"` // enabled, disabled, credentials_updated, etc.
	OldValue   JSONB     `gorm:"type:jsonb" json:"old_value,omitempty"`
	NewValue   JSONB     `gorm:"type:jsonb" json:"new_value,omitempty"`
	IPAddress  string    `gorm:"type:inet" json:"ip_address,omitempty"`
	CreatedAt  time.Time `json:"created_at"`
}

func (ProviderAuditLog) TableName() string {
	return "provider_audit_logs"
}
