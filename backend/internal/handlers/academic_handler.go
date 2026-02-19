package handlers

import (
	"net/http"
	"sort"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/sis/backend/internal/models"
	"gorm.io/gorm"
)

// ============================================
// Course Handlers
// ============================================

// CreateCourseRequest represents the request body for creating a course
type CreateCourseRequest struct {
	Code          string       `json:"code" binding:"required,max=50"`
	Name          string       `json:"name" binding:"required,max=255"`
	Description   *string      `json:"description,omitempty"`
	Credits       float64      `json:"credits,omitempty"`
	GradeLevel    *string      `json:"grade_level,omitempty"`
	Department    *string      `json:"department,omitempty"`
	Prerequisites models.JSONB `json:"prerequisites,omitempty"`
	Metadata      models.JSONB `json:"metadata,omitempty"`
}

// CreateCourse creates a new course
func CreateCourse(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantID := c.MustGet("tenant_id").(uuid.UUID)
		schoolID, _ := c.Get("school_id")

		var req CreateCourseRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		course := models.Course{
			TenantID:      tenantID,
			Code:          req.Code,
			Name:          req.Name,
			Description:   req.Description,
			Credits:       req.Credits,
			GradeLevel:    req.GradeLevel,
			Department:    req.Department,
			Prerequisites: req.Prerequisites,
			Metadata:      req.Metadata,
			IsActive:      true,
		}

		if schoolID != nil {
			course.SchoolID = schoolID.(uuid.UUID)
		}

		if err := db.Create(&course).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create course"})
			return
		}

		c.JSON(http.StatusCreated, course)
	}
}

// GetCourses returns all courses for the tenant
func GetCourses(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)

		var courses []models.Course
		query := tenantDB.Where("deleted_at IS NULL")

		// Filter by active status
		if active := c.Query("active"); active == "true" {
			query = query.Where("is_active = ?", true)
		}

		// Filter by grade level
		if gradeLevel := c.Query("grade_level"); gradeLevel != "" {
			query = query.Where("grade_level = ?", gradeLevel)
		}

		// Filter by department
		if department := c.Query("department"); department != "" {
			query = query.Where("department = ?", department)
		}

		// Search by name or code
		if search := c.Query("search"); search != "" {
			query = query.Where("name ILIKE ? OR code ILIKE ?", "%"+search+"%", "%"+search+"%")
		}

		if err := query.Order("code").Find(&courses).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch courses"})
			return
		}

		c.JSON(http.StatusOK, courses)
	}
}

// GetCourse returns a single course by ID
func GetCourse(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		courseID := c.Param("id")

		var course models.Course
		if err := tenantDB.Where("id = ? AND deleted_at IS NULL", courseID).First(&course).Error; err != nil {
			if err == gorm.ErrRecordNotFound {
				c.JSON(http.StatusNotFound, gin.H{"error": "Course not found"})
				return
			}
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch course"})
			return
		}

		c.JSON(http.StatusOK, course)
	}
}

// UpdateCourse updates a course
func UpdateCourse(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		courseID := c.Param("id")

		var course models.Course
		if err := tenantDB.Where("id = ? AND deleted_at IS NULL", courseID).First(&course).Error; err != nil {
			if err == gorm.ErrRecordNotFound {
				c.JSON(http.StatusNotFound, gin.H{"error": "Course not found"})
				return
			}
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch course"})
			return
		}

		var req CreateCourseRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// Update fields
		course.Code = req.Code
		course.Name = req.Name
		course.Description = req.Description
		course.Credits = req.Credits
		course.GradeLevel = req.GradeLevel
		course.Department = req.Department
		if req.Prerequisites != nil {
			course.Prerequisites = req.Prerequisites
		}
		if req.Metadata != nil {
			course.Metadata = req.Metadata
		}

		if err := db.Save(&course).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update course"})
			return
		}

		c.JSON(http.StatusOK, course)
	}
}

// DeleteCourse soft deletes a course
func DeleteCourse(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		userID := c.MustGet("user_id").(uuid.UUID)
		courseID := c.Param("id")

		var course models.Course
		if err := tenantDB.Where("id = ? AND deleted_at IS NULL", courseID).First(&course).Error; err != nil {
			if err == gorm.ErrRecordNotFound {
				c.JSON(http.StatusNotFound, gin.H{"error": "Course not found"})
				return
			}
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch course"})
			return
		}

		// Soft delete
		now := time.Now()
		course.DeletedAt = &now
		course.DeletedBy = &userID

		if err := db.Save(&course).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to delete course"})
			return
		}

		c.JSON(http.StatusOK, gin.H{"message": "Course deleted successfully"})
	}
}

// ============================================
// Gradebook Handlers
// ============================================

// CreateGradebookEntryRequest represents the request for creating a gradebook entry
type CreateGradebookEntryRequest struct {
	CourseOfferingID uuid.UUID  `json:"course_offering_id" binding:"required"`
	StudentID        uuid.UUID  `json:"student_id" binding:"required"`
	AssignmentID     *uuid.UUID `json:"assignment_id,omitempty"`
	Title            string     `json:"title" binding:"required,max=255"`
	EntryType        string     `json:"entry_type" binding:"required,max=50"`
	Score            float64    `json:"score" binding:"required"`
	MaxScore         float64    `json:"max_score" binding:"required"`
	Weight           float64    `json:"weight,omitempty"`
	Category         *string    `json:"category,omitempty"`
	DueDate          *time.Time `json:"due_date,omitempty"`
	IsExcused        bool       `json:"is_excused,omitempty"`
	IsMissing        bool       `json:"is_missing,omitempty"`
	IsLate           bool       `json:"is_late,omitempty"`
	Comments         *string    `json:"comments,omitempty"`
	PrivateNotes     *string    `json:"private_notes,omitempty"`
}

// CreateGradebookEntry creates a new gradebook entry
func CreateGradebookEntry(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantID := c.MustGet("tenant_id").(uuid.UUID)
		schoolID, _ := c.Get("school_id")
		userID := c.MustGet("user_id").(uuid.UUID)

		var req CreateGradebookEntryRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// Calculate percentage
		percentage := (req.Score / req.MaxScore) * 100

		entry := models.GradebookEntry{
			TenantID:         tenantID,
			CourseOfferingID: req.CourseOfferingID,
			StudentID:        req.StudentID,
			AssignmentID:     req.AssignmentID,
			Title:            req.Title,
			EntryType:        req.EntryType,
			Score:            req.Score,
			MaxScore:         req.MaxScore,
			Percentage:       percentage,
			Weight:           req.Weight,
			Category:         req.Category,
			DueDate:          req.DueDate,
			GradedAt:         func() *time.Time { t := time.Now(); return &t }(),
			GradedBy:         &userID,
			IsExcused:        req.IsExcused,
			IsMissing:        req.IsMissing,
			IsLate:           req.IsLate,
			Comments:         req.Comments,
			PrivateNotes:     req.PrivateNotes,
		}

		if schoolID != nil {
			entry.SchoolID = schoolID.(uuid.UUID)
		}

		if err := db.Create(&entry).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create gradebook entry"})
			return
		}

		c.JSON(http.StatusCreated, entry)
	}
}

// GetGradebookEntries returns gradebook entries with filtering
func GetGradebookEntries(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)

		var entries []models.GradebookEntry
		query := tenantDB.Where("deleted_at IS NULL")

		// Filter by course offering
		if courseID := c.Query("course_offering_id"); courseID != "" {
			query = query.Where("course_offering_id = ?", courseID)
		}

		// Filter by student
		if studentID := c.Query("student_id"); studentID != "" {
			query = query.Where("student_id = ?", studentID)
		}

		// Filter by entry type
		if entryType := c.Query("entry_type"); entryType != "" {
			query = query.Where("entry_type = ?", entryType)
		}

		// Filter by category
		if category := c.Query("category"); category != "" {
			query = query.Where("category = ?", category)
		}

		// Date range filter
		if from := c.Query("from"); from != "" {
			query = query.Where("created_at >= ?", from)
		}
		if to := c.Query("to"); to != "" {
			query = query.Where("created_at <= ?", to)
		}

		if err := query.Preload("Student").Preload("Grader").Order("created_at DESC").Find(&entries).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch gradebook entries"})
			return
		}

		c.JSON(http.StatusOK, entries)
	}
}

// GetGradebookEntry returns a single gradebook entry
func GetGradebookEntry(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		entryID := c.Param("id")

		var entry models.GradebookEntry
		if err := tenantDB.Preload("Student").Preload("Grader").Where("id = ? AND deleted_at IS NULL", entryID).First(&entry).Error; err != nil {
			if err == gorm.ErrRecordNotFound {
				c.JSON(http.StatusNotFound, gin.H{"error": "Gradebook entry not found"})
				return
			}
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch gradebook entry"})
			return
		}

		c.JSON(http.StatusOK, entry)
	}
}

// UpdateGradebookEntry updates a gradebook entry
func UpdateGradebookEntry(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		userID := c.MustGet("user_id").(uuid.UUID)
		entryID := c.Param("id")

		var entry models.GradebookEntry
		if err := tenantDB.Where("id = ? AND deleted_at IS NULL", entryID).First(&entry).Error; err != nil {
			if err == gorm.ErrRecordNotFound {
				c.JSON(http.StatusNotFound, gin.H{"error": "Gradebook entry not found"})
				return
			}
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch gradebook entry"})
			return
		}

		var req CreateGradebookEntryRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// Update fields
		entry.Title = req.Title
		entry.EntryType = req.EntryType
		entry.Score = req.Score
		entry.MaxScore = req.MaxScore
		entry.Percentage = (req.Score / req.MaxScore) * 100
		entry.Weight = req.Weight
		entry.Category = req.Category
		entry.DueDate = req.DueDate
		entry.IsExcused = req.IsExcused
		entry.IsMissing = req.IsMissing
		entry.IsLate = req.IsLate
		entry.Comments = req.Comments
		entry.PrivateNotes = req.PrivateNotes
		entry.GradedBy = &userID
		now := time.Now()
		entry.GradedAt = &now

		if err := db.Save(&entry).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update gradebook entry"})
			return
		}

		c.JSON(http.StatusOK, entry)
	}
}

// DeleteGradebookEntry soft deletes a gradebook entry
func DeleteGradebookEntry(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		userID := c.MustGet("user_id").(uuid.UUID)
		entryID := c.Param("id")

		var entry models.GradebookEntry
		if err := tenantDB.Where("id = ? AND deleted_at IS NULL", entryID).First(&entry).Error; err != nil {
			if err == gorm.ErrRecordNotFound {
				c.JSON(http.StatusNotFound, gin.H{"error": "Gradebook entry not found"})
				return
			}
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch gradebook entry"})
			return
		}

		// Soft delete
		now := time.Now()
		entry.DeletedAt = &now
		entry.DeletedBy = &userID

		if err := db.Save(&entry).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to delete gradebook entry"})
			return
		}

		c.JSON(http.StatusOK, gin.H{"message": "Gradebook entry deleted successfully"})
	}
}

// GetStudentGrades returns all grades for a specific student
func GetStudentGrades(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		studentID := c.Param("student_id")

		var entries []models.GradebookEntry
		query := tenantDB.Where("student_id = ? AND deleted_at IS NULL", studentID)

		// Filter by course offering
		if courseID := c.Query("course_offering_id"); courseID != "" {
			query = query.Where("course_offering_id = ?", courseID)
		}

		// Filter by academic year/term through course offerings
		if termID := c.Query("term_id"); termID != "" {
			query = query.Joins("JOIN course_offerings ON gradebook_entries.course_offering_id = course_offerings.id").
				Where("course_offerings.term_id = ?", termID)
		}

		if err := query.Preload("Grader").Order("created_at DESC").Find(&entries).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch student grades"})
			return
		}

		c.JSON(http.StatusOK, entries)
	}
}

// ============================================
// GPA and Class Ranking Handlers
// ============================================

// CalculateGPARequest represents the request for GPA calculation
type CalculateGPARequest struct {
	StudentID    uuid.UUID `json:"student_id" binding:"required"`
	AcademicYear string    `json:"academic_year" binding:"required"`
	Term         *string   `json:"term,omitempty"`
}

// CalculateGPA calculates GPA for a student
func CalculateGPA(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantID := c.MustGet("tenant_id").(uuid.UUID)
		userID := c.MustGet("user_id").(uuid.UUID)

		var req CalculateGPARequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// Get the grade scale
		var gradeScale models.GradeScale
		if err := db.Where("tenant_id = ? AND is_default = ? AND is_active = ?", tenantID, true, true).First(&gradeScale).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Default grade scale not found"})
			return
		}

		// Get transcript entries for the student
		var entries []models.TranscriptEntry
		query := db.Where("tenant_id = ? AND student_id = ? AND academic_year = ?", tenantID, req.StudentID, req.AcademicYear)
		if req.Term != nil {
			query = query.Where("term = ?", *req.Term)
		}

		if err := query.Find(&entries).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch transcript entries"})
			return
		}

		// Calculate GPA
		var totalPoints, totalCredits float64
		var courseCount int

		for _, entry := range entries {
			totalPoints += entry.GradePoints * entry.Credits
			totalCredits += entry.Credits
			courseCount++
		}

		gpa := 0.0
		if totalCredits > 0 {
			gpa = totalPoints / totalCredits
		}

		// Save calculation
		calc := models.GPACalculation{
			TenantID:        tenantID,
			StudentID:       req.StudentID,
			AcademicYear:    req.AcademicYear,
			Term:            req.Term,
			GPA:             gpa,
			WeightedGPA:     gpa, // Simplified - actual implementation would consider weighted courses
			TotalCredits:    totalCredits,
			TotalPoints:     totalPoints,
			CourseCount:     courseCount,
			CalculationDate: time.Now(),
			CalculatedBy:    userID,
			GradeScaleUsed:  gradeScale.ID,
		}

		if err := db.Create(&calc).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to save GPA calculation"})
			return
		}

		c.JSON(http.StatusOK, gin.H{
			"gpa":           gpa,
			"total_credits": totalCredits,
			"course_count":  courseCount,
			"calculation":   calc,
		})
	}
}

// GetClassRankings returns class rankings for a grade level
func GetClassRankings(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantID := c.MustGet("tenant_id").(uuid.UUID)
		academicYear := c.Query("academic_year")
		gradeLevel := c.Query("grade_level")

		if academicYear == "" || gradeLevel == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "academic_year and grade_level are required"})
			return
		}

		var rankings []models.ClassRanking
		if err := db.Where("tenant_id = ? AND academic_year = ? AND grade_level = ?", tenantID, academicYear, gradeLevel).
			Order("rank ASC").Find(&rankings).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch class rankings"})
			return
		}

		c.JSON(http.StatusOK, rankings)
	}
}

// CalculateClassRankings calculates and updates class rankings
func CalculateClassRankings(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantID := c.MustGet("tenant_id").(uuid.UUID)
		userID := c.MustGet("user_id").(uuid.UUID)

		var req struct {
			AcademicYear string `json:"academic_year" binding:"required"`
			GradeLevel   string `json:"grade_level" binding:"required"`
		}

		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// Get all students in the grade level with their GPAs
		type StudentGPA struct {
			StudentID     uuid.UUID
			CumulativeGPA float64
			TotalCredits  float64
		}

		var studentGPAs []StudentGPA
		if err := db.Raw(`
			SELECT student_id, cumulative_gpa, total_credits 
			FROM transcripts 
			WHERE tenant_id = ? AND academic_year = ? AND grade_level = ?
		`, tenantID, req.AcademicYear, req.GradeLevel).Scan(&studentGPAs).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch student GPAs"})
			return
		}

		// Sort by GPA descending
		sort.Slice(studentGPAs, func(i, j int) bool {
			return studentGPAs[i].CumulativeGPA > studentGPAs[j].CumulativeGPA
		})

		classSize := len(studentGPAs)
		calculatedAt := time.Now()

		// Create or update rankings
		for i, sg := range studentGPAs {
			rank := i + 1
			percentile := float64(classSize-rank) / float64(classSize) * 100

			ranking := models.ClassRanking{
				TenantID:      tenantID,
				AcademicYear:  req.AcademicYear,
				GradeLevel:    req.GradeLevel,
				StudentID:     sg.StudentID,
				Rank:          rank,
				ClassSize:     classSize,
				Percentile:    percentile,
				CumulativeGPA: sg.CumulativeGPA,
				TotalCredits:  sg.TotalCredits,
				CalculatedAt:  calculatedAt,
				CalculatedBy:  userID,
			}

			// Upsert ranking
			if err := db.Where("tenant_id = ? AND academic_year = ? AND grade_level = ? AND student_id = ?",
				tenantID, req.AcademicYear, req.GradeLevel, sg.StudentID).
				Assign(ranking).
				FirstOrCreate(&ranking).Error; err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to save class ranking"})
				return
			}
		}

		c.JSON(http.StatusOK, gin.H{
			"message":       "Class rankings calculated successfully",
			"class_size":    classSize,
			"calculated_at": calculatedAt,
		})
	}
}

// ============================================
// Transcript Handlers
// ============================================

// GetTranscript returns a student's transcript
func GetTranscript(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		studentID := c.Param("student_id")

		var transcript models.Transcript
		if err := tenantDB.Where("student_id = ? AND deleted_at IS NULL", studentID).First(&transcript).Error; err != nil {
			if err == gorm.ErrRecordNotFound {
				c.JSON(http.StatusNotFound, gin.H{"error": "Transcript not found"})
				return
			}
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch transcript"})
			return
		}

		// Get transcript entries
		var entries []models.TranscriptEntry
		if err := tenantDB.Where("transcript_id = ?", transcript.ID).Order("academic_year DESC, term DESC").Find(&entries).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch transcript entries"})
			return
		}

		c.JSON(http.StatusOK, gin.H{
			"transcript": transcript,
			"entries":    entries,
		})
	}
}

// GenerateTranscript generates a transcript for a student
func GenerateTranscript(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantID := c.MustGet("tenant_id").(uuid.UUID)
		schoolID, _ := c.Get("school_id")
		userID := c.MustGet("user_id").(uuid.UUID)

		var req struct {
			StudentID    uuid.UUID `json:"student_id" binding:"required"`
			AcademicYear string    `json:"academic_year" binding:"required"`
			GradeLevel   string    `json:"grade_level" binding:"required"`
		}

		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// Check if transcript already exists
		var existingTranscript models.Transcript
		err := db.Where("tenant_id = ? AND student_id = ? AND academic_year = ?", tenantID, req.StudentID, req.AcademicYear).First(&existingTranscript).Error

		transcript := models.Transcript{
			TenantID:     tenantID,
			StudentID:    req.StudentID,
			AcademicYear: req.AcademicYear,
			GradeLevel:   req.GradeLevel,
			Status:       "active",
		}

		if schoolID != nil {
			transcript.SchoolID = schoolID.(uuid.UUID)
		}

		if err == gorm.ErrRecordNotFound {
			// Create new transcript
			if err := db.Create(&transcript).Error; err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create transcript"})
				return
			}
		} else {
			transcript = existingTranscript
		}

		// Get all completed course enrollments for the student
		var enrollments []models.CourseEnrollment
		if err := db.Joins("JOIN course_offerings ON course_enrollments.course_offering_id = course_offerings.id").
			Where("course_enrollments.tenant_id = ? AND course_enrollments.student_id = ? AND course_offerings.term_id IN (SELECT id FROM academic_terms WHERE academic_year = ?)",
				tenantID, req.StudentID, req.AcademicYear).
			Preload("Course").
			Find(&enrollments).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch enrollments"})
			return
		}

		// Get grade scale
		var gradeScale models.GradeScale
		if err := db.Where("tenant_id = ? AND is_default = ? AND is_active = ?", tenantID, true, true).First(&gradeScale).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Grade scale not found"})
			return
		}

		// Process enrollments into transcript entries
		var totalCredits, totalPoints float64
		for _, enrollment := range enrollments {
			if enrollment.FinalGrade == nil || enrollment.FinalScore == nil {
				continue
			}

			gradePoints := getGradePoints(*enrollment.FinalGrade, gradeScale.Scales)

			entry := models.TranscriptEntry{
				TenantID:     tenantID,
				TranscriptID: transcript.ID,
				CourseID:     enrollment.CourseOffering.CourseID,
				CourseName:   enrollment.CourseOffering.Course.Name,
				CourseCode:   enrollment.CourseOffering.Course.Code,
				AcademicYear: req.AcademicYear,
				Term:         "Unknown", // Would need to fetch from term
				Credits:      enrollment.CourseOffering.Course.Credits,
				GradeLetter:  *enrollment.FinalGrade,
				GradePoints:  gradePoints,
				Percentage:   enrollment.FinalScore,
			}

			// Check for existing entry
			var existingEntry models.TranscriptEntry
			if err := db.Where("transcript_id = ? AND course_id = ?", transcript.ID, entry.CourseID).First(&existingEntry).Error; err == gorm.ErrRecordNotFound {
				if err := db.Create(&entry).Error; err != nil {
					continue
				}
			}

			totalCredits += enrollment.CourseOffering.Course.Credits
			totalPoints += gradePoints * enrollment.CourseOffering.Course.Credits
		}

		// Update transcript totals
		transcript.TotalCredits = totalCredits
		if totalCredits > 0 {
			transcript.CumulativeGPA = totalPoints / totalCredits
		}
		transcript.VerifiedBy = &userID
		now := time.Now()
		transcript.VerifiedAt = &now

		if err := db.Save(&transcript).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update transcript"})
			return
		}

		c.JSON(http.StatusOK, transcript)
	}
}

// getGradePoints extracts grade points from grade scale
func getGradePoints(grade string, scales models.JSONBArray) float64 {
	if scales == nil {
		return 0
	}

	for _, scale := range scales {
		if g, ok := scale["grade"].(string); ok && strings.EqualFold(g, grade) {
			if points, ok := scale["gpa_points"].(float64); ok {
				return points
			}
		}
	}
	return 0
}

// ============================================
// Report Card Handlers
// ============================================

// GetReportCards returns report cards for a student
func GetReportCards(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		studentID := c.Param("student_id")

		var reportCards []models.ReportCard
		query := tenantDB.Where("student_id = ? AND deleted_at IS NULL", studentID)

		// Filter by academic year
		if year := c.Query("academic_year"); year != "" {
			query = query.Where("academic_year = ?", year)
		}

		// Filter by term
		if term := c.Query("term"); term != "" {
			query = query.Where("term = ?", term)
		}

		if err := query.Order("academic_year DESC, term DESC").Find(&reportCards).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch report cards"})
			return
		}

		c.JSON(http.StatusOK, reportCards)
	}
}

// GetReportCard returns a single report card with entries
func GetReportCard(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		reportCardID := c.Param("id")

		var reportCard models.ReportCard
		if err := tenantDB.Where("id = ? AND deleted_at IS NULL", reportCardID).First(&reportCard).Error; err != nil {
			if err == gorm.ErrRecordNotFound {
				c.JSON(http.StatusNotFound, gin.H{"error": "Report card not found"})
				return
			}
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch report card"})
			return
		}

		var entries []models.ReportCardEntry
		if err := tenantDB.Where("report_card_id = ?", reportCardID).Find(&entries).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch report card entries"})
			return
		}

		c.JSON(http.StatusOK, gin.H{
			"report_card": reportCard,
			"entries":     entries,
		})
	}
}

// CreateReportCardRequest represents the request for creating a report card
type CreateReportCardRequest struct {
	StudentID      uuid.UUID `json:"student_id" binding:"required"`
	AcademicYear   string    `json:"academic_year" binding:"required"`
	Term           string    `json:"term" binding:"required"`
	GradeLevel     string    `json:"grade_level" binding:"required"`
	AttendanceDays int       `json:"attendance_days,omitempty"`
	Absences       int       `json:"absences,omitempty"`
	Tardies        int       `json:"tardies,omitempty"`
	Comments       *string   `json:"comments,omitempty"`
}

// CreateReportCard creates a new report card
func CreateReportCard(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantID := c.MustGet("tenant_id").(uuid.UUID)
		schoolID, _ := c.Get("school_id")

		var req CreateReportCardRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		reportCard := models.ReportCard{
			TenantID:       tenantID,
			StudentID:      req.StudentID,
			AcademicYear:   req.AcademicYear,
			Term:           req.Term,
			GradeLevel:     req.GradeLevel,
			AttendanceDays: req.AttendanceDays,
			Absences:       req.Absences,
			Tardies:        req.Tardies,
			Comments:       req.Comments,
			Status:         "draft",
		}

		if schoolID != nil {
			reportCard.SchoolID = schoolID.(uuid.UUID)
		}

		if err := db.Create(&reportCard).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create report card"})
			return
		}

		c.JSON(http.StatusCreated, reportCard)
	}
}

// PublishReportCard publishes a report card
func PublishReportCard(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		userID := c.MustGet("user_id").(uuid.UUID)
		reportCardID := c.Param("id")

		var reportCard models.ReportCard
		if err := tenantDB.Where("id = ? AND deleted_at IS NULL", reportCardID).First(&reportCard).Error; err != nil {
			if err == gorm.ErrRecordNotFound {
				c.JSON(http.StatusNotFound, gin.H{"error": "Report card not found"})
				return
			}
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch report card"})
			return
		}

		reportCard.Status = "published"
		now := time.Now()
		reportCard.PublishedAt = &now
		reportCard.PublishedBy = &userID

		if err := db.Save(&reportCard).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to publish report card"})
			return
		}

		c.JSON(http.StatusOK, reportCard)
	}
}

// AddReportCardEntry adds an entry to a report card
type AddReportCardEntryRequest struct {
	CourseID        uuid.UUID    `json:"course_id" binding:"required"`
	CourseName      string       `json:"course_name" binding:"required"`
	TeacherID       uuid.UUID    `json:"teacher_id" binding:"required"`
	TeacherName     string       `json:"teacher_name" binding:"required"`
	GradeLetter     string       `json:"grade_letter" binding:"required,max=5"`
	Percentage      float64      `json:"percentage" binding:"required"`
	EffortGrade     *string      `json:"effort_grade,omitempty"`
	ConductGrade    *string      `json:"conduct_grade,omitempty"`
	Comments        *string      `json:"comments,omitempty"`
	Absences        int          `json:"absences,omitempty"`
	Tardies         int          `json:"tardies,omitempty"`
	StandardsGrades models.JSONB `json:"standards_grades,omitempty"`
}

// AddReportCardEntry adds an entry to a report card
func AddReportCardEntry(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantID := c.MustGet("tenant_id").(uuid.UUID)
		reportCardID := c.Param("id")

		var reportCard models.ReportCard
		if err := db.Where("id = ? AND tenant_id = ?", reportCardID, tenantID).First(&reportCard).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Report card not found"})
			return
		}

		if reportCard.Status == "published" {
			c.JSON(http.StatusForbidden, gin.H{"error": "Cannot modify published report card"})
			return
		}

		var req AddReportCardEntryRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		entry := models.ReportCardEntry{
			TenantID:        tenantID,
			ReportCardID:    reportCard.ID,
			CourseID:        req.CourseID,
			CourseName:      req.CourseName,
			TeacherID:       req.TeacherID,
			TeacherName:     req.TeacherName,
			GradeLetter:     req.GradeLetter,
			Percentage:      req.Percentage,
			EffortGrade:     req.EffortGrade,
			ConductGrade:    req.ConductGrade,
			Comments:        req.Comments,
			Absences:        req.Absences,
			Tardies:         req.Tardies,
			StandardsGrades: req.StandardsGrades,
		}

		if err := db.Create(&entry).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to add report card entry"})
			return
		}

		c.JSON(http.StatusCreated, entry)
	}
}

// ============================================
// Standards Handlers
// ============================================

// GetStandards returns educational standards
func GetStandards(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)

		var standards []models.Standard
		query := tenantDB.Where("deleted_at IS NULL")

		// Filter by standard set
		if set := c.Query("standard_set"); set != "" {
			query = query.Where("standard_set = ?", set)
		}

		// Filter by subject
		if subject := c.Query("subject"); subject != "" {
			query = query.Where("subject = ?", subject)
		}

		// Filter by grade level
		if gradeLevel := c.Query("grade_level"); gradeLevel != "" {
			query = query.Where("grade_level = ?", gradeLevel)
		}

		// Search
		if search := c.Query("search"); search != "" {
			query = query.Where("standard_code ILIKE ? OR description ILIKE ?", "%"+search+"%", "%"+search+"%")
		}

		if err := query.Order("standard_code").Find(&standards).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch standards"})
			return
		}

		c.JSON(http.StatusOK, standards)
	}
}

// GetStandard returns a single standard
func GetStandard(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		standardID := c.Param("id")

		var standard models.Standard
		if err := tenantDB.Where("id = ? AND deleted_at IS NULL", standardID).First(&standard).Error; err != nil {
			if err == gorm.ErrRecordNotFound {
				c.JSON(http.StatusNotFound, gin.H{"error": "Standard not found"})
				return
			}
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch standard"})
			return
		}

		c.JSON(http.StatusOK, standard)
	}
}

// CreateStandardRequest represents the request for creating a standard
type CreateStandardRequest struct {
	StandardCode    string     `json:"standard_code" binding:"required,max=50"`
	StandardSet     string     `json:"standard_set" binding:"required,max=100"`
	Subject         string     `json:"subject" binding:"required,max=100"`
	GradeLevel      *string    `json:"grade_level,omitempty"`
	Description     string     `json:"description" binding:"required"`
	LearningOutcome *string    `json:"learning_outcome,omitempty"`
	ParentID        *uuid.UUID `json:"parent_id,omitempty"`
}

// CreateStandard creates a new educational standard
func CreateStandard(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantID := c.MustGet("tenant_id").(uuid.UUID)
		schoolID, _ := c.Get("school_id")

		var req CreateStandardRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		standard := models.Standard{
			TenantID:     tenantID,
			StandardCode: req.StandardCode,
			StandardSet:  req.StandardSet,
			Subject:      req.Subject,
			GradeLevel:   req.GradeLevel,
			Description:  req.Description,
			LearningOutcome: func() string {
				if req.LearningOutcome != nil {
					return *req.LearningOutcome
				}
				return ""
			}(),
			ParentID: req.ParentID,
			IsActive: true,
		}

		if schoolID != nil {
			standard.SchoolID = schoolID.(uuid.UUID)
		}

		if err := db.Create(&standard).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create standard"})
			return
		}

		c.JSON(http.StatusCreated, standard)
	}
}

// GetStandardsBasedGrades returns standards-based grades for a student
func GetStandardsBasedGrades(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		studentID := c.Param("student_id")

		var grades []models.StandardsBasedGrade
		query := tenantDB.Where("student_id = ? AND deleted_at IS NULL", studentID)

		// Filter by course offering
		if courseID := c.Query("course_offering_id"); courseID != "" {
			query = query.Where("course_offering_id = ?", courseID)
		}

		// Filter by standard
		if standardID := c.Query("standard_id"); standardID != "" {
			query = query.Where("standard_id = ?", standardID)
		}

		// Filter by mastery level
		if level := c.Query("mastery_level"); level != "" {
			query = query.Where("mastery_level = ?", level)
		}

		if err := query.Preload("Standard").Preload("Assessor").Order("assessment_date DESC").Find(&grades).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch standards-based grades"})
			return
		}

		c.JSON(http.StatusOK, grades)
	}
}

// CreateStandardsBasedGradeRequest represents the request for creating a standards-based grade
type CreateStandardsBasedGradeRequest struct {
	StudentID        uuid.UUID    `json:"student_id" binding:"required"`
	StandardID       uuid.UUID    `json:"standard_id" binding:"required"`
	CourseOfferingID uuid.UUID    `json:"course_offering_id" binding:"required"`
	MasteryLevel     string       `json:"mastery_level" binding:"required,oneof=novice developing proficient advanced"`
	Evidence         models.JSONB `json:"evidence,omitempty"`
	AssessmentDate   time.Time    `json:"assessment_date" binding:"required"`
	Comments         *string      `json:"comments,omitempty"`
}

// CreateStandardsBasedGrade creates a standards-based grade
func CreateStandardsBasedGrade(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantID := c.MustGet("tenant_id").(uuid.UUID)
		schoolID, _ := c.Get("school_id")
		userID := c.MustGet("user_id").(uuid.UUID)

		var req CreateStandardsBasedGradeRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		grade := models.StandardsBasedGrade{
			TenantID:         tenantID,
			StudentID:        req.StudentID,
			StandardID:       req.StandardID,
			CourseOfferingID: req.CourseOfferingID,
			MasteryLevel:     req.MasteryLevel,
			Evidence:         req.Evidence,
			AssessmentDate:   req.AssessmentDate,
			AssessedBy:       userID,
			Comments:         req.Comments,
		}

		if schoolID != nil {
			grade.SchoolID = schoolID.(uuid.UUID)
		}

		if err := db.Create(&grade).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create standards-based grade"})
			return
		}

		c.JSON(http.StatusCreated, grade)
	}
}

// ============================================
// Schedule Handlers
// ============================================

// GetSchedules returns class schedules
func GetSchedules(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)

		var schedules []models.Schedule
		query := tenantDB.Where("deleted_at IS NULL")

		// Filter by academic year
		if year := c.Query("academic_year"); year != "" {
			query = query.Where("academic_year = ?", year)
		}

		// Filter by term
		if term := c.Query("term"); term != "" {
			query = query.Where("term = ?", term)
		}

		// Filter by active status
		if active := c.Query("active"); active == "true" {
			query = query.Where("is_active = ?", true)
		}

		if err := query.Order("effective_date DESC").Find(&schedules).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch schedules"})
			return
		}

		c.JSON(http.StatusOK, schedules)
	}
}

// GetSchedule returns a single schedule with entries
func GetSchedule(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		scheduleID := c.Param("id")

		var schedule models.Schedule
		if err := tenantDB.Where("id = ? AND deleted_at IS NULL", scheduleID).First(&schedule).Error; err != nil {
			if err == gorm.ErrRecordNotFound {
				c.JSON(http.StatusNotFound, gin.H{"error": "Schedule not found"})
				return
			}
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch schedule"})
			return
		}

		var entries []models.ScheduleEntry
		if err := tenantDB.Where("schedule_id = ?", scheduleID).Order("day_of_week, start_time").Find(&entries).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch schedule entries"})
			return
		}

		c.JSON(http.StatusOK, gin.H{
			"schedule": schedule,
			"entries":  entries,
		})
	}
}

// GetStudentSchedule returns a student's class schedule
func GetStudentSchedule(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		studentID := c.Param("student_id")

		// Get current date for schedule lookup
		now := time.Now()

		// Find the active schedule for the current date
		var schedule models.Schedule
		if err := tenantDB.Where("effective_date <= ? AND (end_date IS NULL OR end_date >= ?) AND is_active = ?",
			now, now, true).First(&schedule).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "No active schedule found"})
			return
		}

		// Get schedule entries for student's enrolled courses
		var entries []models.ScheduleEntry
		if err := tenantDB.Joins("JOIN course_enrollments ON schedule_entries.course_offering_id = course_enrollments.course_offering_id").
			Where("schedule_entries.schedule_id = ? AND course_enrollments.student_id = ? AND course_enrollments.enrollment_status = ?",
				schedule.ID, studentID, "active").
			Order("schedule_entries.day_of_week, schedule_entries.start_time").
			Find(&entries).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch student schedule"})
			return
		}

		c.JSON(http.StatusOK, gin.H{
			"schedule": schedule,
			"entries":  entries,
		})
	}
}

// ============================================
// IEP Handlers
// ============================================

// GetIEPs returns IEPs for a student or all IEPs
func GetIEPs(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)

		var ieps []models.IEP
		query := tenantDB.Where("deleted_at IS NULL")

		// Filter by student
		if studentID := c.Query("student_id"); studentID != "" {
			query = query.Where("student_id = ?", studentID)
		}

		// Filter by status
		if status := c.Query("status"); status != "" {
			query = query.Where("status = ?", status)
		}

		// Filter by case manager
		if caseManagerID := c.Query("case_manager_id"); caseManagerID != "" {
			query = query.Where("case_manager_id = ?", caseManagerID)
		}

		if err := query.Preload("Student").Preload("CaseManager").Order("start_date DESC").Find(&ieps).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch IEPs"})
			return
		}

		c.JSON(http.StatusOK, ieps)
	}
}

// GetIEP returns a single IEP with meetings
func GetIEP(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		iepID := c.Param("id")

		var iep models.IEP
		if err := tenantDB.Preload("Student").Preload("CaseManager").Where("id = ? AND deleted_at IS NULL", iepID).First(&iep).Error; err != nil {
			if err == gorm.ErrRecordNotFound {
				c.JSON(http.StatusNotFound, gin.H{"error": "IEP not found"})
				return
			}
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch IEP"})
			return
		}

		var meetings []models.IEPMeeting
		if err := tenantDB.Where("iep_id = ?", iepID).Order("scheduled_date").Find(&meetings).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch IEP meetings"})
			return
		}

		c.JSON(http.StatusOK, gin.H{
			"iep":      iep,
			"meetings": meetings,
		})
	}
}

// CreateIEPRequest represents the request for creating an IEP
type CreateIEPRequest struct {
	StudentID            uuid.UUID    `json:"student_id" binding:"required"`
	CaseManagerID        uuid.UUID    `json:"case_manager_id" binding:"required"`
	DisabilityCategories models.JSONB `json:"disability_categories,omitempty"`
	PresentLevels        string       `json:"present_levels" binding:"required"`
	Goals                models.JSONB `json:"goals" binding:"required"`
	Services             models.JSONB `json:"services,omitempty"`
	Accommodations       models.JSONB `json:"accommodations,omitempty"`
	Modifications        models.JSONB `json:"modifications,omitempty"`
	StartDate            time.Time    `json:"start_date" binding:"required"`
	EndDate              time.Time    `json:"end_date" binding:"required"`
	AnnualReviewDate     time.Time    `json:"annual_review_date" binding:"required"`
}

// CreateIEP creates a new IEP
func CreateIEP(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantID := c.MustGet("tenant_id").(uuid.UUID)
		schoolID, _ := c.Get("school_id")
		userID := c.MustGet("user_id").(uuid.UUID)

		var req CreateIEPRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// Calculate triennial due date (3 years from start)
		triennialDue := req.StartDate.AddDate(3, 0, 0)

		now := time.Now()
		iep := models.IEP{
			TenantID:             tenantID,
			StudentID:            req.StudentID,
			CaseManagerID:        req.CaseManagerID,
			DisabilityCategories: req.DisabilityCategories,
			PresentLevels:        req.PresentLevels,
			Goals:                req.Goals,
			Services:             req.Services,
			Accommodations:       req.Accommodations,
			Modifications:        req.Modifications,
			StartDate:            req.StartDate,
			EndDate:              req.EndDate,
			AnnualReviewDate:     req.AnnualReviewDate,
			TriennialDue:         triennialDue,
			Status:               "active",
			LastReviewedBy:       &userID,
			LastReviewedAt:       &now,
		}

		if schoolID != nil {
			iep.SchoolID = schoolID.(uuid.UUID)
		}

		if err := db.Create(&iep).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create IEP"})
			return
		}

		c.JSON(http.StatusCreated, iep)
	}
}

// ============================================
// Student Notes Handlers
// ============================================

// GetStudentNotes returns notes for a student
func GetStudentNotes(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		studentID := c.Param("student_id")
		userID := c.MustGet("user_id").(uuid.UUID)
		userRole, _ := c.Get("role")

		var notes []models.StudentNote
		query := tenantDB.Where("student_id = ? AND deleted_at IS NULL", studentID)

		// Non-teachers can only see non-confidential notes or their own notes
		if userRole.(string) != "teacher" && userRole.(string) != "admin" {
			query = query.Where("is_confidential = ? OR author_id = ?", false, userID)
		}

		// Filter by note type
		if noteType := c.Query("note_type"); noteType != "" {
			query = query.Where("note_type = ?", noteType)
		}

		// Filter by priority
		if priority := c.Query("priority"); priority != "" {
			query = query.Where("priority = ?", priority)
		}

		if err := query.Preload("Author").Order("created_at DESC").Find(&notes).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch student notes"})
			return
		}

		c.JSON(http.StatusOK, notes)
	}
}

// CreateStudentNoteRequest represents the request for creating a student note
type CreateStudentNoteRequest struct {
	StudentID           uuid.UUID    `json:"student_id" binding:"required"`
	NoteType            string       `json:"note_type" binding:"required,max=50"`
	Title               *string      `json:"title,omitempty"`
	Content             string       `json:"content" binding:"required"`
	Priority            string       `json:"priority,omitempty"`
	IsConfidential      bool         `json:"is_confidential,omitempty"`
	IsSharedWithParents bool         `json:"is_shared_with_parents,omitempty"`
	FollowUpDate        *time.Time   `json:"follow_up_date,omitempty"`
	FollowUpRequired    bool         `json:"follow_up_required,omitempty"`
	Attachments         models.JSONB `json:"attachments,omitempty"`
}

// CreateStudentNote creates a new student note
func CreateStudentNote(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantID := c.MustGet("tenant_id").(uuid.UUID)
		schoolID, _ := c.Get("school_id")
		userID := c.MustGet("user_id").(uuid.UUID)

		var req CreateStudentNoteRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		priority := req.Priority
		if priority == "" {
			priority = "normal"
		}

		note := models.StudentNote{
			TenantID:            tenantID,
			StudentID:           req.StudentID,
			AuthorID:            userID,
			NoteType:            req.NoteType,
			Title:               req.Title,
			Content:             req.Content,
			Priority:            priority,
			IsConfidential:      req.IsConfidential,
			IsSharedWithParents: req.IsSharedWithParents,
			FollowUpDate:        req.FollowUpDate,
			FollowUpRequired:    req.FollowUpRequired,
			Attachments:         req.Attachments,
		}

		if schoolID != nil {
			note.SchoolID = schoolID.(uuid.UUID)
		}

		if err := db.Create(&note).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create student note"})
			return
		}

		c.JSON(http.StatusCreated, note)
	}
}

// ============================================
// Grade Scale Handlers
// ============================================

// GetGradeScales returns all grade scales
func GetGradeScales(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)

		var scales []models.GradeScale
		query := tenantDB.Where("deleted_at IS NULL")

		// Filter by active status
		if active := c.Query("active"); active == "true" {
			query = query.Where("is_active = ?", true)
		}

		if err := query.Order("name").Find(&scales).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch grade scales"})
			return
		}

		c.JSON(http.StatusOK, scales)
	}
}

// GetGradeScale returns a single grade scale
func GetGradeScale(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		scaleID := c.Param("id")

		var scale models.GradeScale
		if err := tenantDB.Where("id = ? AND deleted_at IS NULL", scaleID).First(&scale).Error; err != nil {
			if err == gorm.ErrRecordNotFound {
				c.JSON(http.StatusNotFound, gin.H{"error": "Grade scale not found"})
				return
			}
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch grade scale"})
			return
		}

		c.JSON(http.StatusOK, scale)
	}
}

// CreateGradeScaleRequest represents the request for creating a grade scale
type CreateGradeScaleRequest struct {
	Name         string            `json:"name" binding:"required,max=100"`
	IsDefault    bool              `json:"is_default,omitempty"`
	Scales       models.JSONBArray `json:"scales" binding:"required"`
	GradingType  string            `json:"grading_type,omitempty"`
	PassingGrade string            `json:"passing_grade,omitempty"`
}

// CreateGradeScale creates a new grade scale
func CreateGradeScale(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantID := c.MustGet("tenant_id").(uuid.UUID)
		schoolID, _ := c.Get("school_id")

		var req CreateGradeScaleRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		gradingType := req.GradingType
		if gradingType == "" {
			gradingType = "percentage"
		}

		passingGrade := req.PassingGrade
		if passingGrade == "" {
			passingGrade = "D"
		}

		// If this is the default, unset other defaults
		if req.IsDefault {
			db.Model(&models.GradeScale{}).Where("tenant_id = ?", tenantID).Update("is_default", false)
		}

		scale := models.GradeScale{
			TenantID:     tenantID,
			Name:         req.Name,
			IsDefault:    req.IsDefault,
			Scales:       req.Scales,
			GradingType:  gradingType,
			PassingGrade: passingGrade,
			IsActive:     true,
		}

		if schoolID != nil {
			scale.SchoolID = schoolID.(uuid.UUID)
		}

		if err := db.Create(&scale).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create grade scale"})
			return
		}

		c.JSON(http.StatusCreated, scale)
	}
}

// ============================================
// Academic Term Handlers
// ============================================

// GetAcademicTerms returns all academic terms
func GetAcademicTerms(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)

		var terms []models.AcademicTerm
		query := tenantDB.Where("deleted_at IS NULL")

		// Filter by academic year
		if year := c.Query("academic_year"); year != "" {
			query = query.Where("academic_year = ?", year)
		}

		// Filter by current
		if current := c.Query("current"); current == "true" {
			query = query.Where("is_current = ?", true)
		}

		if err := query.Order("start_date DESC").Find(&terms).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch academic terms"})
			return
		}

		c.JSON(http.StatusOK, terms)
	}
}

// CreateAcademicTerm creates a new academic term
func CreateAcademicTerm(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantID := c.MustGet("tenant_id").(uuid.UUID)
		schoolID, _ := c.Get("school_id")

		var req struct {
			Name           string       `json:"name" binding:"required,max=100"`
			AcademicYear   string       `json:"academic_year" binding:"required,max=20"`
			TermCode       string       `json:"term_code" binding:"required,max=20"`
			StartDate      time.Time    `json:"start_date" binding:"required"`
			EndDate        time.Time    `json:"end_date" binding:"required"`
			GradingPeriods models.JSONB `json:"grading_periods,omitempty"`
			IsCurrent      bool         `json:"is_current,omitempty"`
		}

		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// If this is current, unset other current terms
		if req.IsCurrent {
			db.Model(&models.AcademicTerm{}).Where("tenant_id = ?", tenantID).Update("is_current", false)
		}

		term := models.AcademicTerm{
			TenantID:       tenantID,
			Name:           req.Name,
			AcademicYear:   req.AcademicYear,
			TermCode:       req.TermCode,
			StartDate:      req.StartDate,
			EndDate:        req.EndDate,
			GradingPeriods: req.GradingPeriods,
			IsCurrent:      req.IsCurrent,
			IsActive:       true,
		}

		if schoolID != nil {
			term.SchoolID = schoolID.(uuid.UUID)
		}

		if err := db.Create(&term).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create academic term"})
			return
		}

		c.JSON(http.StatusCreated, term)
	}
}

// ============================================
// Analytics Endpoints
// ============================================

// GetGradeAnalytics returns grade distribution analytics
func GetGradeAnalytics(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantID := c.MustGet("tenant_id").(uuid.UUID)

		courseOfferingID := c.Query("course_offering_id")
		if courseOfferingID == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "course_offering_id is required"})
			return
		}

		// Get grade distribution
		var results []struct {
			GradeRange string `json:"grade_range"`
			Count      int    `json:"count"`
		}

		if err := db.Raw(`
			SELECT 
				CASE 
					WHEN percentage >= 90 THEN 'A (90-100)'
					WHEN percentage >= 80 THEN 'B (80-89)'
					WHEN percentage >= 70 THEN 'C (70-79)'
					WHEN percentage >= 60 THEN 'D (60-69)'
					ELSE 'F (Below 60)'
				END as grade_range,
				COUNT(*) as count
			FROM gradebook_entries
			WHERE tenant_id = ? AND course_offering_id = ? AND deleted_at IS NULL
			GROUP BY grade_range
			ORDER BY MIN(percentage) DESC
		`, tenantID, courseOfferingID).Scan(&results).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch grade analytics"})
			return
		}

		// Get statistics
		var stats struct {
			Average    float64 `json:"average"`
			Median     float64 `json:"median"`
			Min        float64 `json:"min"`
			Max        float64 `json:"max"`
			TotalCount int     `json:"total_count"`
		}

		if err := db.Raw(`
			SELECT 
				AVG(percentage) as average,
				PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY percentage) as median,
				MIN(percentage) as min,
				MAX(percentage) as max,
				COUNT(*) as total_count
			FROM gradebook_entries
			WHERE tenant_id = ? AND course_offering_id = ? AND deleted_at IS NULL
		`, tenantID, courseOfferingID).Scan(&stats).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch grade statistics"})
			return
		}

		c.JSON(http.StatusOK, gin.H{
			"distribution": results,
			"statistics":   stats,
		})
	}
}

// GetStudentGradeSummary returns a summary of a student's grades
func GetStudentGradeSummary(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantID := c.MustGet("tenant_id").(uuid.UUID)
		studentID := c.Param("student_id")

		// Get current term
		var currentTerm models.AcademicTerm
		db.Where("tenant_id = ? AND is_current = ?", tenantID, true).First(&currentTerm)

		// Get grade summary by course
		var summaries []struct {
			CourseOfferingID uuid.UUID `json:"course_offering_id"`
			CourseName       string    `json:"course_name"`
			Average          float64   `json:"average"`
			Highest          float64   `json:"highest"`
			Lowest           float64   `json:"lowest"`
			Count            int       `json:"count"`
		}

		if err := db.Raw(`
			SELECT 
				g.course_offering_id,
				c.name as course_name,
				AVG(g.percentage) as average,
				MAX(g.percentage) as highest,
				MIN(g.percentage) as lowest,
				COUNT(*) as count
			FROM gradebook_entries g
			JOIN courses c ON g.course_id = c.id
			WHERE g.tenant_id = ? AND g.student_id = ? AND g.deleted_at IS NULL
			GROUP BY g.course_offering_id, c.name
		`, tenantID, studentID).Scan(&summaries).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch grade summary"})
			return
		}

		// Calculate overall GPA
		var overallGPA float64
		db.Raw(`
			SELECT AVG(percentage) 
			FROM gradebook_entries 
			WHERE tenant_id = ? AND student_id = ? AND deleted_at IS NULL
		`, tenantID, studentID).Scan(&overallGPA)

		c.JSON(http.StatusOK, gin.H{
			"student_id":       studentID,
			"current_term":     currentTerm,
			"course_summaries": summaries,
			"overall_gpa":      overallGPA,
		})
	}
}

// Helper function to parse pagination parameters
func getPagination(c *gin.Context) (page, limit int) {
	pageStr := c.DefaultQuery("page", "1")
	limitStr := c.DefaultQuery("limit", "20")

	page, _ = strconv.Atoi(pageStr)
	limit, _ = strconv.Atoi(limitStr)

	if page < 1 {
		page = 1
	}
	if limit < 1 || limit > 100 {
		limit = 20
	}

	return page, limit
}

// Helper function to calculate offset
func getOffset(page, limit int) int {
	return (page - 1) * limit
}
