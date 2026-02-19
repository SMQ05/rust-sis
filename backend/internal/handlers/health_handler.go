package handlers

import (
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/sis/backend/internal/models"
	"gorm.io/gorm"
)

// ==================== Request/Response Types ====================

// CreateHealthRecordRequest for creating a student health record
type CreateHealthRecordRequest struct {
	StudentID                 uuid.UUID        `json:"student_id" binding:"required"`
	BloodType                 models.BloodType `json:"blood_type,omitempty"`
	HeightCm                  *float64         `json:"height_cm,omitempty"`
	WeightKg                  *float64         `json:"weight_kg,omitempty"`
	PrimaryPhysicianName      *string          `json:"primary_physician_name,omitempty"`
	PrimaryPhysicianPhone     *string          `json:"primary_physician_phone,omitempty"`
	PreferredHospital         *string          `json:"preferred_hospital,omitempty"`
	PreferredHospitalPhone    *string          `json:"preferred_hospital_phone,omitempty"`
	MedicalConsentSigned      bool             `json:"medical_consent_signed"`
	MedicationConsentSigned   bool             `json:"medication_consent_signed"`
	EmergencyTreatmentConsent bool             `json:"emergency_treatment_consent"`
	PhotoConsent              bool             `json:"photo_consent"`
}

// UpdateHealthRecordRequest for updating a health record
type UpdateHealthRecordRequest struct {
	BloodType                 *models.BloodType `json:"blood_type,omitempty"`
	HeightCm                  *float64          `json:"height_cm,omitempty"`
	WeightKg                  *float64          `json:"weight_kg,omitempty"`
	PrimaryPhysicianName      *string           `json:"primary_physician_name,omitempty"`
	PrimaryPhysicianPhone     *string           `json:"primary_physician_phone,omitempty"`
	PreferredHospital         *string           `json:"preferred_hospital,omitempty"`
	PreferredHospitalPhone    *string           `json:"preferred_hospital_phone,omitempty"`
	MedicalConsentSigned      *bool             `json:"medical_consent_signed,omitempty"`
	MedicationConsentSigned   *bool             `json:"medication_consent_signed,omitempty"`
	EmergencyTreatmentConsent *bool             `json:"emergency_treatment_consent,omitempty"`
	PhotoConsent              *bool             `json:"photo_consent,omitempty"`
	IsActive                  *bool             `json:"is_active,omitempty"`
}

// CreateVaccinationRequest for adding a vaccination record
type CreateVaccinationRequest struct {
	VaccineName         string                   `json:"vaccine_name" binding:"required"`
	VaccineCode         string                   `json:"vaccine_code,omitempty"`
	DoseNumber          int                      `json:"dose_number"`
	TotalDoses          int                      `json:"total_doses"`
	DateAdministered    time.Time                `json:"date_administered" binding:"required"`
	DateValidUntil      *time.Time               `json:"date_valid_until,omitempty"`
	AdministeredBy      *string                  `json:"administered_by,omitempty"`
	AdministeredAt      *string                  `json:"administered_at,omitempty"`
	LotNumber           *string                  `json:"lot_number,omitempty"`
	Status              models.VaccinationStatus `json:"status" binding:"required,oneof=completed pending overdue exempt declined"`
	ExemptionReason     *string                  `json:"exemption_reason,omitempty"`
	ExemptionValidUntil *time.Time               `json:"exemption_valid_until,omitempty"`
	DocumentURL         *string                  `json:"document_url,omitempty"`
	Notes               *string                  `json:"notes,omitempty"`
}

// CreateAllergyRequest for adding an allergy record
type CreateAllergyRequest struct {
	AllergyType         models.AllergyType     `json:"allergy_type" binding:"required,oneof=food drug environmental insect latex other"`
	Allergen            string                 `json:"allergen" binding:"required"`
	Severity            models.AllergySeverity `json:"severity" binding:"required,oneof=mild moderate severe critical"`
	ReactionDescription string                 `json:"reaction_description" binding:"required"`
	OnsetTime           *string                `json:"onset_time,omitempty"`
	Treatment           *string                `json:"treatment,omitempty"`
	AvoidanceMeasures   *string                `json:"avoidance_measures,omitempty"`
	EpiPenRequired      bool                   `json:"epipen_required"`
	EpiPenLocation      *string                `json:"epipen_location,omitempty"`
	CafeteriaAlert      bool                   `json:"cafeteria_alert"`
	KitchenAlert        bool                   `json:"kitchen_alert"`
	DiagnosedBy         *string                `json:"diagnosed_by,omitempty"`
	DiagnosedDate       *time.Time             `json:"diagnosed_date,omitempty"`
}

// CreateConditionRequest for adding a medical condition
type CreateConditionRequest struct {
	ConditionName      string                 `json:"condition_name" binding:"required"`
	ICD10Code          *string                `json:"icd10_code,omitempty"`
	Status             models.ConditionStatus `json:"status" binding:"required,oneof=active managed resolved chronic"`
	Severity           *string                `json:"severity,omitempty"`
	DiagnosedDate      *time.Time             `json:"diagnosed_date,omitempty"`
	DiagnosedBy        *string                `json:"diagnosed_by,omitempty"`
	Description        *string                `json:"description,omitempty"`
	Symptoms           *string                `json:"symptoms,omitempty"`
	Restrictions       *string                `json:"restrictions,omitempty"`
	Accommodations     *string                `json:"accommodations,omitempty"`
	EmergencyAction    *string                `json:"emergency_action,omitempty"`
	EmergencyContact   *string                `json:"emergency_contact,omitempty"`
	IsCommunicable     bool                   `json:"is_communicable"`
	RequiresMonitoring bool                   `json:"requires_monitoring"`
	Confidential       bool                   `json:"confidential"`
}

// CreateMedicationRequest for adding a medication
type CreateMedicationRequest struct {
	MedicationName      string                     `json:"medication_name" binding:"required"`
	GenericName         *string                    `json:"generic_name,omitempty"`
	Dosage              string                     `json:"dosage" binding:"required"`
	Form                *string                    `json:"form,omitempty"`
	Frequency           models.MedicationFrequency `json:"frequency" binding:"required"`
	CustomSchedule      *string                    `json:"custom_schedule,omitempty"`
	AdministrationRoute *string                    `json:"administration_route,omitempty"`
	PrescribedBy        string                     `json:"prescribed_by" binding:"required"`
	PrescribedDate      time.Time                  `json:"prescribed_date" binding:"required"`
	PrescriptionExpiry  *time.Time                 `json:"prescription_expiry,omitempty"`
	AdministerAtSchool  bool                       `json:"administer_at_school"`
	SchoolDoseTime      *string                    `json:"school_dose_time,omitempty"`
	StorageLocation     *string                    `json:"storage_location,omitempty"`
	CurrentSupply       *int                       `json:"current_supply,omitempty"`
	SideEffects         *string                    `json:"side_effects,omitempty"`
	SpecialInstructions *string                    `json:"special_instructions,omitempty"`
	ParentConsent       bool                       `json:"parent_consent"`
}

// CreateHealthVisitRequest for logging a health visit
type CreateHealthVisitRequest struct {
	VisitDate            time.Time           `json:"visit_date" binding:"required"`
	VisitTime            time.Time           `json:"visit_time" binding:"required"`
	VisitType            models.VisitType    `json:"visit_type" binding:"required,oneof=illness injury medication checkup emergency follow_up chronic_care other"`
	ChiefComplaint       string              `json:"chief_complaint" binding:"required"`
	Symptoms             *string             `json:"symptoms,omitempty"`
	VitalSigns           models.JSONB        `json:"vital_signs,omitempty"`
	Assessment           *string             `json:"assessment,omitempty"`
	TreatmentGiven       *string             `json:"treatment_given,omitempty"`
	MedicationsGiven     models.JSONB        `json:"medications_given,omitempty"`
	FirstAidProvided     bool                `json:"first_aid_provided"`
	Outcome              models.VisitOutcome `json:"outcome" binding:"required,oneof=returned_to_class sent_home hospital_referral parent_called emergency_services rest_in_office"`
	FollowUpRequired     bool                `json:"follow_up_required"`
	FollowUpInstructions *string             `json:"follow_up_instructions,omitempty"`
	FollowUpDate         *time.Time          `json:"follow_up_date,omitempty"`
	ReferredTo           *string             `json:"referred_to,omitempty"`
	ReferralReason       *string             `json:"referral_reason,omitempty"`
	IsConfidential       bool                `json:"is_confidential"`
	ConfidentialReason   *string             `json:"confidential_reason,omitempty"`
}

// CreateEmergencyContactRequest for adding an emergency contact
type CreateEmergencyContactRequest struct {
	ContactName         string  `json:"contact_name" binding:"required"`
	Relationship        string  `json:"relationship" binding:"required"`
	Priority            int     `json:"priority"`
	IsEmergencyContact  bool    `json:"is_emergency_contact"`
	IsPickupAuthorized  bool    `json:"is_pickup_authorized"`
	PhonePrimary        string  `json:"phone_primary" binding:"required"`
	PhoneSecondary      *string `json:"phone_secondary,omitempty"`
	PhoneWork           *string `json:"phone_work,omitempty"`
	Email               *string `json:"email,omitempty"`
	Address             *string `json:"address,omitempty"`
	Employer            *string `json:"employer,omitempty"`
	WorkSchedule        *string `json:"work_schedule,omitempty"`
	SpecialInstructions *string `json:"special_instructions,omitempty"`
	Language            *string `json:"language,omitempty"`
}

// CreateHealthInsuranceRequest for adding insurance info
type CreateHealthInsuranceRequest struct {
	InsuranceType            string     `json:"insurance_type" binding:"required"`
	ProviderName             string     `json:"provider_name" binding:"required"`
	PolicyNumber             string     `json:"policy_number" binding:"required"`
	GroupNumber              *string    `json:"group_number,omitempty"`
	PolicyHolderName         string     `json:"policy_holder_name" binding:"required"`
	PolicyHolderRelationship *string    `json:"policy_holder_relationship,omitempty"`
	EffectiveDate            *time.Time `json:"effective_date,omitempty"`
	ExpirationDate           *time.Time `json:"expiration_date,omitempty"`
	CopayAmount              *float64   `json:"copay_amount,omitempty"`
	DeductibleAmount         *float64   `json:"deductible_amount,omitempty"`
	CoverageDetails          *string    `json:"coverage_details,omitempty"`
	PreAuthRequired          bool       `json:"pre_auth_required"`
	IsPrimary                bool       `json:"is_primary"`
}

// VaccinationComplianceReport represents immunization compliance data
type VaccinationComplianceReport struct {
	SchoolID          uuid.UUID                 `json:"school_id"`
	ReportDate        time.Time                 `json:"report_date"`
	TotalStudents     int                       `json:"total_students"`
	CompliantStudents int                       `json:"compliant_students"`
	NonCompliantCount int                       `json:"non_compliant_count"`
	ComplianceRate    float64                   `json:"compliance_rate"`
	VaccineBreakdown  []VaccineComplianceStatus `json:"vaccine_breakdown"`
	NonCompliantList  []NonCompliantStudent     `json:"non_compliant_list,omitempty"`
}

// VaccineComplianceStatus shows compliance for a specific vaccine
type VaccineComplianceStatus struct {
	VaccineName      string  `json:"vaccine_name"`
	RequiredDoses    int     `json:"required_doses"`
	StudentsComplete int     `json:"students_complete"`
	StudentsPending  int     `json:"students_pending"`
	StudentsOverdue  int     `json:"students_overdue"`
	StudentsExempt   int     `json:"students_exempt"`
	ComplianceRate   float64 `json:"compliance_rate"`
}

// NonCompliantStudent represents a student missing vaccinations
type NonCompliantStudent struct {
	StudentID       uuid.UUID `json:"student_id"`
	StudentName     string    `json:"student_name"`
	Grade           string    `json:"grade,omitempty"`
	MissingVaccines []string  `json:"missing_vaccines"`
	ParentContact   string    `json:"parent_contact,omitempty"`
}

// HealthAlert represents an alert for health staff
type HealthAlert struct {
	AlertType      string    `json:"alert_type"`
	Severity       string    `json:"severity"`
	StudentID      uuid.UUID `json:"student_id"`
	StudentName    string    `json:"student_name"`
	Message        string    `json:"message"`
	ActionRequired string    `json:"action_required,omitempty"`
}

// AllergyAlertRequest for checking allergies at POS
type AllergyAlertRequest struct {
	StudentID   uuid.UUID   `json:"student_id" binding:"required"`
	MenuItemIDs []uuid.UUID `json:"menu_item_ids" binding:"required"`
}

// AllergyAlertResponse represents allergy alerts for a student
type AllergyAlertResponse struct {
	StudentID       uuid.UUID        `json:"student_id"`
	HasAllergies    bool             `json:"has_allergies"`
	Allergies       []models.Allergy `json:"allergies,omitempty"`
	TriggeredAlerts []AllergyAlert   `json:"triggered_alerts,omitempty"`
	SafeToServe     bool             `json:"safe_to_serve"`
}

// AllergyAlert represents a triggered allergy alert
type AllergyAlert struct {
	Allergen     string    `json:"allergen"`
	Severity     string    `json:"severity"`
	MenuItemID   uuid.UUID `json:"menu_item_id"`
	MenuItemName string    `json:"menu_item_name"`
	AlertMessage string    `json:"alert_message"`
}

// ==================== Health Record Handlers ====================

// GetStudentHealthRecord returns a student's complete health record
type GetStudentHealthRecord struct{}

func (h GetStudentHealthRecord) Handle(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		role, _ := c.Get("role")
		userID, _ := c.Get("user_id")
		studentID := c.Param("student_id")

		studentUUID, err := uuid.Parse(studentID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid student ID"})
			return
		}

		// Parents can only view their own children's health records
		if role.(string) == string(models.RoleParent) {
			var link models.ParentChildLink
			err := db.Where("parent_id = ? AND child_id = ?", userID, studentUUID).First(&link).Error
			if err != nil {
				c.JSON(http.StatusForbidden, gin.H{"error": "You can only view your own children's health records"})
				return
			}
		}

		// Log HIPAA access
		logHealthAccess(db, userID.(uuid.UUID), role.(string), "view", "health_record", studentUUID, schoolID.(uuid.UUID))

		var record models.StudentHealthRecord
		query := db.Preload("Allergies", "is_active = true").
			Preload("MedicalConditions", "is_active = true").
			Preload("Medications", "is_active = true").
			Preload("Vaccinations").
			Preload("EmergencyContacts", "is_active = true").
			Preload("HealthVisits", func(db *gorm.DB) *gorm.DB {
				return db.Order("visit_date DESC").Limit(10)
			})

		if err := query.Where("student_id = ? AND school_id = ?", studentUUID, schoolID).First(&record).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Health record not found"})
			return
		}

		// Update last accessed
		db.Model(&record).Updates(map[string]interface{}{
			"last_accessed_at": time.Now(),
			"last_accessed_by": userID,
			"access_count":     gorm.Expr("access_count + 1"),
		})

		c.JSON(http.StatusOK, record)
	}
}

// CreateHealthRecord creates a new health record for a student
func CreateHealthRecord(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		tenantID, _ := c.Get("tenant_id")
		userID, _ := c.Get("user_id")
		role, _ := c.Get("role")

		// Only nurses, admins, and doctors can create health records
		if !isHealthStaffCheck(role.(string)) {
			c.JSON(http.StatusForbidden, gin.H{"error": "Only health staff can create health records"})
			return
		}

		var req CreateHealthRecordRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// Check if record already exists
		var existingRecord models.StudentHealthRecord
		err := db.Where("student_id = ? AND school_id = ?", req.StudentID, schoolID).First(&existingRecord).Error
		if err == nil {
			c.JSON(http.StatusConflict, gin.H{"error": "Health record already exists for this student"})
			return
		}

		// Calculate BMI if height and weight provided
		var bmi *float64
		if req.HeightCm != nil && req.WeightKg != nil && *req.HeightCm > 0 {
			calculatedBMI := *req.WeightKg / ((*req.HeightCm / 100) * (*req.HeightCm / 100))
			bmi = &calculatedBMI
		}

		record := models.StudentHealthRecord{
			BaseModel:                 models.BaseModel{},
			TenantID:                  tenantID.(uuid.UUID),
			SchoolID:                  schoolID.(uuid.UUID),
			StudentID:                 req.StudentID,
			BloodType:                 req.BloodType,
			HeightCm:                  req.HeightCm,
			WeightKg:                  req.WeightKg,
			BMI:                       bmi,
			PrimaryPhysicianName:      req.PrimaryPhysicianName,
			PrimaryPhysicianPhone:     req.PrimaryPhysicianPhone,
			PreferredHospital:         req.PreferredHospital,
			PreferredHospitalPhone:    req.PreferredHospitalPhone,
			MedicalConsentSigned:      req.MedicalConsentSigned,
			MedicationConsentSigned:   req.MedicationConsentSigned,
			EmergencyTreatmentConsent: req.EmergencyTreatmentConsent,
			PhotoConsent:              req.PhotoConsent,
			IsActive:                  true,
		}

		if err := db.Create(&record).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create health record"})
			return
		}

		// Log HIPAA access
		logHealthAccess(db, userID.(uuid.UUID), role.(string), "create", "health_record", record.ID, schoolID.(uuid.UUID))

		c.JSON(http.StatusCreated, record)
	}
}

// UpdateHealthRecord updates an existing health record
func UpdateHealthRecord(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		userID, _ := c.Get("user_id")
		role, _ := c.Get("role")
		recordID := c.Param("id")

		if !isHealthStaffCheck(role.(string)) {
			c.JSON(http.StatusForbidden, gin.H{"error": "Only health staff can update health records"})
			return
		}

		var record models.StudentHealthRecord
		if err := db.Where("id = ? AND school_id = ?", recordID, schoolID).First(&record).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Health record not found"})
			return
		}

		var req UpdateHealthRecordRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		updates := make(map[string]interface{})
		if req.BloodType != nil {
			updates["blood_type"] = *req.BloodType
		}
		if req.HeightCm != nil {
			updates["height_cm"] = *req.HeightCm
		}
		if req.WeightKg != nil {
			updates["weight_kg"] = *req.WeightKg
		}
		// Recalculate BMI if height or weight changed
		if req.HeightCm != nil || req.WeightKg != nil {
			height := record.HeightCm
			weight := record.WeightKg
			if req.HeightCm != nil {
				height = req.HeightCm
			}
			if req.WeightKg != nil {
				weight = req.WeightKg
			}
			if height != nil && weight != nil && *height > 0 {
				bmi := *weight / ((*height / 100) * (*height / 100))
				updates["bmi"] = bmi
			}
		}
		if req.PrimaryPhysicianName != nil {
			updates["primary_physician_name"] = *req.PrimaryPhysicianName
		}
		if req.PrimaryPhysicianPhone != nil {
			updates["primary_physician_phone"] = *req.PrimaryPhysicianPhone
		}
		if req.PreferredHospital != nil {
			updates["preferred_hospital"] = *req.PreferredHospital
		}
		if req.PreferredHospitalPhone != nil {
			updates["preferred_hospital_phone"] = *req.PreferredHospitalPhone
		}
		if req.MedicalConsentSigned != nil {
			updates["medical_consent_signed"] = *req.MedicalConsentSigned
		}
		if req.MedicationConsentSigned != nil {
			updates["medication_consent_signed"] = *req.MedicationConsentSigned
		}
		if req.EmergencyTreatmentConsent != nil {
			updates["emergency_treatment_consent"] = *req.EmergencyTreatmentConsent
		}
		if req.PhotoConsent != nil {
			updates["photo_consent"] = *req.PhotoConsent
		}
		if req.IsActive != nil {
			updates["is_active"] = *req.IsActive
		}

		if err := db.Model(&record).Updates(updates).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update health record"})
			return
		}

		// Log HIPAA access
		logHealthAccess(db, userID.(uuid.UUID), role.(string), "update", "health_record", record.ID, schoolID.(uuid.UUID))

		c.JSON(http.StatusOK, record)
	}
}

// ==================== Vaccination Handlers ====================

// GetVaccinationRecords returns vaccination records for a student
func GetVaccinationRecords(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		studentID := c.Param("student_id")

		studentUUID, err := uuid.Parse(studentID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid student ID"})
			return
		}

		var records []models.VaccinationRecord
		if err := db.Where("student_id = ? AND school_id = ?", studentUUID, schoolID).
			Order("date_administered DESC").Find(&records).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch vaccination records"})
			return
		}

		c.JSON(http.StatusOK, records)
	}
}

// CreateVaccinationRecord adds a new vaccination record
func CreateVaccinationRecord(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		tenantID, _ := c.Get("tenant_id")
		userID, _ := c.Get("user_id")
		role, _ := c.Get("role")
		studentID := c.Param("student_id")

		if !isHealthStaffCheck(role.(string)) {
			c.JSON(http.StatusForbidden, gin.H{"error": "Only health staff can add vaccination records"})
			return
		}

		studentUUID, err := uuid.Parse(studentID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid student ID"})
			return
		}

		var req CreateVaccinationRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		record := models.VaccinationRecord{
			BaseModel:           models.BaseModel{},
			TenantID:            tenantID.(uuid.UUID),
			SchoolID:            schoolID.(uuid.UUID),
			StudentID:           studentUUID,
			VaccineName:         req.VaccineName,
			VaccineCode:         req.VaccineCode,
			DoseNumber:          req.DoseNumber,
			TotalDoses:          req.TotalDoses,
			DateAdministered:    req.DateAdministered,
			DateValidUntil:      req.DateValidUntil,
			AdministeredBy:      req.AdministeredBy,
			AdministeredAt:      req.AdministeredAt,
			LotNumber:           req.LotNumber,
			Status:              req.Status,
			ExemptionReason:     req.ExemptionReason,
			ExemptionValidUntil: req.ExemptionValidUntil,
			DocumentURL:         req.DocumentURL,
			VerifiedBy:          attendancePtrUUID(userID.(uuid.UUID)),
			VerifiedAt:          ptrTime(time.Now()),
			Notes:               req.Notes,
		}

		if err := db.Create(&record).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create vaccination record"})
			return
		}

		// Log HIPAA access
		logHealthAccess(db, userID.(uuid.UUID), role.(string), "create", "vaccination", record.ID, schoolID.(uuid.UUID))

		c.JSON(http.StatusCreated, record)
	}
}

// GetVaccinationAlerts returns students with overdue/pending vaccinations
func GetVaccinationAlerts(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")

		// Get students with overdue vaccinations
		var alerts []struct {
			StudentID   uuid.UUID  `json:"student_id"`
			StudentName string     `json:"student_name"`
			Grade       string     `json:"grade"`
			VaccineName string     `json:"vaccine_name"`
			Status      string     `json:"status"`
			DueDate     *time.Time `json:"due_date,omitempty"`
		}

		query := `
			SELECT 
				v.student_id,
				u.first_name || ' ' || u.last_name as student_name,
				c.grade_level as grade,
				v.vaccine_name,
				v.status,
				v.date_valid_until as due_date
			FROM vaccination_records v
			JOIN users u ON v.student_id = u.id
			LEFT JOIN class_enrollments ce ON v.student_id = ce.user_id AND ce.is_active = true
			LEFT JOIN classes c ON ce.class_id = c.id
			WHERE v.school_id = ? 
			AND v.status IN ('overdue', 'pending')
			AND v.deleted_at IS NULL
			ORDER BY v.date_valid_until ASC
		`

		db.Raw(query, schoolID).Scan(&alerts)

		c.JSON(http.StatusOK, gin.H{
			"alerts":       alerts,
			"alert_count":  len(alerts),
			"generated_at": time.Now(),
		})
	}
}

// GetImmunizationComplianceReport generates vaccination compliance report
func GetImmunizationComplianceReport(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		gradeLevel := c.Query("grade_level")

		// Get required vaccines and their compliance rates
		var vaccineStats []VaccineComplianceStatus

		vaccineQuery := `
			SELECT 
				vaccine_name,
				MAX(total_doses) as required_doses,
				COUNT(CASE WHEN status = 'completed' AND dose_number = total_doses THEN 1 END) as students_complete,
				COUNT(CASE WHEN status = 'pending' THEN 1 END) as students_pending,
				COUNT(CASE WHEN status = 'overdue' THEN 1 END) as students_overdue,
				COUNT(CASE WHEN status = 'exempt' THEN 1 END) as students_exempt
			FROM vaccination_records
			WHERE school_id = ? AND deleted_at IS NULL
			GROUP BY vaccine_name
		`
		db.Raw(vaccineQuery, schoolID).Scan(&vaccineStats)

		// Calculate compliance rates
		var totalStudents int64
		db.Model(&models.User{}).
			Joins("JOIN class_enrollments ce ON users.id = ce.user_id").
			Joins("JOIN classes c ON ce.class_id = c.id").
			Where("c.school_id = ? AND ce.role = 'student' AND ce.is_active = true", schoolID).
			Count(&totalStudents)

		// Get non-compliant students
		var nonCompliantList []NonCompliantStudent
		nonCompliantQuery := `
			SELECT DISTINCT
				v.student_id,
				u.first_name || ' ' || u.last_name as student_name,
				c.grade_level as grade,
				ARRAY_AGG(DISTINCT v.vaccine_name) as missing_vaccines
			FROM vaccination_records v
			JOIN users u ON v.student_id = u.id
			LEFT JOIN class_enrollments ce ON v.student_id = ce.user_id AND ce.is_active = true
			LEFT JOIN classes c ON ce.class_id = c.id
			WHERE v.school_id = ? 
			AND v.status IN ('overdue', 'pending')
			AND v.deleted_at IS NULL
			GROUP BY v.student_id, u.first_name, u.last_name, c.grade_level
		`
		if gradeLevel != "" {
			nonCompliantQuery += " AND c.grade_level = ?"
			db.Raw(nonCompliantQuery+" LIMIT 50", schoolID, gradeLevel).Scan(&nonCompliantList)
		} else {
			db.Raw(nonCompliantQuery+" LIMIT 50", schoolID).Scan(&nonCompliantList)
		}

		compliantCount := int(totalStudents) - len(nonCompliantList)
		complianceRate := float64(0)
		if totalStudents > 0 {
			complianceRate = float64(compliantCount) / float64(totalStudents) * 100
		}

		report := VaccinationComplianceReport{
			SchoolID:          schoolID.(uuid.UUID),
			ReportDate:        time.Now(),
			TotalStudents:     int(totalStudents),
			CompliantStudents: compliantCount,
			NonCompliantCount: len(nonCompliantList),
			ComplianceRate:    complianceRate,
			VaccineBreakdown:  vaccineStats,
			NonCompliantList:  nonCompliantList,
		}

		c.JSON(http.StatusOK, report)
	}
}

// ==================== Allergy Handlers ====================

// GetStudentAllergies returns allergies for a student
func GetStudentAllergies(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		studentID := c.Param("student_id")

		studentUUID, err := uuid.Parse(studentID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid student ID"})
			return
		}

		var allergies []models.Allergy
		if err := db.Where("student_id = ? AND school_id = ? AND is_active = true", studentUUID, schoolID).
			Find(&allergies).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch allergies"})
			return
		}

		c.JSON(http.StatusOK, allergies)
	}
}

// CreateAllergy adds a new allergy record
func CreateAllergy(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		tenantID, _ := c.Get("tenant_id")
		userID, _ := c.Get("user_id")
		role, _ := c.Get("role")
		studentID := c.Param("student_id")

		if !isHealthStaffCheck(role.(string)) {
			c.JSON(http.StatusForbidden, gin.H{"error": "Only health staff can add allergy records"})
			return
		}

		studentUUID, err := uuid.Parse(studentID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid student ID"})
			return
		}

		var req CreateAllergyRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		allergy := models.Allergy{
			BaseModel:           models.BaseModel{},
			TenantID:            tenantID.(uuid.UUID),
			SchoolID:            schoolID.(uuid.UUID),
			StudentID:           studentUUID,
			AllergyType:         req.AllergyType,
			Allergen:            req.Allergen,
			Severity:            req.Severity,
			ReactionDescription: req.ReactionDescription,
			OnsetTime:           req.OnsetTime,
			Treatment:           req.Treatment,
			AvoidanceMeasures:   req.AvoidanceMeasures,
			EpiPenRequired:      req.EpiPenRequired,
			EpiPenLocation:      req.EpiPenLocation,
			CafeteriaAlert:      req.CafeteriaAlert,
			KitchenAlert:        req.KitchenAlert,
			DiagnosedBy:         req.DiagnosedBy,
			DiagnosedDate:       req.DiagnosedDate,
			IsActive:            true,
		}

		if err := db.Create(&allergy).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create allergy record"})
			return
		}

		// Log HIPAA access
		logHealthAccess(db, userID.(uuid.UUID), role.(string), "create", "allergy", allergy.ID, schoolID.(uuid.UUID))

		c.JSON(http.StatusCreated, allergy)
	}
}

// GetCriticalAllergies returns all critical allergies for the school (for cafeteria alerts)
func GetCriticalAllergies(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		role, _ := c.Get("role")

		// Only cafeteria staff, health staff, and admins can access this
		if !canViewAllergyAlertsCheck(role.(string)) {
			c.JSON(http.StatusForbidden, gin.H{"error": "Insufficient permissions"})
			return
		}

		var allergies []models.Allergy
		if err := db.Where("school_id = ? AND severity IN ('severe', 'critical') AND is_active = true AND cafeteria_alert = true", schoolID).
			Preload("Student", func(db *gorm.DB) *gorm.DB {
				return db.Select("id, first_name, last_name")
			}).
			Find(&allergies).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch allergies"})
			return
		}

		c.JSON(http.StatusOK, gin.H{
			"critical_allergies": allergies,
			"count":              len(allergies),
		})
	}
}

// ==================== Medical Condition Handlers ====================

// GetMedicalConditions returns conditions for a student
func GetMedicalConditions(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		studentID := c.Param("student_id")
		role, _ := c.Get("role")

		studentUUID, err := uuid.Parse(studentID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid student ID"})
			return
		}

		query := db.Where("student_id = ? AND school_id = ? AND is_active = true", studentUUID, schoolID)

		// Parents and students don't see confidential conditions
		if role.(string) == string(models.RoleParent) || role.(string) == string(models.RoleStudent) {
			query = query.Where("confidential = false")
		}

		var conditions []models.MedicalCondition
		if err := query.Find(&conditions).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch medical conditions"})
			return
		}

		c.JSON(http.StatusOK, conditions)
	}
}

// CreateMedicalCondition adds a new medical condition
func CreateMedicalCondition(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		tenantID, _ := c.Get("tenant_id")
		userID, _ := c.Get("user_id")
		role, _ := c.Get("role")
		studentID := c.Param("student_id")

		if !isHealthStaffCheck(role.(string)) {
			c.JSON(http.StatusForbidden, gin.H{"error": "Only health staff can add medical conditions"})
			return
		}

		studentUUID, err := uuid.Parse(studentID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid student ID"})
			return
		}

		var req CreateConditionRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		condition := models.MedicalCondition{
			BaseModel:          models.BaseModel{},
			TenantID:           tenantID.(uuid.UUID),
			SchoolID:           schoolID.(uuid.UUID),
			StudentID:          studentUUID,
			ConditionName:      req.ConditionName,
			ICD10Code:          req.ICD10Code,
			Status:             req.Status,
			Severity:           req.Severity,
			DiagnosedDate:      req.DiagnosedDate,
			DiagnosedBy:        req.DiagnosedBy,
			Description:        req.Description,
			Symptoms:           req.Symptoms,
			Restrictions:       req.Restrictions,
			Accommodations:     req.Accommodations,
			EmergencyAction:    req.EmergencyAction,
			EmergencyContact:   req.EmergencyContact,
			IsCommunicable:     req.IsCommunicable,
			RequiresMonitoring: req.RequiresMonitoring,
			LastUpdatedBy:      attendancePtrUUID(userID.(uuid.UUID)),
			LastUpdatedAt:      ptrTime(time.Now()),
			IsActive:           true,
			Confidential:       req.Confidential,
		}

		if err := db.Create(&condition).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create medical condition"})
			return
		}

		// Log HIPAA access
		logHealthAccess(db, userID.(uuid.UUID), role.(string), "create", "medical_condition", condition.ID, schoolID.(uuid.UUID))

		c.JSON(http.StatusCreated, condition)
	}
}

// ==================== Medication Handlers ====================

// GetMedications returns medications for a student
func GetMedications(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		studentID := c.Param("student_id")

		studentUUID, err := uuid.Parse(studentID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid student ID"})
			return
		}

		var medications []models.Medication
		if err := db.Where("student_id = ? AND school_id = ? AND is_active = true", studentUUID, schoolID).
			Order("prescribed_date DESC").Find(&medications).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch medications"})
			return
		}

		c.JSON(http.StatusOK, medications)
	}
}

// CreateMedication adds a new medication
func CreateMedication(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		tenantID, _ := c.Get("tenant_id")
		userID, _ := c.Get("user_id")
		role, _ := c.Get("role")
		studentID := c.Param("student_id")

		if !isHealthStaffCheck(role.(string)) {
			c.JSON(http.StatusForbidden, gin.H{"error": "Only health staff can add medications"})
			return
		}

		studentUUID, err := uuid.Parse(studentID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid student ID"})
			return
		}

		var req CreateMedicationRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		medication := models.Medication{
			BaseModel:           models.BaseModel{},
			TenantID:            tenantID.(uuid.UUID),
			SchoolID:            schoolID.(uuid.UUID),
			StudentID:           studentUUID,
			MedicationName:      req.MedicationName,
			GenericName:         req.GenericName,
			Dosage:              req.Dosage,
			Form:                req.Form,
			Frequency:           req.Frequency,
			CustomSchedule:      req.CustomSchedule,
			AdministrationRoute: req.AdministrationRoute,
			PrescribedBy:        req.PrescribedBy,
			PrescribedDate:      req.PrescribedDate,
			PrescriptionExpiry:  req.PrescriptionExpiry,
			AdministerAtSchool:  req.AdministerAtSchool,
			SchoolDoseTime:      req.SchoolDoseTime,
			StorageLocation:     req.StorageLocation,
			CurrentSupply:       req.CurrentSupply,
			SideEffects:         req.SideEffects,
			SpecialInstructions: req.SpecialInstructions,
			ParentConsent:       req.ParentConsent,
			IsActive:            true,
		}

		if err := db.Create(&medication).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create medication record"})
			return
		}

		// Log HIPAA access
		logHealthAccess(db, userID.(uuid.UUID), role.(string), "create", "medication", medication.ID, schoolID.(uuid.UUID))

		c.JSON(http.StatusCreated, medication)
	}
}

// ==================== Health Visit Handlers ====================

// GetHealthVisits returns health visits for a student
func GetHealthVisits(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		studentID := c.Param("student_id")
		role, _ := c.Get("role")

		studentUUID, err := uuid.Parse(studentID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid student ID"})
			return
		}

		// Parents can only view their own children's visits
		if role.(string) == string(models.RoleParent) {
			userID, _ := c.Get("user_id")
			var link models.ParentChildLink
			err := db.Where("parent_id = ? AND child_id = ?", userID, studentUUID).First(&link).Error
			if err != nil {
				c.JSON(http.StatusForbidden, gin.H{"error": "You can only view your own children's health visits"})
				return
			}
		}

		var visits []models.HealthVisit
		query := db.Where("student_id = ? AND school_id = ?", studentUUID, schoolID)

		// Parents don't see confidential visits
		if role.(string) == string(models.RoleParent) {
			query = query.Where("is_confidential = false")
		}

		if err := query.Order("visit_date DESC, visit_time DESC").Find(&visits).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch health visits"})
			return
		}

		c.JSON(http.StatusOK, visits)
	}
}

// CreateHealthVisit logs a new health visit
func CreateHealthVisit(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		tenantID, _ := c.Get("tenant_id")
		userID, _ := c.Get("user_id")
		role, _ := c.Get("role")
		studentID := c.Param("student_id")

		if !isHealthStaffCheck(role.(string)) {
			c.JSON(http.StatusForbidden, gin.H{"error": "Only health staff can log health visits"})
			return
		}

		studentUUID, err := uuid.Parse(studentID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid student ID"})
			return
		}

		var req CreateHealthVisitRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		visit := models.HealthVisit{
			ID:                   uuid.New(),
			TenantID:             tenantID.(uuid.UUID),
			SchoolID:             schoolID.(uuid.UUID),
			StudentID:            studentUUID,
			VisitDate:            req.VisitDate,
			VisitTime:            req.VisitTime,
			VisitType:            req.VisitType,
			ChiefComplaint:       req.ChiefComplaint,
			Symptoms:             req.Symptoms,
			VitalSigns:           req.VitalSigns,
			Assessment:           req.Assessment,
			TreatmentGiven:       req.TreatmentGiven,
			MedicationsGiven:     req.MedicationsGiven,
			FirstAidProvided:     req.FirstAidProvided,
			Outcome:              req.Outcome,
			FollowUpRequired:     req.FollowUpRequired,
			FollowUpInstructions: req.FollowUpInstructions,
			FollowUpDate:         req.FollowUpDate,
			ReferredTo:           req.ReferredTo,
			ReferralReason:       req.ReferralReason,
			CreatedBy:            userID.(uuid.UUID),
			IsConfidential:       req.IsConfidential,
			ConfidentialReason:   req.ConfidentialReason,
		}

		if err := db.Create(&visit).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create health visit"})
			return
		}

		// Log HIPAA access
		logHealthAccess(db, userID.(uuid.UUID), role.(string), "create", "health_visit", visit.ID, schoolID.(uuid.UUID))

		// Notify parents for certain visit types or outcomes
		if req.Outcome == models.VisitOutcomeSentHome ||
			req.Outcome == models.VisitOutcomeHospitalReferral ||
			req.Outcome == models.VisitOutcomeEmergencyServices ||
			req.VisitType == models.VisitTypeEmergency {
			go notifyParentOfHealthVisit(db, visit)
		}

		c.JSON(http.StatusCreated, visit)
	}
}

// UpdateHealthVisit updates a health visit and logs parent notification
func UpdateHealthVisit(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		userID, _ := c.Get("user_id")
		role, _ := c.Get("role")
		visitID := c.Param("id")

		if !isHealthStaffCheck(role.(string)) {
			c.JSON(http.StatusForbidden, gin.H{"error": "Only health staff can update health visits"})
			return
		}

		var visit models.HealthVisit
		if err := db.Where("id = ? AND school_id = ?", visitID, schoolID).First(&visit).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Health visit not found"})
			return
		}

		var req struct {
			ParentNotified      bool                 `json:"parent_notified"`
			ParentContactMethod *string              `json:"parent_contact_method,omitempty"`
			ParentResponse      *string              `json:"parent_response,omitempty"`
			Outcome             *models.VisitOutcome `json:"outcome,omitempty"`
			DischargeTime       *time.Time           `json:"discharge_time,omitempty"`
		}

		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		updates := make(map[string]interface{})
		if req.ParentNotified {
			updates["parent_notified"] = true
			updates["parent_contacted_at"] = time.Now()
		}
		if req.ParentContactMethod != nil {
			updates["parent_contact_method"] = *req.ParentContactMethod
		}
		if req.ParentResponse != nil {
			updates["parent_response"] = *req.ParentResponse
		}
		if req.Outcome != nil {
			updates["outcome"] = *req.Outcome
		}
		if req.DischargeTime != nil {
			updates["discharge_time"] = *req.DischargeTime
		}

		if err := db.Model(&visit).Updates(updates).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update health visit"})
			return
		}

		// Log HIPAA access
		logHealthAccess(db, userID.(uuid.UUID), role.(string), "update", "health_visit", visit.ID, schoolID.(uuid.UUID))

		c.JSON(http.StatusOK, visit)
	}
}

// ==================== Emergency Contact Handlers ====================

// GetEmergencyContacts returns emergency contacts for a student
func GetEmergencyContacts(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		studentID := c.Param("student_id")

		studentUUID, err := uuid.Parse(studentID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid student ID"})
			return
		}

		var contacts []models.EmergencyContact
		if err := db.Where("student_id = ? AND school_id = ? AND is_active = true", studentUUID, schoolID).
			Order("priority ASC").Find(&contacts).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch emergency contacts"})
			return
		}

		c.JSON(http.StatusOK, contacts)
	}
}

// CreateEmergencyContact adds a new emergency contact
func CreateEmergencyContact(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		tenantID, _ := c.Get("tenant_id")
		userID, _ := c.Get("user_id")
		role, _ := c.Get("role")
		studentID := c.Param("student_id")

		// Allow parents to add contacts for their own children, and health staff for any student
		studentUUID, err := uuid.Parse(studentID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid student ID"})
			return
		}

		if role.(string) == string(models.RoleParent) {
			var link models.ParentChildLink
			err := db.Where("parent_id = ? AND child_id = ?", userID, studentUUID).First(&link).Error
			if err != nil {
				c.JSON(http.StatusForbidden, gin.H{"error": "You can only add contacts for your own children"})
				return
			}
		}

		var req CreateEmergencyContactRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		contact := models.EmergencyContact{
			BaseModel:           models.BaseModel{},
			TenantID:            tenantID.(uuid.UUID),
			SchoolID:            schoolID.(uuid.UUID),
			StudentID:           studentUUID,
			ContactName:         req.ContactName,
			Relationship:        req.Relationship,
			Priority:            req.Priority,
			IsEmergencyContact:  req.IsEmergencyContact,
			IsPickupAuthorized:  req.IsPickupAuthorized,
			PhonePrimary:        req.PhonePrimary,
			PhoneSecondary:      req.PhoneSecondary,
			PhoneWork:           req.PhoneWork,
			Email:               req.Email,
			Address:             req.Address,
			Employer:            req.Employer,
			WorkSchedule:        req.WorkSchedule,
			SpecialInstructions: req.SpecialInstructions,
			Language:            req.Language,
			IsActive:            true,
		}

		if err := db.Create(&contact).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create emergency contact"})
			return
		}

		c.JSON(http.StatusCreated, contact)
	}
}

// ==================== Health Insurance Handlers ====================

// GetHealthInsurance returns insurance info for a student
func GetHealthInsurance(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		studentID := c.Param("student_id")

		studentUUID, err := uuid.Parse(studentID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid student ID"})
			return
		}

		var insurances []models.HealthInsurance
		if err := db.Where("student_id = ? AND school_id = ? AND is_active = true", studentUUID, schoolID).
			Order("is_primary DESC").Find(&insurances).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch health insurance"})
			return
		}

		c.JSON(http.StatusOK, insurances)
	}
}

// CreateHealthInsurance adds new insurance info
func CreateHealthInsurance(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		tenantID, _ := c.Get("tenant_id")
		userID, _ := c.Get("user_id")
		role, _ := c.Get("role")
		studentID := c.Param("student_id")

		if !isHealthStaffCheck(role.(string)) {
			c.JSON(http.StatusForbidden, gin.H{"error": "Only health staff can add insurance information"})
			return
		}

		studentUUID, err := uuid.Parse(studentID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid student ID"})
			return
		}

		var req CreateHealthInsuranceRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// If this is marked as primary, unset any existing primary
		if req.IsPrimary {
			db.Model(&models.HealthInsurance{}).
				Where("student_id = ? AND is_primary = true", studentUUID).
				Update("is_primary", false)
		}

		insurance := models.HealthInsurance{
			BaseModel:                models.BaseModel{},
			TenantID:                 tenantID.(uuid.UUID),
			SchoolID:                 schoolID.(uuid.UUID),
			StudentID:                studentUUID,
			InsuranceType:            req.InsuranceType,
			ProviderName:             req.ProviderName,
			PolicyNumber:             req.PolicyNumber,
			GroupNumber:              req.GroupNumber,
			PolicyHolderName:         req.PolicyHolderName,
			PolicyHolderRelationship: req.PolicyHolderRelationship,
			EffectiveDate:            req.EffectiveDate,
			ExpirationDate:           req.ExpirationDate,
			CopayAmount:              req.CopayAmount,
			DeductibleAmount:         req.DeductibleAmount,
			CoverageDetails:          req.CoverageDetails,
			PreAuthRequired:          req.PreAuthRequired,
			IsPrimary:                req.IsPrimary,
			IsActive:                 true,
			VerificationStatus:       stringPtr("pending"),
		}

		if err := db.Create(&insurance).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create health insurance"})
			return
		}

		// Log HIPAA access
		logHealthAccess(db, userID.(uuid.UUID), role.(string), "create", "health_insurance", insurance.ID, schoolID.(uuid.UUID))

		c.JSON(http.StatusCreated, insurance)
	}
}

// ==================== Health Reports ====================

// GetHealthDashboard returns health summary for the school
func GetHealthDashboard(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		role, _ := c.Get("role")

		if !isHealthStaffCheck(role.(string)) && role.(string) != string(models.RoleAdmin) && role.(string) != string(models.RoleInstituteOwner) {
			c.JSON(http.StatusForbidden, gin.H{"error": "Insufficient permissions"})
			return
		}

		// Get today's visit count
		today := time.Now().Format("2006-01-02")
		var todayVisits int64
		db.Model(&models.HealthVisit{}).Where("school_id = ? AND visit_date = ?", schoolID, today).Count(&todayVisits)

		// Get active medical conditions count
		var activeConditions int64
		db.Model(&models.MedicalCondition{}).Where("school_id = ? AND is_active = true", schoolID).Count(&activeConditions)

		// Get critical allergies count
		var criticalAllergies int64
		db.Model(&models.Allergy{}).Where("school_id = ? AND severity = 'critical' AND is_active = true", schoolID).Count(&criticalAllergies)

		// Get medications to be administered at school
		var schoolMedications int64
		db.Model(&models.Medication{}).Where("school_id = ? AND administer_at_school = true AND is_active = true", schoolID).Count(&schoolMedications)

		// Get overdue vaccinations count
		var overdueVaccinations int64
		db.Model(&models.VaccinationRecord{}).Where("school_id = ? AND status = 'overdue'", schoolID).Count(&overdueVaccinations)

		// Get recent health visits
		var recentVisits []models.HealthVisit
		db.Where("school_id = ?", schoolID).
			Order("visit_date DESC, visit_time DESC").
			Limit(10).
			Preload("Student", func(db *gorm.DB) *gorm.DB {
				return db.Select("id, first_name, last_name")
			}).
			Find(&recentVisits)

		c.JSON(http.StatusOK, gin.H{
			"today_visits":         todayVisits,
			"active_conditions":    activeConditions,
			"critical_allergies":   criticalAllergies,
			"school_medications":   schoolMedications,
			"overdue_vaccinations": overdueVaccinations,
			"recent_visits":        recentVisits,
		})
	}
}

// ==================== Helper Functions ====================

func isHealthStaffCheck(role string) bool {
	return role == "nurse" || role == "doctor" || role == "admin" ||
		role == "institute_owner" || role == "business_owner" || role == "campus_head"
}

func canViewAllergyAlertsCheck(role string) bool {
	return role == "nurse" || role == "doctor" || role == "admin" ||
		role == "institute_owner" || role == "business_owner" ||
		role == "cafeteria_staff" || role == "campus_head"
}

func logHealthAccess(db *gorm.DB, userID uuid.UUID, userRole, action, resourceType string, resourceID, tenantID uuid.UUID) {
	// Log access for HIPAA compliance
	log := models.HealthAuditLog{
		ID:           uuid.New(),
		TenantID:     tenantID,
		UserID:       userID,
		UserRole:     userRole,
		Action:       action,
		ResourceType: resourceType,
		ResourceID:   resourceID,
		StudentID:    resourceID, // Simplified - in reality, look up the student
		CreatedAt:    time.Now(),
	}

	// Fire and forget - don't block the request
	go db.Create(&log)
}

func notifyParentOfHealthVisit(db *gorm.DB, visit models.HealthVisit) {
	// TODO: Implement notification via RabbitMQ/WhatsApp/Email
	// This would use the notification service to alert parents
}

// ==================== Route Registration ====================

// SetupHealthRoutes registers all health module routes
func SetupHealthRoutes(router *gin.RouterGroup, db *gorm.DB) {
	// Health Records
	health := router.Group("/health")
	{
		// Dashboard
		health.GET("/dashboard", GetHealthDashboard(db))

		// Student Health Records
		health.GET("/students/:student_id/record", (GetStudentHealthRecord{}).Handle(db))
		health.POST("/records", CreateHealthRecord(db))
		health.PUT("/records/:id", UpdateHealthRecord(db))

		// Vaccinations
		health.GET("/students/:student_id/vaccinations", GetVaccinationRecords(db))
		health.POST("/students/:student_id/vaccinations", CreateVaccinationRecord(db))
		health.GET("/vaccinations/alerts", GetVaccinationAlerts(db))
		health.GET("/vaccinations/compliance-report", GetImmunizationComplianceReport(db))

		// Allergies
		health.GET("/students/:student_id/allergies", GetStudentAllergies(db))
		health.POST("/students/:student_id/allergies", CreateAllergy(db))
		health.GET("/allergies/critical", GetCriticalAllergies(db))

		// Medical Conditions
		health.GET("/students/:student_id/conditions", GetMedicalConditions(db))
		health.POST("/students/:student_id/conditions", CreateMedicalCondition(db))

		// Medications
		health.GET("/students/:student_id/medications", GetMedications(db))
		health.POST("/students/:student_id/medications", CreateMedication(db))

		// Health Visits
		health.GET("/students/:student_id/visits", GetHealthVisits(db))
		health.POST("/students/:student_id/visits", CreateHealthVisit(db))
		health.PUT("/visits/:id", UpdateHealthVisit(db))

		// Emergency Contacts
		health.GET("/students/:student_id/emergency-contacts", GetEmergencyContacts(db))
		health.POST("/students/:student_id/emergency-contacts", CreateEmergencyContact(db))

		// Health Insurance
		health.GET("/students/:student_id/insurance", GetHealthInsurance(db))
		health.POST("/students/:student_id/insurance", CreateHealthInsurance(db))
	}
}
