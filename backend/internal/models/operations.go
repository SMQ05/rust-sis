package models

import (
	"time"

	"github.com/google/uuid"
	"github.com/lib/pq"
)

// AttendanceCodeType represents the type of attendance code
type AttendanceCodeType string

const (
	AttendanceCodePresent AttendanceCodeType = "present"
	AttendanceCodeAbsent  AttendanceCodeType = "absent"
	AttendanceCodeLate    AttendanceCodeType = "late"
	AttendanceCodeExcused AttendanceCodeType = "excused"
	AttendanceCodeMedical AttendanceCodeType = "medical"
)

// BehaviorSeverity represents the severity level of a behavior incident
type BehaviorSeverity string

const (
	BehaviorMinor    BehaviorSeverity = "minor"
	BehaviorModerate BehaviorSeverity = "moderate"
	BehaviorMajor    BehaviorSeverity = "major"
	BehaviorCritical BehaviorSeverity = "critical"
)

// BehaviorStatus represents the status of a behavior incident
type BehaviorStatus string

const (
	BehaviorStatusOpen      BehaviorStatus = "open"
	BehaviorStatusInReview  BehaviorStatus = "in_review"
	BehaviorStatusResolved  BehaviorStatus = "resolved"
	BehaviorStatusEscalated BehaviorStatus = "escalated"
)

// ConferenceStatus represents the status of a parent-teacher conference
type ConferenceStatus string

const (
	ConferenceStatusScheduled   ConferenceStatus = "scheduled"
	ConferenceStatusConfirmed   ConferenceStatus = "confirmed"
	ConferenceStatusCompleted   ConferenceStatus = "completed"
	ConferenceStatusCancelled   ConferenceStatus = "cancelled"
	ConferenceStatusRescheduled ConferenceStatus = "rescheduled"
)

// DetentionStatus represents the status of a detention
type DetentionStatus string

const (
	DetentionStatusScheduled DetentionStatus = "scheduled"
	DetentionStatusServed    DetentionStatus = "served"
	DetentionStatusMissed    DetentionStatus = "missed"
	DetentionStatusExcused   DetentionStatus = "excused"
)

// TransportAlertType represents the type of transport alert
type TransportAlertType string

const (
	TransportAlertDelay       TransportAlertType = "delay"
	TransportAlertBreakdown   TransportAlertType = "breakdown"
	TransportAlertRouteChange TransportAlertType = "route_change"
	TransportAlertEmergency   TransportAlertType = "emergency"
	TransportAlertArrival     TransportAlertType = "arrival"
)

// AttendanceSession represents a daily attendance session for a class
type AttendanceSession struct {
	BaseModel
	SchoolID      uuid.UUID  `gorm:"type:uuid;not null;index" json:"school_id"`
	ClassID       uuid.UUID  `gorm:"type:uuid;not null;index" json:"class_id"`
	TeacherID     uuid.UUID  `gorm:"type:uuid;not null" json:"teacher_id"`
	SessionDate   time.Time  `gorm:"type:date;not null;index" json:"session_date"`
	SessionType   string     `gorm:"size:20;not null;default:'morning'" json:"session_type"` // morning, afternoon, full_day
	Status        string     `gorm:"size:20;not null;default:'open'" json:"status"`          // open, closed, cancelled
	StartedAt     *time.Time `json:"started_at,omitempty"`
	ClosedAt      *time.Time `json:"closed_at,omitempty"`
	TotalStudents int        `gorm:"type:integer;default:0" json:"total_students"`
	PresentCount  int        `gorm:"type:integer;default:0" json:"present_count"`
	AbsentCount   int        `gorm:"type:integer;default:0" json:"absent_count"`
	LateCount     int        `gorm:"type:integer;default:0" json:"late_count"`
	ExcusedCount  int        `gorm:"type:integer;default:0" json:"excused_count"`
	Notes         *string    `gorm:"type:text" json:"notes,omitempty"`
}

// AttendanceCode represents custom attendance codes configured by school
type AttendanceCode struct {
	BaseModel
	SchoolID         uuid.UUID          `gorm:"type:uuid;not null;index" json:"school_id"`
	Code             string             `gorm:"size:20;not null" json:"code"`
	Name             string             `gorm:"size:100;not null" json:"name"`
	Type             AttendanceCodeType `gorm:"type:varchar(20);not null" json:"type"`
	Color            *string            `gorm:"size:7" json:"color,omitempty"` // Hex color code
	RequiresNote     bool               `gorm:"default:false" json:"requires_note"`
	RequiresApproval bool               `gorm:"default:false" json:"requires_approval"`
	IsActive         bool               `gorm:"default:true" json:"is_active"`
	SortOrder        int                `gorm:"type:integer;default:0" json:"sort_order"`
}

// HolidayCalendar represents school holidays and schedules
type HolidayCalendar struct {
	BaseModel
	SchoolID          uuid.UUID  `gorm:"type:uuid;not null;index" json:"school_id"`
	Name              string     `gorm:"size:255;not null" json:"name"`
	Description       *string    `gorm:"type:text" json:"description,omitempty"`
	HolidayType       string     `gorm:"size:50;not null" json:"holiday_type"` // holiday, event, exam_week, early_dismissal
	StartDate         time.Time  `gorm:"type:date;not null;index" json:"start_date"`
	EndDate           time.Time  `gorm:"type:date;not null" json:"end_date"`
	IsRecurring       bool       `gorm:"default:false" json:"is_recurring"`
	RecurrenceRule    *string    `gorm:"type:text" json:"recurrence_rule,omitempty"` // iCal RRULE format
	AffectsAttendance bool       `gorm:"default:true" json:"affects_attendance"`
	IsSchoolDay       bool       `gorm:"default:false" json:"is_school_day"`
	StartTime         *time.Time `gorm:"type:timetz" json:"start_time,omitempty"`
	EndTime           *time.Time `gorm:"type:timetz" json:"end_time,omitempty"`
	Color             *string    `gorm:"size:7" json:"color,omitempty"`
	IsActive          bool       `gorm:"default:true" json:"is_active"`
}

// BehaviorIncident represents a behavior incident logged for a student
type BehaviorIncident struct {
	BaseModel
	SchoolID          uuid.UUID        `gorm:"type:uuid;not null;index" json:"school_id"`
	StudentID         uuid.UUID        `gorm:"type:uuid;not null;index" json:"student_id"`
	ReporterID        uuid.UUID        `gorm:"type:uuid;not null" json:"reporter_id"`
	ClassID           *uuid.UUID       `gorm:"type:uuid" json:"class_id,omitempty"`
	IncidentDate      time.Time        `gorm:"type:date;not null;index" json:"incident_date"`
	IncidentTime      *time.Time       `gorm:"type:timetz" json:"incident_time,omitempty"`
	Location          *string          `gorm:"size:255" json:"location,omitempty"`
	Category          string           `gorm:"size:100;not null" json:"category"` // bullying, disruption, tardiness, etc.
	Severity          BehaviorSeverity `gorm:"type:varchar(20);not null" json:"severity"`
	Status            BehaviorStatus   `gorm:"type:varchar(20);not null;default:'open'" json:"status"`
	Title             string           `gorm:"size:255;not null" json:"title"`
	Description       string           `gorm:"type:text;not null" json:"description"`
	Witnesses         pq.StringArray   `gorm:"type:text[]" json:"witnesses"`     // Array of witness names/contacts
	EvidenceURLs      pq.StringArray   `gorm:"type:text[]" json:"evidence_urls"` // Photos, documents
	ActionTaken       *string          `gorm:"type:text" json:"action_taken,omitempty"`
	ActionDate        *time.Time       `gorm:"type:date" json:"action_date,omitempty"`
	ResolvedBy        *uuid.UUID       `gorm:"type:uuid" json:"resolved_by,omitempty"`
	ResolvedAt        *time.Time       `json:"resolved_at,omitempty"`
	ResolutionNotes   *string          `gorm:"type:text" json:"resolution_notes,omitempty"`
	ParentNotified    bool             `gorm:"default:false" json:"parent_notified"`
	ParentNotifiedAt  *time.Time       `json:"parent_notified_at,omitempty"`
	ParentResponse    *string          `gorm:"type:text" json:"parent_response,omitempty"`
	RequiresFollowUp  bool             `gorm:"default:false" json:"requires_follow_up"`
	FollowUpDate      *time.Time       `gorm:"type:date" json:"follow_up_date,omitempty"`
	RelatedIncidentID *uuid.UUID       `gorm:"type:uuid" json:"related_incident_id,omitempty"`
	Points            int              `gorm:"type:integer;default:0" json:"points"` // Demerit points
}

// MeritPoint represents positive behavior points for a student
type MeritPoint struct {
	BaseModel
	SchoolID       uuid.UUID  `gorm:"type:uuid;not null;index" json:"school_id"`
	StudentID      uuid.UUID  `gorm:"type:uuid;not null;index" json:"student_id"`
	AwardedBy      uuid.UUID  `gorm:"type:uuid;not null" json:"awarded_by"`
	ClassID        *uuid.UUID `gorm:"type:uuid" json:"class_id,omitempty"`
	Points         int        `gorm:"type:integer;not null;default:1" json:"points"`
	Category       string     `gorm:"size:100;not null" json:"category"` // academic, behavior, extracurricular, attendance
	Title          string     `gorm:"size:255;not null" json:"title"`
	Description    *string    `gorm:"type:text" json:"description,omitempty"`
	AwardedDate    time.Time  `gorm:"type:date;not null" json:"awarded_date"`
	ParentNotified bool       `gorm:"default:false" json:"parent_notified"`
	NotifiedAt     *time.Time `json:"notified_at,omitempty"`
	BadgeURL       *string    `gorm:"type:text" json:"badge_url,omitempty"`
	IsRedeemed     bool       `gorm:"default:false" json:"is_redeemed"`
	RedeemedAt     *time.Time `json:"redeemed_at,omitempty"`
	RedeemedFor    *string    `gorm:"type:text" json:"redeemed_for,omitempty"`
}

// Detention represents a detention scheduled for a student
type Detention struct {
	BaseModel
	SchoolID        uuid.UUID       `gorm:"type:uuid;not null;index" json:"school_id"`
	StudentID       uuid.UUID       `gorm:"type:uuid;not null;index" json:"student_id"`
	AssignedBy      uuid.UUID       `gorm:"type:uuid;not null" json:"assigned_by"`
	IncidentID      *uuid.UUID      `gorm:"type:uuid" json:"incident_id,omitempty"`
	ScheduledDate   time.Time       `gorm:"type:date;not null;index" json:"scheduled_date"`
	StartTime       time.Time       `gorm:"type:timetz;not null" json:"start_time"`
	EndTime         time.Time       `gorm:"type:timetz;not null" json:"end_time"`
	Location        string          `gorm:"size:255;not null" json:"location"`
	Status          DetentionStatus `gorm:"type:varchar(20);not null;default:'scheduled'" json:"status"`
	Reason          string          `gorm:"type:text;not null" json:"reason"`
	Notes           *string         `gorm:"type:text" json:"notes,omitempty"`
	ParentNotified  bool            `gorm:"default:false" json:"parent_notified"`
	NotifiedAt      *time.Time      `json:"notified_at,omitempty"`
	ServedAt        *time.Time      `json:"served_at,omitempty"`
	SupervisedBy    *uuid.UUID      `gorm:"type:uuid" json:"supervised_by,omitempty"`
	SupervisorNotes *string         `gorm:"type:text" json:"supervisor_notes,omitempty"`
	RescheduledFrom *uuid.UUID      `gorm:"type:uuid" json:"rescheduled_from,omitempty"`
}

// Conference represents a parent-teacher conference
type Conference struct {
	BaseModel
	SchoolID           uuid.UUID        `gorm:"type:uuid;not null;index" json:"school_id"`
	StudentID          uuid.UUID        `gorm:"type:uuid;not null;index" json:"student_id"`
	TeacherID          uuid.UUID        `gorm:"type:uuid;not null;index" json:"teacher_id"`
	ParentID           uuid.UUID        `gorm:"type:uuid;not null" json:"parent_id"`
	ScheduledDate      time.Time        `gorm:"type:date;not null" json:"scheduled_date"`
	StartTime          time.Time        `gorm:"type:timetz;not null" json:"start_time"`
	EndTime            time.Time        `gorm:"type:timetz;not null" json:"end_time"`
	Status             ConferenceStatus `gorm:"type:varchar(20);not null;default:'scheduled'" json:"status"`
	Type               string           `gorm:"size:50;not null;default:'in_person'" json:"type"` // in_person, virtual, phone
	Location           *string          `gorm:"size:255" json:"location,omitempty"`
	MeetingLink        *string          `gorm:"type:text" json:"meeting_link,omitempty"`
	Topic              *string          `gorm:"size:255" json:"topic,omitempty"`
	Agenda             *string          `gorm:"type:text" json:"agenda,omitempty"`
	ParentConfirmed    bool             `gorm:"default:false" json:"parent_confirmed"`
	ConfirmedAt        *time.Time       `json:"confirmed_at,omitempty"`
	ReminderSent       bool             `gorm:"default:false" json:"reminder_sent"`
	ReminderSentAt     *time.Time       `json:"reminder_sent_at,omitempty"`
	CompletedAt        *time.Time       `json:"completed_at,omitempty"`
	CancellationReason *string          `gorm:"type:text" json:"cancellation_reason,omitempty"`
	RescheduledFrom    *uuid.UUID       `gorm:"type:uuid" json:"rescheduled_from,omitempty"`
}

// ConferenceNote represents shared notes from a conference
type ConferenceNote struct {
	BaseModel
	ConferenceID    uuid.UUID  `gorm:"type:uuid;not null;index" json:"conference_id"`
	AddedBy         uuid.UUID  `gorm:"type:uuid;not null" json:"added_by"`
	NoteType        string     `gorm:"size:50;not null" json:"note_type"` // discussion_point, action_item, follow_up, general
	Content         string     `gorm:"type:text;not null" json:"content"`
	IsPrivate       bool       `gorm:"default:false" json:"is_private"` // If true, only visible to staff
	RequiresAction  bool       `gorm:"default:false" json:"requires_action"`
	ActionDueDate   *time.Time `gorm:"type:date" json:"action_due_date,omitempty"`
	ActionCompleted bool       `gorm:"default:false" json:"action_completed"`
	CompletedAt     *time.Time `json:"completed_at,omitempty"`
	CompletedBy     *uuid.UUID `gorm:"type:uuid" json:"completed_by,omitempty"`
}

// TransportRoute represents a school transport route with GPS tracking
type TransportRoute struct {
	BaseModel
	SchoolID         uuid.UUID  `gorm:"type:uuid;not null;index" json:"school_id"`
	RouteNumber      string     `gorm:"size:50;not null" json:"route_number"`
	RouteName        string     `gorm:"size:255;not null" json:"route_name"`
	VehicleNumber    string     `gorm:"size:50;not null" json:"vehicle_number"`
	VehicleType      string     `gorm:"size:50;not null" json:"vehicle_type"` // bus, van, car
	DriverID         *uuid.UUID `gorm:"type:uuid" json:"driver_id,omitempty"`
	DriverName       string     `gorm:"size:255;not null" json:"driver_name"`
	DriverPhone      *string    `gorm:"size:50" json:"driver_phone,omitempty"`
	AssistantName    *string    `gorm:"size:255" json:"assistant_name,omitempty"`
	AssistantPhone   *string    `gorm:"size:50" json:"assistant_phone,omitempty"`
	Capacity         int        `gorm:"type:integer;not null" json:"capacity"`
	GPSDeviceID      *string    `gorm:"size:100" json:"gps_device_id,omitempty"`
	GPSDeviceActive  bool       `gorm:"default:false" json:"gps_device_active"`
	CurrentLatitude  *float64   `gorm:"type:decimal(10,8)" json:"current_latitude,omitempty"`
	CurrentLongitude *float64   `gorm:"type:decimal(11,8)" json:"current_longitude,omitempty"`
	LastLocationAt   *time.Time `json:"last_location_at,omitempty"`
	RouteStartTime   *time.Time `gorm:"type:timetz" json:"route_start_time,omitempty"`
	RouteEndTime     *time.Time `gorm:"type:timetz" json:"route_end_time,omitempty"`
	Stops            JSONBArray `gorm:"type:jsonb;default:'[]'" json:"stops"` // Array of stop locations
	IsActive         bool       `gorm:"default:true" json:"is_active"`
}

// TransportAlert represents alerts for parents about bus status
type TransportAlert struct {
	BaseModel
	SchoolID         uuid.UUID          `gorm:"type:uuid;not null;index" json:"school_id"`
	RouteID          uuid.UUID          `gorm:"type:uuid;not null;index" json:"route_id"`
	AlertType        TransportAlertType `gorm:"type:varchar(20);not null" json:"alert_type"`
	Severity         string             `gorm:"size:20;not null;default:'info'" json:"severity"` // info, warning, critical
	Title            string             `gorm:"size:255;not null" json:"title"`
	Message          string             `gorm:"type:text;not null" json:"message"`
	AffectedStudents pq.StringArray     `gorm:"type:text[]" json:"affected_students"` // Student IDs
	EstimatedDelay   *int               `gorm:"type:integer" json:"estimated_delay_minutes,omitempty"`
	LocationLat      *float64           `gorm:"type:decimal(10,8)" json:"location_lat,omitempty"`
	LocationLng      *float64           `gorm:"type:decimal(11,8)" json:"location_lng,omitempty"`
	ResolvedAt       *time.Time         `json:"resolved_at,omitempty"`
	ResolvedBy       *uuid.UUID         `gorm:"type:uuid" json:"resolved_by,omitempty"`
	ResolutionNotes  *string            `gorm:"type:text" json:"resolution_notes,omitempty"`
	SentToParents    bool               `gorm:"default:false" json:"sent_to_parents"`
	SentAt           *time.Time         `json:"sent_at,omitempty"`
}

// StudentTransportAssignment represents a student's assignment to a transport route
type StudentTransportAssignment struct {
	ID               uuid.UUID  `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	SchoolID         uuid.UUID  `gorm:"type:uuid;not null" json:"school_id"`
	StudentID        uuid.UUID  `gorm:"type:uuid;not null;index" json:"student_id"`
	RouteID          uuid.UUID  `gorm:"type:uuid;not null" json:"route_id"`
	PickupStopID     string     `gorm:"size:50;not null" json:"pickup_stop_id"`
	DropoffStopID    string     `gorm:"size:50;not null" json:"dropoff_stop_id"`
	PickupTime       *time.Time `gorm:"type:timetz" json:"pickup_time,omitempty"`
	DropoffTime      *time.Time `gorm:"type:timetz" json:"dropoff_time,omitempty"`
	EffectiveFrom    time.Time  `gorm:"type:date;not null" json:"effective_from"`
	EffectiveUntil   *time.Time `gorm:"type:date" json:"effective_until,omitempty"`
	IsActive         bool       `gorm:"default:true" json:"is_active"`
	SpecialNeeds     *string    `gorm:"type:text" json:"special_needs,omitempty"`
	EmergencyContact *string    `gorm:"type:text" json:"emergency_contact,omitempty"`
	CreatedAt        time.Time  `json:"created_at"`
	UpdatedAt        time.Time  `json:"updated_at"`
}

// AttendanceAnalytics represents aggregated attendance data for reporting
type AttendanceAnalytics struct {
	ID                uuid.UUID  `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	SchoolID          uuid.UUID  `gorm:"type:uuid;not null;index" json:"school_id"`
	ClassID           *uuid.UUID `gorm:"type:uuid;index" json:"class_id,omitempty"`
	StudentID         *uuid.UUID `gorm:"type:uuid;index" json:"student_id,omitempty"`
	AnalyticsType     string     `gorm:"size:50;not null" json:"analytics_type"` // daily, weekly, monthly
	PeriodStart       time.Time  `gorm:"type:date;not null" json:"period_start"`
	PeriodEnd         time.Time  `gorm:"type:date;not null" json:"period_end"`
	TotalDays         int        `gorm:"type:integer" json:"total_days"`
	PresentDays       int        `gorm:"type:integer" json:"present_days"`
	AbsentDays        int        `gorm:"type:integer" json:"absent_days"`
	LateDays          int        `gorm:"type:integer" json:"late_days"`
	ExcusedDays       int        `gorm:"type:integer" json:"excused_days"`
	MedicalDays       int        `gorm:"type:integer" json:"medical_days"`
	AttendanceRate    float64    `gorm:"type:decimal(5,2)" json:"attendance_rate"`
	IsChronicAbsentee bool       `gorm:"default:false" json:"is_chronic_absentee"`
	TrendDirection    string     `gorm:"size:20" json:"trend_direction"` // improving, stable, declining
	CreatedAt         time.Time  `json:"created_at"`
	UpdatedAt         time.Time  `json:"updated_at"`
}

// BehaviorAnalytics represents aggregated behavior data for reporting
type BehaviorAnalytics struct {
	ID                uuid.UUID `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	SchoolID          uuid.UUID `gorm:"type:uuid;not null;index" json:"school_id"`
	StudentID         uuid.UUID `gorm:"type:uuid;not null;index" json:"student_id"`
	AnalyticsType     string    `gorm:"size:50;not null" json:"analytics_type"` // weekly, monthly, yearly
	PeriodStart       time.Time `gorm:"type:date;not null" json:"period_start"`
	PeriodEnd         time.Time `gorm:"type:date;not null" json:"period_end"`
	IncidentCount     int       `gorm:"type:integer" json:"incident_count"`
	MinorCount        int       `gorm:"type:integer" json:"minor_count"`
	ModerateCount     int       `gorm:"type:integer" json:"moderate_count"`
	MajorCount        int       `gorm:"type:integer" json:"major_count"`
	CriticalCount     int       `gorm:"type:integer" json:"critical_count"`
	MeritPointsEarned int       `gorm:"type:integer" json:"merit_points_earned"`
	DemeritPoints     int       `gorm:"type:integer" json:"demerit_points"`
	NetBehaviorScore  int       `gorm:"type:integer" json:"net_behavior_score"`
	DetentionCount    int       `gorm:"type:integer" json:"detention_count"`
	TrendDirection    string    `gorm:"size:20" json:"trend_direction"` // improving, stable, declining
	CreatedAt         time.Time `json:"created_at"`
	UpdatedAt         time.Time `json:"updated_at"`
}
