package models

import (
	"time"

	"github.com/google/uuid"
	"github.com/lib/pq"
)

// ============================================
// ENUMERATION TYPES
// ============================================

// InvoiceStatus represents the status of an invoice
type InvoiceStatus string

const (
	InvoiceStatusDraft     InvoiceStatus = "draft"
	InvoiceStatusSent      InvoiceStatus = "sent"
	InvoiceStatusViewed    InvoiceStatus = "viewed"
	InvoiceStatusPartial   InvoiceStatus = "partial"
	InvoiceStatusPaid      InvoiceStatus = "paid"
	InvoiceStatusOverdue   InvoiceStatus = "overdue"
	InvoiceStatusCancelled InvoiceStatus = "cancelled"
	InvoiceStatusDisputed  InvoiceStatus = "disputed"
	InvoiceStatusWriteOff  InvoiceStatus = "write_off"
)

// PaymentScheduleType represents the type of payment schedule
type PaymentScheduleType string

const (
	ScheduleMonthly    PaymentScheduleType = "monthly"
	ScheduleQuarterly  PaymentScheduleType = "quarterly"
	ScheduleSemiannual PaymentScheduleType = "semiannual"
	ScheduleAnnual     PaymentScheduleType = "annual"
	ScheduleCustom     PaymentScheduleType = "custom"
)

// FinancialAidStatus represents the status of a financial aid application
type FinancialAidStatus string

const (
	AidStatusDraft       FinancialAidStatus = "draft"
	AidStatusSubmitted   FinancialAidStatus = "submitted"
	AidStatusUnderReview FinancialAidStatus = "under_review"
	AidStatusApproved    FinancialAidStatus = "approved"
	AidStatusDenied      FinancialAidStatus = "denied"
	AidStatusAwarded     FinancialAidStatus = "awarded"
	AidStatusDisbursed   FinancialAidStatus = "disbursed"
)

// AidType represents the type of financial aid
type AidType string

const (
	AidTypeScholarship     AidType = "scholarship"
	AidTypeGrant           AidType = "grant"
	AidTypeWorkStudy       AidType = "work_study"
	AidTypeLoan            AidType = "loan"
	AidTypeDiscount        AidType = "discount"
	AidTypeSiblingDiscount AidType = "sibling_discount"
	AidTypeStaffDiscount   AidType = "staff_discount"
)

// LedgerEntryType represents the type of ledger entry
type LedgerEntryType string

const (
	LedgerEntryCharge     LedgerEntryType = "charge"
	LedgerEntryPayment    LedgerEntryType = "payment"
	LedgerEntryRefund     LedgerEntryType = "refund"
	LedgerEntryAdjustment LedgerEntryType = "adjustment"
	LedgerEntryDiscount   LedgerEntryType = "discount"
	LedgerEntryLateFee    LedgerEntryType = "late_fee"
	LedgerEntryWriteOff   LedgerEntryType = "write_off"
)

// StoredPaymentMethodType represents the type of stored payment method
type StoredPaymentMethodType string

const (
	StoredPaymentCard        StoredPaymentMethodType = "card"
	StoredPaymentBankAccount StoredPaymentMethodType = "bank_account"
	StoredPaymentWallet      StoredPaymentMethodType = "digital_wallet"
)

// DonationType represents the type of donation
type DonationType string

const (
	DonationTypeOneTime   DonationType = "one_time"
	DonationTypeRecurring DonationType = "recurring"
	DonationTypeInKind    DonationType = "in_kind"
	DonationTypeMemorial  DonationType = "memorial"
	DonationTypeMatching  DonationType = "matching"
)

// CampaignStatus represents the status of a fundraising campaign
type CampaignStatus string

const (
	CampaignStatusDraft     CampaignStatus = "draft"
	CampaignStatusActive    CampaignStatus = "active"
	CampaignStatusPaused    CampaignStatus = "paused"
	CampaignStatusCompleted CampaignStatus = "completed"
	CampaignStatusCancelled CampaignStatus = "cancelled"
)

// CampaignType represents the type of fundraising campaign
type CampaignType string

const (
	CampaignTypeAnnualFund  CampaignType = "annual_fund"
	CampaignTypeCapital     CampaignType = "capital"
	CampaignTypeScholarship CampaignType = "scholarship"
	CampaignTypeEvent       CampaignType = "event"
	CampaignTypeEmergency   CampaignType = "emergency"
	CampaignTypeProject     CampaignType = "project"
)

// ============================================
// CORE MODELS
// ============================================

// Family represents a family account that groups students together
// and serves as the billing entity
type Family struct {
	BaseModel
	TenantID uuid.UUID `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID uuid.UUID `gorm:"type:uuid;not null;index" json:"school_id"`

	// Family Identification
	FamilyCode      string `gorm:"size:50;uniqueIndex;not null" json:"family_code"` // e.g., FAM-2024-001
	DisplayName     string `gorm:"size:255;not null" json:"display_name"`
	PrimaryLanguage string `gorm:"size:50;default:'en'" json:"primary_language"`

	// Primary Contact (usually parent/guardian)
	PrimaryContactID uuid.UUID `gorm:"type:uuid;not null;index" json:"primary_contact_id"`
	PrimaryContact   *User     `gorm:"foreignKey:PrimaryContactID" json:"primary_contact,omitempty"`

	// Secondary Contact
	SecondaryContactID *uuid.UUID `gorm:"type:uuid" json:"secondary_contact_id,omitempty"`
	SecondaryContact   *User      `gorm:"foreignKey:SecondaryContactID" json:"secondary_contact,omitempty"`

	// Billing Address
	BillingAddress    *string `gorm:"type:text" json:"billing_address,omitempty"`
	BillingCity       *string `gorm:"size:100" json:"billing_city,omitempty"`
	BillingState      *string `gorm:"size:100" json:"billing_state,omitempty"`
	BillingCountry    *string `gorm:"size:100" json:"billing_country,omitempty"`
	BillingPostalCode *string `gorm:"size:20" json:"billing_postal_code,omitempty"`

	// Communication Preferences
	BillingEmail     string  `gorm:"size:255;not null" json:"billing_email"`
	BillingPhone     *string `gorm:"size:50" json:"billing_phone,omitempty"`
	PreferredChannel string  `gorm:"size:20;default:'email'" json:"preferred_channel"` // email, sms, whatsapp

	// Financial Summary (denormalized for quick access)
	CurrentBalance    float64    `gorm:"type:decimal(12,2);default:0" json:"current_balance"`
	TotalChargesYTD   float64    `gorm:"type:decimal(12,2);default:0" json:"total_charges_ytd"`
	TotalPaymentsYTD  float64    `gorm:"type:decimal(12,2);default:0" json:"total_payments_ytd"`
	LastPaymentDate   *time.Time `json:"last_payment_date,omitempty"`
	LastPaymentAmount *float64   `gorm:"type:decimal(12,2)" json:"last_payment_amount,omitempty"`

	// Delinquency Tracking
	DelinquencyStatus      string     `gorm:"size:20;default:'current'" json:"delinquency_status"` // current, warning, delinquent, collections
	DaysPastDue            int        `gorm:"default:0" json:"days_past_due"`
	DelinquentSince        *time.Time `json:"delinquent_since,omitempty"`
	DelinquencyNoticesSent int        `gorm:"default:0" json:"delinquency_notices_sent"`

	// Status
	IsActive       bool       `gorm:"default:true" json:"is_active"`
	ActivationDate time.Time  `gorm:"default:NOW()" json:"activation_date"`
	DeactivatedAt  *time.Time `json:"deactivated_at,omitempty"`

	// Relationships
	Students []User `gorm:"many2many:family_students;" json:"students,omitempty"`
	Notes    JSONB  `gorm:"type:jsonb;default:'[]'" json:"notes,omitempty"`
}

func (Family) TableName() string {
	return "families"
}

// FamilyStudentLink links students to families
type FamilyStudentLink struct {
	ID             uuid.UUID `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	FamilyID       uuid.UUID `gorm:"type:uuid;not null;index" json:"family_id"`
	StudentID      uuid.UUID `gorm:"type:uuid;not null;index" json:"student_id"`
	EnrollmentDate time.Time `gorm:"default:NOW()" json:"enrollment_date"`
	IsActive       bool      `gorm:"default:true" json:"is_active"`
	CreatedAt      time.Time `json:"created_at"`
}

func (FamilyStudentLink) TableName() string {
	return "family_students"
}

// FamilyLedger maintains a running balance and transaction history per family
type FamilyLedger struct {
	BaseModel
	FamilyID uuid.UUID `gorm:"type:uuid;not null;index" json:"family_id"`
	Family   *Family   `gorm:"foreignKey:FamilyID" json:"family,omitempty"`

	// Entry Details
	EntryType   LedgerEntryType `gorm:"type:varchar(30);not null" json:"entry_type"`
	EntryDate   time.Time       `gorm:"not null;index" json:"entry_date"`
	Description string          `gorm:"type:text;not null" json:"description"`

	// Amount Information
	Amount         float64 `gorm:"type:decimal(12,2);not null" json:"amount"`
	Debit          float64 `gorm:"type:decimal(12,2);default:0" json:"debit"`  // Money owed by family
	Credit         float64 `gorm:"type:decimal(12,2);default:0" json:"credit"` // Money paid by family
	RunningBalance float64 `gorm:"type:decimal(12,2);not null" json:"running_balance"`

	// Currency
	Currency string `gorm:"size:3;default:'USD'" json:"currency"`

	// Reference Information
	ReferenceType string     `gorm:"size:50" json:"reference_type"` // invoice, payment, refund, etc.
	ReferenceID   *uuid.UUID `gorm:"type:uuid" json:"reference_id,omitempty"`
	InvoiceNumber *string    `gorm:"size:50" json:"invoice_number,omitempty"`
	PaymentID     *uuid.UUID `gorm:"type:uuid" json:"payment_id,omitempty"`

	// Metadata
	AcademicYear string `gorm:"size:20" json:"academic_year,omitempty"`
	Term         string `gorm:"size:20" json:"term,omitempty"`
	Notes        string `gorm:"type:text" json:"notes,omitempty"`

	// Audit
	CreatedBy uuid.UUID `gorm:"type:uuid;not null" json:"created_by"`
	User      *User     `gorm:"foreignKey:CreatedBy" json:"user,omitempty"`
}

func (FamilyLedger) TableName() string {
	return "family_ledgers"
}

// ChargeCategory defines categories for charges (tuition, lunch, supplies, etc.)
type ChargeCategory struct {
	BaseModel
	TenantID uuid.UUID `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID uuid.UUID `gorm:"type:uuid;not null;index" json:"school_id"`

	// Category Details
	Code        string `gorm:"size:50;not null;uniqueIndex:idx_category_code" json:"code"`
	Name        string `gorm:"size:100;not null" json:"name"`
	Description string `gorm:"type:text" json:"description,omitempty"`

	// Classification
	CategoryType    string `gorm:"size:50;not null" json:"category_type"` // tuition, fee, fine, discount, other
	IsRequired      bool   `gorm:"default:false" json:"is_required"`
	IsTaxDeductible bool   `gorm:"default:false" json:"is_tax_deductible"` // For donations

	// GL Account Integration
	GLAccountCode *string `gorm:"size:50" json:"gl_account_code,omitempty"`
	GLAccountName *string `gorm:"size:100" json:"gl_account_name,omitempty"`

	// Display
	DisplayOrder int    `gorm:"default:0" json:"display_order"`
	Color        string `gorm:"size:7;default:'#000000'" json:"color"`

	// Status
	IsActive bool `gorm:"default:true" json:"is_active"`
}

func (ChargeCategory) TableName() string {
	return "charge_categories"
}

// FeeStructure defines tuition and fee definitions
type FeeStructure struct {
	BaseModel
	TenantID uuid.UUID `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID uuid.UUID `gorm:"type:uuid;not null;index" json:"school_id"`

	// Fee Identification
	Code        string `gorm:"size:50;not null;uniqueIndex:idx_fee_code" json:"code"`
	Name        string `gorm:"size:255;not null" json:"name"`
	Description string `gorm:"type:text" json:"description,omitempty"`

	// Category
	CategoryID uuid.UUID       `gorm:"type:uuid;not null" json:"category_id"`
	Category   *ChargeCategory `gorm:"foreignKey:CategoryID" json:"category,omitempty"`

	// Applicability
	GradeLevels  pq.StringArray `gorm:"type:text[]" json:"grade_levels,omitempty"`  // Empty = all grades
	Programs     pq.StringArray `gorm:"type:text[]" json:"programs,omitempty"`      // Empty = all programs
	StudentTypes pq.StringArray `gorm:"type:text[]" json:"student_types,omitempty"` // Empty = all types

	// Fee Calculation
	FeeType   string   `gorm:"size:20;not null" json:"fee_type"` // flat, per_credit, percentage
	Amount    float64  `gorm:"type:decimal(12,2);not null" json:"amount"`
	Currency  string   `gorm:"size:3;default:'USD'" json:"currency"`
	MinAmount *float64 `gorm:"type:decimal(12,2)" json:"min_amount,omitempty"`
	MaxAmount *float64 `gorm:"type:decimal(12,2)" json:"max_amount,omitempty"`

	// Scheduling
	Frequency  string `gorm:"size:20;default:'annual'" json:"frequency"` // one_time, annual, semester, monthly, weekly
	Proratable bool   `gorm:"default:false" json:"proratable"`

	// Academic Period
	AcademicYear  string     `gorm:"size:20" json:"academic_year,omitempty"`
	EffectiveFrom time.Time  `gorm:"not null" json:"effective_from"`
	EffectiveTo   *time.Time `json:"effective_to,omitempty"`

	// Status
	IsActive     bool `gorm:"default:true" json:"is_active"`
	IsOptional   bool `gorm:"default:false" json:"is_optional"`
	IsRefundable bool `gorm:"default:true" json:"is_refundable"`

	// Discount Eligibility
	AllowSiblingDiscount bool `gorm:"default:true" json:"allow_sibling_discount"`
	AllowEarlyPayment    bool `gorm:"default:false" json:"allow_early_payment"`
}

func (FeeStructure) TableName() string {
	return "fee_structures"
}

// FeeSchedule represents payment plans assigned to families (monthly, quarterly, annual)
type FeeSchedule struct {
	BaseModel
	FamilyID uuid.UUID `gorm:"type:uuid;not null;index" json:"family_id"`
	Family   *Family   `gorm:"foreignKey:FamilyID" json:"family,omitempty"`

	// Schedule Details
	Name         string              `gorm:"size:100;not null" json:"name"`
	Description  string              `gorm:"type:text" json:"description,omitempty"`
	ScheduleType PaymentScheduleType `gorm:"type:varchar(20);not null" json:"schedule_type"`

	// Academic Period
	AcademicYear string `gorm:"size:20;not null;index" json:"academic_year"`
	Term         string `gorm:"size:20" json:"term,omitempty"`

	// Amount Information
	TotalAmount    float64 `gorm:"type:decimal(12,2);not null" json:"total_amount"`
	DiscountAmount float64 `gorm:"type:decimal(12,2);default:0" json:"discount_amount"`
	NetAmount      float64 `gorm:"type:decimal(12,2);not null" json:"net_amount"`
	Currency       string  `gorm:"size:3;default:'USD'" json:"currency"`

	// Payment Breakdown
	NumberOfPayments  int       `gorm:"not null" json:"number_of_payments"`
	PaymentAmount     float64   `gorm:"type:decimal(12,2);not null" json:"payment_amount"`
	FirstPaymentDate  time.Time `gorm:"not null" json:"first_payment_date"`
	PaymentDayOfMonth int       `gorm:"default:1" json:"payment_day_of_month"` // For monthly schedules

	// Status
	Status             string     `gorm:"size:20;default:'active'" json:"status"` // active, paused, completed, cancelled
	ActivatedAt        time.Time  `gorm:"default:NOW()" json:"activated_at"`
	CompletedAt        *time.Time `json:"completed_at,omitempty"`
	CancelledAt        *time.Time `json:"cancelled_at,omitempty"`
	CancellationReason *string    `gorm:"type:text" json:"cancellation_reason,omitempty"`

	// Auto-Pay
	AutoPayEnabled      bool       `gorm:"default:false" json:"auto_pay_enabled"`
	AutoPayMethodID     *uuid.UUID `gorm:"type:uuid" json:"auto_pay_method_id,omitempty"`
	AutoPayReminderDays int        `gorm:"default:3" json:"auto_pay_reminder_days"`

	// Related Fees
	FeeStructures JSONB `gorm:"type:jsonb;default:'[]'" json:"fee_structures,omitempty"` // Array of fee structure IDs and amounts
}

func (FeeSchedule) TableName() string {
	return "fee_schedules"
}

// FeeSchedulePayment represents individual payments in a schedule
type FeeSchedulePayment struct {
	ID         uuid.UUID    `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	ScheduleID uuid.UUID    `gorm:"type:uuid;not null;index" json:"schedule_id"`
	Schedule   *FeeSchedule `gorm:"foreignKey:ScheduleID" json:"schedule,omitempty"`

	// Payment Details
	PaymentNumber int       `gorm:"not null" json:"payment_number"`
	DueDate       time.Time `gorm:"not null;index" json:"due_date"`
	Amount        float64   `gorm:"type:decimal(12,2);not null" json:"amount"`
	Currency      string    `gorm:"size:3;default:'USD'" json:"currency"`

	// Status
	Status     string     `gorm:"size:20;default:'pending'" json:"status"` // pending, paid, overdue, waived
	InvoiceID  *uuid.UUID `gorm:"type:uuid" json:"invoice_id,omitempty"`
	PaymentID  *uuid.UUID `gorm:"type:uuid" json:"payment_id,omitempty"`
	PaidAt     *time.Time `json:"paid_at,omitempty"`
	PaidAmount *float64   `gorm:"type:decimal(12,2)" json:"paid_amount,omitempty"`

	// Reminders
	ReminderSentAt      *time.Time `json:"reminder_sent_at,omitempty"`
	OverdueNoticeSentAt *time.Time `json:"overdue_notice_sent_at,omitempty"`

	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

func (FeeSchedulePayment) TableName() string {
	return "fee_schedule_payments"
}

// Invoice represents generated invoices
type Invoice struct {
	BaseModel
	TenantID uuid.UUID `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID uuid.UUID `gorm:"type:uuid;not null;index" json:"school_id"`
	FamilyID uuid.UUID `gorm:"type:uuid;not null;index" json:"family_id"`
	Family   *Family   `gorm:"foreignKey:FamilyID" json:"family,omitempty"`

	// Invoice Identification
	InvoiceNumber   string `gorm:"size:50;not null;uniqueIndex" json:"invoice_number"` // e.g., INV-2024-001234
	ReferenceNumber string `gorm:"size:50" json:"reference_number,omitempty"`          // External reference

	// Dates
	InvoiceDate time.Time  `gorm:"not null;index" json:"invoice_date"`
	DueDate     time.Time  `gorm:"not null;index" json:"due_date"`
	SentAt      *time.Time `json:"sent_at,omitempty"`
	ViewedAt    *time.Time `json:"viewed_at,omitempty"`
	PaidAt      *time.Time `json:"paid_at,omitempty"`

	// Amount Summary
	Subtotal       float64 `gorm:"type:decimal(12,2);not null" json:"subtotal"`
	TaxAmount      float64 `gorm:"type:decimal(12,2);default:0" json:"tax_amount"`
	DiscountAmount float64 `gorm:"type:decimal(12,2);default:0" json:"discount_amount"`
	TotalAmount    float64 `gorm:"type:decimal(12,2);not null" json:"total_amount"`
	AmountPaid     float64 `gorm:"type:decimal(12,2);default:0" json:"amount_paid"`
	BalanceDue     float64 `gorm:"type:decimal(12,2);not null" json:"balance_due"`
	Currency       string  `gorm:"size:3;default:'USD'" json:"currency"`

	// Status
	Status       InvoiceStatus `gorm:"type:varchar(20);default:'draft';index" json:"status"`
	StatusReason string        `gorm:"type:text" json:"status_reason,omitempty"`

	// Academic Context
	AcademicYear string `gorm:"size:20" json:"academic_year,omitempty"`
	Term         string `gorm:"size:20" json:"term,omitempty"`

	// Related Records
	ScheduleID *uuid.UUID   `gorm:"type:uuid" json:"schedule_id,omitempty"`
	Schedule   *FeeSchedule `gorm:"foreignKey:ScheduleID" json:"schedule,omitempty"`

	// Notes
	PublicNotes  string `gorm:"type:text" json:"public_notes,omitempty"`
	PrivateNotes string `gorm:"type:text" json:"private_notes,omitempty"`

	// Late Fee Tracking
	LateFeeApplied   bool       `gorm:"default:false" json:"late_fee_applied"`
	LateFeeAmount    float64    `gorm:"type:decimal(12,2);default:0" json:"late_fee_amount"`
	LateFeeInvoiceID *uuid.UUID `gorm:"type:uuid" json:"late_fee_invoice_id,omitempty"`

	// Relationships
	LineItems []InvoiceLineItem `gorm:"foreignKey:InvoiceID" json:"line_items,omitempty"`
	Payments  []Payment         `gorm:"foreignKey:InvoiceID" json:"payments,omitempty"`
}

func (Invoice) TableName() string {
	return "invoices"
}

// InvoiceLineItem represents itemized charges on an invoice
type InvoiceLineItem struct {
	BaseModel
	InvoiceID uuid.UUID `gorm:"type:uuid;not null;index" json:"invoice_id"`
	Invoice   *Invoice  `gorm:"foreignKey:InvoiceID" json:"invoice,omitempty"`

	// Item Details
	LineNumber  int    `gorm:"not null" json:"line_number"`
	Description string `gorm:"type:text;not null" json:"description"`

	// Categorization
	CategoryID uuid.UUID       `gorm:"type:uuid" json:"category_id,omitempty"`
	Category   *ChargeCategory `gorm:"foreignKey:CategoryID" json:"category,omitempty"`

	// Related Records
	FeeStructureID *uuid.UUID    `gorm:"type:uuid" json:"fee_structure_id,omitempty"`
	FeeStructure   *FeeStructure `gorm:"foreignKey:FeeStructureID" json:"fee_structure,omitempty"`
	StudentID      *uuid.UUID    `gorm:"type:uuid" json:"student_id,omitempty"`
	Student        *User         `gorm:"foreignKey:StudentID" json:"student,omitempty"`

	// Amount Calculation
	Quantity       float64 `gorm:"type:decimal(10,2);default:1" json:"quantity"`
	UnitPrice      float64 `gorm:"type:decimal(12,2);not null" json:"unit_price"`
	Subtotal       float64 `gorm:"type:decimal(12,2);not null" json:"subtotal"`
	TaxRate        float64 `gorm:"type:decimal(5,2);default:0" json:"tax_rate"`
	TaxAmount      float64 `gorm:"type:decimal(12,2);default:0" json:"tax_amount"`
	DiscountAmount float64 `gorm:"type:decimal(12,2);default:0" json:"discount_amount"`
	TotalAmount    float64 `gorm:"type:decimal(12,2);not null" json:"total_amount"`

	// Academic Context
	AcademicYear string `gorm:"size:20" json:"academic_year,omitempty"`
	Term         string `gorm:"size:20" json:"term,omitempty"`

	// GL Account
	GLAccountCode *string `gorm:"size:50" json:"gl_account_code,omitempty"`

	// Metadata
	Metadata JSONB `gorm:"type:jsonb;default:'{}'" json:"metadata,omitempty"`
}

func (InvoiceLineItem) TableName() string {
	return "invoice_line_items"
}

// Payment represents payment records
type Payment struct {
	BaseModel
	TenantID uuid.UUID `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID uuid.UUID `gorm:"type:uuid;not null;index" json:"school_id"`
	FamilyID uuid.UUID `gorm:"type:uuid;not null;index" json:"family_id"`
	Family   *Family   `gorm:"foreignKey:FamilyID" json:"family,omitempty"`

	// Payment Identification
	PaymentNumber string `gorm:"size:50;not null;uniqueIndex" json:"payment_number"` // e.g., PMT-2024-001234

	// Related Invoice(s)
	InvoiceID      *uuid.UUID `gorm:"type:uuid;index" json:"invoice_id,omitempty"`
	Invoice        *Invoice   `gorm:"foreignKey:InvoiceID" json:"invoice,omitempty"`
	IsSplitPayment bool       `gorm:"default:false" json:"is_split_payment"`

	// Amount
	Amount      float64 `gorm:"type:decimal(12,2);not null" json:"amount"`
	TipAmount   float64 `gorm:"type:decimal(12,2);default:0" json:"tip_amount"`
	TotalAmount float64 `gorm:"type:decimal(12,2);not null" json:"total_amount"`
	Currency    string  `gorm:"size:3;default:'USD'" json:"currency"`

	// Payment Method
	PaymentMethod   string     `gorm:"size:30;not null" json:"payment_method"` // stripe, paypal, bank_transfer, cash, check, wallet
	PaymentMethodID *uuid.UUID `gorm:"type:uuid" json:"payment_method_id,omitempty"`

	// Provider Details
	ProviderTransactionID *string `gorm:"size:255" json:"provider_transaction_id,omitempty"`
	StripePaymentIntentID *string `gorm:"size:255" json:"stripe_payment_intent_id,omitempty"`
	PayPalOrderID         *string `gorm:"size:255" json:"paypal_order_id,omitempty"`

	// Status
	Status        string     `gorm:"size:20;default:'pending'" json:"status"` // pending, completed, failed, refunded, partially_refunded
	FailureReason *string    `gorm:"type:text" json:"failure_reason,omitempty"`
	CompletedAt   *time.Time `json:"completed_at,omitempty"`

	// Refund Information
	RefundedAmount float64    `gorm:"type:decimal(12,2);default:0" json:"refunded_amount"`
	RefundedAt     *time.Time `json:"refunded_at,omitempty"`

	// Payer Information (for record keeping)
	PayerName  string `gorm:"size:255" json:"payer_name,omitempty"`
	PayerEmail string `gorm:"size:255" json:"payer_email,omitempty"`
	PayerPhone string `gorm:"size:50" json:"payer_phone,omitempty"`

	// Receipt
	ReceiptNumber *string    `gorm:"size:50" json:"receipt_number,omitempty"`
	ReceiptURL    *string    `gorm:"type:text" json:"receipt_url,omitempty"`
	ReceiptSentAt *time.Time `json:"receipt_sent_at,omitempty"`

	// Metadata
	Notes    string `gorm:"type:text" json:"notes,omitempty"`
	Metadata JSONB  `gorm:"type:jsonb;default:'{}'" json:"metadata,omitempty"`

	// Retry Information
	RetryCount  int        `gorm:"default:0" json:"retry_count"`
	NextRetryAt *time.Time `json:"next_retry_at,omitempty"`
	MaxRetries  int        `gorm:"default:3" json:"max_retries"`
}

func (Payment) TableName() string {
	return "payments"
}

// StoredPaymentMethod represents stored payment methods (tokenized)
type StoredPaymentMethod struct {
	BaseModel
	FamilyID uuid.UUID `gorm:"type:uuid;not null;index" json:"family_id"`
	Family   *Family   `gorm:"foreignKey:FamilyID" json:"family,omitempty"`

	// Method Details
	MethodType  StoredPaymentMethodType `gorm:"type:varchar(20);not null" json:"method_type"`
	DisplayName string                  `gorm:"size:100" json:"display_name"`
	IsDefault   bool                    `gorm:"default:false" json:"is_default"`

	// Tokenized Data (encrypted)
	Provider      string `gorm:"size:30;not null" json:"provider"` // stripe, paypal, etc.
	ProviderToken string `gorm:"type:text;not null" json:"-"`      // Encrypted token
	TokenLast4    string `gorm:"size:4" json:"token_last4"`        // Last 4 digits for display

	// Card Details (if applicable)
	CardBrand       *string `gorm:"size:20" json:"card_brand,omitempty"`
	CardExpiryMonth *int    `gorm:"type:integer" json:"card_expiry_month,omitempty"`
	CardExpiryYear  *int    `gorm:"type:integer" json:"card_expiry_year,omitempty"`

	// Bank Account Details (if applicable)
	BankName      *string `gorm:"size:100" json:"bank_name,omitempty"`
	AccountType   *string `gorm:"size:20" json:"account_type,omitempty"` // checking, savings
	AccountLast4  *string `gorm:"size:4" json:"account_last4,omitempty"`
	RoutingNumber *string `gorm:"size:20" json:"-"` // Encrypted

	// Billing Address
	BillingName    *string `gorm:"size:255" json:"billing_name,omitempty"`
	BillingAddress *string `gorm:"type:text" json:"billing_address,omitempty"`
	BillingCity    *string `gorm:"size:100" json:"billing_city,omitempty"`
	BillingState   *string `gorm:"size:100" json:"billing_state,omitempty"`
	BillingPostal  *string `gorm:"size:20" json:"billing_postal,omitempty"`
	BillingCountry *string `gorm:"size:100" json:"billing_country,omitempty"`

	// Status
	IsActive   bool       `gorm:"default:true" json:"is_active"`
	IsVerified bool       `gorm:"default:false" json:"is_verified"`
	VerifiedAt *time.Time `json:"verified_at,omitempty"`

	// Expiration
	ExpiresAt *time.Time `json:"expires_at,omitempty"`

	// Usage
	LastUsedAt *time.Time `json:"last_used_at,omitempty"`
	UseCount   int        `gorm:"default:0" json:"use_count"`
}

func (StoredPaymentMethod) TableName() string {
	return "stored_payment_methods"
}

// Refund represents refund records
type Refund struct {
	BaseModel
	TenantID uuid.UUID `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID uuid.UUID `gorm:"type:uuid;not null;index" json:"school_id"`
	FamilyID uuid.UUID `gorm:"type:uuid;not null;index" json:"family_id"`

	// Related Records
	PaymentID uuid.UUID  `gorm:"type:uuid;not null;index" json:"payment_id"`
	Payment   *Payment   `gorm:"foreignKey:PaymentID" json:"payment,omitempty"`
	InvoiceID *uuid.UUID `gorm:"type:uuid" json:"invoice_id,omitempty"`

	// Refund Details
	RefundNumber string  `gorm:"size:50;not null;uniqueIndex" json:"refund_number"`
	Amount       float64 `gorm:"type:decimal(12,2);not null" json:"amount"`
	Currency     string  `gorm:"size:3;default:'USD'" json:"currency"`

	// Reason
	Reason            string `gorm:"type:text;not null" json:"reason"`
	ReasonCategory    string `gorm:"size:50" json:"reason_category,omitempty"` // duplicate, fraudulent, withdrawal, other
	ReasonDescription string `gorm:"type:text" json:"reason_description,omitempty"`

	// Status
	Status       string     `gorm:"size:20;default:'pending'" json:"status"` // pending, approved, rejected, completed, failed
	ApprovedBy   *uuid.UUID `gorm:"type:uuid" json:"approved_by,omitempty"`
	ApprovedAt   *time.Time `json:"approved_at,omitempty"`
	CompletedAt  *time.Time `json:"completed_at,omitempty"`
	ErrorMessage *string    `gorm:"type:text" json:"error_message,omitempty"`

	// Provider Details
	ProviderRefundID *string `gorm:"size:255" json:"provider_refund_id,omitempty"`
	StripeRefundID   *string `gorm:"size:255" json:"stripe_refund_id,omitempty"`
	PayPalRefundID   *string `gorm:"size:255" json:"paypal_refund_id,omitempty"`

	// Refund Method
	RefundMethod      string  `gorm:"size:30;default:'original'" json:"refund_method"` // original, check, bank_transfer
	RefundCheckNumber *string `gorm:"size:50" json:"refund_check_number,omitempty"`

	// GL Account
	GLAccountCode *string `gorm:"size:50" json:"gl_account_code,omitempty"`

	// Notes
	Notes         string `gorm:"type:text" json:"notes,omitempty"`
	InternalNotes string `gorm:"type:text" json:"internal_notes,omitempty"`
}

func (Refund) TableName() string {
	return "refunds"
}

// FinancialAid represents aid applications and awards
type FinancialAid struct {
	BaseModel
	TenantID uuid.UUID `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID uuid.UUID `gorm:"type:uuid;not null;index" json:"school_id"`
	FamilyID uuid.UUID `gorm:"type:uuid;not null;index" json:"family_id"`
	Family   *Family   `gorm:"foreignKey:FamilyID" json:"family,omitempty"`

	// Application Details
	ApplicationNumber string             `gorm:"size:50;not null;uniqueIndex" json:"application_number"`
	AidType           AidType            `gorm:"type:varchar(30);not null" json:"aid_type"`
	Status            FinancialAidStatus `gorm:"type:varchar(20);default:'draft';index" json:"status"`

	// Academic Period
	AcademicYear string `gorm:"size:20;not null" json:"academic_year"`

	// Application Content
	ApplicationData JSONB `gorm:"type:jsonb;default:'{}'" json:"application_data,omitempty"`
	Documents       JSONB `gorm:"type:jsonb;default:'[]'" json:"documents,omitempty"`

	// Financial Information
	HouseholdIncome *float64 `gorm:"type:decimal(12,2)" json:"household_income,omitempty"`
	HouseholdSize   *int     `gorm:"type:integer" json:"household_size,omitempty"`

	// Award Details
	RequestedAmount float64 `gorm:"type:decimal(12,2);default:0" json:"requested_amount"`
	AwardedAmount   float64 `gorm:"type:decimal(12,2);default:0" json:"awarded_amount"`
	Currency        string  `gorm:"size:3;default:'USD'" json:"currency"`

	// Award Terms
	AwardPercentage *float64 `gorm:"type:decimal(5,2)" json:"award_percentage,omitempty"`
	AwardTerm       *string  `gorm:"size:20" json:"award_term,omitempty"` // full_year, semester1, semester2
	Renewable       bool     `gorm:"default:false" json:"renewable"`
	RenewalCriteria *string  `gorm:"type:text" json:"renewal_criteria,omitempty"`

	// Review Process
	SubmittedAt    *time.Time `json:"submitted_at,omitempty"`
	ReviewedBy     *uuid.UUID `gorm:"type:uuid" json:"reviewed_by,omitempty"`
	ReviewedAt     *time.Time `json:"reviewed_at,omitempty"`
	ReviewNotes    *string    `gorm:"type:text" json:"review_notes,omitempty"`
	DecisionReason *string    `gorm:"type:text" json:"decision_reason,omitempty"`

	// Disbursement
	DisbursedAmount float64    `gorm:"type:decimal(12,2);default:0" json:"disbursed_amount"`
	DisbursedAt     *time.Time `json:"disbursed_at,omitempty"`

	// Status History
	StatusHistory JSONB `gorm:"type:jsonb;default:'[]'" json:"status_history,omitempty"`
}

func (FinancialAid) TableName() string {
	return "financial_aid"
}

// DigitalWallet represents wallet balance for incidentals
type DigitalWallet struct {
	BaseModel
	FamilyID uuid.UUID `gorm:"type:uuid;not null;uniqueIndex" json:"family_id"`
	Family   *Family   `gorm:"foreignKey:FamilyID" json:"family,omitempty"`

	// Balance
	Balance  float64 `gorm:"type:decimal(12,2);default:0" json:"balance"`
	Currency string  `gorm:"size:3;default:'USD'" json:"currency"`

	// Limits
	MinBalance float64 `gorm:"type:decimal(12,2);default:0" json:"min_balance"`
	MaxBalance float64 `gorm:"type:decimal(12,2);default:1000" json:"max_balance"`

	// Auto-Replenish
	AutoReplenishEnabled   bool       `gorm:"default:false" json:"auto_replenish_enabled"`
	AutoReplenishThreshold float64    `gorm:"type:decimal(12,2);default:20" json:"auto_replenish_threshold"`
	AutoReplenishAmount    float64    `gorm:"type:decimal(12,2);default:100" json:"auto_replenish_amount"`
	AutoReplenishMethodID  *uuid.UUID `gorm:"type:uuid" json:"auto_replenish_method_id,omitempty"`

	// Low Balance Alert
	LowBalanceAlertSentAt *time.Time `json:"low_balance_alert_sent_at,omitempty"`

	// Status
	IsActive     bool    `gorm:"default:true" json:"is_active"`
	IsFrozen     bool    `gorm:"default:false" json:"is_frozen"`
	FreezeReason *string `gorm:"type:text" json:"freeze_reason,omitempty"`
}

func (DigitalWallet) TableName() string {
	return "digital_wallets"
}

// WalletTransaction represents transactions on the digital wallet
type WalletTransaction struct {
	ID       uuid.UUID `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	WalletID uuid.UUID `gorm:"type:uuid;not null;index" json:"wallet_id"`

	// Transaction Details
	TransactionType string  `gorm:"size:30;not null" json:"transaction_type"` // deposit, withdrawal, payment, refund, adjustment
	Amount          float64 `gorm:"type:decimal(12,2);not null" json:"amount"`
	Currency        string  `gorm:"size:3;default:'USD'" json:"currency"`
	RunningBalance  float64 `gorm:"type:decimal(12,2);not null" json:"running_balance"`

	// Reference
	ReferenceType string     `gorm:"size:50" json:"reference_type,omitempty"` // payment, cafeteria, bookstore, etc.
	ReferenceID   *uuid.UUID `gorm:"type:uuid" json:"reference_id,omitempty"`

	// Related Student
	StudentID *uuid.UUID `gorm:"type:uuid" json:"student_id,omitempty"`
	Student   *User      `gorm:"foreignKey:StudentID" json:"student,omitempty"`

	// Description
	Description string `gorm:"type:text" json:"description"`

	// Metadata
	Metadata JSONB `gorm:"type:jsonb;default:'{}'" json:"metadata,omitempty"`

	// Audit
	CreatedAt time.Time `json:"created_at"`
	CreatedBy uuid.UUID `gorm:"type:uuid" json:"created_by"`
}

func (WalletTransaction) TableName() string {
	return "wallet_transactions"
}

// DelinquencyRule defines automated late fee rules
type DelinquencyRule struct {
	BaseModel
	TenantID uuid.UUID `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID uuid.UUID `gorm:"type:uuid;not null;index" json:"school_id"`

	// Rule Details
	Name        string `gorm:"size:100;not null" json:"name"`
	Description string `gorm:"type:text" json:"description,omitempty"`
	Priority    int    `gorm:"default:0" json:"priority"`

	// Trigger Conditions
	DaysOverdue int      `gorm:"not null" json:"days_overdue"` // Apply when invoice is X days overdue
	MinBalance  float64  `gorm:"type:decimal(12,2);default:0" json:"min_balance"`
	MaxBalance  *float64 `gorm:"type:decimal(12,2)" json:"max_balance,omitempty"`

	// Fee Calculation
	FeeType       string   `gorm:"size:20;not null" json:"fee_type"` // flat, percentage, compound
	FeeAmount     float64  `gorm:"type:decimal(12,2);default:0" json:"fee_amount"`
	FeePercentage float64  `gorm:"type:decimal(5,2);default:0" json:"fee_percentage"`
	MaxFeeAmount  *float64 `gorm:"type:decimal(12,2)" json:"max_fee_amount,omitempty"`

	// Application Settings
	ApplyOnce         bool `gorm:"default:true" json:"apply_once"`       // Apply only once per invoice
	ApplyRecurring    bool `gorm:"default:false" json:"apply_recurring"` // Apply repeatedly
	RecurringInterval int  `gorm:"default:30" json:"recurring_interval"` // Days between recurring fees

	// Notifications
	SendNotification     bool   `gorm:"default:true" json:"send_notification"`
	NotificationTemplate string `gorm:"size:100" json:"notification_template,omitempty"`

	// Escalation
	EscalateToCollections bool `gorm:"default:false" json:"escalate_to_collections"`
	CollectionsAfterDays  int  `gorm:"default:90" json:"collections_after_days"`

	// Status
	IsActive  bool       `gorm:"default:true" json:"is_active"`
	ValidFrom time.Time  `gorm:"default:NOW()" json:"valid_from"`
	ValidTo   *time.Time `json:"valid_to,omitempty"`
}

func (DelinquencyRule) TableName() string {
	return "delinquency_rules"
}

// DelinquencyAction tracks automated actions taken
type DelinquencyAction struct {
	ID        uuid.UUID `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	RuleID    uuid.UUID `gorm:"type:uuid;not null;index" json:"rule_id"`
	FamilyID  uuid.UUID `gorm:"type:uuid;not null;index" json:"family_id"`
	InvoiceID uuid.UUID `gorm:"type:uuid;not null;index" json:"invoice_id"`

	// Action Details
	ActionType string  `gorm:"size:50;not null" json:"action_type"` // late_fee, notification, escalation
	Amount     float64 `gorm:"type:decimal(12,2);default:0" json:"amount"`

	// Status
	Status       string  `gorm:"size:20;default:'completed'" json:"status"`
	ErrorMessage *string `gorm:"type:text" json:"error_message,omitempty"`

	// Audit
	CreatedAt time.Time `json:"created_at"`
}

func (DelinquencyAction) TableName() string {
	return "delinquency_actions"
}

// Donor represents donor CRM
type Donor struct {
	BaseModel
	TenantID uuid.UUID `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID uuid.UUID `gorm:"type:uuid;not null;index" json:"school_id"`

	// Donor Identification
	DonorNumber string `gorm:"size:50;not null;uniqueIndex" json:"donor_number"` // e.g., DON-2024-001

	// Personal Information
	FirstName   string     `gorm:"size:100;not null" json:"first_name"`
	LastName    string     `gorm:"size:100;not null" json:"last_name"`
	Email       string     `gorm:"size:255;not null;index" json:"email"`
	Phone       *string    `gorm:"size:50" json:"phone,omitempty"`
	DateOfBirth *time.Time `json:"date_of_birth,omitempty"`

	// Address
	Address    *string `gorm:"type:text" json:"address,omitempty"`
	City       *string `gorm:"size:100" json:"city,omitempty"`
	State      *string `gorm:"size:100" json:"state,omitempty"`
	Country    *string `gorm:"size:100" json:"country,omitempty"`
	PostalCode *string `gorm:"size:20" json:"postal_code,omitempty"`

	// Classification
	DonorType      string `gorm:"size:30;default:'individual'" json:"donor_type"` // individual, corporate, foundation, alumni
	DonorSource    string `gorm:"size:50" json:"donor_source,omitempty"`          // website, event, referral, etc.
	IsAlumni       bool   `gorm:"default:false" json:"is_alumni"`
	GraduationYear *int   `gorm:"type:integer" json:"graduation_year,omitempty"`

	// Employer Information (for matching)
	EmployerName     *string `gorm:"size:255" json:"employer_name,omitempty"`
	EmployerMatching bool    `gorm:"default:false" json:"employer_matching"`

	// Engagement
	FirstDonationDate   *time.Time `json:"first_donation_date,omitempty"`
	LastDonationDate    *time.Time `json:"last_donation_date,omitempty"`
	TotalDonations      float64    `gorm:"type:decimal(12,2);default:0" json:"total_donations"`
	TotalDonationsCount int        `gorm:"default:0" json:"total_donations_count"`
	LargestDonation     float64    `gorm:"type:decimal(12,2);default:0" json:"largest_donation"`

	// Communication Preferences
	EmailOptIn       bool   `gorm:"default:true" json:"email_opt_in"`
	MailOptIn        bool   `gorm:"default:true" json:"mail_opt_in"`
	PhoneOptIn       bool   `gorm:"default:false" json:"phone_opt_in"`
	PreferredContact string `gorm:"size:20;default:'email'" json:"preferred_contact"`

	// Status
	IsActive           bool       `gorm:"default:true" json:"is_active"`
	DeactivatedAt      *time.Time `json:"deactivated_at,omitempty"`
	DeactivationReason *string    `gorm:"type:text" json:"deactivation_reason,omitempty"`

	// Notes
	Notes string         `gorm:"type:text" json:"notes,omitempty"`
	Tags  pq.StringArray `gorm:"type:text[]" json:"tags,omitempty"`

	// Relationships
	Donations []Donation `gorm:"foreignKey:DonorID" json:"donations,omitempty"`
}

func (Donor) TableName() string {
	return "donors"
}

// Donation represents donation records
type Donation struct {
	BaseModel
	TenantID uuid.UUID `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID uuid.UUID `gorm:"type:uuid;not null;index" json:"school_id"`
	DonorID  uuid.UUID `gorm:"type:uuid;not null;index" json:"donor_id"`
	Donor    *Donor    `gorm:"foreignKey:DonorID" json:"donor,omitempty"`

	// Donation Identification
	DonationNumber string `gorm:"size:50;not null;uniqueIndex" json:"donation_number"`

	// Donation Details
	DonationType      DonationType `gorm:"type:varchar(20);not null" json:"donation_type"`
	Amount            float64      `gorm:"type:decimal(12,2);not null" json:"amount"`
	Currency          string       `gorm:"size:3;default:'USD'" json:"currency"`
	InKindDescription *string      `gorm:"type:text" json:"in_kind_description,omitempty"`
	InKindValue       *float64     `gorm:"type:decimal(12,2)" json:"in_kind_value,omitempty"`

	// Campaign
	FundraisingCampaignID *uuid.UUID           `gorm:"type:uuid" json:"fundraising_campaign_id,omitempty"`
	FundraisingCampaign   *FundraisingCampaign `gorm:"foreignKey:FundraisingCampaignID" json:"fundraising_campaign,omitempty"`

	// Designation
	Designation  string  `gorm:"size:100" json:"designation,omitempty"` // general, scholarship, building, etc.
	RestrictedTo *string `gorm:"type:text" json:"restricted_to,omitempty"`

	// Payment Information
	PaymentMethod         string    `gorm:"size:30;not null" json:"payment_method"`
	PaymentDate           time.Time `gorm:"not null" json:"payment_date"`
	ProviderTransactionID *string   `gorm:"size:255" json:"provider_transaction_id,omitempty"`

	// Matching
	IsMatchingDonation bool       `gorm:"default:false" json:"is_matching_donation"`
	MatchingEmployer   *string    `gorm:"size:255" json:"matching_employer,omitempty"`
	MatchedDonationID  *uuid.UUID `gorm:"type:uuid" json:"matched_donation_id,omitempty"`
	MatchAmount        float64    `gorm:"type:decimal(12,2);default:0" json:"match_amount"`

	// Recurring
	IsRecurring        bool       `gorm:"default:false" json:"is_recurring"`
	RecurringFrequency *string    `gorm:"size:20" json:"recurring_frequency,omitempty"` // monthly, quarterly, annual
	RecurringEndDate   *time.Time `json:"recurring_end_date,omitempty"`

	// Acknowledgment
	AcknowledgedAt     *time.Time `json:"acknowledged_at,omitempty"`
	AcknowledgmentSent bool       `gorm:"default:false" json:"acknowledgment_sent"`
	ThankYouSent       bool       `gorm:"default:false" json:"thank_you_sent"`
	ThankYouSentAt     *time.Time `json:"thank_you_sent_at,omitempty"`

	// Tax Receipt
	TaxReceiptNumber    *string    `gorm:"size:50" json:"tax_receipt_number,omitempty"`
	TaxReceiptSentAt    *time.Time `json:"tax_receipt_sent_at,omitempty"`
	TaxReceiptYear      int        `gorm:"default:0" json:"tax_receipt_year"`
	TaxDeductibleAmount float64    `gorm:"type:decimal(12,2);default:0" json:"tax_deductible_amount"`

	// Dedication
	IsDedicated    bool       `gorm:"default:false" json:"is_dedicated"`
	DedicationType *string    `gorm:"size:20" json:"dedication_type,omitempty"` // memory, honor
	DedicatedTo    *string    `gorm:"size:255" json:"dedicated_to,omitempty"`
	NotifyName     *string    `gorm:"size:255" json:"notify_name,omitempty"`
	NotifyAddress  *string    `gorm:"type:text" json:"notify_address,omitempty"`
	NotifySentAt   *time.Time `json:"notify_sent_at,omitempty"`

	// Status
	Status       string  `gorm:"size:20;default:'completed'" json:"status"` // pending, completed, failed, refunded
	FailedReason *string `gorm:"type:text" json:"failed_reason,omitempty"`

	// Notes
	PublicNote  string `gorm:"type:text" json:"public_note,omitempty"`
	PrivateNote string `gorm:"type:text" json:"private_note,omitempty"`

	// Metadata
	Metadata JSONB `gorm:"type:jsonb;default:'{}'" json:"metadata,omitempty"`
}

func (Donation) TableName() string {
	return "donations"
}

// FundraisingCampaign represents fundraising campaigns
type FundraisingCampaign struct {
	BaseModel
	TenantID uuid.UUID `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID uuid.UUID `gorm:"type:uuid;not null;index" json:"school_id"`

	// Campaign Details
	Name         string         `gorm:"size:255;not null" json:"name"`
	Description  string         `gorm:"type:text" json:"description,omitempty"`
	CampaignType CampaignType   `gorm:"type:varchar(30);not null" json:"campaign_type"`
	Status       CampaignStatus `gorm:"type:varchar(20);default:'draft'" json:"status"`

	// Campaign Period
	StartDate  time.Time  `gorm:"not null" json:"start_date"`
	EndDate    *time.Time `json:"end_date,omitempty"`
	LaunchDate *time.Time `json:"launch_date,omitempty"`
	CloseDate  *time.Time `json:"close_date,omitempty"`

	// Financial Goals
	GoalAmount       float64 `gorm:"type:decimal(12,2);not null" json:"goal_amount"`
	Currency         string  `gorm:"size:3;default:'USD'" json:"currency"`
	MinimumDonation  float64 `gorm:"type:decimal(12,2);default:0" json:"minimum_donation"`
	SuggestedAmounts JSONB   `gorm:"type:jsonb;default:'[]'" json:"suggested_amounts,omitempty"`

	// Progress (denormalized)
	RaisedAmount       float64 `gorm:"type:decimal(12,2);default:0" json:"raised_amount"`
	DonorCount         int     `gorm:"default:0" json:"donor_count"`
	DonationCount      int     `gorm:"default:0" json:"donation_count"`
	PercentageComplete float64 `gorm:"type:decimal(5,2);default:0" json:"percentage_complete"`

	// Designation
	DefaultDesignation string `gorm:"size:100" json:"default_designation,omitempty"`
	AllowDesignation   bool   `gorm:"default:false" json:"allow_designation"`
	DesignationOptions JSONB  `gorm:"type:jsonb;default:'[]'" json:"designation_options,omitempty"`

	// Public Page
	PublicURL     *string `gorm:"type:text" json:"public_url,omitempty"`
	CoverImageURL *string `gorm:"type:text" json:"cover_image_url,omitempty"`
	VideoURL      *string `gorm:"type:text" json:"video_url,omitempty"`
	IsPublic      bool    `gorm:"default:true" json:"is_public"`

	// Tiers / Recognition Levels
	RecognitionTiers JSONB `gorm:"type:jsonb;default:'[]'" json:"recognition_tiers,omitempty"`

	// Team/Committee
	CampaignManagerID *uuid.UUID `gorm:"type:uuid" json:"campaign_manager_id,omitempty"`
	CampaignTeam      JSONB      `gorm:"type:jsonb;default:'[]'" json:"campaign_team,omitempty"`

	// Tracking
	SourceCode    string `gorm:"size:50" json:"source_code,omitempty"`
	UTMParameters JSONB  `gorm:"type:jsonb;default:'{}'" json:"utm_parameters,omitempty"`

	// Relationships
	Donations []Donation `gorm:"foreignKey:FundraisingCampaignID" json:"donations,omitempty"`
}

func (FundraisingCampaign) TableName() string {
	return "fundraising_campaigns"
}

// CampaignUpdate represents updates/posts for a campaign
type CampaignUpdate struct {
	ID                    uuid.UUID `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	FundraisingCampaignID uuid.UUID `gorm:"type:uuid;not null;index" json:"fundraising_campaign_id"`

	Title    string  `gorm:"size:255;not null" json:"title"`
	Content  string  `gorm:"type:text;not null" json:"content"`
	ImageURL *string `gorm:"type:text" json:"image_url,omitempty"`

	// Status
	IsPublished bool       `gorm:"default:false" json:"is_published"`
	PublishedAt *time.Time `json:"published_at,omitempty"`

	// Engagement
	ViewCount int `gorm:"default:0" json:"view_count"`

	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
	CreatedBy uuid.UUID `gorm:"type:uuid;not null" json:"created_by"`
}

func (CampaignUpdate) TableName() string {
	return "campaign_updates"
}

// TaxReceipt represents IRS-compliant tax receipts
type TaxReceipt struct {
	BaseModel
	TenantID uuid.UUID `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID uuid.UUID `gorm:"type:uuid;not null;index" json:"school_id"`

	// Receipt Identification
	ReceiptNumber string `gorm:"size:50;not null;uniqueIndex" json:"receipt_number"`
	TaxYear       int    `gorm:"not null;index" json:"tax_year"`

	// Donor Information
	DonorID      uuid.UUID `gorm:"type:uuid;not null" json:"donor_id"`
	Donor        *Donor    `gorm:"foreignKey:DonorID" json:"donor,omitempty"`
	DonorName    string    `gorm:"size:255;not null" json:"donor_name"`
	DonorAddress string    `gorm:"type:text" json:"donor_address,omitempty"`
	DonorEmail   string    `gorm:"size:255" json:"donor_email"`

	// Organization Information
	OrganizationName    string `gorm:"size:255;not null" json:"organization_name"`
	OrganizationEIN     string `gorm:"size:50" json:"organization_ein,omitempty"`
	OrganizationAddress string `gorm:"type:text" json:"organization_address,omitempty"`

	// Donation Summary
	TotalDonations      float64 `gorm:"type:decimal(12,2);not null" json:"total_donations"`
	TotalTaxDeductible  float64 `gorm:"type:decimal(12,2);not null" json:"total_tax_deductible"`
	NonDeductibleAmount float64 `gorm:"type:decimal(12,2);default:0" json:"non_deductible_amount"`
	Currency            string  `gorm:"size:3;default:'USD'" json:"currency"`

	// Included Donations
	DonationIDs JSONB `gorm:"type:jsonb;not null" json:"donation_ids,omitempty"`

	// Goods and Services
	GoodsServicesProvided    bool    `gorm:"default:false" json:"goods_services_provided"`
	GoodsServicesValue       float64 `gorm:"type:decimal(12,2);default:0" json:"goods_services_value"`
	GoodsServicesDescription *string `gorm:"type:text" json:"goods_services_description,omitempty"`

	// Intangible Religious Benefits
	IntangibleBenefits  bool    `gorm:"default:false" json:"intangible_benefits"`
	BenefitsDescription *string `gorm:"type:text" json:"benefits_description,omitempty"`

	// IRS Required Language
	IRSStatementIncluded bool `gorm:"default:true" json:"irs_statement_included"`

	// Delivery
	GeneratedAt time.Time  `gorm:"not null" json:"generated_at"`
	GeneratedBy uuid.UUID  `gorm:"type:uuid;not null" json:"generated_by"`
	SentAt      *time.Time `json:"sent_at,omitempty"`
	DeliveredAt *time.Time `json:"delivered_at,omitempty"`
	OpenedAt    *time.Time `json:"opened_at,omitempty"`

	// Document
	PDFURL         *string    `gorm:"type:text" json:"pdf_url,omitempty"`
	PDFGeneratedAt *time.Time `json:"pdf_generated_at,omitempty"`

	// Void/Amend
	IsVoid          bool       `gorm:"default:false" json:"is_void"`
	VoidedAt        *time.Time `json:"voided_at,omitempty"`
	VoidReason      *string    `gorm:"type:text" json:"void_reason,omitempty"`
	AmendsReceiptID *uuid.UUID `gorm:"type:uuid" json:"amends_receipt_id,omitempty"`
}

func (TaxReceipt) TableName() string {
	return "tax_receipts"
}
