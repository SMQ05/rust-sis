package models

import (
	"time"

	"github.com/google/uuid"
)

// Course represents a subject/course definition
type Course struct {
	BaseModel
	TenantID      uuid.UUID `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID      uuid.UUID `gorm:"type:uuid;not null;index" json:"school_id"`
	Code          string    `gorm:"size:50;not null" json:"code"`
	Name          string    `gorm:"size:255;not null" json:"name"`
	Description   *string   `gorm:"type:text" json:"description,omitempty"`
	Credits       float64   `gorm:"type:decimal(4,2);default:1.0" json:"credits"`
	GradeLevel    *string   `gorm:"size:50" json:"grade_level,omitempty"`
	Department    *string   `gorm:"size:100" json:"department,omitempty"`
	Prerequisites JSONB     `gorm:"type:jsonb;default:'[]'" json:"prerequisites"` // Array of course IDs
	IsActive      bool      `gorm:"default:true" json:"is_active"`
	Metadata      JSONB     `gorm:"type:jsonb;default:'{}'" json:"metadata"`
}

// TableName specifies the table name for Course
func (Course) TableName() string {
	return "courses"
}

// CourseOffering represents a specific instance of a course for a term
type CourseOffering struct {
	BaseModel
	TenantID      uuid.UUID  `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID      uuid.UUID  `gorm:"type:uuid;not null;index" json:"school_id"`
	CourseID      uuid.UUID  `gorm:"type:uuid;not null;index" json:"course_id"`
	Course        Course     `gorm:"foreignKey:CourseID" json:"course,omitempty"`
	TermID        uuid.UUID  `gorm:"type:uuid;not null;index" json:"term_id"`
	TeacherID     uuid.UUID  `gorm:"type:uuid;not null;index" json:"teacher_id"`
	Teacher       User       `gorm:"foreignKey:TeacherID" json:"teacher,omitempty"`
	ClassID       *uuid.UUID `gorm:"type:uuid;index" json:"class_id,omitempty"`
	Section       *string    `gorm:"size:50" json:"section,omitempty"`
	MaxEnrollment int        `gorm:"type:integer;default:30" json:"max_enrollment"`
	Room          *string    `gorm:"size:50" json:"room,omitempty"`
	Schedule      JSONB      `gorm:"type:jsonb;default:'[]'" json:"schedule"` // [{day, start_time, end_time}]
	StartDate     *time.Time `gorm:"type:date" json:"start_date,omitempty"`
	EndDate       *time.Time `gorm:"type:date" json:"end_date,omitempty"`
	IsActive      bool       `gorm:"default:true" json:"is_active"`
	Syllabus      *string    `gorm:"type:text" json:"syllabus,omitempty"`
	Materials     JSONB      `gorm:"type:jsonb;default:'[]'" json:"materials"`
}

// TableName specifies the table name for CourseOffering
func (CourseOffering) TableName() string {
	return "course_offerings"
}

// CourseEnrollment links students to course offerings
type CourseEnrollment struct {
	ID               uuid.UUID      `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	TenantID         uuid.UUID      `gorm:"type:uuid;not null;index" json:"tenant_id"`
	CourseOfferingID uuid.UUID      `gorm:"type:uuid;not null;index" json:"course_offering_id"`
	CourseOffering   CourseOffering `gorm:"foreignKey:CourseOfferingID" json:"course_offering,omitempty"`
	StudentID        uuid.UUID      `gorm:"type:uuid;not null;index" json:"student_id"`
	Student          User           `gorm:"foreignKey:StudentID" json:"student,omitempty"`
	EnrolledAt       time.Time      `gorm:"default:NOW()" json:"enrolled_at"`
	DroppedAt        *time.Time     `json:"dropped_at,omitempty"`
	EnrollmentStatus string         `gorm:"size:20;default:'active'" json:"enrollment_status"` // active, dropped, completed
	FinalGrade       *string        `gorm:"size:5" json:"final_grade,omitempty"`
	FinalScore       *float64       `gorm:"type:decimal(5,2)" json:"final_score,omitempty"`
	Comments         *string        `gorm:"type:text" json:"comments,omitempty"`
	CreatedAt        time.Time      `json:"created_at"`
	UpdatedAt        time.Time      `json:"updated_at"`
}

// TableName specifies the table name for CourseEnrollment
func (CourseEnrollment) TableName() string {
	return "course_enrollments"
}

// GradebookEntry represents an assignment/test score entry
type GradebookEntry struct {
	BaseModel
	TenantID         uuid.UUID  `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID         uuid.UUID  `gorm:"type:uuid;not null;index" json:"school_id"`
	CourseOfferingID uuid.UUID  `gorm:"type:uuid;not null;index" json:"course_offering_id"`
	StudentID        uuid.UUID  `gorm:"type:uuid;not null;index" json:"student_id"`
	Student          User       `gorm:"foreignKey:StudentID" json:"student,omitempty"`
	AssignmentID     *uuid.UUID `gorm:"type:uuid;index" json:"assignment_id,omitempty"`
	Title            string     `gorm:"size:255;not null" json:"title"`
	EntryType        string     `gorm:"size:50;not null" json:"entry_type"` // assignment, quiz, test, exam, project, participation, etc.
	Score            float64    `gorm:"type:decimal(6,2);not null" json:"score"`
	MaxScore         float64    `gorm:"type:decimal(6,2);not null" json:"max_score"`
	Percentage       float64    `gorm:"type:decimal(5,2)" json:"percentage"`
	GradeLetter      *string    `gorm:"size:5" json:"grade_letter,omitempty"`
	Weight           float64    `gorm:"type:decimal(4,2);default:1.0" json:"weight"`
	Category         *string    `gorm:"size:50" json:"category,omitempty"` // homework, quizzes, exams, final
	DueDate          *time.Time `gorm:"type:date" json:"due_date,omitempty"`
	GradedAt         *time.Time `json:"graded_at,omitempty"`
	GradedBy         *uuid.UUID `gorm:"type:uuid" json:"graded_by,omitempty"`
	Grader           *User      `gorm:"foreignKey:GradedBy" json:"grader,omitempty"`
	IsExcused        bool       `gorm:"default:false" json:"is_excused"`
	IsMissing        bool       `gorm:"default:false" json:"is_missing"`
	IsLate           bool       `gorm:"default:false" json:"is_late"`
	Comments         *string    `gorm:"type:text" json:"comments,omitempty"`
	PrivateNotes     *string    `gorm:"type:text" json:"private_notes,omitempty"` // Teacher-only notes
}

// TableName specifies the table name for GradebookEntry
func (GradebookEntry) TableName() string {
	return "gradebook_entries"
}

// GradeScale represents a customizable grading scale
type GradeScale struct {
	BaseModel
	TenantID     uuid.UUID  `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID     uuid.UUID  `gorm:"type:uuid;not null;index" json:"school_id"`
	Name         string     `gorm:"size:100;not null" json:"name"`
	IsDefault    bool       `gorm:"default:false" json:"is_default"`
	Scales       JSONBArray `gorm:"type:jsonb;not null" json:"scales"`                // [{grade: "A", min_percent: 90, max_percent: 100, gpa_points: 4.0}]
	GradingType  string     `gorm:"size:20;default:'percentage'" json:"grading_type"` // percentage, points, standards
	PassingGrade string     `gorm:"size:5;default:'D'" json:"passing_grade"`
	IsActive     bool       `gorm:"default:true" json:"is_active"`
}

// TableName specifies the table name for GradeScale
func (GradeScale) TableName() string {
	return "grade_scales"
}

// Standard represents an educational standard (ISTE, Common Core, etc.)
type Standard struct {
	BaseModel
	TenantID        uuid.UUID  `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID        uuid.UUID  `gorm:"type:uuid;not null;index" json:"school_id"`
	StandardCode    string     `gorm:"size:50;not null" json:"standard_code"` // e.g., "CCSS.MATH.7.EE.1"
	StandardSet     string     `gorm:"size:100;not null" json:"standard_set"` // e.g., "Common Core", "ISTE", "NGSS"
	Subject         string     `gorm:"size:100;not null" json:"subject"`
	GradeLevel      *string    `gorm:"size:50" json:"grade_level,omitempty"`
	Description     string     `gorm:"type:text;not null" json:"description"`
	LearningOutcome string     `gorm:"type:text" json:"learning_outcome,omitempty"`
	ParentID        *uuid.UUID `gorm:"type:uuid;index" json:"parent_id,omitempty"`
	IsActive        bool       `gorm:"default:true" json:"is_active"`
}

// TableName specifies the table name for Standard
func (Standard) TableName() string {
	return "standards"
}

// StandardAlignment links assignments to standards
type StandardAlignment struct {
	ID                 uuid.UUID `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	TenantID           uuid.UUID `gorm:"type:uuid;not null;index" json:"tenant_id"`
	StandardID         uuid.UUID `gorm:"type:uuid;not null;index" json:"standard_id"`
	Standard           Standard  `gorm:"foreignKey:StandardID" json:"standard,omitempty"`
	AlignableType      string    `gorm:"size:50;not null" json:"alignable_type"` // assignment, course, gradebook_entry
	AlignableID        uuid.UUID `gorm:"type:uuid;not null;index" json:"alignable_id"`
	AlignmentType      string    `gorm:"size:20;default:'primary'" json:"alignment_type"`         // primary, secondary
	MasteryExpectation string    `gorm:"size:20;default:'proficient'" json:"mastery_expectation"` // novice, developing, proficient, advanced
	CreatedAt          time.Time `json:"created_at"`
	CreatedBy          uuid.UUID `gorm:"type:uuid;not null" json:"created_by"`
}

// TableName specifies the table name for StandardAlignment
func (StandardAlignment) TableName() string {
	return "standard_alignments"
}

// Transcript represents a student academic record summary
type Transcript struct {
	BaseModel
	TenantID       uuid.UUID  `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID       uuid.UUID  `gorm:"type:uuid;not null;index" json:"school_id"`
	StudentID      uuid.UUID  `gorm:"type:uuid;not null;uniqueIndex" json:"student_id"`
	Student        User       `gorm:"foreignKey:StudentID" json:"student,omitempty"`
	AcademicYear   string     `gorm:"size:20;not null" json:"academic_year"`
	GradeLevel     string     `gorm:"size:50;not null" json:"grade_level"`
	TotalCredits   float64    `gorm:"type:decimal(6,2);default:0" json:"total_credits"`
	CumulativeGPA  float64    `gorm:"type:decimal(3,2);default:0" json:"cumulative_gpa"`
	WeightedGPA    float64    `gorm:"type:decimal(3,2);default:0" json:"weighted_gpa"`
	ClassRank      *int       `json:"class_rank,omitempty"`
	ClassSize      *int       `json:"class_size,omitempty"`
	GraduationDate *time.Time `gorm:"type:date" json:"graduation_date,omitempty"`
	DiplomaType    *string    `gorm:"size:50" json:"diploma_type,omitempty"`
	Status         string     `gorm:"size:20;default:'active'" json:"status"` // active, graduated, withdrawn, transferred
	VerifiedBy     *uuid.UUID `gorm:"type:uuid" json:"verified_by,omitempty"`
	VerifiedAt     *time.Time `json:"verified_at,omitempty"`
}

// TableName specifies the table name for Transcript
func (Transcript) TableName() string {
	return "transcripts"
}

// TranscriptEntry represents individual course records in a transcript
type TranscriptEntry struct {
	ID            uuid.UUID `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	TenantID      uuid.UUID `gorm:"type:uuid;not null;index" json:"tenant_id"`
	TranscriptID  uuid.UUID `gorm:"type:uuid;not null;index" json:"transcript_id"`
	CourseID      uuid.UUID `gorm:"type:uuid;not null" json:"course_id"`
	CourseName    string    `gorm:"size:255;not null" json:"course_name"`
	CourseCode    string    `gorm:"size:50;not null" json:"course_code"`
	AcademicYear  string    `gorm:"size:20;not null" json:"academic_year"`
	Term          string    `gorm:"size:50;not null" json:"term"` // Fall, Spring, Summer, etc.
	Credits       float64   `gorm:"type:decimal(4,2);not null" json:"credits"`
	GradeLetter   string    `gorm:"size:5;not null" json:"grade_letter"`
	GradePoints   float64   `gorm:"type:decimal(3,2);not null" json:"grade_points"`
	Percentage    *float64  `gorm:"type:decimal(5,2)" json:"percentage,omitempty"`
	IsWeighted    bool      `gorm:"default:false" json:"is_weighted"`
	TeacherName   *string   `gorm:"size:255" json:"teacher_name,omitempty"`
	SchoolName    *string   `gorm:"size:255" json:"school_name,omitempty"`
	SchoolAddress *string   `gorm:"type:text" json:"school_address,omitempty"`
	CreatedAt     time.Time `json:"created_at"`
	UpdatedAt     time.Time `json:"updated_at"`
}

// TableName specifies the table name for TranscriptEntry
func (TranscriptEntry) TableName() string {
	return "transcript_entries"
}

// ReportCard represents term report cards with grades
type ReportCard struct {
	BaseModel
	TenantID       uuid.UUID  `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID       uuid.UUID  `gorm:"type:uuid;not null;index" json:"school_id"`
	StudentID      uuid.UUID  `gorm:"type:uuid;not null;index" json:"student_id"`
	Student        User       `gorm:"foreignKey:StudentID" json:"student,omitempty"`
	AcademicYear   string     `gorm:"size:20;not null" json:"academic_year"`
	Term           string     `gorm:"size:50;not null" json:"term"`
	GradeLevel     string     `gorm:"size:50;not null" json:"grade_level"`
	TermGPA        float64    `gorm:"type:decimal(3,2);default:0" json:"term_gpa"`
	CumulativeGPA  float64    `gorm:"type:decimal(3,2);default:0" json:"cumulative_gpa"`
	TotalCredits   float64    `gorm:"type:decimal(6,2);default:0" json:"total_credits"`
	AttendanceDays int        `gorm:"type:integer;default:0" json:"attendance_days"`
	Absences       int        `gorm:"type:integer;default:0" json:"absences"`
	Tardies        int        `gorm:"type:integer;default:0" json:"tardies"`
	Status         string     `gorm:"size:20;default:'draft'" json:"status"` // draft, published, archived
	PublishedAt    *time.Time `json:"published_at,omitempty"`
	PublishedBy    *uuid.UUID `gorm:"type:uuid" json:"published_by,omitempty"`
	Comments       *string    `gorm:"type:text" json:"comments,omitempty"`
}

// TableName specifies the table name for ReportCard
func (ReportCard) TableName() string {
	return "report_cards"
}

// ReportCardEntry represents individual course grades in a report card
type ReportCardEntry struct {
	ID              uuid.UUID `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	TenantID        uuid.UUID `gorm:"type:uuid;not null;index" json:"tenant_id"`
	ReportCardID    uuid.UUID `gorm:"type:uuid;not null;index" json:"report_card_id"`
	CourseID        uuid.UUID `gorm:"type:uuid;not null" json:"course_id"`
	CourseName      string    `gorm:"size:255;not null" json:"course_name"`
	TeacherID       uuid.UUID `gorm:"type:uuid;not null" json:"teacher_id"`
	TeacherName     string    `gorm:"size:255;not null" json:"teacher_name"`
	GradeLetter     string    `gorm:"size:5;not null" json:"grade_letter"`
	Percentage      float64   `gorm:"type:decimal(5,2)" json:"percentage"`
	EffortGrade     *string   `gorm:"size:5" json:"effort_grade,omitempty"`
	ConductGrade    *string   `gorm:"size:5" json:"conduct_grade,omitempty"`
	Comments        *string   `gorm:"type:text" json:"comments,omitempty"`
	Absences        int       `gorm:"type:integer;default:0" json:"absences"`
	Tardies         int       `gorm:"type:integer;default:0" json:"tardies"`
	StandardsGrades JSONB     `gorm:"type:jsonb;default:'{}'" json:"standards_grades"` // Standards-based grades
	CreatedAt       time.Time `json:"created_at"`
	UpdatedAt       time.Time `json:"updated_at"`
}

// TableName specifies the table name for ReportCardEntry
func (ReportCardEntry) TableName() string {
	return "report_card_entries"
}

// Schedule represents class schedules with time slots
type Schedule struct {
	BaseModel
	TenantID      uuid.UUID  `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID      uuid.UUID  `gorm:"type:uuid;not null;index" json:"school_id"`
	Name          string     `gorm:"size:100;not null" json:"name"`
	AcademicYear  string     `gorm:"size:20;not null" json:"academic_year"`
	Term          string     `gorm:"size:50;not null" json:"term"`
	ScheduleType  string     `gorm:"size:20;default:'weekly'" json:"schedule_type"` // weekly, rotating, block
	EffectiveDate time.Time  `gorm:"type:date;not null" json:"effective_date"`
	EndDate       *time.Time `gorm:"type:date" json:"end_date,omitempty"`
	IsDefault     bool       `gorm:"default:false" json:"is_default"`
	IsActive      bool       `gorm:"default:true" json:"is_active"`
	Periods       JSONB      `gorm:"type:jsonb;not null" json:"periods"` // [{period: 1, start_time: "08:00", end_time: "08:50", name: "Period 1"}]
}

// TableName specifies the table name for Schedule
func (Schedule) TableName() string {
	return "schedules"
}

// ScheduleEntry represents individual class time slots
type ScheduleEntry struct {
	ID               uuid.UUID `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	TenantID         uuid.UUID `gorm:"type:uuid;not null;index" json:"tenant_id"`
	ScheduleID       uuid.UUID `gorm:"type:uuid;not null;index" json:"schedule_id"`
	CourseOfferingID uuid.UUID `gorm:"type:uuid;not null;index" json:"course_offering_id"`
	DayOfWeek        int       `gorm:"type:integer;not null" json:"day_of_week"` // 0=Sunday, 1=Monday, etc.
	PeriodNumber     *int      `json:"period_number,omitempty"`
	StartTime        string    `gorm:"size:10;not null" json:"start_time"` // HH:MM format
	EndTime          string    `gorm:"size:10;not null" json:"end_time"`   // HH:MM format
	Room             *string   `gorm:"size:50" json:"room,omitempty"`
	IsActive         bool      `gorm:"default:true" json:"is_active"`
	CreatedAt        time.Time `json:"created_at"`
	UpdatedAt        time.Time `json:"updated_at"`
}

// TableName specifies the table name for ScheduleEntry
func (ScheduleEntry) TableName() string {
	return "schedule_entries"
}

// IEP (Individualized Education Program) for special needs students
type IEP struct {
	BaseModel
	TenantID             uuid.UUID  `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID             uuid.UUID  `gorm:"type:uuid;not null;index" json:"school_id"`
	StudentID            uuid.UUID  `gorm:"type:uuid;not null;uniqueIndex" json:"student_id"`
	Student              User       `gorm:"foreignKey:StudentID" json:"student,omitempty"`
	CaseManagerID        uuid.UUID  `gorm:"type:uuid;not null" json:"case_manager_id"`
	CaseManager          User       `gorm:"foreignKey:CaseManagerID" json:"case_manager,omitempty"`
	DisabilityCategories JSONB      `gorm:"type:jsonb;default:'[]'" json:"disability_categories"`
	PresentLevels        string     `gorm:"type:text;not null" json:"present_levels"`      // Present levels of academic achievement
	Goals                JSONB      `gorm:"type:jsonb;not null" json:"goals"`              // [{goal: "...", criteria: "...", method: "..."}]
	Services             JSONB      `gorm:"type:jsonb;default:'[]'" json:"services"`       // [{service: "Speech Therapy", frequency: "2x/week", duration: "30min"}]
	Accommodations       JSONB      `gorm:"type:jsonb;default:'[]'" json:"accommodations"` // [{type: "testing", description: "..."}]
	Modifications        JSONB      `gorm:"type:jsonb;default:'[]'" json:"modifications"`
	StartDate            time.Time  `gorm:"type:date;not null" json:"start_date"`
	EndDate              time.Time  `gorm:"type:date;not null" json:"end_date"`
	ReviewDate           *time.Time `gorm:"type:date" json:"review_date,omitempty"`
	AnnualReviewDate     time.Time  `gorm:"type:date;not null" json:"annual_review_date"`
	TriennialDue         time.Time  `gorm:"type:date;not null" json:"triennial_due"`
	Status               string     `gorm:"size:20;default:'active'" json:"status"` // active, pending, expired, discontinued
	LastReviewedAt       *time.Time `json:"last_reviewed_at,omitempty"`
	LastReviewedBy       *uuid.UUID `gorm:"type:uuid" json:"last_reviewed_by,omitempty"`
}

// TableName specifies the table name for IEP
func (IEP) TableName() string {
	return "ieps"
}

// IEPMeeting tracks IEP meeting history
type IEPMeeting struct {
	BaseModel
	TenantID      uuid.UUID  `gorm:"type:uuid;not null;index" json:"tenant_id"`
	IEPID         uuid.UUID  `gorm:"type:uuid;not null;index" json:"iep_id"`
	MeetingType   string     `gorm:"size:50;not null" json:"meeting_type"` // annual, triennial, review, emergency
	ScheduledDate time.Time  `gorm:"type:date;not null" json:"scheduled_date"`
	ScheduledTime *string    `gorm:"size:10" json:"scheduled_time,omitempty"`
	Location      *string    `gorm:"size:255" json:"location,omitempty"`
	Attendees     JSONB      `gorm:"type:jsonb;default:'[]'" json:"attendees"` // [{name: "...", role: "...", attended: true}]
	Agenda        *string    `gorm:"type:text" json:"agenda,omitempty"`
	Notes         *string    `gorm:"type:text" json:"notes,omitempty"`
	Status        string     `gorm:"size:20;default:'scheduled'" json:"status"` // scheduled, completed, cancelled, rescheduled
	CompletedAt   *time.Time `json:"completed_at,omitempty"`
}

// TableName specifies the table name for IEPMeeting
func (IEPMeeting) TableName() string {
	return "iep_meetings"
}

// StudentNote represents teacher notes on students
type StudentNote struct {
	BaseModel
	TenantID            uuid.UUID  `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID            uuid.UUID  `gorm:"type:uuid;not null;index" json:"school_id"`
	StudentID           uuid.UUID  `gorm:"type:uuid;not null;index" json:"student_id"`
	Student             User       `gorm:"foreignKey:StudentID" json:"student,omitempty"`
	AuthorID            uuid.UUID  `gorm:"type:uuid;not null;index" json:"author_id"`
	Author              User       `gorm:"foreignKey:AuthorID" json:"author,omitempty"`
	NoteType            string     `gorm:"size:50;not null" json:"note_type"` // academic, behavioral, attendance, medical, general
	Title               *string    `gorm:"size:255" json:"title,omitempty"`
	Content             string     `gorm:"type:text;not null" json:"content"`
	Priority            string     `gorm:"size:20;default:'normal'" json:"priority"` // low, normal, high, urgent
	IsConfidential      bool       `gorm:"default:false" json:"is_confidential"`
	IsSharedWithParents bool       `gorm:"default:false" json:"is_shared_with_parents"`
	FollowUpDate        *time.Time `gorm:"type:date" json:"follow_up_date,omitempty"`
	FollowUpRequired    bool       `gorm:"default:false" json:"follow_up_required"`
	FollowUpCompleted   bool       `gorm:"default:false" json:"follow_up_completed"`
	Attachments         JSONB      `gorm:"type:jsonb;default:'[]'" json:"attachments"`
}

// TableName specifies the table name for StudentNote
func (StudentNote) TableName() string {
	return "student_notes"
}

// AcademicTerm represents academic terms/semesters
type AcademicTerm struct {
	BaseModel
	TenantID       uuid.UUID `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID       uuid.UUID `gorm:"type:uuid;not null;index" json:"school_id"`
	Name           string    `gorm:"size:100;not null" json:"name"`
	AcademicYear   string    `gorm:"size:20;not null" json:"academic_year"`
	TermCode       string    `gorm:"size:20;not null" json:"term_code"` // e.g., "F24", "S25"
	StartDate      time.Time `gorm:"type:date;not null" json:"start_date"`
	EndDate        time.Time `gorm:"type:date;not null" json:"end_date"`
	GradingPeriods JSONB     `gorm:"type:jsonb;default:'[]'" json:"grading_periods"`
	IsActive       bool      `gorm:"default:true" json:"is_active"`
	IsCurrent      bool      `gorm:"default:false" json:"is_current"`
}

// TableName specifies the table name for AcademicTerm
func (AcademicTerm) TableName() string {
	return "academic_terms"
}

// StandardsBasedGrade tracks mastery levels for standards-based grading
type StandardsBasedGrade struct {
	BaseModel
	TenantID         uuid.UUID `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID         uuid.UUID `gorm:"type:uuid;not null;index" json:"school_id"`
	StudentID        uuid.UUID `gorm:"type:uuid;not null;index" json:"student_id"`
	Student          User      `gorm:"foreignKey:StudentID" json:"student,omitempty"`
	StandardID       uuid.UUID `gorm:"type:uuid;not null;index" json:"standard_id"`
	Standard         Standard  `gorm:"foreignKey:StandardID" json:"standard,omitempty"`
	CourseOfferingID uuid.UUID `gorm:"type:uuid;not null;index" json:"course_offering_id"`
	MasteryLevel     string    `gorm:"size:20;not null" json:"mastery_level"`   // novice, developing, proficient, advanced
	Evidence         JSONB     `gorm:"type:jsonb;default:'[]'" json:"evidence"` // [{type: "assignment", id: "...", score: "..."}]
	AssessmentDate   time.Time `gorm:"type:date;not null" json:"assessment_date"`
	AssessedBy       uuid.UUID `gorm:"type:uuid;not null" json:"assessed_by"`
	Assessor         User      `gorm:"foreignKey:AssessedBy" json:"assessor,omitempty"`
	Comments         *string   `gorm:"type:text" json:"comments,omitempty"`
}

// TableName specifies the table name for StandardsBasedGrade
func (StandardsBasedGrade) TableName() string {
	return "standards_based_grades"
}

// GPACalculation stores GPA calculation history
type GPACalculation struct {
	ID              uuid.UUID `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	TenantID        uuid.UUID `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID        uuid.UUID `gorm:"type:uuid;not null;index" json:"school_id"`
	StudentID       uuid.UUID `gorm:"type:uuid;not null;index" json:"student_id"`
	AcademicYear    string    `gorm:"size:20;not null" json:"academic_year"`
	Term            *string   `gorm:"size:50" json:"term,omitempty"`
	GPA             float64   `gorm:"type:decimal(3,2);not null" json:"gpa"`
	WeightedGPA     float64   `gorm:"type:decimal(3,2);not null" json:"weighted_gpa"`
	TotalCredits    float64   `gorm:"type:decimal(6,2);not null" json:"total_credits"`
	TotalPoints     float64   `gorm:"type:decimal(8,2);not null" json:"total_points"`
	CourseCount     int       `gorm:"type:integer;not null" json:"course_count"`
	CalculationDate time.Time `json:"calculation_date"`
	CalculatedBy    uuid.UUID `gorm:"type:uuid;not null" json:"calculated_by"`
	GradeScaleUsed  uuid.UUID `gorm:"type:uuid;not null" json:"grade_scale_used"`
}

// TableName specifies the table name for GPACalculation
func (GPACalculation) TableName() string {
	return "gpa_calculations"
}

// ClassRanking stores class ranking information
type ClassRanking struct {
	ID            uuid.UUID `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	TenantID      uuid.UUID `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID      uuid.UUID `gorm:"type:uuid;not null;index" json:"school_id"`
	AcademicYear  string    `gorm:"size:20;not null" json:"academic_year"`
	GradeLevel    string    `gorm:"size:50;not null" json:"grade_level"`
	StudentID     uuid.UUID `gorm:"type:uuid;not null;index" json:"student_id"`
	Rank          int       `gorm:"type:integer;not null" json:"rank"`
	ClassSize     int       `gorm:"type:integer;not null" json:"class_size"`
	Percentile    float64   `gorm:"type:decimal(5,2)" json:"percentile"`
	CumulativeGPA float64   `gorm:"type:decimal(3,2)" json:"cumulative_gpa"`
	TotalCredits  float64   `gorm:"type:decimal(6,2)" json:"total_credits"`
	CalculatedAt  time.Time `json:"calculated_at"`
	CalculatedBy  uuid.UUID `gorm:"type:uuid;not null" json:"calculated_by"`
}

// TableName specifies the table name for ClassRanking
func (ClassRanking) TableName() string {
	return "class_rankings"
}
