package handlers

import (
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/sis/backend/internal/middleware"
	"github.com/sis/backend/internal/models"
	"gorm.io/gorm"
)

// ==================== Request/Response Types ====================

// MarkAttendanceRequest for marking a single attendance record
type MarkAttendanceRequest struct {
	StudentID         uuid.UUID               `json:"student_id" binding:"required"`
	Status            models.AttendanceStatus `json:"status" binding:"required,oneof=present absent late excused medical"`
	CheckInTime       *time.Time              `json:"check_in_time,omitempty"`
	CheckOutTime      *time.Time              `json:"check_out_time,omitempty"`
	Notes             *string                 `json:"notes,omitempty"`
	ExcuseReason      *string                 `json:"excuse_reason,omitempty"`
	ExcuseDocumentURL *string                 `json:"excuse_document_url,omitempty"`
	VerificationType  string                  `json:"verification_type,omitempty"` // manual, nfc, biometric, qr
}

// BulkAttendanceRequest for marking multiple attendance records at once
type BulkAttendanceRequest struct {
	ClassID     uuid.UUID               `json:"class_id" binding:"required"`
	SessionDate time.Time               `json:"session_date" binding:"required"`
	SessionType string                  `json:"session_type" binding:"required,oneof=morning afternoon full_day"`
	Records     []MarkAttendanceRequest `json:"records" binding:"required,min=1"`
	Notes       *string                 `json:"notes,omitempty"`
}

// BulkAttendanceResponse returns the results of bulk marking
type BulkAttendanceResponse struct {
	SessionID      uuid.UUID             `json:"session_id"`
	TotalProcessed int                   `json:"total_processed"`
	SuccessCount   int                   `json:"success_count"`
	FailedCount    int                   `json:"failed_count"`
	Errors         []BulkAttendanceError `json:"errors,omitempty"`
}

// BulkAttendanceError represents an error for a specific student record
type BulkAttendanceError struct {
	StudentID uuid.UUID `json:"student_id"`
	Error     string    `json:"error"`
}

// HardwareAttendanceRequest for NFC/biometric verified attendance
type HardwareAttendanceRequest struct {
	StudentID     uuid.UUID               `json:"student_id" binding:"required"`
	ClassID       uuid.UUID               `json:"class_id" binding:"required"`
	Status        models.AttendanceStatus `json:"status" binding:"required,oneof=present late"`
	CheckInTime   *time.Time              `json:"check_in_time,omitempty"`
	Location      *string                 `json:"location,omitempty"` // GPS coordinates
	HardwareToken string                  `json:"hardware_token" binding:"required"`
	Signature     string                  `json:"signature" binding:"required"`
}

// AttendanceReportRequest for generating attendance reports
type AttendanceReportRequest struct {
	ClassID   *uuid.UUID `json:"class_id,omitempty"`
	StudentID *uuid.UUID `json:"student_id,omitempty"`
	StartDate time.Time  `json:"start_date" binding:"required"`
	EndDate   time.Time  `json:"end_date" binding:"required"`
	GroupBy   string     `json:"group_by,omitempty"` // student, date, class
}

// AttendanceReportResponse represents attendance report data
type AttendanceReportResponse struct {
	ReportType     string                    `json:"report_type"`
	PeriodStart    time.Time                 `json:"period_start"`
	PeriodEnd      time.Time                 `json:"period_end"`
	GroupBy        string                    `json:"group_by,omitempty"`
	TotalStudents  int                       `json:"total_students"`
	TotalRecords   int                       `json:"total_records"`
	TotalDays      int                       `json:"total_days"`
	Summary        AttendanceSummary         `json:"summary"`
	StudentReports []StudentAttendanceReport `json:"student_reports,omitempty"`
	DailyBreakdown []DailyAttendanceSummary  `json:"daily_breakdown,omitempty"`
}

// AttendanceSummary provides overall statistics
type AttendanceSummary struct {
	PresentCount   int     `json:"present_count"`
	AbsentCount    int     `json:"absent_count"`
	LateCount      int     `json:"late_count"`
	ExcusedCount   int     `json:"excused_count"`
	MedicalCount   int     `json:"medical_count"`
	TotalRecords   int     `json:"total_records"`
	AttendanceRate float64 `json:"attendance_rate"`
}

// StudentAttendanceReport for individual student attendance
type StudentAttendanceReport struct {
	StudentID           uuid.UUID `json:"student_id"`
	StudentName         string    `json:"student_name"`
	PresentDays         int       `json:"present_days"`
	AbsentDays          int       `json:"absent_days"`
	LateDays            int       `json:"late_days"`
	ExcusedDays         int       `json:"excused_days"`
	MedicalDays         int       `json:"medical_days"`
	TotalDays           int       `json:"total_days"`
	AttendanceRate      float64   `json:"attendance_rate"`
	IsChronicAbsentee   bool      `json:"is_chronic_absentee"`
	ConsecutiveAbsences int       `json:"consecutive_absences"`
}

// DailyAttendanceSummary for daily statistics
type DailyAttendanceSummary struct {
	Date         time.Time `json:"date"`
	PresentCount int       `json:"present_count"`
	AbsentCount  int       `json:"absent_count"`
	LateCount    int       `json:"late_count"`
	ExcusedCount int       `json:"excused_count"`
	MedicalCount int       `json:"medical_count"`
	TotalCount   int       `json:"total_count"`
}

// AttendanceTrendsResponse represents absence trends and analytics
type AttendanceTrendsResponse struct {
	PeriodStart       time.Time         `json:"period_start"`
	PeriodEnd         time.Time         `json:"period_end"`
	ClassID           *uuid.UUID        `json:"class_id,omitempty"`
	DailyRates        []DailyRate       `json:"daily_rates"`
	ChronicAbsentees  []ChronicAbsentee `json:"chronic_absentees"`
	AbsencePatterns   AbsencePatterns   `json:"absence_patterns"`
	TopAbsenceReasons []AbsenceReason   `json:"top_absence_reasons"`
}

// DailyRate represents attendance rate for a specific day
type DailyRate struct {
	Date           time.Time `json:"date"`
	AttendanceRate float64   `json:"attendance_rate"`
	PresentCount   int       `json:"present_count"`
	TotalCount     int       `json:"total_count"`
}

// ChronicAbsentee represents a student with chronic absenteeism
type ChronicAbsentee struct {
	StudentID      uuid.UUID `json:"student_id"`
	StudentName    string    `json:"student_name"`
	TotalDays      int       `json:"total_days"`
	AbsentDays     int       `json:"absent_days"`
	AttendanceRate float64   `json:"attendance_rate"`
	ParentContact  *string   `json:"parent_contact,omitempty"`
}

// AbsencePatterns represents patterns in absences
type AbsencePatterns struct {
	MostCommonDay   string `json:"most_common_day"`   // Monday, Tuesday, etc.
	MostCommonMonth string `json:"most_common_month"` // January, February, etc.
	SeasonalTrend   string `json:"seasonal_trend"`    // increasing, stable, decreasing
}

// AbsenceReason represents a reason for absence and its frequency
type AbsenceReason struct {
	Reason string `json:"reason"`
	Count  int    `json:"count"`
}

// UpdateAttendanceRequest for updating an existing record
type UpdateAttendanceRequest struct {
	Status            *models.AttendanceStatus `json:"status,omitempty"`
	CheckInTime       *time.Time               `json:"check_in_time,omitempty"`
	CheckOutTime      *time.Time               `json:"check_out_time,omitempty"`
	Notes             *string                  `json:"notes,omitempty"`
	ExcuseReason      *string                  `json:"excuse_reason,omitempty"`
	ExcuseDocumentURL *string                  `json:"excuse_document_url,omitempty"`
}

// HolidayCalendarRequest for creating/updating holidays
type HolidayCalendarRequest struct {
	Name              string     `json:"name" binding:"required"`
	Description       *string    `json:"description,omitempty"`
	HolidayType       string     `json:"holiday_type" binding:"required,oneof=holiday event exam_week early_dismissal"`
	StartDate         time.Time  `json:"start_date" binding:"required"`
	EndDate           time.Time  `json:"end_date" binding:"required"`
	IsRecurring       bool       `json:"is_recurring,omitempty"`
	RecurrenceRule    *string    `json:"recurrence_rule,omitempty"`
	AffectsAttendance bool       `json:"affects_attendance,omitempty"`
	IsSchoolDay       bool       `json:"is_school_day,omitempty"`
	StartTime         *time.Time `json:"start_time,omitempty"`
	EndTime           *time.Time `json:"end_time,omitempty"`
	Color             *string    `json:"color,omitempty"`
}

// ==================== Handlers ====================

// GetAttendanceSessions returns attendance sessions for a date range
func GetAttendanceSessions(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		if schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		// Parse query parameters
		classID := c.Query("class_id")
		startDate := c.Query("start_date")
		endDate := c.Query("end_date")

		query := db.Where("school_id = ?", schoolID)

		if classID != "" {
			query = query.Where("class_id = ?", classID)
		}

		if startDate != "" {
			query = query.Where("session_date >= ?", startDate)
		}

		if endDate != "" {
			query = query.Where("session_date <= ?", endDate)
		}

		var sessions []models.AttendanceSession
		if err := query.Order("session_date DESC").Find(&sessions).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch sessions"})
			return
		}

		c.JSON(http.StatusOK, sessions)
	}
}

// CreateAttendanceSession creates a new attendance session
func CreateAttendanceSession(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		teacherID, _ := c.Get("user_id")

		if schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		var req struct {
			ClassID     uuid.UUID `json:"class_id" binding:"required"`
			SessionDate time.Time `json:"session_date" binding:"required"`
			SessionType string    `json:"session_type" binding:"required,oneof=morning afternoon full_day"`
			Notes       *string   `json:"notes,omitempty"`
		}

		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// Check if session already exists
		var existingSession models.AttendanceSession
		err := db.Where("class_id = ? AND session_date = ? AND session_type = ?",
			req.ClassID, req.SessionDate, req.SessionType).First(&existingSession).Error

		if err == nil {
			c.JSON(http.StatusConflict, gin.H{"error": "Attendance session already exists", "session_id": existingSession.ID})
			return
		}

		// Get total students in class
		var studentCount int64
		db.Model(&models.ClassEnrollment{}).Where("class_id = ? AND role = ? AND is_active = true",
			req.ClassID, "student").Count(&studentCount)

		session := models.AttendanceSession{
			SchoolID:      schoolID.(uuid.UUID),
			ClassID:       req.ClassID,
			TeacherID:     teacherID.(uuid.UUID),
			SessionDate:   req.SessionDate,
			SessionType:   req.SessionType,
			Status:        "open",
			StartedAt:     ptrTime(time.Now()),
			TotalStudents: int(studentCount),
			Notes:         req.Notes,
		}

		if err := db.Create(&session).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create session"})
			return
		}

		c.JSON(http.StatusCreated, session)
	}
}

// MarkAttendance marks attendance for a single student
func MarkAttendance(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		recordedBy, _ := c.Get("user_id")
		role, _ := c.Get("role")

		if schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		// Check if user is a teacher
		if role.(string) != string(models.RoleTeacher) &&
			role.(string) != string(models.RoleAdmin) &&
			role.(string) != string(models.RoleInstituteOwner) {
			c.JSON(http.StatusForbidden, gin.H{"error": "Only teachers can mark attendance"})
			return
		}

		classID := c.Param("class_id")
		classUUID, err := uuid.Parse(classID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid class ID"})
			return
		}

		var req MarkAttendanceRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// Check if teacher is assigned to this class
		if role.(string) == string(models.RoleTeacher) {
			var enrollment models.ClassEnrollment
			err := db.Where("class_id = ? AND user_id = ? AND role = ? AND is_active = true",
				classUUID, recordedBy, "teacher").First(&enrollment).Error
			if err != nil {
				c.JSON(http.StatusForbidden, gin.H{"error": "You can only mark attendance for your assigned classes"})
				return
			}
		}

		today := time.Now().Truncate(24 * time.Hour)

		// Check for existing record
		var existingRecord models.AttendanceRecord
		err = db.Where("class_id = ? AND student_id = ? AND attendance_date = ?",
			classUUID, req.StudentID, today).First(&existingRecord).Error

		record := models.AttendanceRecord{
			SchoolID:          schoolID.(uuid.UUID),
			ClassID:           classUUID,
			StudentID:         req.StudentID,
			RecordedBy:        recordedBy.(uuid.UUID),
			AttendanceDate:    today,
			Status:            req.Status,
			CheckInTime:       req.CheckInTime,
			CheckOutTime:      req.CheckOutTime,
			Notes:             req.Notes,
			ExcuseReason:      req.ExcuseReason,
			ExcuseDocumentURL: req.ExcuseDocumentURL,
			VerificationType:  &req.VerificationType,
		}

		if err == nil {
			// Update existing record
			record.ID = existingRecord.ID
			if err := db.Save(&record).Error; err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update attendance"})
				return
			}
		} else {
			// Create new record
			if err := db.Create(&record).Error; err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to record attendance"})
				return
			}
		}

		// Notify parents if absent
		if req.Status == models.AttendanceAbsent || req.Status == models.AttendanceLate {
			go notifyParentOfAbsence(db, record)
		}

		c.JSON(http.StatusOK, record)
	}
}

// BulkMarkAttendance marks attendance for multiple students at once
func BulkMarkAttendance(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		recordedBy, _ := c.Get("user_id")
		role, _ := c.Get("role")

		if schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		// Check if user is a teacher or admin
		if role.(string) != string(models.RoleTeacher) &&
			role.(string) != string(models.RoleAdmin) &&
			role.(string) != string(models.RoleInstituteOwner) {
			c.JSON(http.StatusForbidden, gin.H{"error": "Only teachers can mark attendance"})
			return
		}

		var req BulkAttendanceRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// Check if teacher is assigned to this class
		if role.(string) == string(models.RoleTeacher) {
			var enrollment models.ClassEnrollment
			err := db.Where("class_id = ? AND user_id = ? AND role = ? AND is_active = true",
				req.ClassID, recordedBy, "teacher").First(&enrollment).Error
			if err != nil {
				c.JSON(http.StatusForbidden, gin.H{"error": "You can only mark attendance for your assigned classes"})
				return
			}
		}

		// Get or create session
		var session models.AttendanceSession
		err := db.Where("class_id = ? AND session_date = ? AND session_type = ?",
			req.ClassID, req.SessionDate, req.SessionType).First(&session).Error

		if err != nil {
			// Create new session
			var studentCount int64
			db.Model(&models.ClassEnrollment{}).Where("class_id = ? AND role = ? AND is_active = true",
				req.ClassID, "student").Count(&studentCount)

			session = models.AttendanceSession{
				SchoolID:      schoolID.(uuid.UUID),
				ClassID:       req.ClassID,
				TeacherID:     recordedBy.(uuid.UUID),
				SessionDate:   req.SessionDate,
				SessionType:   req.SessionType,
				Status:        "open",
				StartedAt:     ptrTime(time.Now()),
				TotalStudents: int(studentCount),
				Notes:         req.Notes,
			}

			if err := db.Create(&session).Error; err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create attendance session"})
				return
			}
		}

		response := BulkAttendanceResponse{
			SessionID:      session.ID,
			TotalProcessed: len(req.Records),
			Errors:         []BulkAttendanceError{},
		}

		// Process each record
		presentCount, absentCount, lateCount, excusedCount := 0, 0, 0, 0

		for _, recordReq := range req.Records {
			verificationType := "manual"
			record := models.AttendanceRecord{
				SchoolID:          schoolID.(uuid.UUID),
				ClassID:           req.ClassID,
				StudentID:         recordReq.StudentID,
				SessionID:         &session.ID,
				RecordedBy:        recordedBy.(uuid.UUID),
				AttendanceDate:    req.SessionDate,
				Status:            recordReq.Status,
				CheckInTime:       recordReq.CheckInTime,
				CheckOutTime:      recordReq.CheckOutTime,
				Notes:             recordReq.Notes,
				ExcuseReason:      recordReq.ExcuseReason,
				ExcuseDocumentURL: recordReq.ExcuseDocumentURL,
				VerificationType:  &verificationType,
			}

			// Check for existing record
			var existingRecord models.AttendanceRecord
			err := db.Where("class_id = ? AND student_id = ? AND attendance_date = ?",
				req.ClassID, recordReq.StudentID, req.SessionDate).First(&existingRecord).Error

			if err == nil {
				record.ID = existingRecord.ID
				err = db.Save(&record).Error
			} else {
				err = db.Create(&record).Error
			}

			if err != nil {
				response.FailedCount++
				response.Errors = append(response.Errors, BulkAttendanceError{
					StudentID: recordReq.StudentID,
					Error:     err.Error(),
				})
			} else {
				response.SuccessCount++
				switch recordReq.Status {
				case models.AttendancePresent:
					presentCount++
				case models.AttendanceAbsent:
					absentCount++
				case models.AttendanceLate:
					lateCount++
				case models.AttendanceExcused:
					excusedCount++
				}

				// Notify parents if absent
				if recordReq.Status == models.AttendanceAbsent || recordReq.Status == models.AttendanceLate {
					go notifyParentOfAbsence(db, record)
				}
			}
		}

		// Update session counts
		db.Model(&session).Updates(map[string]interface{}{
			"present_count": presentCount,
			"absent_count":  absentCount,
			"late_count":    lateCount,
			"excused_count": excusedCount,
		})

		c.JSON(http.StatusOK, response)
	}
}

// MarkAttendanceWithHardware marks attendance using NFC/biometric verification
func MarkAttendanceWithHardware(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		deviceTokenID, deviceExists := c.Get("device_token_id")
		hardwareVerified, _ := c.Get("hardware_verified")

		if schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		if !deviceExists || !hardwareVerified.(bool) {
			c.JSON(http.StatusForbidden, gin.H{"error": "Hardware verification required"})
			return
		}

		var req HardwareAttendanceRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		today := time.Now().Truncate(24 * time.Hour)
		now := time.Now()

		// Parse hardware token to verify signature (mock implementation)
		// expectedSignature := generateHardwareSignature(req.StudentID, req.ClassID, time.Now(), req.HardwareToken)

		// In a real implementation, we would look up the device registry
		// For now, we'll use a placeholder.
		deviceTokenID, _ = uuid.Parse("00000000-0000-0000-0000-000000000000")

		// The original signature verification block was removed as per instruction.

		// The original signature verification block was removed as per instruction.
		// If signature verification is still needed, it should be re-added here.
		// For example:
		// expectedSignature := generateHardwareSignature(req.StudentID, req.ClassID, today, req.HardwareToken)
		// if req.Signature != expectedSignature {
		// 	c.JSON(http.StatusForbidden, gin.H{"error": "Invalid hardware signature"})
		// 	return
		// }

		verificationType := "nfc"
		record := models.AttendanceRecord{
			SchoolID:          schoolID.(uuid.UUID),
			ClassID:           req.ClassID,
			StudentID:         req.StudentID,
			DeviceTokenID:     attendancePtrUUID(deviceTokenID.(uuid.UUID)),
			AttendanceDate:    today,
			Status:            req.Status,
			CheckInTime:       &now,
			CheckInLocation:   req.Location,
			HardwareVerified:  true,
			HardwareSignature: &req.Signature,
			VerificationType:  &verificationType,
		}

		// Check for existing record
		var existingRecord models.AttendanceRecord
		err := db.Where("class_id = ? AND student_id = ? AND attendance_date = ?",
			req.ClassID, req.StudentID, today).First(&existingRecord).Error

		if err == nil {
			record.ID = existingRecord.ID
			record.RecordedBy = existingRecord.RecordedBy
			if err := db.Save(&record).Error; err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update attendance"})
				return
			}
		} else {
			record.RecordedBy = uuid.Nil // System recorded
			if err := db.Create(&record).Error; err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to record attendance"})
				return
			}
		}

		c.JSON(http.StatusOK, gin.H{
			"message":           "Attendance recorded successfully",
			"record":            record,
			"hardware_verified": true,
		})
	}
}

// GetAttendanceReport generates attendance reports
func GetAttendanceReport(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		role, _ := c.Get("role")
		userID, _ := c.Get("user_id")

		if schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		var req AttendanceReportRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// Parents can only view their own children's attendance
		if role.(string) == string(models.RoleParent) && req.StudentID == nil {
			c.JSON(http.StatusForbidden, gin.H{"error": "Parents must specify a student ID"})
			return
		}

		if role.(string) == string(models.RoleParent) && req.StudentID != nil {
			// Verify parent-child relationship
			var link models.ParentChildLink
			err := db.Where("parent_id = ? AND child_id = ?", userID, *req.StudentID).First(&link).Error
			if err != nil {
				c.JSON(http.StatusForbidden, gin.H{"error": "You can only view your own children's attendance"})
				return
			}
		}

		query := db.Where("school_id = ? AND attendance_date BETWEEN ? AND ?",
			schoolID, req.StartDate, req.EndDate)

		if req.ClassID != nil {
			query = query.Where("class_id = ?", *req.ClassID)
		}

		if req.StudentID != nil {
			query = query.Where("student_id = ?", *req.StudentID)
		}

		var records []models.AttendanceRecord
		if err := query.Find(&records).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch attendance records"})
			return
		}

		report := buildAttendanceReport(records, req)
		c.JSON(http.StatusOK, report)
	}
}

// GetAttendanceTrends returns attendance analytics and absence trends
func GetAttendanceTrends(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")

		if schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		// Parse query parameters
		classID := c.Query("class_id")
		startDate := c.DefaultQuery("start_date", time.Now().AddDate(0, -1, 0).Format("2006-01-02"))
		endDate := c.DefaultQuery("end_date", time.Now().Format("2006-01-02"))

		query := db.Where("school_id = ? AND attendance_date BETWEEN ? AND ?",
			schoolID, startDate, endDate)

		if classID != "" {
			query = query.Where("class_id = ?", classID)
		}

		var records []models.AttendanceRecord
		if err := query.Find(&records).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch attendance records"})
			return
		}

		trends := buildAttendanceTrends(records, startDate, endDate, classID)
		c.JSON(http.StatusOK, trends)
	}
}

// GetChronicAbsentees returns students with chronic absenteeism
func GetChronicAbsentees(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")

		if schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		// Default to last 90 days
		startDate := c.DefaultQuery("start_date", time.Now().AddDate(0, 0, -90).Format("2006-01-02"))
		endDate := c.DefaultQuery("end_date", time.Now().Format("2006-01-02"))
		threshold := c.DefaultQuery("threshold", "80") // Attendance rate threshold

		thresholdFloat, _ := strconv.ParseFloat(threshold, 64)

		// Query to find students with attendance rate below threshold
		var results []struct {
			StudentID      uuid.UUID
			StudentName    string
			TotalDays      int
			PresentDays    int
			AttendanceRate float64
		}

		query := `
			SELECT 
				student_id,
				COUNT(*) as total_days,
				COUNT(CASE WHEN status = 'present' THEN 1 END) as present_days,
				ROUND(COUNT(CASE WHEN status = 'present' THEN 1 END) * 100.0 / COUNT(*), 2) as attendance_rate
			FROM attendance_records
			WHERE school_id = ? AND attendance_date BETWEEN ? AND ?
			GROUP BY student_id
			HAVING COUNT(*) > 10 AND ROUND(COUNT(CASE WHEN status = 'present' THEN 1 END) * 100.0 / COUNT(*), 2) < ?
			ORDER BY attendance_rate ASC
		`

		db.Raw(query, schoolID, startDate, endDate, thresholdFloat).Scan(&results)

		c.JSON(http.StatusOK, gin.H{
			"period_start":      startDate,
			"period_end":        endDate,
			"threshold_percent": thresholdFloat,
			"chronic_absentees": results,
		})
	}
}

// GetStudentAttendance returns attendance records for a specific student
func GetStudentAttendance(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		role, _ := c.Get("role")
		userID, _ := c.Get("user_id")
		studentID := c.Param("student_id")

		if schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		studentUUID, err := uuid.Parse(studentID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid student ID"})
			return
		}

		// Parents can only view their own children's attendance
		if role.(string) == string(models.RoleParent) {
			var link models.ParentChildLink
			err := db.Where("parent_id = ? AND child_id = ?", userID, studentUUID).First(&link).Error
			if err != nil {
				c.JSON(http.StatusForbidden, gin.H{"error": "You can only view your own children's attendance"})
				return
			}
		}

		// Parse date range
		startDate := c.DefaultQuery("start_date", time.Now().AddDate(0, -1, 0).Format("2006-01-02"))
		endDate := c.DefaultQuery("end_date", time.Now().Format("2006-01-02"))

		var records []models.AttendanceRecord
		if err := db.Where("school_id = ? AND student_id = ? AND attendance_date BETWEEN ? AND ?",
			schoolID, studentUUID, startDate, endDate).Order("attendance_date DESC").Find(&records).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch attendance records"})
			return
		}

		// Calculate statistics
		stats := calculateStudentStats(records)

		c.JSON(http.StatusOK, gin.H{
			"student_id": studentUUID,
			"records":    records,
			"statistics": stats,
		})
	}
}

// UpdateAttendance updates an existing attendance record
func UpdateAttendance(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		role, _ := c.Get("role")
		recordID := c.Param("id")

		if schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		// Check permissions
		if role.(string) != string(models.RoleTeacher) &&
			role.(string) != string(models.RoleAdmin) &&
			role.(string) != string(models.RoleInstituteOwner) {
			c.JSON(http.StatusForbidden, gin.H{"error": "Insufficient permissions"})
			return
		}

		var record models.AttendanceRecord
		if err := db.Where("id = ? AND school_id = ?", recordID, schoolID).First(&record).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Attendance record not found"})
			return
		}

		var req UpdateAttendanceRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		updates := make(map[string]interface{})

		if req.Status != nil {
			updates["status"] = *req.Status
		}
		if req.CheckInTime != nil {
			updates["check_in_time"] = *req.CheckInTime
		}
		if req.CheckOutTime != nil {
			updates["check_out_time"] = *req.CheckOutTime
		}
		if req.Notes != nil {
			updates["notes"] = *req.Notes
		}
		if req.ExcuseReason != nil {
			updates["excuse_reason"] = *req.ExcuseReason
		}
		if req.ExcuseDocumentURL != nil {
			updates["excuse_document_url"] = *req.ExcuseDocumentURL
		}

		if err := db.Model(&record).Updates(updates).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update attendance"})
			return
		}

		c.JSON(http.StatusOK, record)
	}
}

// ==================== Holiday Calendar Handlers ====================

// GetHolidays returns all holidays for the school
func GetHolidays(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")

		if schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		startDate := c.Query("start_date")
		endDate := c.Query("end_date")

		query := db.Where("school_id = ? AND is_active = true", schoolID)

		if startDate != "" {
			query = query.Where("end_date >= ?", startDate)
		}

		if endDate != "" {
			query = query.Where("start_date <= ?", endDate)
		}

		var holidays []models.HolidayCalendar
		if err := query.Order("start_date").Find(&holidays).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch holidays"})
			return
		}

		c.JSON(http.StatusOK, holidays)
	}
}

// CreateHoliday creates a new holiday or special day
func CreateHoliday(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")

		if schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		var req HolidayCalendarRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		holiday := models.HolidayCalendar{
			SchoolID:          schoolID.(uuid.UUID),
			Name:              req.Name,
			Description:       req.Description,
			HolidayType:       req.HolidayType,
			StartDate:         req.StartDate,
			EndDate:           req.EndDate,
			IsRecurring:       req.IsRecurring,
			RecurrenceRule:    req.RecurrenceRule,
			AffectsAttendance: req.AffectsAttendance,
			IsSchoolDay:       req.IsSchoolDay,
			StartTime:         req.StartTime,
			EndTime:           req.EndTime,
			Color:             req.Color,
			IsActive:          true,
		}

		if err := db.Create(&holiday).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create holiday"})
			return
		}

		c.JSON(http.StatusCreated, holiday)
	}
}

// UpdateHoliday updates an existing holiday
func UpdateHoliday(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		holidayID := c.Param("id")

		if schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		var holiday models.HolidayCalendar
		if err := db.Where("id = ? AND school_id = ?", holidayID, schoolID).First(&holiday).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Holiday not found"})
			return
		}

		var req HolidayCalendarRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		updates := map[string]interface{}{
			"name":               req.Name,
			"description":        req.Description,
			"holiday_type":       req.HolidayType,
			"start_date":         req.StartDate,
			"end_date":           req.EndDate,
			"is_recurring":       req.IsRecurring,
			"recurrence_rule":    req.RecurrenceRule,
			"affects_attendance": req.AffectsAttendance,
			"is_school_day":      req.IsSchoolDay,
			"start_time":         req.StartTime,
			"end_time":           req.EndTime,
			"color":              req.Color,
		}

		if err := db.Model(&holiday).Updates(updates).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update holiday"})
			return
		}

		c.JSON(http.StatusOK, holiday)
	}
}

// DeleteHoliday soft-deletes a holiday
func DeleteHoliday(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		holidayID := c.Param("id")

		if schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		var holiday models.HolidayCalendar
		if err := db.Where("id = ? AND school_id = ?", holidayID, schoolID).First(&holiday).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Holiday not found"})
			return
		}

		if err := db.Model(&holiday).Update("is_active", false).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to delete holiday"})
			return
		}

		c.JSON(http.StatusOK, gin.H{"message": "Holiday deleted successfully"})
	}
}

// ==================== Helper Functions ====================

func notifyParentOfAbsence(db *gorm.DB, record models.AttendanceRecord) {
	// Find parent of student
	var link models.ParentChildLink
	if err := db.Where("child_id = ? AND is_primary = true", record.StudentID).First(&link).Error; err != nil {
		return
	}

	// Mark as notified
	now := time.Now()
	db.Model(&record).Updates(map[string]interface{}{
		"parent_notified": true,
		"notified_at":     now,
	})

	// TODO: Send actual notification via RabbitMQ
}

func generateHardwareSignature(studentID, classID uuid.UUID, date time.Time, token string) string {
	data := fmt.Sprintf("%s:%s:%s:%s", studentID, classID, date.Format("2006-01-02"), token)
	hash := sha256.Sum256([]byte(data))
	return hex.EncodeToString(hash[:])
}

func buildAttendanceReport(records []models.AttendanceRecord, req AttendanceReportRequest) AttendanceReportResponse {
	report := AttendanceReportResponse{
		PeriodStart: req.StartDate,
		PeriodEnd:   req.EndDate,
		GroupBy:     req.GroupBy,
	}

	// Count totals
	presentCount, absentCount, lateCount, excusedCount, medicalCount := 0, 0, 0, 0, 0
	studentMap := make(map[uuid.UUID]*StudentAttendanceReport)
	dailyMap := make(map[string]*DailyAttendanceSummary)

	for _, record := range records {
		report.TotalRecords++

		switch record.Status {
		case models.AttendancePresent:
			presentCount++
		case models.AttendanceAbsent:
			absentCount++
		case models.AttendanceLate:
			lateCount++
		case models.AttendanceExcused:
			excusedCount++
		case models.AttendanceMedical:
			medicalCount++
		}

		// Aggregate by student
		if _, ok := studentMap[record.StudentID]; !ok {
			studentMap[record.StudentID] = &StudentAttendanceReport{
				StudentID: record.StudentID,
			}
		}
		studentReport := studentMap[record.StudentID]
		studentReport.TotalDays++

		switch record.Status {
		case models.AttendancePresent:
			studentReport.PresentDays++
		case models.AttendanceAbsent:
			studentReport.AbsentDays++
		case models.AttendanceLate:
			studentReport.LateDays++
		case models.AttendanceExcused:
			studentReport.ExcusedDays++
		case models.AttendanceMedical:
			studentReport.MedicalDays++
		}

		// Aggregate by date
		dateStr := record.AttendanceDate.Format("2006-01-02")
		if _, ok := dailyMap[dateStr]; !ok {
			dailyMap[dateStr] = &DailyAttendanceSummary{
				Date: record.AttendanceDate,
			}
		}
		dailyReport := dailyMap[dateStr]
		dailyReport.TotalCount++

		switch record.Status {
		case models.AttendancePresent:
			dailyReport.PresentCount++
		case models.AttendanceAbsent:
			dailyReport.AbsentCount++
		case models.AttendanceLate:
			dailyReport.LateCount++
		case models.AttendanceExcused:
			dailyReport.ExcusedCount++
		case models.AttendanceMedical:
			dailyReport.MedicalCount++
		}
	}

	// Calculate summary
	report.Summary = AttendanceSummary{
		PresentCount: presentCount,
		AbsentCount:  absentCount,
		LateCount:    lateCount,
		ExcusedCount: excusedCount,
		MedicalCount: medicalCount,
		TotalRecords: report.TotalRecords,
	}

	if report.TotalRecords > 0 {
		report.Summary.AttendanceRate = float64(presentCount) / float64(report.TotalRecords) * 100
	}

	// Convert maps to slices
	report.StudentReports = make([]StudentAttendanceReport, 0, len(studentMap))
	for _, studentReport := range studentMap {
		if studentReport.TotalDays > 0 {
			studentReport.AttendanceRate = float64(studentReport.PresentDays) / float64(studentReport.TotalDays) * 100
			// Chronic absenteeism: less than 90% attendance
			studentReport.IsChronicAbsentee = studentReport.AttendanceRate < 90
		}
		report.StudentReports = append(report.StudentReports, *studentReport)
	}

	report.DailyBreakdown = make([]DailyAttendanceSummary, 0, len(dailyMap))
	for _, dailyReport := range dailyMap {
		report.DailyBreakdown = append(report.DailyBreakdown, *dailyReport)
	}

	report.TotalStudents = len(studentMap)
	report.TotalDays = len(dailyMap)

	return report
}

func buildAttendanceTrends(records []models.AttendanceRecord, startDate, endDate, classID string) AttendanceTrendsResponse {
	trends := AttendanceTrendsResponse{
		PeriodStart: parseDate(startDate),
		PeriodEnd:   parseDate(endDate),
	}

	if classID != "" {
		trends.ClassID = attendancePtrUUID(uuid.MustParse(classID))
	}

	// Group by date
	dailyData := make(map[string]struct {
		present int
		total   int
	})

	absenceReasons := make(map[string]int)
	dayOfWeekCounts := make(map[string]int)

	for _, record := range records {
		dateStr := record.AttendanceDate.Format("2006-01-02")
		data := dailyData[dateStr]
		data.total++

		if record.Status == models.AttendancePresent {
			data.present++
		} else {
			// Track absence reasons
			if record.ExcuseReason != nil && *record.ExcuseReason != "" {
				absenceReasons[*record.ExcuseReason]++
			}
			// Track day of week
			dayOfWeek := record.AttendanceDate.Weekday().String()
			dayOfWeekCounts[dayOfWeek]++
		}

		dailyData[dateStr] = data
	}

	// Build daily rates
	for dateStr, data := range dailyData {
		rate := 0.0
		if data.total > 0 {
			rate = float64(data.present) / float64(data.total) * 100
		}
		trends.DailyRates = append(trends.DailyRates, DailyRate{
			Date:           parseDate(dateStr),
			AttendanceRate: rate,
			PresentCount:   data.present,
			TotalCount:     data.total,
		})
	}

	// Find most common absence day
	mostCommonDay := ""
	maxDayCount := 0
	for day, count := range dayOfWeekCounts {
		if count > maxDayCount {
			maxDayCount = count
			mostCommonDay = day
		}
	}
	trends.AbsencePatterns.MostCommonDay = mostCommonDay

	// Build top absence reasons
	for reason, count := range absenceReasons {
		trends.TopAbsenceReasons = append(trends.TopAbsenceReasons, AbsenceReason{
			Reason: reason,
			Count:  count,
		})
	}

	return trends
}

func calculateStudentStats(records []models.AttendanceRecord) map[string]interface{} {
	presentDays, absentDays, lateDays, excusedDays, medicalDays := 0, 0, 0, 0, 0

	for _, record := range records {
		switch record.Status {
		case models.AttendancePresent:
			presentDays++
		case models.AttendanceAbsent:
			absentDays++
		case models.AttendanceLate:
			lateDays++
		case models.AttendanceExcused:
			excusedDays++
		case models.AttendanceMedical:
			medicalDays++
		}
	}

	totalDays := presentDays + absentDays + lateDays + excusedDays + medicalDays
	attendanceRate := 0.0
	if totalDays > 0 {
		attendanceRate = float64(presentDays) / float64(totalDays) * 100
	}

	// Calculate consecutive absences
	consecutiveAbsences := 0
	maxConsecutive := 0
	for _, record := range records {
		if record.Status == models.AttendanceAbsent {
			consecutiveAbsences++
			if consecutiveAbsences > maxConsecutive {
				maxConsecutive = consecutiveAbsences
			}
		} else {
			consecutiveAbsences = 0
		}
	}

	return map[string]interface{}{
		"present_days":             presentDays,
		"absent_days":              absentDays,
		"late_days":                lateDays,
		"excused_days":             excusedDays,
		"medical_days":             medicalDays,
		"total_days":               totalDays,
		"attendance_rate":          attendanceRate,
		"is_chronic_absentee":      attendanceRate < 90,
		"max_consecutive_absences": maxConsecutive,
	}
}

func parseDate(dateStr string) time.Time {
	t, _ := time.Parse("2006-01-02", dateStr)
	return t
}

func ptrTime(t time.Time) *time.Time {
	return &t
}

func attendancePtrUUID(u uuid.UUID) *uuid.UUID {
	return &u
}

// GetAttendanceCodes returns attendance codes for the school
func GetAttendanceCodes(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")

		if schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		var codes []models.AttendanceCode
		if err := db.Where("school_id = ? AND is_active = true", schoolID).Order("sort_order").Find(&codes).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch attendance codes"})
			return
		}

		c.JSON(http.StatusOK, codes)
	}
}

// CreateAttendanceCode creates a new attendance code
func CreateAttendanceCode(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")

		if schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		var code models.AttendanceCode
		if err := c.ShouldBindJSON(&code); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		code.SchoolID = schoolID.(uuid.UUID)
		code.IsActive = true

		if err := db.Create(&code).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create attendance code"})
			return
		}

		c.JSON(http.StatusCreated, code)
	}
}

// SetupAttendanceHandlers registers all attendance routes
func SetupAttendanceHandlers(router *gin.RouterGroup, db *gorm.DB) {
	// Sessions
	router.GET("/sessions", GetAttendanceSessions(db))
	router.POST("/sessions", middleware.RequireRole("teacher", "admin", "institute_owner"), CreateAttendanceSession(db))

	// Attendance marking
	router.POST("/mark/:class_id", middleware.RequireRole("teacher", "admin", "institute_owner"), MarkAttendance(db))
	router.POST("/bulk", middleware.RequireRole("teacher", "admin", "institute_owner"), BulkMarkAttendance(db))
	router.POST("/hardware", middleware.RequireHardwareToken(db), MarkAttendanceWithHardware(db))

	// Reports and analytics
	router.GET("/reports", GetAttendanceReport(db))
	router.GET("/trends", GetAttendanceTrends(db))
	router.GET("/chronic-absentees", GetChronicAbsentees(db))
	router.GET("/student/:student_id", middleware.RequireOwnChildren(db), GetStudentAttendance(db))

	// Attendance records
	router.PUT("/records/:id", middleware.RequireRole("teacher", "admin", "institute_owner"), UpdateAttendance(db))

	// Holiday calendar
	router.GET("/holidays", GetHolidays(db))
	router.POST("/holidays", middleware.RequireRole("admin", "institute_owner"), CreateHoliday(db))
	router.PUT("/holidays/:id", middleware.RequireRole("admin", "institute_owner"), UpdateHoliday(db))
	router.DELETE("/holidays/:id", middleware.RequireRole("admin", "institute_owner"), DeleteHoliday(db))

	// Attendance codes
	router.GET("/codes", GetAttendanceCodes(db))
	router.POST("/codes", middleware.RequireRole("admin", "institute_owner"), CreateAttendanceCode(db))
}
