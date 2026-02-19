package models

import (
	"time"

	"github.com/google/uuid"
	"github.com/lib/pq"
)

// ============================================
// ENUMERATION TYPES
// ============================================

// ResourceType represents the type of bookable resource
type ResourceType string

const (
	ResourceTypeRoom       ResourceType = "room"
	ResourceTypeEquipment  ResourceType = "equipment"
	ResourceTypeVehicle    ResourceType = "vehicle"
	ResourceTypeBus        ResourceType = "bus"
	ResourceTypeLab        ResourceType = "lab"
	ResourceTypeFacility   ResourceType = "facility"
	ResourceTypeSports     ResourceType = "sports"
)

// BookingStatus represents the status of a booking
type BookingStatus string

const (
	BookingStatusPending     BookingStatus = "pending"
	BookingStatusApproved    BookingStatus = "approved"
	BookingStatusDenied      BookingStatus = "denied"
	BookingStatusCancelled   BookingStatus = "cancelled"
	BookingStatusConfirmed   BookingStatus = "confirmed"
	BookingStatusInProgress  BookingStatus = "in_progress"
	BookingStatusCompleted   BookingStatus = "completed"
	BookingStatusNoShow      BookingStatus = "no_show"
)

// BookingType represents the type of booking
type BookingType string

const (
	BookingTypeOneTime     BookingType = "one_time"
	BookingTypeRecurring   BookingType = "recurring"
	BookingTypeBlock       BookingType = "block"
)

// MaintenanceStatus represents the maintenance status
type MaintenanceStatus string

const (
	MaintenanceStatusScheduled   MaintenanceStatus = "scheduled"
	MaintenanceStatusInProgress  MaintenanceStatus = "in_progress"
	MaintenanceStatusCompleted   MaintenanceStatus = "completed"
	MaintenanceStatusCancelled   MaintenanceStatus = "cancelled"
)

// ============================================
// BOOKABLE RESOURCES
// ============================================

// BookableResource represents a resource that can be booked
type BookableResource struct {
	BaseModel
	TenantID uuid.UUID `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID uuid.UUID `gorm:"type:uuid;not null;index" json:"school_id"`

	// Resource Identification
	ResourceCode    string       `gorm:"size:50;uniqueIndex;not null" json:"resource_code"`
	ResourceType    ResourceType `gorm:"type:varchar(30);not null" json:"resource_type"`
	Name            string       `gorm:"size:255;not null" json:"name"`
	Description     *string      `gorm:"type:text" json:"description,omitempty"`

	// Location
	Building        *string      `gorm:"size:100" json:"building,omitempty"`
	Floor           *string      `gorm:"size:50" json:"floor,omitempty"`
	RoomNumber      *string      `gorm:"size:50" json:"room_number,omitempty"`
	LocationDetails *string      `gorm:"type:text" json:"location_details,omitempty"`

	// Capacity & Specifications
	Capacity        *int         `gorm:"type:integer" json:"capacity,omitempty"`
	SquareFootage   *int         `gorm:"type:integer" json:"square_footage,omitempty"`
	Specifications  JSONB        `gorm:"type:jsonb" json:"specifications,omitempty"` // Equipment list, room features, etc.

	// Features & Amenities
	Features        pq.StringArray `gorm:"type:text[]" json:"features,omitempty"` // wifi, projector, whiteboard, etc.
	Accessibility   pq.StringArray `gorm:"type:text[]" json:"accessibility,omitempty"` // wheelchair_accessible, hearing_loop, etc.

	// Images
	PrimaryImageURL *string      `gorm:"type:text" json:"primary_image_url,omitempty"`
	ImageGallery    JSONB        `gorm:"type:jsonb" json:"image_gallery,omitempty"`

	// Booking Configuration
	MinAdvanceBookingHours   int  `gorm:"type:integer;default:24" json:"min_advance_booking_hours"`
	MaxAdvanceBookingDays    int  `gorm:"type:integer;default:90" json:"max_advance_booking_days"`
	MinBookingDurationMinutes int `gorm:"type:integer;default:30" json:"min_booking_duration_minutes"`
	MaxBookingDurationHours  int  `gorm:"type:integer;default:4" json:"max_booking_duration_hours"`
	BookingIncrementMinutes  int  `gorm:"type:integer;default:30" json:"booking_increment_minutes"`

	// Usage Restrictions
	RequiresApproval         bool   `gorm:"default:false" json:"requires_approval"`
	ApprovalRoles            pq.StringArray `gorm:"type:text[]" json:"approval_roles,omitempty"` // teacher, admin, etc.
	AllowedUserTypes         pq.StringArray `gorm:"type:text[]" json:"allowed_user_types,omitempty"` // student, teacher, staff
	AllowedGradeLevels       pq.StringArray `gorm:"type:text[]" json:"allowed_grade_levels,omitempty"`
	RestrictToDepartments    pq.StringArray `gorm:"type:text[]" json:"restrict_to_departments,omitempty"`

	// Pricing (if applicable)
	IsPaidResource           bool    `gorm:"default:false" json:"is_paid_resource"`
	HourlyRate               float64 `gorm:"type:decimal(10,2);default:0" json:"hourly_rate"`
	HalfDayRate              float64 `gorm:"type:decimal(10,2);default:0" json:"half_day_rate"`
	FullDayRate              float64 `gorm:"type:decimal(10,2);default:0" json:"full_day_rate"`
	CleaningFee              float64 `gorm:"type:decimal(10,2);default:0" json:"cleaning_fee"`
	CancellationFee          float64 `gorm:"type:decimal(10,2);default:0" json:"cancellation_fee"`
	CancellationFeeWindowHours int  `gorm:"type:integer;default:24" json:"cancellation_fee_window_hours"`

	// Availability
	IsActive                 bool    `gorm:"default:true" json:"is_active"`
	IsAvailableForBooking    bool    `gorm:"default:true" json:"is_available_for_booking"`
	UnavailableReason        *string `gorm:"type:text" json:"unavailable_reason,omitempty"`
	UnavailableUntil         *time.Time `json:"unavailable_until,omitempty"`

	// Maintenance
	LastMaintenanceAt        *time.Time `json:"last_maintenance_at,omitempty"`
	NextScheduledMaintenance *time.Time `json:"next_scheduled_maintenance,omitempty"`
	MaintenanceFrequencyDays int        `gorm:"type:integer" json:"maintenance_frequency_days,omitempty"`

	// Statistics
	TotalBookings            int     `gorm:"type:integer;default:0" json:"total_bookings"`
	TotalBookingHours        float64 `gorm:"type:decimal(10,2);default:0" json:"total_booking_hours"`
	LastBookedAt             *time.Time `json:"last_booked_at,omitempty"`

	// Relationships
	Schedules                []ResourceSchedule   `gorm:"foreignKey:ResourceID" json:"schedules,omitempty"`
	Bookings                 []ResourceBooking    `gorm:"foreignKey:ResourceID" json:"bookings,omitempty"`
	MaintenanceRecords       []ResourceMaintenance `gorm:"foreignKey:ResourceID" json:"maintenance_records,omitempty"`
}

func (BookableResource) TableName() string {
	return "bookable_resources"
}

// ============================================
// RESOURCE BOOKINGS
// ============================================

// ResourceBooking represents a booking record
type ResourceBooking struct {
	BaseModel
	TenantID   uuid.UUID `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID   uuid.UUID `gorm:"type:uuid;not null;index" json:"school_id"`

	// Resource Reference
	ResourceID uuid.UUID        `gorm:"type:uuid;not null;index" json:"resource_id"`
	Resource   *BookableResource `gorm:"foreignKey:ResourceID" json:"resource,omitempty"`

	// Booker Information
	BookedBy   uuid.UUID `gorm:"type:uuid;not null;index" json:"booked_by"`
	Booker     *User     `gorm:"foreignKey:BookedBy" json:"booker,omitempty"`
	BookerType string    `gorm:"size:50;not null" json:"booker_type"` // student, teacher, staff, external

	// Booking Details
	BookingType BookingType `gorm:"type:varchar(20);default:'one_time'" json:"booking_type"`
	Purpose     string      `gorm:"type:text;not null" json:"purpose"`
	EventTitle  *string     `gorm:"size:255" json:"event_title,omitempty"`
	Attendees   *int        `gorm:"type:integer" json:"attendees,omitempty"`

	// Timing
	StartTime   time.Time   `gorm:"not null;index" json:"start_time"`
	EndTime     time.Time   `gorm:"not null;index" json:"end_time"`
	DurationMinutes int     `gorm:"type:integer;not null" json:"duration_minutes"`
	SetupTimeMinutes   int  `gorm:"type:integer;default:0" json:"setup_time_minutes"`
	CleanupTimeMinutes int  `gorm:"type:integer;default:0" json:"cleanup_time_minutes"`

	// Recurrence (if applicable)
	RecurrenceRule    *string    `gorm:"type:text" json:"recurrence_rule,omitempty"` // iCal RRULE format
	RecurrenceEndDate *time.Time `gorm:"type:date" json:"recurrence_end_date,omitempty"`
	ParentBookingID   *uuid.UUID `gorm:"type:uuid" json:"parent_booking_id,omitempty"` // For recurring instances

	// Status
	Status        BookingStatus `gorm:"type:varchar(20);default:'pending';index" json:"status"`
	StatusReason  *string       `gorm:"type:text" json:"status_reason,omitempty"`

	// Approval Workflow
	SubmittedAt      time.Time  `gorm:"default:NOW()" json:"submitted_at"`
	ApprovedBy       *uuid.UUID `gorm:"type:uuid" json:"approved_by,omitempty"`
	Approver         *User      `gorm:"foreignKey:ApprovedBy" json:"approver,omitempty"`
	ApprovedAt       *time.Time `json:"approved_at,omitempty"`
	ApprovalNotes    *string    `gorm:"type:text" json:"approval_notes,omitempty"`

	// Cancellation
	CancelledBy      *uuid.UUID `gorm:"type:uuid" json:"cancelled_by,omitempty"`
	CancelledAt      *time.Time `json:"cancelled_at,omitempty"`
	CancellationReason *string  `gorm:"type:text" json:"cancellation_reason,omitempty"`

	// Check-in/Check-out
	CheckedInAt      *time.Time `json:"checked_in_at,omitempty"`
	CheckedInBy      *uuid.UUID `gorm:"type:uuid" json:"checked_in_by,omitempty"`
	CheckedOutAt     *time.Time `json:"checked_out_at,omitempty"`
	CheckedOutBy     *uuid.UUID `gorm:"type:uuid" json:"checked_out_by,omitempty"`

	// Requirements
	SetupRequirements  *string    `gorm:"type:text" json:"setup_requirements,omitempty"`
	AVRequirements     *string    `gorm:"type:text" json:"av_requirements,omitempty"`
	CateringRequired   bool       `gorm:"default:false" json:"catering_required"`
	CateringDetails    *string    `gorm:"type:text" json:"catering_details,omitempty"`

	// Billing
	IsBillable         bool       `gorm:"default:false" json:"is_billable"`
	BillingStatus      string     `gorm:"size:20;default:'pending'" json:"billing_status"` // pending, invoiced, paid, waived
	Subtotal           float64    `gorm:"type:decimal(10,2);default:0" json:"subtotal"`
	DiscountAmount     float64    `gorm:"type:decimal(10,2);default:0" json:"discount_amount"`
	TaxAmount          float64    `gorm:"type:decimal(10,2);default:0" json:"tax_amount"`
	TotalAmount        float64    `gorm:"type:decimal(10,2);default:0" json:"total_amount"`
	Currency           string     `gorm:"size:3;default:'USD'" json:"currency"`
	InvoiceID          *uuid.UUID `gorm:"type:uuid" json:"invoice_id,omitempty"`
	PaymentStatus      string     `gorm:"size:20" json:"payment_status,omitempty"`

	// Conflicts (if any)
	HasConflicts       bool       `gorm:"default:false" json:"has_conflicts"`
	ConflictDetails    *string    `gorm:"type:text" json:"conflict_details,omitempty"`

	// Notes
	InternalNotes      *string    `gorm:"type:text" json:"internal_notes,omitempty"`
	PublicNotes        *string    `gorm:"type:text" json:"public_notes,omitempty"`

	// Feedback
	FeedbackSubmitted  bool       `gorm:"default:false" json:"feedback_submitted"`
	FeedbackRating     *int       `gorm:"type:integer" json:"feedback_rating,omitempty"`
	FeedbackComments   *string    `gorm:"type:text" json:"feedback_comments,omitempty"`
}

func (ResourceBooking) TableName() string {
	return "resource_bookings"
}

// BookingAttendee represents attendees for a booking
type BookingAttendee struct {
	ID          uuid.UUID `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	BookingID   uuid.UUID `gorm:"type:uuid;not null;index" json:"booking_id"`
	Booking     *ResourceBooking `gorm:"foreignKey:BookingID" json:"booking,omitempty"`

	// Attendee Info
	Name        string     `gorm:"size:255;not null" json:"name"`
	Email       *string    `gorm:"size:255" json:"email,omitempty"`
	UserID      *uuid.UUID `gorm:"type:uuid" json:"user_id,omitempty"`
	User        *User      `gorm:"foreignKey:UserID" json:"user,omitempty"`

	// Status
	IsOptional  bool       `gorm:"default:false" json:"is_optional"`
	RSVPStatus  string     `gorm:"size:20;default:'pending'" json:"rsvp_status"` // pending, accepted, declined, tentative
	RSVPedAt    *time.Time `json:"rsvped_at,omitempty"`

	// Check-in
	CheckedInAt *time.Time `json:"checked_in_at,omitempty"`

	CreatedAt   time.Time  `json:"created_at"`
}

func (BookingAttendee) TableName() string {
	return "booking_attendees"
}

// ============================================
// RESOURCE SCHEDULES
// ============================================

// ResourceSchedule defines availability patterns
type ResourceSchedule struct {
	BaseModel
	TenantID   uuid.UUID `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID   uuid.UUID `gorm:"type:uuid;not null;index" json:"school_id"`

	// Resource Reference
	ResourceID uuid.UUID        `gorm:"type:uuid;not null;index" json:"resource_id"`
	Resource   *BookableResource `gorm:"foreignKey:ResourceID" json:"resource,omitempty"`

	// Schedule Details
	Name       string     `gorm:"size:255;not null" json:"name"`
	ScheduleType string   `gorm:"size:50;not null" json:"schedule_type"` // availability, blackout, maintenance, class

	// Timing
	StartDate  time.Time  `gorm:"type:date;not null" json:"start_date"`
	EndDate    *time.Time `gorm:"type:date" json:"end_date,omitempty"`
	StartTime  string     `gorm:"size:10;not null" json:"start_time"` // HH:MM format
	EndTime    string     `gorm:"size:10;not null" json:"end_time"`   // HH:MM format

	// Recurrence
	DayOfWeek  *int       `gorm:"type:integer" json:"day_of_week,omitempty"` // 0=Sunday, null for one-time
	IsRecurring bool      `gorm:"default:false" json:"is_recurring"`

	// Availability
	IsAvailable bool      `gorm:"default:true" json:"is_available"`
	Reason      *string    `gorm:"type:text" json:"reason,omitempty"`

	// Created By
	CreatedBy   uuid.UUID  `gorm:"type:uuid;not null" json:"created_by"`
}

func (ResourceSchedule) TableName() string {
	return "resource_schedules"
}

// ============================================
// RESOURCE MAINTENANCE
// ============================================

// ResourceMaintenance tracks maintenance records
type ResourceMaintenance struct {
	BaseModel
	TenantID   uuid.UUID `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID   uuid.UUID `gorm:"type:uuid;not null;index" json:"school_id"`

	// Resource Reference
	ResourceID uuid.UUID        `gorm:"type:uuid;not null;index" json:"resource_id"`
	Resource   *BookableResource `gorm:"foreignKey:ResourceID" json:"resource,omitempty"`

	// Maintenance Details
	MaintenanceType string     `gorm:"size:50;not null" json:"maintenance_type"` // routine, repair, inspection, cleaning
	Title           string     `gorm:"size:255;not null" json:"title"`
	Description     string     `gorm:"type:text" json:"description"`
	Status          MaintenanceStatus `gorm:"type:varchar(20);default:'scheduled'" json:"status"`

	// Scheduling
	ScheduledStart  time.Time  `gorm:"not null;index" json:"scheduled_start"`
	ScheduledEnd    time.Time  `gorm:"not null;index" json:"scheduled_end"`
	ActualStart     *time.Time `json:"actual_start,omitempty"`
	ActualEnd       *time.Time `json:"actual_end,omitempty"`

	// Impact on Bookings
	AffectsBookings bool       `gorm:"default:true" json:"affects_bookings"`
	CancelledBookingsCount int `gorm:"type:integer;default:0" json:"cancelled_bookings_count"`

	// Personnel
	AssignedTo      *uuid.UUID `gorm:"type:uuid" json:"assigned_to,omitempty"`
	AssignedStaff   *User      `gorm:"foreignKey:AssignedTo" json:"assigned_staff,omitempty"`
	VendorName      *string    `gorm:"size:255" json:"vendor_name,omitempty"`
	VendorContact   *string    `gorm:"size:255" json:"vendor_contact,omitempty"`

	// Costs
	EstimatedCost   float64    `gorm:"type:decimal(10,2);default:0" json:"estimated_cost"`
	ActualCost      float64    `gorm:"type:decimal(10,2);default:0" json:"actual_cost"`
	Currency        string     `gorm:"size:3;default:'USD'" json:"currency"`

	// Parts & Materials
	PartsUsed       JSONB      `gorm:"type:jsonb;default:'[]'" json:"parts_used,omitempty"`

	// Checklist
	ChecklistItems  JSONB      `gorm:"type:jsonb;default:'[]'" json:"checklist_items,omitempty"`

	// Completion
	CompletedBy     *uuid.UUID `gorm:"type:uuid" json:"completed_by,omitempty"`
	CompletionNotes *string    `gorm:"type:text" json:"completion_notes,omitempty"`

	// Follow-up
	FollowUpRequired bool      `gorm:"default:false" json:"follow_up_required"`
	FollowUpDate    *time.Time `gorm:"type:date" json:"follow_up_date,omitempty"`
	NextMaintenanceDate *time.Time `gorm:"type:date" json:"next_maintenance_date,omitempty"`
}

func (ResourceMaintenance) TableName() string {
	return "resource_maintenance"
}

// ============================================
// RESOURCE CATEGORIES & SETTINGS
// ============================================

// ResourceCategory groups similar resources
type ResourceCategory struct {
	BaseModel
	TenantID    uuid.UUID `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID    uuid.UUID `gorm:"type:uuid;not null;index" json:"school_id"`

	// Category Details
	Name        string         `gorm:"size:255;not null" json:"name"`
	Description *string        `gorm:"type:text" json:"description,omitempty"`
	ResourceType ResourceType  `gorm:"type:varchar(30);not null" json:"resource_type"`

	// Display
	Color       string         `gorm:"size:7;default:'#1976d2'" json:"color"`
	Icon        *string        `gorm:"size:50" json:"icon,omitempty"`
	DisplayOrder int           `gorm:"type:integer;default:0" json:"display_order"`

	// Default Settings
	DefaultSettings JSONB      `gorm:"type:jsonb" json:"default_settings,omitempty"`

	// Status
	IsActive    bool           `gorm:"default:true" json:"is_active"`

	// Relationships
	Resources   []BookableResource `gorm:"foreignKey:CategoryID" json:"resources,omitempty"`
}

func (ResourceCategory) TableName() string {
	return "resource_categories"
}

// ResourceSetting stores resource booking configuration
type ResourceSetting struct {
	BaseModel
	TenantID uuid.UUID `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID uuid.UUID `gorm:"type:uuid;not null;index" json:"school_id"`

	// General Settings
	DefaultBookingDurationMinutes int  `gorm:"type:integer;default:60" json:"default_booking_duration_minutes"`
	MaxAdvanceBookingDays         int  `gorm:"type:integer;default:90" json:"max_advance_booking_days"`
	MinAdvanceBookingHours        int  `gorm:"type:integer;default:2" json:"min_advance_booking_hours"`

	// Approval Settings
	RequireApprovalForPaid      bool    `gorm:"default:true" json:"require_approval_for_paid"`
	RequireApprovalForLargeRooms bool   `gorm:"default:true" json:"require_approval_for_large_rooms"`
	LargeRoomCapacityThreshold  int     `gorm:"type:integer;default:50" json:"large_room_capacity_threshold"`

	// Cancellation Settings
	CancellationWindowHours     int     `gorm:"type:integer;default:24" json:"cancellation_window_hours"`
	AllowSelfCancellation       bool    `gorm:"default:true" json:"allow_self_cancellation"`
	CancellationFeePercent      float64 `gorm:"type:decimal(5,2);default:0" json:"cancellation_fee_percent"`

	// No-show Settings
	TrackNoShows                bool    `gorm:"default:true" json:"track_no_shows"`
	NoShowThresholdMinutes      int     `gorm:"type:integer;default:15" json:"no_show_threshold_minutes"`
	MaxNoShowsBeforeBlock       int     `gorm:"type:integer;default:3" json:"max_no_shows_before_block"`
	NoShowBlockDurationDays     int     `gorm:"type:integer;default:30" json:"no_show_block_duration_days"`

	// Notifications
	SendReminderHoursBefore     pq.Int32Array `gorm:"type:integer[]" json:"send_reminder_hours_before"` // [24, 2]
	SendConfirmationOnBook      bool    `gorm:"default:true" json:"send_confirmation_on_book"`
	SendNotificationOnApproval  bool    `gorm:"default:true" json:"send_notification_on_approval"`

	// Business Hours
	BusinessHours               JSONB   `gorm:"type:jsonb" json:"business_hours"` // [{day: 1, open: "08:00", close: "18:00"}]
	Holidays                    JSONB   `gorm:"type:jsonb;default:'[]'" json:"holidays,omitempty"`
}

func (ResourceSetting) TableName() string {
	return "resource_settings"
}

// ============================================
// BOOKING CONFLICT DETECTION
// ============================================

// BookingConflict stores detected conflicts
type BookingConflict struct {
	ID              uuid.UUID `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	TenantID        uuid.UUID `gorm:"type:uuid;not null;index" json:"tenant_id"`

	// Conflicting Bookings
	OriginalBookingID uuid.UUID `gorm:"type:uuid;not null;index" json:"original_booking_id"`
	ConflictingBookingID uuid.UUID `gorm:"type:uuid;not null;index" json:"conflicting_booking_id"`

	// Conflict Details
	ConflictType    string    `gorm:"size:50;not null" json:"conflict_type"` // time_overlap, setup_cleanup, maintenance
	ConflictStart   time.Time `gorm:"not null" json:"conflict_start"`
	ConflictEnd     time.Time `gorm:"not null" json:"conflict_end"`

	// Resolution
	DetectedAt      time.Time  `gorm:"default:NOW()" json:"detected_at"`
	ResolvedAt      *time.Time `json:"resolved_at,omitempty"`
	ResolvedBy      *uuid.UUID `gorm:"type:uuid" json:"resolved_by,omitempty"`
	ResolutionType  *string    `gorm:"size:50" json:"resolution_type,omitempty"` // reschedule, cancel, override
	ResolutionNotes *string    `gorm:"type:text" json:"resolution_notes,omitempty"`

	CreatedAt       time.Time  `json:"created_at"`
}

func (BookingConflict) TableName() string {
	return "booking_conflicts"
}
