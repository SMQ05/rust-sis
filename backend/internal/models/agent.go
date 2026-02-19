package models

import (
	"time"

	"github.com/google/uuid"
)

// AgentStatus represents the status of an agent/referral partner
type AgentStatus string

const (
	AgentStatusPending  AgentStatus = "pending"
	AgentStatusActive   AgentStatus = "active"
	AgentStatusInactive AgentStatus = "inactive"
	AgentStatusRejected AgentStatus = "rejected"
)

// ReferralStatus represents the status of a referral
type ReferralStatus string

const (
	ReferralStatusSubmitted ReferralStatus = "submitted"
	ReferralStatusEnrolled  ReferralStatus = "enrolled"
	ReferralStatusRejected  ReferralStatus = "rejected"
	ReferralStatusPaid      ReferralStatus = "paid"
)

// Agent represents a referral partner/agent
 type Agent struct {
	ID              uuid.UUID   `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	TenantID        uuid.UUID   `gorm:"type:uuid;not null;index" json:"tenant_id"`
	Tenant          *Tenant     `gorm:"foreignKey:TenantID" json:"tenant,omitempty"`
	Email           string      `gorm:"size:255;not null;uniqueIndex:idx_agent_email_tenant" json:"email"`
	PasswordHash    string      `gorm:"size:255" json:"-"` // For agents who prefer password login
	Name            string      `gorm:"size:100;not null" json:"name"`
	Phone           string      `gorm:"size:50" json:"phone"`
	Company         string      `gorm:"size:100" json:"company"`
	CommissionRate  float64     `gorm:"type:decimal(5,2);default:10.00" json:"commission_rate"` // percentage
	TotalReferrals  int         `gorm:"type:integer;default:0" json:"total_referrals"`
	TotalEnrolled   int         `gorm:"type:integer;default:0" json:"total_enrolled"`
	TotalCommission float64     `gorm:"type:decimal(10,2);default:0" json:"total_commission"`
	PendingCommission float64   `gorm:"type:decimal(10,2);default:0" json:"pending_commission"`
	Status          AgentStatus `gorm:"type:varchar(20);default:'pending'" json:"status"`
	ReferralCode    string      `gorm:"size:20;uniqueIndex" json:"referral_code"`
	BankDetails     JSONB       `gorm:"type:jsonb;default:'{}'" json:"bank_details"` // for payouts
	MarketingMaterials JSONB    `gorm:"type:jsonb;default:'[]'" json:"marketing_materials"`
	LastLoginAt     *time.Time  `json:"last_login_at,omitempty"`
	CreatedAt       time.Time   `json:"created_at"`
	UpdatedAt       time.Time   `json:"updated_at"`
}

func (Agent) TableName() string {
	return "agents"
}

// Referral represents a student referred by an agent
type Referral struct {
	ID             uuid.UUID      `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	AgentID        uuid.UUID      `gorm:"type:uuid;not null;index" json:"agent_id"`
	Agent          *Agent         `gorm:"foreignKey:AgentID" json:"agent,omitempty"`
	LeadID         *uuid.UUID     `gorm:"type:uuid" json:"lead_id,omitempty"`
	Lead           *Lead          `gorm:"foreignKey:LeadID" json:"lead,omitempty"`
	SchoolID       uuid.UUID      `gorm:"type:uuid;not null" json:"school_id"`
	School         *School        `gorm:"foreignKey:SchoolID" json:"school,omitempty"`
	
	// Referral details
	StudentFirstName string         `gorm:"size:100;not null" json:"student_first_name"`
	StudentLastName  string         `gorm:"size:100;not null" json:"student_last_name"`
	StudentEmail     string         `gorm:"size:255" json:"student_email"`
	StudentPhone     string         `gorm:"size:50" json:"student_phone"`
	GradeApplying    string         `gorm:"size:50" json:"grade_applying"`
	AcademicYear     string         `gorm:"size:20" json:"academic_year"`
	ParentName       string         `gorm:"size:100" json:"parent_name"`
	ParentEmail      string         `gorm:"size:255" json:"parent_email"`
	ParentPhone      string         `gorm:"size:50" json:"parent_phone"`
	Notes            string         `gorm:"type:text" json:"notes"`
	
	// Status and commission
	Status           ReferralStatus `gorm:"type:varchar(20);default:'submitted'" json:"status"`
	CommissionAmount float64        `gorm:"type:decimal(10,2);default:0" json:"commission_amount"`
	CommissionRate   float64        `gorm:"type:decimal(5,2)" json:"commission_rate"`
	PaidAt           *time.Time     `json:"paid_at,omitempty"`
	PayoutID         *uuid.UUID     `gorm:"type:uuid" json:"payout_id,omitempty"`
	
	// Referral tracking
	ReferralCode     string         `gorm:"size:20" json:"referral_code"`
	SourceIP         string         `gorm:"size:45" json:"source_ip,omitempty"`
	SourceUserAgent  string         `gorm:"type:text" json:"source_user_agent,omitempty"`
	ConvertedAt      *time.Time     `json:"converted_at,omitempty"`
	
	CreatedAt        time.Time      `json:"created_at"`
	UpdatedAt        time.Time      `json:"updated_at"`
}

func (Referral) TableName() string {
	return "referrals"
}

// CommissionEntry represents a commission transaction
type CommissionEntry struct {
	ID          uuid.UUID  `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	AgentID     uuid.UUID  `gorm:"type:uuid;not null;index" json:"agent_id"`
	Agent       *Agent     `gorm:"foreignKey:AgentID" json:"agent,omitempty"`
	ReferralID  *uuid.UUID `gorm:"type:uuid" json:"referral_id,omitempty"`
	Referral    *Referral  `gorm:"foreignKey:ReferralID" json:"referral,omitempty"`
	
	// Transaction details
	Type        string     `gorm:"size:20;not null" json:"type"` // earned, paid, adjusted
	Amount      float64    `gorm:"type:decimal(10,2);not null" json:"amount"`
	Currency    string     `gorm:"size:3;default:'USD'" json:"currency"`
	Description string     `gorm:"type:text" json:"description"`
	
	// For payouts
	PayoutID    *uuid.UUID `gorm:"type:uuid" json:"payout_id,omitempty"`
	
	CreatedAt   time.Time  `json:"created_at"`
}

func (CommissionEntry) TableName() string {
	return "commission_entries"
}

// AgentPayout represents a payout to an agent
type AgentPayout struct {
	ID          uuid.UUID  `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	AgentID     uuid.UUID  `gorm:"type:uuid;not null;index" json:"agent_id"`
	Agent       *Agent     `gorm:"foreignKey:AgentID" json:"agent,omitempty"`
	
	// Payout details
	Amount      float64    `gorm:"type:decimal(10,2);not null" json:"amount"`
	Currency    string     `gorm:"size:3;default:'USD'" json:"currency"`
	Status      string     `gorm:"size:20;default:'pending'" json:"status"` // pending, processing, completed, failed
	
	// Payment method
	Method      string     `gorm:"size:50" json:"method"` // bank_transfer, paypal, check
	BankDetails JSONB      `gorm:"type:jsonb" json:"bank_details,omitempty"`
	
	// Transaction references
	TransactionID      *string    `gorm:"size:255" json:"transaction_id,omitempty"`
	ProviderReference  *string    `gorm:"size:255" json:"provider_reference,omitempty"`
	
	// Timestamps
	RequestedAt        time.Time  `json:"requested_at"`
	ProcessedAt        *time.Time `json:"processed_at,omitempty"`
	ProcessedByID      *uuid.UUID `gorm:"type:uuid" json:"processed_by_id,omitempty"`
	
	// Notes
	Notes              string     `gorm:"type:text" json:"notes"`
	FailureReason      *string    `gorm:"type:text" json:"failure_reason,omitempty"`
	
	CreatedAt          time.Time  `json:"created_at"`
	UpdatedAt          time.Time  `json:"updated_at"`
}

func (AgentPayout) TableName() string {
	return "agent_payouts"
}

// AgentSession stores active sessions for agent portal
type AgentSession struct {
	ID        uuid.UUID `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	Token     string    `gorm:"size:64;uniqueIndex;not null" json:"-"`
	AgentID   uuid.UUID `gorm:"type:uuid;not null;index" json:"agent_id"`
	ExpiresAt time.Time `gorm:"not null" json:"expires_at"`
	CreatedAt time.Time `json:"created_at"`
}

func (AgentSession) TableName() string {
	return "agent_sessions"
}

// AgentMessage represents communication between agent and school
type AgentMessage struct {
	ID          uuid.UUID  `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	AgentID     uuid.UUID  `gorm:"type:uuid;not null;index" json:"agent_id"`
	Agent       *Agent     `gorm:"foreignKey:AgentID" json:"agent,omitempty"`
	
	// Message details
	Subject     string     `gorm:"size:255;not null" json:"subject"`
	Content     string     `gorm:"type:text;not null" json:"content"`
	IsFromAgent bool       `gorm:"default:true" json:"is_from_agent"` // true if from agent, false if from school
	
	// Status
	IsRead      bool       `gorm:"default:false" json:"is_read"`
	ReadAt      *time.Time `json:"read_at,omitempty"`
	
	// Reply threading
	ParentID    *uuid.UUID `gorm:"type:uuid" json:"parent_id,omitempty"`
	
	// Attachments
	Attachments JSONB      `gorm:"type:jsonb;default:'[]'" json:"attachments"`
	
	CreatedAt   time.Time  `json:"created_at"`
}

func (AgentMessage) TableName() string {
	return "agent_messages"
}

// MarketingMaterial represents downloadable resources for agents
type MarketingMaterial struct {
	ID          uuid.UUID  `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	TenantID    uuid.UUID  `gorm:"type:uuid;not null" json:"tenant_id"`
	SchoolID    *uuid.UUID `gorm:"type:uuid" json:"school_id,omitempty"`
	
	// File details
	Title       string     `gorm:"size:255;not null" json:"title"`
	Description string     `gorm:"type:text" json:"description"`
	FileURL     string     `gorm:"type:text;not null" json:"file_url"`
	FileType    string     `gorm:"size:50" json:"file_type"` // pdf, image, video
	FileSize    int        `gorm:"type:integer" json:"file_size"`
	
	// Category
	Category    string     `gorm:"size:50;default:'general'" json:"category"` // brochure, poster, video, digital_ad
	
	// Tracking
	DownloadCount int      `gorm:"type:integer;default:0" json:"download_count"`
	IsActive      bool     `gorm:"default:true" json:"is_active"`
	
	CreatedAt     time.Time `json:"created_at"`
	UpdatedAt     time.Time `json:"updated_at"`
}

func (MarketingMaterial) TableName() string {
	return "marketing_materials"
}
