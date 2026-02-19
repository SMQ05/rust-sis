package models

import (
	"time"

	"github.com/google/uuid"
)

// BloodType enum for student health records
type BloodType string

const (
	BloodTypeAPlus    BloodType = "A+"
	BloodTypeAMinus   BloodType = "A-"
	BloodTypeBPlus    BloodType = "B+"
	BloodTypeBMinus   BloodType = "B-"
	BloodTypeABPlus   BloodType = "AB+"
	BloodTypeABMinus  BloodType = "AB-"
	BloodTypeOPlus    BloodType = "O+"
	BloodTypeOMinus   BloodType = "O-"
	BloodTypeUnknown  BloodType = "unknown"
)

// AllergySeverity enum
type AllergySeverity string

const (
	AllergySeverityMild     AllergySeverity = "mild"
	AllergySeverityModerate AllergySeverity = "moderate"
	AllergySeveritySevere   AllergySeverity = "severe"
	AllergySeverityCritical AllergySeverity = "critical"
)

// AllergyType enum
type AllergyType string

const (
	AllergyTypeFood     AllergyType = "food"
	AllergyTypeDrug     AllergyType = "drug"
	AllergyTypeEnvironmental AllergyType = "environmental"
	AllergyTypeInsect   AllergyType = "insect"
	AllergyTypeLatex    AllergyType = "latex"
	AllergyTypeOther    AllergyType = "other"
)

// ConditionStatus enum
type ConditionStatus string

const (
	ConditionStatusActive    ConditionStatus = "active"
	ConditionStatusManaged   ConditionStatus = "managed"
	ConditionStatusResolved  ConditionStatus = "resolved"
	ConditionStatusChronic   ConditionStatus = "chronic"
)

// MedicationFrequency enum
type MedicationFrequency string

const (
	MedicationFrequencyOnce      MedicationFrequency = "once"
	MedicationFrequencyDaily     MedicationFrequency = "daily"
	MedicationFrequencyBID       MedicationFrequency = "BID"       // Twice daily
	MedicationFrequencyTID       MedicationFrequency = "TID"       // Three times daily
	MedicationFrequencyQID       MedicationFrequency = "QID"       // Four times daily
	MedicationFrequencyPRN       MedicationFrequency = "PRN"       // As needed
	MedicationFrequencyWeekly    MedicationFrequency = "weekly"
	MedicationFrequencyMonthly   MedicationFrequency = "monthly"
	MedicationFrequencyCustom    MedicationFrequency = "custom"
)

// VisitType enum for health visits
type VisitType string

const (
	VisitTypeIllness       VisitType = "illness"
	VisitTypeInjury        VisitType = "injury"
	VisitTypeMedication    VisitType = "medication"
	VisitTypeCheckup       VisitType = "checkup"
	VisitTypeEmergency     VisitType = "emergency"
	VisitTypeFollowUp      VisitType = "follow_up"
	VisitTypeChronicCare   VisitType = "chronic_care"
	VisitTypeOther         VisitType = "other"
)

// VisitOutcome enum
type VisitOutcome string

const (
	VisitOutcomeReturnedToClass VisitOutcome = "returned_to_class"
	VisitOutcomeSentHome        VisitOutcome = "sent_home"
	VisitOutcomeHospitalReferral VisitOutcome = "hospital_referral"
	VisitOutcomeParentCalled    VisitOutcome = "parent_called"
	VisitOutcomeEmergencyServices VisitOutcome = "emergency_services"
	VisitOutcomeRestInOffice    VisitOutcome = "rest_in_office"
)

// VaccinationStatus enum
type VaccinationStatus string

const (
	VaccinationStatusCompleted  VaccinationStatus = "completed"
	VaccinationStatusPending    VaccinationStatus = "pending"
	VaccinationStatusOverdue    VaccinationStatus = "overdue"
	VaccinationStatusExempt     VaccinationStatus = "exempt"
	VaccinationStatusDeclined   VaccinationStatus = "declined"
)

// StudentHealthRecord represents a student's comprehensive health profile
// HIPAA compliance: Contains PHI - encryption at rest required
type StudentHealthRecord struct {
	BaseModel
	TenantID           uuid.UUID    `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID           uuid.UUID    `gorm:"type:uuid;not null;index" json:"school_id"`
	StudentID          uuid.UUID    `gorm:"type:uuid;not null;uniqueIndex" json:"student_id"`
	Student            User         `gorm:"foreignKey:StudentID" json:"student,omitempty"`
	
	// Basic Health Info
	BloodType          BloodType    `gorm:"type:varchar(10)" json:"blood_type,omitempty"`
	HeightCm           *float64     `gorm:"type:decimal(5,2)" json:"height_cm,omitempty"`
	WeightKg           *float64     `gorm:"type:decimal(5,2)" json:"weight_kg,omitempty"`
	BMI                *float64     `gorm:"type:decimal(4,2)" json:"bmi,omitempty"`
	
	// Emergency Information
	PrimaryPhysicianName     *string `gorm:"size:255" json:"primary_physician_name,omitempty"`
	PrimaryPhysicianPhone    *string `gorm:"size:50" json:"primary_physician_phone,omitempty"`
	PreferredHospital        *string `gorm:"size:255" json:"preferred_hospital,omitempty"`
	PreferredHospitalPhone   *string `gorm:"size:50" json:"preferred_hospital_phone,omitempty"`
	
	// Consent and Permissions
	MedicalConsentSigned     bool    `gorm:"default:false" json:"medical_consent_signed"`
	MedicationConsentSigned  bool    `gorm:"default:false" json:"medication_consent_signed"`
	EmergencyTreatmentConsent bool   `gorm:"default:false" json:"emergency_treatment_consent"`
	PhotoConsent             bool    `gorm:"default:false" json:"photo_consent"`
	
	// HIPAA Audit Fields
	LastAccessedAt           *time.Time `json:"last_accessed_at,omitempty"`
	LastAccessedBy           *uuid.UUID `gorm:"type:uuid" json:"last_accessed_by,omitempty"`
	AccessCount              int        `gorm:"default:0" json:"access_count"`
	
	// Record Status
	IsActive                 bool       `gorm:"default:true" json:"is_active"`
	ConfidentialNotes        *string    `gorm:"type:text" json:"confidential_notes,omitempty"` // Nurse-only notes
	
	// Relationships
	Allergies                []Allergy          `gorm:"foreignKey:StudentID" json:"allergies,omitempty"`
	MedicalConditions        []MedicalCondition `gorm:"foreignKey:StudentID" json:"medical_conditions,omitempty"`
	Medications              []Medication       `gorm:"foreignKey:StudentID" json:"medications,omitempty"`
	Vaccinations             []VaccinationRecord `gorm:"foreignKey:StudentID" json:"vaccinations,omitempty"`
	EmergencyContacts        []EmergencyContact  `gorm:"foreignKey:StudentID" json:"emergency_contacts,omitempty"`
	HealthVisits             []HealthVisit       `gorm:"foreignKey:StudentID" json:"health_visits,omitempty"`
}

// TableName specifies the table name for StudentHealthRecord
func (StudentHealthRecord) TableName() string {
	return "student_health_records"
}

// VaccinationRecord tracks immunization history
type VaccinationRecord struct {
	BaseModel
	TenantID        uuid.UUID         `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID        uuid.UUID         `gorm:"type:uuid;not null;index" json:"school_id"`
	StudentID       uuid.UUID         `gorm:"type:uuid;not null;index" json:"student_id"`
	
	VaccineName     string            `gorm:"size:255;not null" json:"vaccine_name"`
	VaccineCode     string            `gorm:"size:50" json:"vaccine_code,omitempty"` // CDC/ WHO code
	DoseNumber      int               `gorm:"default:1" json:"dose_number"`
	TotalDoses      int               `gorm:"default:1" json:"total_doses"`
	
	DateAdministered time.Time        `gorm:"type:date;not null" json:"date_administered"`
	DateValidUntil   *time.Time       `gorm:"type:date" json:"date_valid_until,omitempty"`
	
	AdministeredBy   *string          `gorm:"size:255" json:"administered_by,omitempty"`
	AdministeredAt   *string          `gorm:"size:255" json:"administered_at,omitempty"` // Clinic/Hospital name
	LotNumber        *string          `gorm:"size:100" json:"lot_number,omitempty"`
	
	Status           VaccinationStatus `gorm:"type:varchar(20);default:'completed'" json:"status"`
	ExemptionReason  *string          `gorm:"type:text" json:"exemption_reason,omitempty"`
	ExemptionValidUntil *time.Time    `gorm:"type:date" json:"exemption_valid_until,omitempty"`
	
	DocumentURL      *string          `gorm:"type:text" json:"document_url,omitempty"` // Vaccination card scan
	VerifiedBy       *uuid.UUID       `gorm:"type:uuid" json:"verified_by,omitempty"`
	VerifiedAt       *time.Time       `json:"verified_at,omitempty"`
	Notes            *string          `gorm:"type:text" json:"notes,omitempty"`
}

// TableName specifies the table name for VaccinationRecord
func (VaccinationRecord) TableName() string {
	return "vaccination_records"
}

// Allergy tracks student allergies with severity levels
type Allergy struct {
	BaseModel
	TenantID         uuid.UUID       `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID         uuid.UUID       `gorm:"type:uuid;not null;index" json:"school_id"`
	StudentID        uuid.UUID       `gorm:"type:uuid;not null;index" json:"student_id"`
	
	AllergyType      AllergyType     `gorm:"type:varchar(20);not null" json:"allergy_type"`
	Allergen         string          `gorm:"size:255;not null" json:"allergen"` // e.g., "Peanuts", "Penicillin"
	Severity         AllergySeverity `gorm:"type:varchar(20);not null" json:"severity"`
	
	// Reaction details
	ReactionDescription string       `gorm:"type:text" json:"reaction_description"` // What happens when exposed
	OnsetTime           *string      `gorm:"size:100" json:"onset_time,omitempty"` // e.g., "Within minutes", "2 hours"
	
	// Management
	Treatment         *string        `gorm:"type:text" json:"treatment,omitempty"` // Emergency treatment
	AvoidanceMeasures *string        `gorm:"type:text" json:"avoidance_measures,omitempty"`
	EpiPenRequired    bool           `gorm:"default:false" json:"epipen_required"`
	EpiPenLocation    *string        `gorm:"size:255" json:"epipen_location,omitempty"` // Where EpiPen is stored
	
	// Cafeteria alerts
	CafeteriaAlert    bool           `gorm:"default:true" json:"cafeteria_alert"`
	KitchenAlert      bool           `gorm:"default:true" json:"kitchen_alert"`
	
	DiagnosedBy       *string        `gorm:"size:255" json:"diagnosed_by,omitempty"`
	DiagnosedDate     *time.Time     `gorm:"type:date" json:"diagnosed_date,omitempty"`
	LastReactionDate  *time.Time     `gorm:"type:date" json:"last_reaction_date,omitempty"`
	
	IsActive          bool           `gorm:"default:true" json:"is_active"`
	Notes             *string         `gorm:"type:text" json:"notes,omitempty"`
}

// TableName specifies the table name for Allergy
func (Allergy) TableName() string {
	return "allergies"
}

// MedicalCondition tracks chronic or significant health conditions
type MedicalCondition struct {
	BaseModel
	TenantID          uuid.UUID       `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID          uuid.UUID       `gorm:"type:uuid;not null;index" json:"school_id"`
	StudentID         uuid.UUID       `gorm:"type:uuid;not null;index" json:"student_id"`
	
	ConditionName     string          `gorm:"size:255;not null" json:"condition_name"`
	ICD10Code         *string         `gorm:"size:20" json:"icd10_code,omitempty"`
	
	Status            ConditionStatus `gorm:"type:varchar(20);not null" json:"status"`
	Severity          *string         `gorm:"size:50" json:"severity,omitempty"`
	
	DiagnosedDate     *time.Time      `gorm:"type:date" json:"diagnosed_date,omitempty"`
	DiagnosedBy       *string         `gorm:"size:255" json:"diagnosed_by,omitempty"`
	
	Description       *string         `gorm:"type:text" json:"description,omitempty"`
	Symptoms          *string         `gorm:"type:text" json:"symptoms,omitempty"`
	Restrictions      *string         `gorm:"type:text" json:"restrictions,omitempty"` // Activity restrictions
	Accommodations    *string         `gorm:"type:text" json:"accommodations,omitempty"` // School accommodations needed
	
	EmergencyAction   *string         `gorm:"type:text" json:"emergency_action,omitempty"` // What to do in emergency
	EmergencyContact  *string         `gorm:"size:50" json:"emergency_contact,omitempty"` // Emergency contact for this condition
	
	IsCommunicable    bool            `gorm:"default:false" json:"is_communicable"`
	RequiresMonitoring bool           `gorm:"default:false" json:"requires_monitoring"`
	
	LastUpdatedBy     *uuid.UUID      `gorm:"type:uuid" json:"last_updated_by,omitempty"`
	LastUpdatedAt     *time.Time      `json:"last_updated_at,omitempty"`
	
	IsActive          bool            `gorm:"default:true" json:"is_active"`
	Confidential      bool            `gorm:"default:false" json:"confidential"` // If true, only nurses/doctors can see
	Notes             *string         `gorm:"type:text" json:"notes,omitempty"`
}

// TableName specifies the table name for MedicalCondition
func (MedicalCondition) TableName() string {
	return "medical_conditions"
}

// Medication tracks prescribed medications
type Medication struct {
	BaseModel
	TenantID          uuid.UUID           `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID          uuid.UUID           `gorm:"type:uuid;not null;index" json:"school_id"`
	StudentID         uuid.UUID           `gorm:"type:uuid;not null;index" json:"student_id"`
	
	MedicationName    string              `gorm:"size:255;not null" json:"medication_name"`
	GenericName       *string             `gorm:"size:255" json:"generic_name,omitempty"`
	Dosage            string              `gorm:"size:100;not null" json:"dosage"` // e.g., "10mg"
	Form              *string             `gorm:"size:50" json:"form,omitempty"` // tablet, liquid, inhaler, etc.
	
	Frequency         MedicationFrequency `gorm:"type:varchar(20);not null" json:"frequency"`
	CustomSchedule    *string             `gorm:"size:255" json:"custom_schedule,omitempty"` // If frequency is custom
	
	AdministrationRoute *string           `gorm:"size:50" json:"administration_route,omitempty"` // oral, topical, injection
	
	PrescribedBy      string              `gorm:"size:255;not null" json:"prescribed_by"`
	PrescribedDate    time.Time           `gorm:"type:date;not null" json:"prescribed_date"`
	PrescriptionExpiry *time.Time         `gorm:"type:date" json:"prescription_expiry,omitempty"`
	
	// School administration
	AdministerAtSchool bool               `gorm:"default:false" json:"administer_at_school"`
	SchoolDoseTime    *string             `gorm:"size:100" json:"school_dose_time,omitempty"` // e.g., "12:00 PM"
	StorageLocation   *string             `gorm:"size:255" json:"storage_location,omitempty"`
	CurrentSupply     *int                `json:"current_supply,omitempty"`
	
	SideEffects       *string             `gorm:"type:text" json:"side_effects,omitempty"`
	SpecialInstructions *string           `gorm:"type:text" json:"special_instructions,omitempty"`
	
	ParentConsent     bool                `gorm:"default:false" json:"parent_consent"`
	ConsentDate       *time.Time          `json:"consent_date,omitempty"`
	ConsentDocumentURL *string            `gorm:"type:text" json:"consent_document_url,omitempty"`
	
	IsActive          bool                `gorm:"default:true" json:"is_active"`
	DiscontinuedDate  *time.Time          `gorm:"type:date" json:"discontinued_date,omitempty"`
	DiscontinuedReason *string            `gorm:"type:text" json:"discontinued_reason,omitempty"`
	Notes             *string             `gorm:"type:text" json:"notes,omitempty"`
}

// TableName specifies the table name for Medication
func (Medication) TableName() string {
	return "medications"
}

// HealthVisit logs nurse office visits
type HealthVisit struct {
	ID                uuid.UUID    `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	TenantID          uuid.UUID    `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID          uuid.UUID    `gorm:"type:uuid;not null;index" json:"school_id"`
	StudentID         uuid.UUID    `gorm:"type:uuid;not null;index" json:"student_id"`
	Student           User         `gorm:"foreignKey:StudentID" json:"student,omitempty"`
	
	VisitDate         time.Time    `gorm:"type:date;not null" json:"visit_date"`
	VisitTime         time.Time    `gorm:"type:time;not null" json:"visit_time"`
	
	VisitType         VisitType    `gorm:"type:varchar(20);not null" json:"visit_type"`
	ChiefComplaint    string       `gorm:"type:text;not null" json:"chief_complaint"`
	
	// Assessment
	Symptoms          *string      `gorm:"type:text" json:"symptoms,omitempty"`
	VitalSigns        JSONB        `gorm:"type:jsonb;default:'{}'" json:"vital_signs,omitempty"` // temp, pulse, BP, etc.
	Assessment        *string      `gorm:"type:text" json:"assessment,omitempty"`
	
	// Treatment
	TreatmentGiven    *string      `gorm:"type:text" json:"treatment_given,omitempty"`
	MedicationsGiven  JSONB        `gorm:"type:jsonb;default:'[]'" json:"medications_given,omitempty"`
	FirstAidProvided  bool         `gorm:"default:false" json:"first_aid_provided"`
	
	// Outcome
	Outcome           VisitOutcome `gorm:"type:varchar(30);not null" json:"outcome"`
	DischargeTime     *time.Time   `json:"discharge_time,omitempty"`
	
	// Parent notification
	ParentNotified    bool         `gorm:"default:false" json:"parent_notified"`
	ParentContactedAt *time.Time   `json:"parent_contacted_at,omitempty"`
	ParentContactMethod *string    `gorm:"size:20" json:"parent_contact_method,omitempty"`
	ParentResponse    *string      `gorm:"type:text" json:"parent_response,omitempty"`
	
	// Follow-up
	FollowUpRequired  bool         `gorm:"default:false" json:"follow_up_required"`
	FollowUpInstructions *string   `gorm:"type:text" json:"follow_up_instructions,omitempty"`
	FollowUpDate      *time.Time   `gorm:"type:date" json:"follow_up_date,omitempty"`
	
	// Referrals
	ReferredTo        *string      `gorm:"size:255" json:"referred_to,omitempty"`
	ReferralReason    *string      `gorm:"type:text" json:"referral_reason,omitempty"`
	
	// HIPAA audit
	CreatedBy         uuid.UUID    `gorm:"type:uuid;not null" json:"created_by"` // Nurse who logged
	CreatedByUser     User         `gorm:"foreignKey:CreatedBy" json:"created_by_user,omitempty"`
	
	IsConfidential    bool         `gorm:"default:false" json:"is_confidential"`
	ConfidentialReason *string     `gorm:"type:text" json:"confidential_reason,omitempty"`
	
	Attachments       JSONB        `gorm:"type:jsonb;default:'[]'" json:"attachments,omitempty"` // Photos, documents
	
	CreatedAt         time.Time    `json:"created_at"`
	UpdatedAt         time.Time    `json:"updated_at"`
}

// TableName specifies the table name for HealthVisit
func (HealthVisit) TableName() string {
	return "health_visits"
}

// EmergencyContact for student emergencies
type EmergencyContact struct {
	BaseModel
	TenantID          uuid.UUID `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID          uuid.UUID `gorm:"type:uuid;not null;index" json:"school_id"`
	StudentID         uuid.UUID `gorm:"type:uuid;not null;index" json:"student_id"`
	
	ContactName       string    `gorm:"size:255;not null" json:"contact_name"`
	Relationship      string    `gorm:"size:50;not null" json:"relationship"` // parent, guardian, sibling, etc.
	
	Priority          int       `gorm:"default:1" json:"priority"` // 1 = primary, 2 = secondary, etc.
	IsEmergencyContact bool     `gorm:"default:true" json:"is_emergency_contact"`
	IsPickupAuthorized  bool    `gorm:"default:false" json:"is_pickup_authorized"`
	
	PhonePrimary      string    `gorm:"size:50;not null" json:"phone_primary"`
	PhoneSecondary    *string   `gorm:"size:50" json:"phone_secondary,omitempty"`
	PhoneWork         *string   `gorm:"size:50" json:"phone_work,omitempty"`
	
	Email             *string   `gorm:"size:255" json:"email,omitempty"`
	
	Address           *string   `gorm:"type:text" json:"address,omitempty"`
	
	Employer          *string   `gorm:"size:255" json:"employer,omitempty"`
	WorkSchedule      *string   `gorm:"type:text" json:"work_schedule,omitempty"` // Best times to reach
	
	SpecialInstructions *string `gorm:"type:text" json:"special_instructions,omitempty"`
	Language          *string   `gorm:"size:50" json:"language,omitempty"`
	
	IsActive          bool      `gorm:"default:true" json:"is_active"`
	VerifiedAt        *time.Time `json:"verified_at,omitempty"`
	Notes             *string   `gorm:"type:text" json:"notes,omitempty"`
}

// TableName specifies the table name for EmergencyContact
func (EmergencyContact) TableName() string {
	return "emergency_contacts"
}

// HealthInsurance tracks student insurance information
type HealthInsurance struct {
	BaseModel
	TenantID          uuid.UUID `gorm:"type:uuid;not null;index" json:"tenant_id"`
	SchoolID          uuid.UUID `gorm:"type:uuid;not null;index" json:"school_id"`
	StudentID         uuid.UUID `gorm:"type:uuid;not null;index" json:"student_id"`
	
	InsuranceType     string    `gorm:"size:50;not null" json:"insurance_type"` // private, medicaid, chip, other
	ProviderName      string    `gorm:"size:255;not null" json:"provider_name"`
	PolicyNumber      string    `gorm:"size:100;not null" json:"policy_number"`
	GroupNumber       *string   `gorm:"size:100" json:"group_number,omitempty"`
	
	PolicyHolderName  string    `gorm:"size:255;not null" json:"policy_holder_name"`
	PolicyHolderRelationship *string `gorm:"size:50" json:"policy_holder_relationship,omitempty"`
	
	EffectiveDate     *time.Time `gorm:"type:date" json:"effective_date,omitempty"`
	ExpirationDate    *time.Time `gorm:"type:date" json:"expiration_date,omitempty"`
	
	CopayAmount       *float64  `gorm:"type:decimal(8,2)" json:"copay_amount,omitempty"`
	DeductibleAmount  *float64  `gorm:"type:decimal(10,2)" json:"deductible_amount,omitempty"`
	
	CoverageDetails   *string   `gorm:"type:text" json:"coverage_details,omitempty"`
	PreAuthRequired   bool      `gorm:"default:false" json:"pre_auth_required"`
	
	InsuranceCardFrontURL *string `gorm:"type:text" json:"insurance_card_front_url,omitempty"`
	InsuranceCardBackURL  *string `gorm:"type:text" json:"insurance_card_back_url,omitempty"`
	
	IsPrimary         bool      `gorm:"default:true" json:"is_primary"`
	IsActive          bool      `gorm:"default:true" json:"is_active"`
	
	VerificationStatus *string  `gorm:"size:20" json:"verification_status,omitempty"`
	VerifiedAt        *time.Time `json:"verified_at,omitempty"`
	VerifiedBy        *uuid.UUID `gorm:"type:uuid" json:"verified_by,omitempty"`
	
	Notes             *string   `gorm:"type:text" json:"notes,omitempty"`
}

// TableName specifies the table name for HealthInsurance
func (HealthInsurance) TableName() string {
	return "health_insurances"
}

// HealthAuditLog tracks access to health records (HIPAA compliance)
type HealthAuditLog struct {
	ID                uuid.UUID `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	TenantID          uuid.UUID `gorm:"type:uuid;not null;index" json:"tenant_id"`
	
	UserID            uuid.UUID `gorm:"type:uuid;not null" json:"user_id"`
	UserRole          string    `gorm:"size:50;not null" json:"user_role"`
	
	Action            string    `gorm:"size:50;not null" json:"action"` // view, create, update, delete
	ResourceType      string    `gorm:"size:50;not null" json:"resource_type"` // health_record, vaccination, etc.
	ResourceID        uuid.UUID `gorm:"type:uuid;not null" json:"resource_id"`
	StudentID         uuid.UUID `gorm:"type:uuid;not null;index" json:"student_id"`
	
	AccessReason      *string   `gorm:"type:text" json:"access_reason,omitempty"` // Required for HIPAA
	ChangesMade       JSONB     `gorm:"type:jsonb;default:'{}'" json:"changes_made,omitempty"` // For updates
	
	IPAddress         string    `gorm:"type:inet" json:"ip_address"`
	UserAgent         string    `gorm:"type:text" json:"user_agent"`
	SessionID         *string   `gorm:"size:255" json:"session_id,omitempty"`
	
	CreatedAt         time.Time `json:"created_at"`
}

// TableName specifies the table name for HealthAuditLog
func (HealthAuditLog) TableName() string {
	return "health_audit_logs"
}
