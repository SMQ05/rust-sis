package models

import (
	"time"

	"github.com/google/uuid"
	"github.com/lib/pq"
)

// ============================================
// ENUMERATION TYPES
// ============================================

// LibraryItemType represents the type of library item
type LibraryItemType string

const (
	ItemTypeBook          LibraryItemType = "book"
	ItemTypeEBook         LibraryItemType = "ebook"
	ItemTypeAudiobook     LibraryItemType = "audiobook"
	ItemTypeJournal       LibraryItemType = "journal"
	ItemTypeMagazine      LibraryItemType = "magazine"
	ItemTypeDVD           LibraryItemType = "dvd"
	ItemTypeEquipment     LibraryItemType = "equipment"
	ItemTypeDigitalResource LibraryItemType = "digital_resource"
)

// LoanStatus represents the status of a loan
type LoanStatus string

const (
	LoanStatusActive      LoanStatus = "active"
	LoanStatusReturned    LoanStatus = "returned"
	LoanStatusOverdue     LoanStatus = "overdue"
	LoanStatusLost        LoanStatus = "lost"
	LoanStatusDamaged     LoanStatus = "damaged"
	LoanStatusRenewed     LoanStatus = "renewed"
)

// HoldStatus represents the status of a hold request
type HoldStatus string

const (
	HoldStatusPending     HoldStatus = "pending"
	HoldStatusAvailable   HoldStatus = "available"
	HoldStatusFulfilled   HoldStatus = "fulfilled"
	HoldStatusCancelled   HoldStatus = "cancelled"
	HoldStatusExpired     HoldStatus = "expired"
)

// FineStatus represents the status of a fine
type FineStatus string

const (
	FineStatusUnpaid      FineStatus = "unpaid"
	FineStatusPartial     FineStatus = "partial"
	FineStatusPaid        FineStatus = "paid"
	FineStatusWaived      FineStatus = "waived"
	FineStatusDisputed    FineStatus = "disputed"
)

// PatronType represents the type of library patron
type PatronType string

const (
	PatronTypeStudent     PatronType = "student"
	PatronTypeTeacher     PatronType = "teacher"
	PatronTypeStaff       PatronType = "staff"
	PatronTypeParent      PatronType = "parent"
	PatronTypeCommunity   PatronType = "community"
)

// ============================================
// LIBRARY ITEMS
// ============================================

// LibraryItem represents a catalog item (book, media, equipment, etc.)
type LibraryItem struct {
	BaseModel
	TenantID uuid.UUID `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID uuid.UUID `gorm:"type:uuid;not null;index" json:"school_id"`

	// Item Identification
	ISBN          *string `gorm:"size:20;index" json:"isbn,omitempty"`
	ISSN          *string `gorm:"size:20" json:"issn,omitempty"`
	Barcode       *string `gorm:"size:50;index" json:"barcode,omitempty"`
	CallNumber    string  `gorm:"size:100;not null;index" json:"call_number"`
	ItemType      LibraryItemType `gorm:"type:varchar(30);not null" json:"item_type"`

	// Bibliographic Information
	Title         string         `gorm:"size:500;not null;index" json:"title"`
	Subtitle      *string        `gorm:"size:500" json:"subtitle,omitempty"`
	Authors       pq.StringArray `gorm:"type:text[]" json:"authors"`
	Editors       pq.StringArray `gorm:"type:text[]" json:"editors,omitempty"`
	Illustrators  pq.StringArray `gorm:"type:text[]" json:"illustrators,omitempty"`
	Publisher     *string        `gorm:"size:255" json:"publisher,omitempty"`
	PublicationYear *int         `gorm:"type:integer" json:"publication_year,omitempty"`
	Edition       *string        `gorm:"size:100" json:"edition,omitempty"`
	Volume        *string        `gorm:"size:50" json:"volume,omitempty"`
	Series        *string        `gorm:"size:255" json:"series,omitempty"`

	// Physical Description
	Description   *string `gorm:"type:text" json:"description,omitempty"`
	Pages         *int    `gorm:"type:integer" json:"pages,omitempty"`
	Language      string  `gorm:"size:50;default:'en'" json:"language"`
	Dimensions    *string `gorm:"size:100" json:"dimensions,omitempty"`

	// Classification
	Subjects      pq.StringArray `gorm:"type:text[]" json:"subjects"`
	Genres        pq.StringArray `gorm:"type:text[]" json:"genres,omitempty"`
	Keywords      pq.StringArray `gorm:"type:text[]" json:"keywords,omitempty"`
	DeweyDecimal  *string        `gorm:"size:20" json:"dewey_decimal,omitempty"`
	LexileScore   *string        `gorm:"size:20" json:"lexile_score,omitempty"`
	ReadingLevel  *string        `gorm:"size:20" json:"reading_level,omitempty"`
	GradeLevel    *string        `gorm:"size:50" json:"grade_level,omitempty"`

	// Media/Digital Specific
	CoverImageURL    *string `gorm:"type:text" json:"cover_image_url,omitempty"`
	DigitalURL       *string `gorm:"type:text" json:"digital_url,omitempty"`
	DigitalFileSize  *string `gorm:"size:50" json:"digital_file_size,omitempty"`
	DigitalFormat    *string `gorm:"size:50" json:"digital_format,omitempty"`
	LicenseExpiryDate *time.Time `gorm:"type:date" json:"license_expiry_date,omitempty"`
	ConcurrentUsers  *int    `gorm:"type:integer" json:"concurrent_users,omitempty"`

	// Acquisition
	PurchasePrice    *float64   `gorm:"type:decimal(10,2)" json:"purchase_price,omitempty"`
	PurchaseDate     *time.Time `gorm:"type:date" json:"purchase_date,omitempty"`
	Vendor           *string    `gorm:"size:255" json:"vendor,omitempty"`
	InvoiceNumber    *string    `gorm:"size:100" json:"invoice_number,omitempty"`
	DonationInfo     *string    `gorm:"type:text" json:"donation_info,omitempty"`
	ConditionNotes   *string    `gorm:"type:text" json:"condition_notes,omitempty"`

	// Status
	IsActive         bool `gorm:"default:true" json:"is_active"`
	IsReferenceOnly  bool `gorm:"default:false" json:"is_reference_only"`
	IsRestricted     bool `gorm:"default:false" json:"is_restricted"`
	RestrictionReason *string `gorm:"type:text" json:"restriction_reason,omitempty"`

	// Statistics
	TotalCopies      int `gorm:"type:integer;default:0" json:"total_copies"`
	AvailableCopies  int `gorm:"type:integer;default:0" json:"available_copies"`
	TimesCirculated  int `gorm:"type:integer;default:0" json:"times_circulated"`
	LastCirculatedAt *time.Time `json:"last_circulated_at,omitempty"`

	// Relationships
	Copies    []BookCopy    `gorm:"foreignKey:LibraryItemID" json:"copies,omitempty"`
	Holds     []Hold        `gorm:"foreignKey:LibraryItemID" json:"holds,omitempty"`
}

func (LibraryItem) TableName() string {
	return "library_items"
}

// BookCopy represents an individual physical or digital copy
type BookCopy struct {
	BaseModel
	TenantID       uuid.UUID `gorm:"type:uuid;not null;index" json:"tenant_id"`
	LibraryItemID  uuid.UUID `gorm:"type:uuid;not null;index" json:"library_item_id"`
	LibraryItem    *LibraryItem `gorm:"foreignKey:LibraryItemID" json:"library_item,omitempty"`

	// Copy Identification
	CopyNumber     int     `gorm:"type:integer;not null" json:"copy_number"`
	Barcode        string  `gorm:"size:50;uniqueIndex;not null" json:"barcode"`
	RFIDTag        *string `gorm:"size:100;index" json:"rfid_tag,omitempty"`

	// Location
	LocationCode   string  `gorm:"size:50;not null" json:"location_code"`
	ShelfLocation  string  `gorm:"size:100" json:"shelf_location"`
	CurrentLocation string `gorm:"size:100;default:'shelves'" json:"current_location"`

	// Status
	Status         string  `gorm:"size:20;default:'available'" json:"status"` // available, checked_out, in_repair, lost, withdrawn
	Condition      string  `gorm:"size:20;default:'good'" json:"condition"`   // new, good, fair, poor, damaged
	IsCirculating  bool    `gorm:"default:true" json:"is_circulating"`
	IsReserved     bool    `gorm:"default:false" json:"is_reserved"`

	// Acquisition
	PurchasePrice  *float64   `gorm:"type:decimal(10,2)" json:"purchase_price,omitempty"`
	PurchaseDate   *time.Time `gorm:"type:date" json:"purchase_date,omitempty"`
	ReplacementCost float64   `gorm:"type:decimal(10,2);default:0" json:"replacement_cost"`

	// Circulation
	TimesCirculated int        `gorm:"type:integer;default:0" json:"times_circulated"`
	LastCheckedOut  *time.Time `json:"last_checked_out,omitempty"`
	LastCheckedIn   *time.Time `json:"last_checked_in,omitempty"`

	// Current Loan (if checked out)
	CurrentLoanID   *uuid.UUID `gorm:"type:uuid" json:"current_loan_id,omitempty"`

	// Notes
	Notes           *string    `gorm:"type:text" json:"notes,omitempty"`

	// Withdrawal
	WithdrawnAt     *time.Time `json:"withdrawn_at,omitempty"`
	WithdrawnReason *string    `gorm:"type:text" json:"withdrawn_reason,omitempty"`
}

func (BookCopy) TableName() string {
	return "book_copies"
}

// ============================================
// LOANS
// ============================================

// Loan represents a checkout transaction
type Loan struct {
	BaseModel
	TenantID      uuid.UUID `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID      uuid.UUID `gorm:"type:uuid;not null;index" json:"school_id"`

	// Item Reference
	LibraryItemID uuid.UUID    `gorm:"type:uuid;not null;index" json:"library_item_id"`
	LibraryItem   *LibraryItem `gorm:"foreignKey:LibraryItemID" json:"library_item,omitempty"`
	BookCopyID    uuid.UUID    `gorm:"type:uuid;not null;index" json:"book_copy_id"`
	BookCopy      *BookCopy    `gorm:"foreignKey:BookCopyID" json:"book_copy,omitempty"`

	// Patron Reference
	PatronID      uuid.UUID    `gorm:"type:uuid;not null;index" json:"patron_id"`
	Patron        *LibraryPatron `gorm:"foreignKey:PatronID" json:"patron,omitempty"`

	// Checkout Details
	CheckedOutAt  time.Time    `gorm:"not null" json:"checked_out_at"`
	CheckedOutBy  uuid.UUID    `gorm:"type:uuid;not null" json:"checked_out_by"`
	CheckoutLocation string   `gorm:"size:100" json:"checkout_location"`

	// Due Date
	DueDate       time.Time    `gorm:"not null;index" json:"due_date"`
	LoanPeriodDays int         `gorm:"type:integer;not null" json:"loan_period_days"`

	// Return Details
	ReturnedAt    *time.Time   `json:"returned_at,omitempty"`
	ReturnedBy    *uuid.UUID   `gorm:"type:uuid" json:"returned_by,omitempty"`
	ReturnLocation *string     `gorm:"size:100" json:"return_location,omitempty"`

	// Status
	Status        LoanStatus `gorm:"type:varchar(20);default:'active';index" json:"status"`

	// Renewals
	RenewalCount  int        `gorm:"type:integer;default:0" json:"renewal_count"`
	MaxRenewals   int        `gorm:"type:integer;default:2" json:"max_renewals"`
	LastRenewedAt *time.Time `json:"last_renewed_at,omitempty"`

	// Overdue Tracking
	OverdueNoticeSentAt *time.Time `json:"overdue_notice_sent_at,omitempty"`
	OverdueNoticeCount  int        `gorm:"type:integer;default:0" json:"overdue_notice_count"`

	// Condition
	ConditionOut  string     `gorm:"size:20;default:'good'" json:"condition_out"`
	ConditionIn   *string    `gorm:"size:20" json:"condition_in,omitempty"`
	DamageNotes   *string    `gorm:"type:text" json:"damage_notes,omitempty"`

	// Related Fines
	Fines         []Fine     `gorm:"foreignKey:LoanID" json:"fines,omitempty"`

	// Notes
	Notes         *string    `gorm:"type:text" json:"notes,omitempty"`

	// Related Hold (if loan fulfilled a hold)
	FulfilledHoldID *uuid.UUID `gorm:"type:uuid" json:"fulfilled_hold_id,omitempty"`
}

func (Loan) TableName() string {
	return "loans"
}

// ============================================
// HOLDS
// ============================================

// Hold represents a reservation request
type Hold struct {
	BaseModel
	TenantID      uuid.UUID `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID      uuid.UUID `gorm:"type:uuid;not null;index" json:"school_id"`

	// Item Reference
	LibraryItemID uuid.UUID    `gorm:"type:uuid;not null;index" json:"library_item_id"`
	LibraryItem   *LibraryItem `gorm:"foreignKey:LibraryItemID" json:"library_item,omitempty"`

	// Patron Reference
	PatronID      uuid.UUID    `gorm:"type:uuid;not null;index" json:"patron_id"`
	Patron        *LibraryPatron `gorm:"foreignKey:PatronID" json:"patron,omitempty"`

	// Request Details
	RequestedAt   time.Time    `gorm:"default:NOW()" json:"requested_at"`
	ExpiresAt     time.Time    `gorm:"not null;index" json:"expires_at"`
	QueuePosition int          `gorm:"type:integer;not null" json:"queue_position"`

	// Status
	Status        HoldStatus `gorm:"type:varchar(20);default:'pending';index" json:"status"`

	// Fulfillment
	NotifiedAt    *time.Time `json:"notified_at,omitempty"`
	AvailableFrom *time.Time `json:"available_from,omitempty"`
	AvailableUntil *time.Time `json:"available_until,omitempty"`
	FulfilledAt   *time.Time `json:"fulfilled_at,omitempty"`
	FulfilledBy   *uuid.UUID `gorm:"type:uuid" json:"fulfilled_by,omitempty"`

	// Pickup Details
	PickupLocation string     `gorm:"size:100;not null" json:"pickup_location"`
	PickupByDate  *time.Time `gorm:"type:date" json:"pickup_by_date,omitempty"`

	// Cancellation
	CancelledAt   *time.Time `json:"cancelled_at,omitempty"`
	CancelledBy   *uuid.UUID `gorm:"type:uuid" json:"cancelled_by,omitempty"`
	CancelReason  *string    `gorm:"type:text" json:"cancel_reason,omitempty"`

	// Related Loan
	ResultingLoanID *uuid.UUID `gorm:"type:uuid" json:"resulting_loan_id,omitempty"`

	// Notes
	Notes         *string    `gorm:"type:text" json:"notes,omitempty"`
}

func (Hold) TableName() string {
	return "holds"
}

// ============================================
// FINES
// ============================================

// Fine represents overdue or damage fees
type Fine struct {
	BaseModel
	TenantID      uuid.UUID `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID      uuid.UUID `gorm:"type:uuid;not null;index" json:"school_id"`

	// Related Records
	LoanID        uuid.UUID    `gorm:"type:uuid;not null;index" json:"loan_id"`
	Loan          *Loan        `gorm:"foreignKey:LoanID" json:"loan,omitempty"`
	PatronID      uuid.UUID    `gorm:"type:uuid;not null;index" json:"patron_id"`
	Patron        *LibraryPatron `gorm:"foreignKey:PatronID" json:"patron,omitempty"`

	// Fine Details
	FineType      string     `gorm:"size:50;not null" json:"fine_type"` // overdue, damage, lost, processing
	Description   string     `gorm:"type:text;not null" json:"description"`
	Amount        float64    `gorm:"type:decimal(10,2);not null" json:"amount"`

	// Calculation
	DaysOverdue   *int       `gorm:"type:integer" json:"days_overdue,omitempty"`
	DailyRate     *float64   `gorm:"type:decimal(6,2)" json:"daily_rate,omitempty"`
	DamagePercent *int       `gorm:"type:integer" json:"damage_percent,omitempty"`

	// Status
	Status        FineStatus `gorm:"type:varchar(20);default:'unpaid';index" json:"status"`
	AmountPaid    float64    `gorm:"type:decimal(10,2);default:0" json:"amount_paid"`
	AmountWaived  float64    `gorm:"type:decimal(10,2);default:0" json:"amount_waived"`
	BalanceDue    float64    `gorm:"type:decimal(10,2);not null" json:"balance_due"`

	// Payment Integration
	InvoiceID     *uuid.UUID `gorm:"type:uuid" json:"invoice_id,omitempty"`
	PaymentID     *uuid.UUID `gorm:"type:uuid" json:"payment_id,omitempty"`

	// Waive Information
	WaivedAt      *time.Time `json:"waived_at,omitempty"`
	WaivedBy      *uuid.UUID `gorm:"type:uuid" json:"waived_by,omitempty"`
	WaiveReason   *string    `gorm:"type:text" json:"waive_reason,omitempty"`

	// Payment History
	Payments      JSONB      `gorm:"type:jsonb;default:'[]'" json:"payments,omitempty"`

	// Restrictions
	BlocksCheckout bool `gorm:"default:true" json:"blocks_checkout"`

	// Notes
	Notes         *string    `gorm:"type:text" json:"notes,omitempty"`
}

func (Fine) TableName() string {
	return "fines"
}

// ============================================
// PATRONS
// ============================================

// LibraryPatron represents a library borrower
type LibraryPatron struct {
	BaseModel
	TenantID      uuid.UUID `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID      uuid.UUID `gorm:"type:uuid;not null;index" json:"school_id"`

	// Link to User (if applicable)
	UserID        *uuid.UUID `gorm:"type:uuid;index" json:"user_id,omitempty"`
	User          *User      `gorm:"foreignKey:UserID" json:"user,omitempty"`

	// Patron Identification
	PatronNumber  string     `gorm:"size:50;uniqueIndex;not null" json:"patron_number"`
	PatronType    PatronType `gorm:"type:varchar(20);not null" json:"patron_type"`

	// Personal Information
	FirstName     string     `gorm:"size:100;not null" json:"first_name"`
	LastName      string     `gorm:"size:100;not null" json:"last_name"`
	Email         *string    `gorm:"size:255;index" json:"email,omitempty"`
	Phone         *string    `gorm:"size:50" json:"phone,omitempty"`

	// Student/Staff Specific
	GradeLevel    *string    `gorm:"size:50" json:"grade_level,omitempty"`
	ClassID       *uuid.UUID `gorm:"type:uuid" json:"class_id,omitempty"`
	EmployeeID    *string    `gorm:"size:50" json:"employee_id,omitempty"`

	// Address (for community patrons)
	Address       *string `gorm:"type:text" json:"address,omitempty"`
	City          *string `gorm:"size:100" json:"city,omitempty"`
	State         *string `gorm:"size:100" json:"state,omitempty"`
	PostalCode    *string `gorm:"size:20" json:"postal_code,omitempty"`

	// Emergency Contact
	EmergencyContactName  *string `gorm:"size:255" json:"emergency_contact_name,omitempty"`
	EmergencyContactPhone *string `gorm:"size:50" json:"emergency_contact_phone,omitempty"`

	// Library Settings
	MaxItemsAllowed    int  `gorm:"type:integer;default:5" json:"max_items_allowed"`
	LoanPeriodDays     int  `gorm:"type:integer;default:14" json:"loan_period_days"`
	RenewalsAllowed    int  `gorm:"type:integer;default:2" json:"renewals_allowed"`
	CanPlaceHolds      bool `gorm:"default:true" json:"can_place_holds"`
	CanAccessDigital   bool `gorm:"default:true" json:"can_access_digital"`

	// Status
	IsActive           bool       `gorm:"default:true" json:"is_active"`
	RegistrationDate   time.Time  `gorm:"default:NOW()" json:"registration_date"`
	ExpiryDate         *time.Time `gorm:"type:date" json:"expiry_date,omitempty"`
	IsBlocked          bool       `gorm:"default:false" json:"is_blocked"`
	BlockReason        *string    `gorm:"type:text" json:"block_reason,omitempty"`
	BlockedAt          *time.Time `json:"blocked_at,omitempty"`

	// Statistics
	TotalCheckouts     int `gorm:"type:integer;default:0" json:"total_checkouts"`
	TotalHoldsPlaced   int `gorm:"type:integer;default:0" json:"total_holds_placed"`
	CurrentCheckouts   int `gorm:"type:integer;default:0" json:"current_checkouts"`
	CurrentHolds       int `gorm:"type:integer;default:0" json:"current_holds"`
	TotalFinesPaid     float64 `gorm:"type:decimal(10,2);default:0" json:"total_fines_paid"`
	OutstandingFines   float64 `gorm:"type:decimal(10,2);default:0" json:"outstanding_fines"`

	// Preferences
	NotificationPreference string `gorm:"size:20;default:'email'" json:"notification_preference"` // email, sms, app
	PreferredPickupLocation string `gorm:"size:100" json:"preferred_pickup_location,omitempty"`

	// Relationships
	Loans   []Loan  `gorm:"foreignKey:PatronID" json:"loans,omitempty"`
	Holds   []Hold  `gorm:"foreignKey:PatronID" json:"holds,omitempty"`
	Fines   []Fine  `gorm:"foreignKey:PatronID" json:"fines,omitempty"`
}

func (LibraryPatron) TableName() string {
	return "library_patrons"
}

// ============================================
// READING LISTS
// ============================================

// ReadingList represents curated book lists
type ReadingList struct {
	BaseModel
	TenantID      uuid.UUID `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID      uuid.UUID `gorm:"type:uuid;not null;index" json:"school_id"`

	// List Details
	Name          string     `gorm:"size:255;not null" json:"name"`
	Description   *string    `gorm:"type:text" json:"description,omitempty"`
	CoverImageURL *string    `gorm:"type:text" json:"cover_image_url,omitempty"`

	// Categorization
	Category      *string    `gorm:"size:100" json:"category,omitempty"`
	Tags          pq.StringArray `gorm:"type:text[]" json:"tags,omitempty"`
	GradeLevels   pq.StringArray `gorm:"type:text[]" json:"grade_levels,omitempty"`
	Subjects      pq.StringArray `gorm:"type:text[]" json:"subjects,omitempty"`

	// Visibility
	IsPublic      bool       `gorm:"default:false" json:"is_public"`
	IsFeatured    bool       `gorm:"default:false" json:"is_featured"`
	FeaturedOrder int        `gorm:"type:integer;default:0" json:"featured_order"`

	// Creator
	CreatedBy     uuid.UUID  `gorm:"type:uuid;not null" json:"created_by"`
	Creator       *User      `gorm:"foreignKey:CreatedBy" json:"creator,omitempty"`

	// Status
	IsActive      bool       `gorm:"default:true" json:"is_active"`

	// Relationships
	Items         []ReadingListItem `gorm:"foreignKey:ReadingListID" json:"items,omitempty"`
}

func (ReadingList) TableName() string {
	return "reading_lists"
}

// ReadingListItem represents items in a reading list
type ReadingListItem struct {
	ID            uuid.UUID    `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	ReadingListID uuid.UUID    `gorm:"type:uuid;not null;index" json:"reading_list_id"`
	LibraryItemID uuid.UUID    `gorm:"type:uuid;not null;index" json:"library_item_id"`
	LibraryItem   *LibraryItem `gorm:"foreignKey:LibraryItemID" json:"library_item,omitempty"`

	// Display Order
	DisplayOrder  int          `gorm:"type:integer;default:0" json:"display_order"`

	// Notes
	Notes         *string      `gorm:"type:text" json:"notes,omitempty"`
	Recommended   bool         `gorm:"default:false" json:"recommended"`

	// Required For (if part of curriculum)
	CourseID      *uuid.UUID   `gorm:"type:uuid" json:"course_id,omitempty"`
	IsRequired    bool         `gorm:"default:false" json:"is_required"`

	CreatedAt     time.Time    `json:"created_at"`
}

func (ReadingListItem) TableName() string {
	return "reading_list_items"
}

// ============================================
// DIGITAL RESOURCES
// ============================================

// DigitalResource represents online resources and databases
type DigitalResource struct {
	BaseModel
	TenantID      uuid.UUID `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID      uuid.UUID `gorm:"type:uuid;not null;index" json:"school_id"`

	// Resource Details
	Name          string     `gorm:"size:255;not null" json:"name"`
	Description   string     `gorm:"type:text" json:"description"`
	Provider      string     `gorm:"size:255;not null" json:"provider"`

	// Access
	AccessURL     string     `gorm:"type:text;not null" json:"access_url"`
	AccessType    string     `gorm:"size:50;not null" json:"access_type"` // direct, sso, ip_restriction, credentials
	Credentials   *string    `gorm:"type:text" json:"-"` // Encrypted access credentials

	// Authentication
	SSOEnabled    bool       `gorm:"default:false" json:"sso_enabled"`
	IPRestriction *string    `gorm:"type:text" json:"ip_restriction,omitempty"`

	// License
	LicenseType   string     `gorm:"size:50" json:"license_type,omitempty"` // site, concurrent, unlimited
	MaxUsers      *int       `gorm:"type:integer" json:"max_users,omitempty"`
	LicenseStart  *time.Time `gorm:"type:date" json:"license_start,omitempty"`
	LicenseExpiry *time.Time `gorm:"type:date" json:"license_expiry,omitempty"`

	// Categorization
	ResourceType  string         `gorm:"size:50;not null" json:"resource_type"` // database, ebook_platform, journal, video, reference
	Subjects      pq.StringArray `gorm:"type:text[]" json:"subjects,omitempty"`
	GradeLevels   pq.StringArray `gorm:"type:text[]" json:"grade_levels,omitempty"`

	// Features
	MobileFriendly bool `gorm:"default:true" json:"mobile_friendly"`
	OfflineAccess  bool `gorm:"default:false" json:"offline_access"`
	DownloadAllowed bool `gorm:"default:false" json:"download_allowed"`

	// Status
	IsActive       bool       `gorm:"default:true" json:"is_active"`
	MaintenanceMode bool      `gorm:"default:false" json:"maintenance_mode"`
	MaintenanceMessage *string `gorm:"type:text" json:"maintenance_message,omitempty"`

	// Statistics
	UsageCount     int        `gorm:"type:integer;default:0" json:"usage_count"`
	LastAccessedAt *time.Time `json:"last_accessed_at,omitempty"`

	// Icon/Logo
	LogoURL        *string    `gorm:"type:text" json:"logo_url,omitempty"`
}

func (DigitalResource) TableName() string {
	return "digital_resources"
}

// DigitalResourceAccessLog tracks access to digital resources
type DigitalResourceAccessLog struct {
	ID               uuid.UUID `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	TenantID         uuid.UUID `gorm:"type:uuid;not null;index" json:"tenant_id"`
	DigitalResourceID uuid.UUID `gorm:"type:uuid;not null;index" json:"digital_resource_id"`
	PatronID         *uuid.UUID `gorm:"type:uuid;index" json:"patron_id,omitempty"`
	UserID           *uuid.UUID `gorm:"type:uuid;index" json:"user_id,omitempty"`

	// Access Details
	AccessedAt       time.Time `gorm:"default:NOW();index" json:"accessed_at"`
	IPAddress        *string   `gorm:"type:inet" json:"ip_address,omitempty"`
	UserAgent        *string   `gorm:"type:text" json:"user_agent,omitempty"`
	SessionDuration  *int      `gorm:"type:integer" json:"session_duration_seconds,omitempty"`

	// Action
	Action           string    `gorm:"size:50;not null" json:"action"` // view, download, search, print
	SearchQuery      *string   `gorm:"type:text" json:"search_query,omitempty"`
	ResourceViewed   *string   `gorm:"size:255" json:"resource_viewed,omitempty"`

	CreatedAt        time.Time `json:"created_at"`
}

func (DigitalResourceAccessLog) TableName() string {
	return "digital_resource_access_logs"
}

// ============================================
// LIBRARY SETTINGS
// ============================================

// LibrarySetting stores library configuration
type LibrarySetting struct {
	BaseModel
	TenantID      uuid.UUID `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID      uuid.UUID `gorm:"type:uuid;not null;index" json:"school_id"`

	// Loan Policies
	DefaultLoanDays         int     `gorm:"type:integer;default:14" json:"default_loan_days"`
	MaxRenewals             int     `gorm:"type:integer;default:2" json:"max_renewals"`
	MaxItemsPerPatron       int     `gorm:"type:integer;default:10" json:"max_items_per_patron"`
	MaxHoldsPerPatron       int     `gorm:"type:integer;default:5" json:"max_holds_per_patron"`

	// Fine Policies
	OverdueFineDailyRate    float64 `gorm:"type:decimal(6,2);default:0.25" json:"overdue_fine_daily_rate"`
	MaxFineAmount           float64 `gorm:"type:decimal(10,2);default:10.00" json:"max_fine_amount"`
	GracePeriodDays         int     `gorm:"type:integer;default:1" json:"grace_period_days"`
	FineBlocksCheckout      bool    `gorm:"default:true" json:"fine_blocks_checkout"`
	FineThresholdForBlock   float64 `gorm:"type:decimal(10,2);default:5.00" json:"fine_threshold_for_block"`

	// Hold Policies
	HoldExpiryDays          int     `gorm:"type:integer;default:7" json:"hold_expiry_days"`
	MaxHoldQueueLength      int     `gorm:"type:integer;default:20" json:"max_hold_queue_length"`

	// Notifications
	OverdueNoticeDays       pq.Int32Array `gorm:"type:integer[]" json:"overdue_notice_days"` // [3, 7, 14]
	PreDueReminderDays      int     `gorm:"type:integer;default:2" json:"pre_due_reminder_days"`

	// Hours
	OpeningHours            JSONB   `gorm:"type:jsonb" json:"opening_hours"` // [{day: 1, open: "08:00", close: "17:00"}]

	// Barcode Settings
	BarcodePrefix           string  `gorm:"size:10" json:"barcode_prefix,omitempty"`
	BarcodeStartingNumber   int64   `gorm:"type:bigint;default:100000" json:"barcode_starting_number"`
}

func (LibrarySetting) TableName() string {
	return "library_settings"
}
