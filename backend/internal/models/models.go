package models

import (
	"database/sql/driver"
	"encoding/json"
	"errors"
	"time"

	"github.com/google/uuid"
)

// JSONB type for PostgreSQL JSONB columns
type JSONB map[string]interface{}

func (j JSONB) Value() (driver.Value, error) {
	if j == nil {
		return nil, nil
	}
	return json.Marshal(j)
}

func (j *JSONB) Scan(value interface{}) error {
	if value == nil {
		*j = nil
		return nil
	}
	bytes, ok := value.([]byte)
	if !ok {
		return errors.New("type assertion to []byte failed")
	}
	return json.Unmarshal(bytes, j)
}

// JSONBArray type for PostgreSQL JSONB columns that store arrays
type JSONBArray []map[string]interface{}

func (j JSONBArray) Value() (driver.Value, error) {
	if j == nil {
		return nil, nil
	}
	return json.Marshal(j)
}

func (j *JSONBArray) Scan(value interface{}) error {
	if value == nil {
		*j = nil
		return nil
	}
	bytes, ok := value.([]byte)
	if !ok {
		return errors.New("type assertion to []byte failed")
	}
	return json.Unmarshal(bytes, j)
}

// UserRole enum
type UserRole string

const (
	RoleBusinessOwner  UserRole = "business_owner"
	RoleCampusHead     UserRole = "campus_head"
	RoleInstituteOwner UserRole = "institute_owner"
	RoleAdmin          UserRole = "admin"
	RoleTeacher        UserRole = "teacher"
	RoleParent         UserRole = "parent"
	RoleStudent        UserRole = "student"
	RoleNurse          UserRole = "nurse"
	RoleDoctor         UserRole = "doctor"
	RoleCafeteriaStaff UserRole = "cafeteria_staff"
)

// SubscriptionTier enum
type SubscriptionTier string

const (
	TierFree         SubscriptionTier = "free"
	TierStarter      SubscriptionTier = "starter"
	TierProfessional SubscriptionTier = "professional"
	TierEnterprise   SubscriptionTier = "enterprise"
)

// ApprovalStatus enum
type ApprovalStatus string

const (
	StatusPending  ApprovalStatus = "pending"
	StatusApproved ApprovalStatus = "approved"
	StatusDenied   ApprovalStatus = "denied"
)

// NotificationChannel enum
type NotificationChannel string

const (
	ChannelWhatsApp NotificationChannel = "whatsapp"
	ChannelSMS      NotificationChannel = "sms"
	ChannelEmail    NotificationChannel = "email"
	ChannelPush     NotificationChannel = "push"
)

// BaseModel with soft delete support
type BaseModel struct {
	ID        uuid.UUID  `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	CreatedAt time.Time  `json:"created_at"`
	UpdatedAt time.Time  `json:"updated_at"`
	DeletedAt *time.Time `gorm:"index" json:"deleted_at,omitempty"`
	DeletedBy *uuid.UUID `gorm:"type:uuid" json:"deleted_by,omitempty"`
}

// School represents an educational institution
type School struct {
	BaseModel
	TenantID       uuid.UUID `gorm:"type:uuid;not null" json:"tenant_id"`
	Name           string    `gorm:"size:255;not null" json:"name"`
	Slug           string    `gorm:"size:100;uniqueIndex" json:"slug"` // URL-friendly identifier for widgets
	Address        *string   `gorm:"type:text" json:"address,omitempty"`
	City           *string   `gorm:"size:100" json:"city,omitempty"`
	State          *string   `gorm:"size:100" json:"state,omitempty"`
	Country        *string   `gorm:"size:100" json:"country,omitempty"`
	PostalCode     *string   `gorm:"size:20" json:"postal_code,omitempty"`
	Phone          *string   `gorm:"size:50" json:"phone,omitempty"`
	Email          *string   `gorm:"size:255" json:"email,omitempty"`
	Classification *string   `gorm:"size:50" json:"classification,omitempty"`
	MediumOfStudy  *string   `gorm:"size:50" json:"medium_of_study,omitempty"`
	LogoURL        *string   `gorm:"type:text" json:"logo_url,omitempty"`
	IsActive       bool      `gorm:"default:true" json:"is_active"`
}

// Campus represents a campus within a school
type Campus struct {
	BaseModel
	SchoolID    uuid.UUID `gorm:"type:uuid;not null" json:"school_id"`
	Name        string    `gorm:"size:255;not null" json:"name"`
	Address     *string   `gorm:"type:text" json:"address,omitempty"`
	GeocodeLat  *float64  `gorm:"type:decimal(10,8)" json:"geocode_lat,omitempty"`
	GeocodeLong *float64  `gorm:"type:decimal(11,8)" json:"geocode_long,omitempty"`
	IsMain      bool      `gorm:"default:false" json:"is_main"`
	IsActive    bool      `gorm:"default:true" json:"is_active"`
}

// User represents any user in the system
type User struct {
	BaseModel
	TenantID            uuid.UUID  `gorm:"type:uuid;not null" json:"tenant_id"`
	SchoolID            *uuid.UUID `gorm:"type:uuid" json:"school_id,omitempty"`
	Email               string     `gorm:"size:255;not null" json:"email"`
	PasswordHash        string     `gorm:"size:255;not null" json:"-"`
	Role                UserRole   `gorm:"type:user_role;not null" json:"role"`
	DelegatedFromUserID *uuid.UUID `gorm:"type:uuid" json:"delegated_from_user_id,omitempty"`
	FirstName           string     `gorm:"size:100;not null" json:"first_name"`
	MiddleName          *string    `gorm:"size:100" json:"middle_name,omitempty"`
	LastName            string     `gorm:"size:100;not null" json:"last_name"`
	Phone               *string    `gorm:"size:50" json:"phone,omitempty"`
	AvatarURL           *string    `gorm:"type:text" json:"avatar_url,omitempty"`
	MFAEnabled          bool       `gorm:"default:false" json:"mfa_enabled"`
	MFASecret           *string    `gorm:"size:255" json:"-"`
	LastLoginAt         *time.Time `json:"last_login_at,omitempty"`
	IsActive            bool       `gorm:"default:true" json:"is_active"`
}

// Class represents a class section
type Class struct {
	BaseModel
	SchoolID     uuid.UUID `gorm:"type:uuid;not null" json:"school_id"`
	Name         string    `gorm:"size:100;not null" json:"name"`
	GradeLevel   *string   `gorm:"size:50" json:"grade_level,omitempty"`
	Section      *string   `gorm:"size:50" json:"section,omitempty"`
	AcademicYear *string   `gorm:"size:20" json:"academic_year,omitempty"`
	IsActive     bool      `gorm:"default:true" json:"is_active"`
}

// ClassEnrollment maps users to classes
type ClassEnrollment struct {
	ID         uuid.UUID `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	ClassID    uuid.UUID `gorm:"type:uuid;not null" json:"class_id"`
	UserID     uuid.UUID `gorm:"type:uuid;not null" json:"user_id"`
	Role       string    `gorm:"size:20;not null" json:"role"` // teacher or student
	EnrolledAt time.Time `gorm:"default:NOW()" json:"enrolled_at"`
	IsActive   bool      `gorm:"default:true" json:"is_active"`
}

// AdminPermission tracks delegated permissions for admins
type AdminPermission struct {
	ID              uuid.UUID  `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	AdminUserID     uuid.UUID  `gorm:"type:uuid;not null" json:"admin_user_id"`
	GrantedByUserID uuid.UUID  `gorm:"type:uuid;not null" json:"granted_by_user_id"`
	PermissionKey   string     `gorm:"size:100;not null" json:"permission_key"`
	IsEnabled       bool       `gorm:"default:true" json:"is_enabled"`
	GrantedAt       time.Time  `gorm:"default:NOW()" json:"granted_at"`
	RevokedAt       *time.Time `json:"revoked_at,omitempty"`
}

// DeviceToken represents NFC/biometric hardware tokens
type DeviceToken struct {
	ID         uuid.UUID  `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	SchoolID   uuid.UUID  `gorm:"type:uuid;not null" json:"school_id"`
	DeviceName string     `gorm:"size:100;not null" json:"device_name"`
	DeviceType string     `gorm:"size:50;not null" json:"device_type"` // nfc_reader, biometric, tablet_kiosk
	TokenHash  string     `gorm:"size:255;not null;unique" json:"-"`
	PublicKey  string     `gorm:"type:text" json:"-"`
	IsActive   bool       `gorm:"default:true" json:"is_active"`
	LastSeenAt *time.Time `json:"last_seen_at,omitempty"`
	CreatedAt  time.Time  `json:"created_at"`
	UpdatedAt  time.Time  `json:"updated_at"`
}

// LectureVideo represents uploaded lecture videos
type LectureVideo struct {
	BaseModel
	ClassID         uuid.UUID  `gorm:"type:uuid;not null" json:"class_id"`
	TeacherID       uuid.UUID  `gorm:"type:uuid;not null" json:"teacher_id"`
	Title           string     `gorm:"size:255;not null" json:"title"`
	Description     *string    `gorm:"type:text" json:"description,omitempty"`
	VideoURL        string     `gorm:"type:text;not null" json:"video_url"`
	ThumbnailURL    *string    `gorm:"type:text" json:"thumbnail_url,omitempty"`
	DurationSeconds *int       `gorm:"type:integer" json:"duration_seconds,omitempty"`
	IsPublished     bool       `gorm:"default:false" json:"is_published"`
	PublishedAt     *time.Time `json:"published_at,omitempty"`
	ViewCount       int        `gorm:"type:integer;default:0" json:"view_count"`
}

// Assignment represents class assignments
type Assignment struct {
	BaseModel
	ClassID             uuid.UUID `gorm:"type:uuid;not null" json:"class_id"`
	TeacherID           uuid.UUID `gorm:"type:uuid;not null" json:"teacher_id"`
	Title               string    `gorm:"size:255;not null" json:"title"`
	Description         *string   `gorm:"type:text" json:"description,omitempty"`
	Instructions        *string   `gorm:"type:text" json:"instructions,omitempty"`
	DueDate             time.Time `gorm:"not null" json:"due_date"`
	MaxScore            *float64  `gorm:"type:decimal(5,2)" json:"max_score,omitempty"`
	AssignmentType      string    `gorm:"size:50;default:'homework'" json:"assignment_type"`
	Attachments         JSONB     `gorm:"type:jsonb;default:'[]'" json:"attachments"`
	IsPublished         bool      `gorm:"default:false" json:"is_published"`
	AllowLateSubmission bool      `gorm:"default:true" json:"allow_late_submission"`
}

// AssignmentSubmission represents student submissions
type AssignmentSubmission struct {
	ID             uuid.UUID  `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	AssignmentID   uuid.UUID  `gorm:"type:uuid;not null" json:"assignment_id"`
	StudentID      uuid.UUID  `gorm:"type:uuid;not null" json:"student_id"`
	SubmissionType string     `gorm:"size:50;not null" json:"submission_type"` // text, file, url, marked_done
	TextContent    *string    `gorm:"type:text" json:"text_content,omitempty"`
	FileURL        *string    `gorm:"type:text" json:"file_url,omitempty"`
	FileName       *string    `gorm:"size:255" json:"file_name,omitempty"`
	URLLink        *string    `gorm:"type:text" json:"url_link,omitempty"`
	SubmittedAt    time.Time  `gorm:"default:NOW()" json:"submitted_at"`
	IsLate         bool       `gorm:"default:false" json:"is_late"`
	Score          *float64   `gorm:"type:decimal(5,2)" json:"score,omitempty"`
	Feedback       *string    `gorm:"type:text" json:"feedback,omitempty"`
	GradedBy       *uuid.UUID `gorm:"type:uuid" json:"graded_by,omitempty"`
	GradedAt       *time.Time `json:"graded_at,omitempty"`
	Status         string     `gorm:"size:50;default:'submitted'" json:"status"` // draft, submitted, graded, returned
	CreatedAt      time.Time  `json:"created_at"`
	UpdatedAt      time.Time  `json:"updated_at"`
}

// AttendanceStatus enum
type AttendanceStatus string

const (
	AttendancePresent AttendanceStatus = "present"
	AttendanceAbsent  AttendanceStatus = "absent"
	AttendanceLate    AttendanceStatus = "late"
	AttendanceExcused AttendanceStatus = "excused"
	AttendanceMedical AttendanceStatus = "medical"
)

// AttendanceRecord with hardware verification
type AttendanceRecord struct {
	ID                uuid.UUID        `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	SchoolID          uuid.UUID        `gorm:"type:uuid;not null;index" json:"school_id"`
	ClassID           uuid.UUID        `gorm:"type:uuid;not null;index" json:"class_id"`
	StudentID         uuid.UUID        `gorm:"type:uuid;not null;index" json:"student_id"`
	SessionID         *uuid.UUID       `gorm:"type:uuid;index" json:"session_id,omitempty"`
	RecordedBy        uuid.UUID        `gorm:"type:uuid;not null" json:"recorded_by"`
	DeviceTokenID     *uuid.UUID       `gorm:"type:uuid" json:"device_token_id,omitempty"`
	AttendanceDate    time.Time        `gorm:"type:date;not null;index" json:"attendance_date"`
	Status            AttendanceStatus `gorm:"type:varchar(20);not null" json:"status"`
	AttendanceCodeID  *uuid.UUID       `gorm:"type:uuid" json:"attendance_code_id,omitempty"`
	CheckInTime       *time.Time       `gorm:"type:timetz" json:"check_in_time,omitempty"`
	CheckOutTime      *time.Time       `gorm:"type:timetz" json:"check_out_time,omitempty"`
	CheckInLocation   *string          `gorm:"type:text" json:"check_in_location,omitempty"` // GPS coordinates
	CheckOutLocation  *string          `gorm:"type:text" json:"check_out_location,omitempty"`
	Notes             *string          `gorm:"type:text" json:"notes,omitempty"`
	ParentNotified    bool             `gorm:"default:false" json:"parent_notified"`
	NotifiedAt        *time.Time       `json:"notified_at,omitempty"`
	ExcuseReason      *string          `gorm:"type:text" json:"excuse_reason,omitempty"`
	ExcuseDocumentURL *string          `gorm:"type:text" json:"excuse_document_url,omitempty"`
	ApprovedBy        *uuid.UUID       `gorm:"type:uuid" json:"approved_by,omitempty"`
	ApprovedAt        *time.Time       `json:"approved_at,omitempty"`
	HardwareVerified  bool             `gorm:"default:false" json:"hardware_verified"`
	HardwareSignature *string          `gorm:"type:text" json:"-"`
	VerificationType  *string          `gorm:"size:50" json:"verification_type,omitempty"` // manual, nfc, biometric, qr
	RecordedAt        time.Time        `gorm:"default:NOW()" json:"recorded_at"`
	CreatedAt         time.Time        `json:"created_at"`
	UpdatedAt         time.Time        `json:"updated_at"`
}

// LoginSession tracks user login sessions
type LoginSession struct {
	ID                uuid.UUID `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	UserID            uuid.UUID `gorm:"type:uuid;not null" json:"user_id"`
	TenantID          uuid.UUID `gorm:"type:uuid;not null" json:"tenant_id"`
	SessionTokenHash  string    `gorm:"size:255;not null" json:"-"`
	IPAddress         *string   `gorm:"type:inet" json:"ip_address,omitempty"`
	UserAgent         *string   `gorm:"type:text" json:"user_agent,omitempty"`
	DeviceFingerprint *string   `gorm:"size:255" json:"device_fingerprint,omitempty"`
	CreatedAt         time.Time `gorm:"default:NOW()" json:"created_at"`
	ExpiresAt         time.Time `gorm:"not null" json:"expires_at"`
	LastActivityAt    time.Time `gorm:"default:NOW()" json:"last_activity_at"`
	IsActive          bool      `gorm:"default:true" json:"is_active"`
}

// ParentChildLink relates parents to children
type ParentChildLink struct {
	ID           uuid.UUID `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	ParentID     uuid.UUID `gorm:"type:uuid;not null" json:"parent_id"`
	ChildID      uuid.UUID `gorm:"type:uuid;not null" json:"child_id"`
	Relationship string    `gorm:"size:50;default:'parent'" json:"relationship"`
	IsPrimary    bool      `gorm:"default:false" json:"is_primary"`
	CreatedAt    time.Time `gorm:"default:NOW()" json:"created_at"`
}

// Permission defines RBAC permissions
type Permission struct {
	ID         uuid.UUID `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	Role       UserRole  `gorm:"type:varchar(20);not null;index" json:"role"`
	Resource   string    `gorm:"size:100;not null" json:"resource"`
	Action     string    `gorm:"size:50;not null" json:"action"`
	IsAllowed  bool      `gorm:"not null;default:true" json:"is_allowed"`
	Conditions JSONB     `gorm:"type:jsonb;default:'{}'" json:"conditions"`
	CreatedAt  time.Time `json:"created_at"`
}

// ApprovalWorkflow tracks approval requests
type ApprovalWorkflow struct {
	ID       uuid.UUID      `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	TenantID uuid.UUID      `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID uuid.UUID      `gorm:"type:uuid;not null;index" json:"school_id"`
	Type     string         `gorm:"size:50;not null" json:"type"` // soft_delete_user, grade_override, financial_waiver
	Status   ApprovalStatus `gorm:"type:varchar(20);not null;default:'pending';index" json:"status"`

	// Requestor
	RequestorUserID uuid.UUID `gorm:"type:uuid;not null;index" json:"requestor_user_id"`
	RequestorRole   string    `gorm:"size:50;not null" json:"requestor_role"`

	// Approver
	ApproverUserID *uuid.UUID `gorm:"type:uuid" json:"approver_user_id,omitempty"`
	ApproverRole   *string    `gorm:"size:50" json:"approver_role,omitempty"`

	// Target Entity
	EntityType     string    `gorm:"size:50;not null" json:"entity_type"`
	EntityID       uuid.UUID `gorm:"type:uuid;not null" json:"entity_id"`
	EntitySnapshot JSONB     `gorm:"type:jsonb" json:"entity_snapshot,omitempty"`
	Action         string    `gorm:"size:50" json:"action"` // create, update, delete

	// Details
	RequestReason string    `gorm:"type:text;not null" json:"request_reason"`
	RequestedAt   time.Time `gorm:"default:NOW()" json:"requested_at"`

	// Resolution
	ResolutionNotes *string    `gorm:"type:text" json:"resolution_notes,omitempty"`
	DecidedAt       *time.Time `json:"decided_at,omitempty"`

	// Escalation & Expiry
	EscalationLevel int       `gorm:"type:integer;default:0" json:"escalation_level"`
	ExpiresAt       time.Time `gorm:"not null" json:"expires_at"`
	NotifSent       bool      `gorm:"default:false" json:"notif_sent"`

	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

// NotificationConfig stores per-school notification settings
type NotificationConfig struct {
	ID                 uuid.UUID           `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	SchoolID           uuid.UUID           `gorm:"type:uuid;not null" json:"school_id"`
	Channel            NotificationChannel `gorm:"type:varchar(20);not null" json:"channel"`
	Provider           *string             `gorm:"size:50" json:"provider,omitempty"`
	APIKeyEncrypted    *string             `gorm:"type:text" json:"-"`
	APISecretEncrypted *string             `gorm:"type:text" json:"-"`
	SenderID           *string             `gorm:"size:50" json:"sender_id,omitempty"`
	IsEnabled          bool                `gorm:"default:true" json:"is_enabled"`
	Priority           int                 `gorm:"type:integer;default:1" json:"priority"`
	MonthlyQuota       int                 `gorm:"type:integer;default:1000" json:"monthly_quota"`
	QuotaUsed          int                 `gorm:"type:integer;default:0" json:"quota_used"`
	EnabledEvents      JSONB               `gorm:"type:jsonb;default:'[\"attendance\",\"grades\",\"fees\",\"announcements\"]'" json:"enabled_events"`
	WhatsAppTemplates  JSONB               `gorm:"type:jsonb;default:'[]'" json:"whatsapp_templates"`
	CreatedAt          time.Time           `json:"created_at"`
	UpdatedAt          time.Time           `json:"updated_at"`
}

// AuditLog tracks all system operations
type AuditLog struct {
	ID         uuid.UUID  `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	TenantID   uuid.UUID  `gorm:"type:uuid;not null" json:"tenant_id"`
	UserID     *uuid.UUID `gorm:"type:uuid" json:"user_id,omitempty"`
	Action     string     `gorm:"size:50;not null" json:"action"`
	Resource   string     `gorm:"size:100;not null" json:"resource"`
	ResourceID *uuid.UUID `gorm:"type:uuid" json:"resource_id,omitempty"`
	OldValues  JSONB      `gorm:"type:jsonb" json:"old_values,omitempty"`
	NewValues  JSONB      `gorm:"type:jsonb" json:"new_values,omitempty"`
	IPAddress  string     `gorm:"type:inet" json:"ip_address,omitempty"`
	UserAgent  string     `gorm:"type:text" json:"user_agent,omitempty"`
	CreatedAt  time.Time  `json:"created_at"`
}
