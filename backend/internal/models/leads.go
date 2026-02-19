package models

import (
	"time"

	"github.com/google/uuid"
)

// LeadStatus represents the stage of a prospective student in the admissions funnel
type LeadStatus string

const (
	LeadStatusNew       LeadStatus = "new"
	LeadStatusContacted LeadStatus = "contacted"
	LeadStatusQualified LeadStatus = "qualified"
	LeadStatusApplied   LeadStatus = "applied"
	LeadStatusEnrolled  LeadStatus = "enrolled"
	LeadStatusRejected  LeadStatus = "rejected"
)

// LeadSource represents how the lead was acquired
type LeadSource string

const (
	LeadSourceWebsite  LeadSource = "website"
	LeadSourceReferral LeadSource = "referral"
	LeadSourceWalkIn   LeadSource = "walk_in"
	LeadSourceEvent    LeadSource = "event"
	LeadSourceAd       LeadSource = "advertisement"
	LeadSourceWidget   LeadSource = "widget"
	LeadSourceOther    LeadSource = "other"
)

// Lead represents a prospective student/family in the admissions pipeline
type Lead struct {
	BaseModel
	SchoolID uuid.UUID `gorm:"type:uuid;not null;index" json:"school_id"`
	School   *School   `gorm:"foreignKey:SchoolID" json:"school,omitempty"`

	// Status tracking
	Status LeadStatus `gorm:"type:varchar(20);default:'new';index" json:"status"`
	Source LeadSource `gorm:"type:varchar(20)" json:"source"`

	// Contact Information (Parent/Guardian)
	FirstName string  `gorm:"size:100;not null" json:"first_name"`
	LastName  string  `gorm:"size:100;not null" json:"last_name"`
	Email     string  `gorm:"size:255" json:"email"`
	Phone     string  `gorm:"size:50" json:"phone"`
	Address   *string `gorm:"type:text" json:"address,omitempty"`

	// Prospective Student Information
	StudentFirstName string  `gorm:"size:100" json:"student_first_name"`
	StudentLastName  string  `gorm:"size:100" json:"student_last_name"`
	StudentDOB       *string `gorm:"size:20" json:"student_dob,omitempty"`
	GradeApplying    string  `gorm:"size:50" json:"grade_applying"`
	AcademicYear     string  `gorm:"size:20" json:"academic_year"`

	// Assignment and Follow-up
	AssignedToID   *uuid.UUID `gorm:"type:uuid" json:"assigned_to_id,omitempty"`
	AssignedTo     *User      `gorm:"foreignKey:AssignedToID" json:"assigned_to,omitempty"`
	LastContactAt  *time.Time `json:"last_contact_at,omitempty"`
	NextFollowUpAt *time.Time `json:"next_follow_up_at,omitempty"`

	// ML/Analytics Features
	LeadScore             float64    `gorm:"type:decimal(5,4);default:0" json:"lead_score"`
	ConversionProbability float64    `gorm:"type:decimal(5,4);default:0" json:"conversion_probability"`
	LastActivityAt        *time.Time `json:"last_activity_at,omitempty"`
	EngagementScore       int        `gorm:"type:integer;default:0" json:"engagement_score"`

	// Notes (array of {date, user_id, text})
	Notes JSONB `gorm:"type:jsonb;default:'[]'" json:"notes"`

	// Relationships
	Application *Application `gorm:"foreignKey:LeadID" json:"application,omitempty"`
}

func (Lead) TableName() string {
	return "leads"
}

// ApplicationStatus represents the stage of a submitted application
type ApplicationStatus string

const (
	AppStatusDraft       ApplicationStatus = "draft"
	AppStatusSubmitted   ApplicationStatus = "submitted"
	AppStatusUnderReview ApplicationStatus = "under_review"
	AppStatusApproved    ApplicationStatus = "approved"
	AppStatusRejected    ApplicationStatus = "rejected"
	AppStatusWaitlisted  ApplicationStatus = "waitlisted"
)

// Application represents a formal enrollment application
type Application struct {
	BaseModel
	LeadID   uuid.UUID `gorm:"type:uuid;not null;uniqueIndex" json:"lead_id"`
	Lead     *Lead     `gorm:"foreignKey:LeadID" json:"lead,omitempty"`
	SchoolID uuid.UUID `gorm:"type:uuid;not null;index" json:"school_id"`
	School   *School   `gorm:"foreignKey:SchoolID" json:"school,omitempty"`

	// Form data (dynamic fields based on FormTemplate)
	FormTemplateID *uuid.UUID `gorm:"type:uuid" json:"form_template_id,omitempty"`
	FormDataJSON   JSONB      `gorm:"type:jsonb;not null;default:'{}'" json:"form_data"`

	// Status tracking
	Status      ApplicationStatus `gorm:"type:varchar(20);default:'draft';index" json:"status"`
	SubmittedAt *time.Time        `json:"submitted_at,omitempty"`

	// Review
	ReviewedByID *uuid.UUID `gorm:"type:uuid" json:"reviewed_by_id,omitempty"`
	ReviewedBy   *User      `gorm:"foreignKey:ReviewedByID" json:"reviewed_by,omitempty"`
	ReviewedAt   *time.Time `json:"reviewed_at,omitempty"`
	ReviewNotes  *string    `gorm:"type:text" json:"review_notes,omitempty"`

	// Payment
	ApplicationFee     float64 `gorm:"type:decimal(10,2);default:0" json:"application_fee"`
	FeePaymentStatus   string  `gorm:"size:20;default:'unpaid'" json:"fee_payment_status"` // unpaid, paid
	FeeTransactionID   *string `gorm:"size:255" json:"fee_transaction_id,omitempty"`

	// Documents
	Documents []ApplicationDocument `gorm:"foreignKey:ApplicationID" json:"documents,omitempty"`
}

func (Application) TableName() string {
	return "applications"
}

// ApplicationDocument represents an uploaded document for an application
type ApplicationDocument struct {
	ID            uuid.UUID `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	ApplicationID uuid.UUID `gorm:"type:uuid;not null;index" json:"application_id"`

	// File info
	DocumentType string `gorm:"size:50;not null" json:"document_type"` // birth_cert, transcript, photo, id_proof
	FileName     string `gorm:"size:255;not null" json:"file_name"`
	FileURL      string `gorm:"type:text;not null" json:"file_url"`
	FileSize     int    `gorm:"type:integer" json:"file_size"`
	MimeType     string `gorm:"size:100" json:"mime_type"`

	// Processing
	OCRStatus   string  `gorm:"size:20;default:'pending'" json:"ocr_status"` // pending, processing, completed, failed
	OCRText     *string `gorm:"type:text" json:"ocr_text,omitempty"`
	VirusScanOK bool    `gorm:"default:false" json:"virus_scan_ok"`

	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

func (ApplicationDocument) TableName() string {
	return "application_documents"
}

// FormTemplate represents a customizable application form structure
type FormTemplate struct {
	BaseModel
	SchoolID    uuid.UUID `gorm:"type:uuid;not null;index" json:"school_id"`
	School      *School   `gorm:"foreignKey:SchoolID" json:"school,omitempty"`
	Name        string    `gorm:"size:100;not null" json:"name"`
	Description *string   `gorm:"type:text" json:"description,omitempty"`

	// Fields definition: [{type, label, name, required, options, validation}]
	FieldsJSON JSONBArray `gorm:"type:jsonb;not null;default:'[]'" json:"fields"`

	IsActive bool `gorm:"default:true" json:"is_active"`
}

func (FormTemplate) TableName() string {
	return "form_templates"
}

// PaymentMethod represents supported payment providers
type PaymentMethod string

const (
	PaymentMethodStripe PaymentMethod = "stripe"
	PaymentMethodPayPal PaymentMethod = "paypal"
	PaymentMethodCash   PaymentMethod = "cash"
	PaymentMethodCheck  PaymentMethod = "check"
	PaymentMethodBank   PaymentMethod = "bank_transfer"
)

// PaymentStatus represents the state of a payment
type PaymentStatus string

const (
	PaymentStatusPending   PaymentStatus = "pending"
	PaymentStatusCompleted PaymentStatus = "completed"
	PaymentStatusFailed    PaymentStatus = "failed"
	PaymentStatusRefunded  PaymentStatus = "refunded"
	PaymentStatusCancelled PaymentStatus = "cancelled"
)

// PaymentTransaction represents a financial transaction
type PaymentTransaction struct {
	ID       uuid.UUID `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	SchoolID uuid.UUID `gorm:"type:uuid;not null;index" json:"school_id"`
	School   *School   `gorm:"foreignKey:SchoolID" json:"school,omitempty"`
	TenantID uuid.UUID `gorm:"type:uuid;not null;index" json:"tenant_id"`

	// Related entities (optional - can be application fee, tuition, etc.)
	ApplicationID *uuid.UUID   `gorm:"type:uuid" json:"application_id,omitempty"`
	Application   *Application `gorm:"foreignKey:ApplicationID" json:"application,omitempty"`
	UserID        *uuid.UUID   `gorm:"type:uuid" json:"user_id,omitempty"`
	User          *User        `gorm:"foreignKey:UserID" json:"user,omitempty"`

	// Amount
	Amount   float64 `gorm:"type:decimal(10,2);not null" json:"amount"`
	Currency string  `gorm:"size:3;default:'USD'" json:"currency"`

	// Payment details
	PaymentMethod         PaymentMethod `gorm:"type:varchar(20);not null" json:"payment_method"`
	Status                PaymentStatus `gorm:"type:varchar(20);default:'pending'" json:"status"`
	StripePaymentIntentID *string       `gorm:"size:255" json:"stripe_payment_intent_id,omitempty"`
	PayPalOrderID         *string       `gorm:"size:255" json:"paypal_order_id,omitempty"`
	ProviderTransactionID *string       `gorm:"size:255" json:"provider_transaction_id,omitempty"`

	// Metadata
	Description   *string          `gorm:"type:text" json:"description,omitempty"`
	ReceiptURL    *string          `gorm:"type:text" json:"receipt_url,omitempty"`
	FailureReason *string          `gorm:"type:text" json:"failure_reason,omitempty"`
	Metadata      JSONB            `gorm:"type:jsonb;default:'{}'" json:"metadata,omitempty"`

	// Timestamps
	CreatedAt time.Time  `json:"created_at"`
	UpdatedAt time.Time  `json:"updated_at"`
	PaidAt    *time.Time `json:"paid_at,omitempty"`
}

func (PaymentTransaction) TableName() string {
	return "payment_transactions"
}

// MagicLink stores tokens for applicant portal passwordless login
type MagicLink struct {
	ID        uuid.UUID  `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	Token     string     `gorm:"size:64;uniqueIndex;not null" json:"-"`
	LeadID    uuid.UUID  `gorm:"type:uuid;not null;index" json:"lead_id"`
	ExpiresAt time.Time  `gorm:"not null" json:"expires_at"`
	UsedAt    *time.Time `json:"used_at,omitempty"`
	CreatedAt time.Time  `json:"created_at"`
}

func (MagicLink) TableName() string {
	return "magic_links"
}

// ApplicantSession stores active sessions for applicant portal
type ApplicantSession struct {
	ID        uuid.UUID `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	Token     string    `gorm:"size:64;uniqueIndex;not null" json:"-"`
	LeadID    uuid.UUID `gorm:"type:uuid;not null;index" json:"lead_id"`
	ExpiresAt time.Time `gorm:"not null" json:"expires_at"`
	CreatedAt time.Time `json:"created_at"`
}

func (ApplicantSession) TableName() string {
	return "applicant_sessions"
}

// RefundReason represents the reason for a refund
type RefundReason string

const (
	RefundReasonDuplicate            RefundReason = "duplicate"
	RefundReasonFraudulent           RefundReason = "fraudulent"
	RefundReasonRequestedByCustomer  RefundReason = "requested_by_customer"
	RefundReasonApplicationWithdrawn RefundReason = "application_withdrawn"
	RefundReasonAdmissionCancelled   RefundReason = "admission_cancelled"
	RefundReasonOther                RefundReason = "other"
)

// RefundRequest represents a refund request for a payment
type RefundRequest struct {
	ID                uuid.UUID    `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	TransactionID     uuid.UUID    `gorm:"type:uuid;not null;index" json:"transaction_id"`
	Transaction       *PaymentTransaction `gorm:"foreignKey:TransactionID" json:"transaction,omitempty"`
	
	// Refund details
	Amount            float64      `gorm:"type:decimal(10,2);not null" json:"amount"`
	Currency          string       `gorm:"size:3;default:'USD'" json:"currency"`
	Reason            string       `gorm:"type:varchar(50)" json:"reason"`
	ReasonDescription *string      `gorm:"type:text" json:"reason_description,omitempty"`
	
	// Approval workflow
	RequestedBy       uuid.UUID    `gorm:"type:uuid;not null" json:"requested_by"`
	RequestedByUser   *User        `gorm:"foreignKey:RequestedBy" json:"requested_by_user,omitempty"`
	ApprovedBy        *uuid.UUID   `gorm:"type:uuid" json:"approved_by,omitempty"`
	ApprovedByUser    *User        `gorm:"foreignKey:ApprovedBy" json:"approved_by_user,omitempty"`
	
	// Status tracking
	Status            string       `gorm:"type:varchar(20);default:'pending'" json:"status"` // pending, approved, rejected, processing, completed, failed
	StripeRefundID    *string      `gorm:"size:255" json:"stripe_refund_id,omitempty"`
	PayPalRefundID    *string      `gorm:"size:255" json:"paypal_refund_id,omitempty"`
	ProviderRefundID  *string      `gorm:"size:255" json:"provider_refund_id,omitempty"`
	
	// Timestamps
	ProcessedAt       *time.Time   `json:"processed_at,omitempty"`
	CreatedAt         time.Time    `json:"created_at"`
	UpdatedAt         time.Time    `json:"updated_at"`
}

func (RefundRequest) TableName() string {
	return "refund_requests"
}
