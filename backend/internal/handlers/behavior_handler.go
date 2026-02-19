package handlers

import (
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/sis/backend/internal/middleware"
	"github.com/sis/backend/internal/models"
	"gorm.io/gorm"
)

// ==================== Request/Response Types ====================

// LogBehaviorIncidentRequest for logging a new behavior incident
type LogBehaviorIncidentRequest struct {
	StudentID        uuid.UUID               `json:"student_id" binding:"required"`
	ClassID          *uuid.UUID              `json:"class_id,omitempty"`
	IncidentDate     time.Time               `json:"incident_date" binding:"required"`
	IncidentTime     *time.Time              `json:"incident_time,omitempty"`
	Location         *string                 `json:"location,omitempty"`
	Category         string                  `json:"category" binding:"required"`
	Severity         models.BehaviorSeverity `json:"severity" binding:"required,oneof=minor moderate major critical"`
	Title            string                  `json:"title" binding:"required"`
	Description      string                  `json:"description" binding:"required"`
	Witnesses        []string                `json:"witnesses,omitempty"`
	EvidenceURLs     []string                `json:"evidence_urls,omitempty"`
	ActionTaken      *string                 `json:"action_taken,omitempty"`
	RequiresFollowUp bool                    `json:"requires_follow_up,omitempty"`
	FollowUpDate     *time.Time              `json:"follow_up_date,omitempty"`
	Points           int                     `json:"points,omitempty"` // Demerit points
}

// UpdateBehaviorIncidentRequest for updating an incident
type UpdateBehaviorIncidentRequest struct {
	Status           *models.BehaviorStatus `json:"status,omitempty"`
	ActionTaken      *string                `json:"action_taken,omitempty"`
	ActionDate       *time.Time             `json:"action_date,omitempty"`
	ResolutionNotes  *string                `json:"resolution_notes,omitempty"`
	RequiresFollowUp *bool                  `json:"requires_follow_up,omitempty"`
	FollowUpDate     *time.Time             `json:"follow_up_date,omitempty"`
}

// AwardMeritPointsRequest for awarding merit points
type AwardMeritPointsRequest struct {
	StudentID   uuid.UUID  `json:"student_id" binding:"required"`
	ClassID     *uuid.UUID `json:"class_id,omitempty"`
	Points      int        `json:"points" binding:"required,min=1"`
	Category    string     `json:"category" binding:"required"` // academic, behavior, extracurricular, attendance
	Title       string     `json:"title" binding:"required"`
	Description *string    `json:"description,omitempty"`
	AwardedDate time.Time  `json:"awarded_date" binding:"required"`
}

// CreateDetentionRequest for scheduling a detention
type CreateDetentionRequest struct {
	StudentID     uuid.UUID  `json:"student_id" binding:"required"`
	IncidentID    *uuid.UUID `json:"incident_id,omitempty"`
	ScheduledDate time.Time  `json:"scheduled_date" binding:"required"`
	StartTime     time.Time  `json:"start_time" binding:"required"`
	EndTime       time.Time  `json:"end_time" binding:"required"`
	Location      string     `json:"location" binding:"required"`
	Reason        string     `json:"reason" binding:"required"`
	Notes         *string    `json:"notes,omitempty"`
}

// UpdateDetentionRequest for updating a detention
type UpdateDetentionRequest struct {
	Status          *models.DetentionStatus `json:"status,omitempty"`
	ServedAt        *time.Time              `json:"served_at,omitempty"`
	SupervisorNotes *string                 `json:"supervisor_notes,omitempty"`
}

// ScheduleConferenceRequest for scheduling a parent-teacher conference
type ScheduleConferenceRequest struct {
	StudentID     uuid.UUID `json:"student_id" binding:"required"`
	ParentID      uuid.UUID `json:"parent_id" binding:"required"`
	ScheduledDate time.Time `json:"scheduled_date" binding:"required"`
	StartTime     time.Time `json:"start_time" binding:"required"`
	EndTime       time.Time `json:"end_time" binding:"required"`
	Type          string    `json:"type" binding:"required,oneof=in_person virtual phone"`
	Location      *string   `json:"location,omitempty"`
	MeetingLink   *string   `json:"meeting_link,omitempty"`
	Topic         *string   `json:"topic,omitempty"`
	Agenda        *string   `json:"agenda,omitempty"`
}

// UpdateConferenceRequest for updating a conference
type UpdateConferenceRequest struct {
	Status             *models.ConferenceStatus `json:"status,omitempty"`
	ScheduledDate      *time.Time               `json:"scheduled_date,omitempty"`
	StartTime          *time.Time               `json:"start_time,omitempty"`
	EndTime            *time.Time               `json:"end_time,omitempty"`
	Location           *string                  `json:"location,omitempty"`
	MeetingLink        *string                  `json:"meeting_link,omitempty"`
	CancellationReason *string                  `json:"cancellation_reason,omitempty"`
}

// AddConferenceNoteRequest for adding notes to a conference
type AddConferenceNoteRequest struct {
	NoteType       string     `json:"note_type" binding:"required,oneof=discussion_point action_item follow_up general"`
	Content        string     `json:"content" binding:"required"`
	IsPrivate      bool       `json:"is_private,omitempty"`
	RequiresAction bool       `json:"requires_action,omitempty"`
	ActionDueDate  *time.Time `json:"action_due_date,omitempty"`
}

// BehaviorReportResponse represents a behavior report for a student
type BehaviorReportResponse struct {
	StudentID          uuid.UUID                 `json:"student_id"`
	StudentName        string                    `json:"student_name"`
	PeriodStart        time.Time                 `json:"period_start"`
	PeriodEnd          time.Time                 `json:"period_end"`
	IncidentCount      int                       `json:"incident_count"`
	OpenIncidents      int                       `json:"open_incidents"`
	ResolvedIncidents  int                       `json:"resolved_incidents"`
	MinorCount         int                       `json:"minor_count"`
	ModerateCount      int                       `json:"moderate_count"`
	MajorCount         int                       `json:"major_count"`
	CriticalCount      int                       `json:"critical_count"`
	TotalDemeritPoints int                       `json:"total_demerit_points"`
	MeritPointsEarned  int                       `json:"merit_points_earned"`
	NetBehaviorScore   int                       `json:"net_behavior_score"`
	DetentionCount     int                       `json:"detention_count"`
	UpcomingDetentions []models.Detention        `json:"upcoming_detentions,omitempty"`
	Incidents          []models.BehaviorIncident `json:"incidents,omitempty"`
	RecentMerits       []models.MeritPoint       `json:"recent_merits,omitempty"`
}

// ClassBehaviorReport represents behavior report for a class
type ClassBehaviorReport struct {
	ClassID                  uuid.UUID                `json:"class_id"`
	ClassName                string                   `json:"class_name"`
	PeriodStart              time.Time                `json:"period_start"`
	PeriodEnd                time.Time                `json:"period_end"`
	TotalStudents            int                      `json:"total_students"`
	StudentsWithIncidents    int                      `json:"students_with_incidents"`
	IncidentCount            int                      `json:"incident_count"`
	MeritPointsAwarded       int                      `json:"merit_points_awarded"`
	TopStudents              []StudentBehaviorSummary `json:"top_students"`
	StudentsNeedingAttention []StudentBehaviorSummary `json:"students_needing_attention"`
}

// StudentBehaviorSummary provides a brief behavior summary
type StudentBehaviorSummary struct {
	StudentID        uuid.UUID  `json:"student_id"`
	StudentName      string     `json:"student_name"`
	IncidentCount    int        `json:"incident_count"`
	MeritPoints      int        `json:"merit_points"`
	NetScore         int        `json:"net_score"`
	LastIncidentDate *time.Time `json:"last_incident_date,omitempty"`
}

// ==================== Behavior Incident Handlers ====================

// GetBehaviorIncidents returns behavior incidents with filters
func GetBehaviorIncidents(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		role, _ := c.Get("role")
		userID, _ := c.Get("user_id")

		if schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		// Parse query parameters
		studentID := c.Query("student_id")
		classID := c.Query("class_id")
		status := c.Query("status")
		severity := c.Query("severity")
		startDate := c.Query("start_date")
		endDate := c.Query("end_date")

		// Parents can only view their own children's behavior
		if role.(string) == string(models.RoleParent) {
			if studentID == "" {
				c.JSON(http.StatusForbidden, gin.H{"error": "Parents must specify a student ID"})
				return
			}
			studentUUID, err := uuid.Parse(studentID)
			if err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid student ID"})
				return
			}
			var link models.ParentChildLink
			if err := db.Where("parent_id = ? AND child_id = ?", userID, studentUUID).First(&link).Error; err != nil {
				c.JSON(http.StatusForbidden, gin.H{"error": "You can only view your own children's behavior"})
				return
			}
		}

		query := db.Where("school_id = ?", schoolID)

		if studentID != "" {
			query = query.Where("student_id = ?", studentID)
		}
		if classID != "" {
			query = query.Where("class_id = ?", classID)
		}
		if status != "" {
			query = query.Where("status = ?", status)
		}
		if severity != "" {
			query = query.Where("severity = ?", severity)
		}
		if startDate != "" {
			query = query.Where("incident_date >= ?", startDate)
		}
		if endDate != "" {
			query = query.Where("incident_date <= ?", endDate)
		}

		var incidents []models.BehaviorIncident
		if err := query.Order("incident_date DESC, created_at DESC").Find(&incidents).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch behavior incidents"})
			return
		}

		c.JSON(http.StatusOK, incidents)
	}
}

// LogBehaviorIncident creates a new behavior incident
func LogBehaviorIncident(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		reporterID, _ := c.Get("user_id")
		role, _ := c.Get("role")

		if schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		// Check permissions
		if role.(string) != string(models.RoleTeacher) &&
			role.(string) != string(models.RoleAdmin) &&
			role.(string) != string(models.RoleInstituteOwner) {
			c.JSON(http.StatusForbidden, gin.H{"error": "Only teachers and administrators can log behavior incidents"})
			return
		}

		var req LogBehaviorIncidentRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		incident := models.BehaviorIncident{
			SchoolID:         schoolID.(uuid.UUID),
			StudentID:        req.StudentID,
			ReporterID:       reporterID.(uuid.UUID),
			ClassID:          req.ClassID,
			IncidentDate:     req.IncidentDate,
			IncidentTime:     req.IncidentTime,
			Location:         req.Location,
			Category:         req.Category,
			Severity:         req.Severity,
			Status:           models.BehaviorStatusOpen,
			Title:            req.Title,
			Description:      req.Description,
			Witnesses:        req.Witnesses,
			EvidenceURLs:     req.EvidenceURLs,
			ActionTaken:      req.ActionTaken,
			RequiresFollowUp: req.RequiresFollowUp,
			FollowUpDate:     req.FollowUpDate,
			Points:           req.Points,
		}

		if err := db.Create(&incident).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to log behavior incident"})
			return
		}

		// Notify parents for major and critical incidents
		if req.Severity == models.BehaviorMajor || req.Severity == models.BehaviorCritical {
			go notifyParentOfIncident(db, incident)
		}

		c.JSON(http.StatusCreated, incident)
	}
}

// GetBehaviorIncident returns a single behavior incident
func GetBehaviorIncident(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		role, _ := c.Get("role")
		userID, _ := c.Get("user_id")
		incidentID := c.Param("id")

		if schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		var incident models.BehaviorIncident
		if err := db.Where("id = ? AND school_id = ?", incidentID, schoolID).First(&incident).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Behavior incident not found"})
			return
		}

		// Parents can only view their own children's incidents
		if role.(string) == string(models.RoleParent) {
			var link models.ParentChildLink
			if err := db.Where("parent_id = ? AND child_id = ?", userID, incident.StudentID).First(&link).Error; err != nil {
				c.JSON(http.StatusForbidden, gin.H{"error": "You can only view your own children's behavior incidents"})
				return
			}
		}

		c.JSON(http.StatusOK, incident)
	}
}

// UpdateBehaviorIncident updates an existing behavior incident
func UpdateBehaviorIncident(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		userID, _ := c.Get("user_id")
		incidentID := c.Param("id")

		if schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		var incident models.BehaviorIncident
		if err := db.Where("id = ? AND school_id = ?", incidentID, schoolID).First(&incident).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Behavior incident not found"})
			return
		}

		var req UpdateBehaviorIncidentRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		updates := make(map[string]interface{})

		if req.Status != nil {
			updates["status"] = *req.Status
			if *req.Status == models.BehaviorStatusResolved {
				updates["resolved_by"] = userID.(uuid.UUID)
				updates["resolved_at"] = time.Now()
			}
		}
		if req.ActionTaken != nil {
			updates["action_taken"] = *req.ActionTaken
			updates["action_date"] = time.Now()
		}
		if req.ResolutionNotes != nil {
			updates["resolution_notes"] = *req.ResolutionNotes
		}
		if req.RequiresFollowUp != nil {
			updates["requires_follow_up"] = *req.RequiresFollowUp
		}
		if req.FollowUpDate != nil {
			updates["follow_up_date"] = *req.FollowUpDate
		}

		if err := db.Model(&incident).Updates(updates).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update incident"})
			return
		}

		c.JSON(http.StatusOK, incident)
	}
}

// ==================== Merit Points Handlers ====================

// GetMeritPoints returns merit points with filters
func GetMeritPoints(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		role, _ := c.Get("role")
		userID, _ := c.Get("user_id")

		if schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		// Parse query parameters
		studentID := c.Query("student_id")
		startDate := c.Query("start_date")
		endDate := c.Query("end_date")

		// Parents can only view their own children's merit points
		if role.(string) == string(models.RoleParent) {
			if studentID == "" {
				c.JSON(http.StatusForbidden, gin.H{"error": "Parents must specify a student ID"})
				return
			}
			studentUUID, err := uuid.Parse(studentID)
			if err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid student ID"})
				return
			}
			var link models.ParentChildLink
			if err := db.Where("parent_id = ? AND child_id = ?", userID, studentUUID).First(&link).Error; err != nil {
				c.JSON(http.StatusForbidden, gin.H{"error": "You can only view your own children's merit points"})
				return
			}
		}

		query := db.Where("school_id = ?", schoolID)

		if studentID != "" {
			query = query.Where("student_id = ?", studentID)
		}
		if startDate != "" {
			query = query.Where("awarded_date >= ?", startDate)
		}
		if endDate != "" {
			query = query.Where("awarded_date <= ?", endDate)
		}

		var merits []models.MeritPoint
		if err := query.Order("awarded_date DESC, created_at DESC").Find(&merits).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch merit points"})
			return
		}

		c.JSON(http.StatusOK, merits)
	}
}

// AwardMeritPoints awards merit points to a student
func AwardMeritPoints(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		awardedBy, _ := c.Get("user_id")
		role, _ := c.Get("role")

		if schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		// Check permissions
		if role.(string) != string(models.RoleTeacher) &&
			role.(string) != string(models.RoleAdmin) &&
			role.(string) != string(models.RoleInstituteOwner) {
			c.JSON(http.StatusForbidden, gin.H{"error": "Only teachers and administrators can award merit points"})
			return
		}

		var req AwardMeritPointsRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		merit := models.MeritPoint{
			SchoolID:    schoolID.(uuid.UUID),
			StudentID:   req.StudentID,
			AwardedBy:   awardedBy.(uuid.UUID),
			ClassID:     req.ClassID,
			Points:      req.Points,
			Category:    req.Category,
			Title:       req.Title,
			Description: req.Description,
			AwardedDate: req.AwardedDate,
		}

		if err := db.Create(&merit).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to award merit points"})
			return
		}

		// Notify parents
		go notifyParentOfMerit(db, merit)

		c.JSON(http.StatusCreated, merit)
	}
}

// ==================== Detention Handlers ====================

// GetDetentions returns detentions with filters
func GetDetentions(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		role, _ := c.Get("role")
		userID, _ := c.Get("user_id")

		if schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		// Parse query parameters
		studentID := c.Query("student_id")
		status := c.Query("status")
		fromDate := c.Query("from_date")

		// Parents can only view their own children's detentions
		if role.(string) == string(models.RoleParent) {
			if studentID == "" {
				c.JSON(http.StatusForbidden, gin.H{"error": "Parents must specify a student ID"})
				return
			}
			studentUUID, err := uuid.Parse(studentID)
			if err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid student ID"})
				return
			}
			var link models.ParentChildLink
			if err := db.Where("parent_id = ? AND child_id = ?", userID, studentUUID).First(&link).Error; err != nil {
				c.JSON(http.StatusForbidden, gin.H{"error": "You can only view your own children's detentions"})
				return
			}
		}

		query := db.Where("school_id = ?", schoolID)

		if studentID != "" {
			query = query.Where("student_id = ?", studentID)
		}
		if status != "" {
			query = query.Where("status = ?", status)
		}
		if fromDate != "" {
			query = query.Where("scheduled_date >= ?", fromDate)
		}

		var detentions []models.Detention
		if err := query.Order("scheduled_date ASC, start_time ASC").Find(&detentions).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch detentions"})
			return
		}

		c.JSON(http.StatusOK, detentions)
	}
}

// ScheduleDetention schedules a new detention
func ScheduleDetention(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		assignedBy, _ := c.Get("user_id")
		role, _ := c.Get("role")

		if schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		// Check permissions
		if role.(string) != string(models.RoleTeacher) &&
			role.(string) != string(models.RoleAdmin) &&
			role.(string) != string(models.RoleInstituteOwner) {
			c.JSON(http.StatusForbidden, gin.H{"error": "Only teachers and administrators can schedule detentions"})
			return
		}

		var req CreateDetentionRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		detention := models.Detention{
			SchoolID:      schoolID.(uuid.UUID),
			StudentID:     req.StudentID,
			AssignedBy:    assignedBy.(uuid.UUID),
			IncidentID:    req.IncidentID,
			ScheduledDate: req.ScheduledDate,
			StartTime:     req.StartTime,
			EndTime:       req.EndTime,
			Location:      req.Location,
			Status:        models.DetentionStatusScheduled,
			Reason:        req.Reason,
			Notes:         req.Notes,
		}

		if err := db.Create(&detention).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to schedule detention"})
			return
		}

		// Notify parents
		go notifyParentOfDetention(db, detention)

		c.JSON(http.StatusCreated, detention)
	}
}

// UpdateDetention updates a detention (mark as served, etc.)
func UpdateDetention(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		userID, _ := c.Get("user_id")
		detentionID := c.Param("id")

		if schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		var detention models.Detention
		if err := db.Where("id = ? AND school_id = ?", detentionID, schoolID).First(&detention).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Detention not found"})
			return
		}

		var req UpdateDetentionRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		updates := make(map[string]interface{})

		if req.Status != nil {
			updates["status"] = *req.Status
			if *req.Status == models.DetentionStatusServed {
				updates["served_at"] = time.Now()
				updates["supervised_by"] = userID.(uuid.UUID)
			}
		}
		if req.ServedAt != nil {
			updates["served_at"] = *req.ServedAt
		}
		if req.SupervisorNotes != nil {
			updates["supervisor_notes"] = *req.SupervisorNotes
		}

		if err := db.Model(&detention).Updates(updates).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update detention"})
			return
		}

		c.JSON(http.StatusOK, detention)
	}
}

// ==================== Conference Handlers ====================

// GetConferences returns conferences with filters
func GetConferences(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		role, _ := c.Get("role")
		userID, _ := c.Get("user_id")

		if schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		// Parse query parameters
		studentID := c.Query("student_id")
		parentID := c.Query("parent_id")
		status := c.Query("status")
		fromDate := c.Query("from_date")

		query := db.Where("school_id = ?", schoolID)

		// Role-based filtering
		switch role.(string) {
		case string(models.RoleParent):
			// Parents see conferences where they are the parent
			query = query.Where("parent_id = ?", userID)
		case string(models.RoleTeacher):
			// Teachers see conferences where they are the teacher
			query = query.Where("teacher_id = ?", userID)
		case string(models.RoleStudent):
			// Students see their own conferences
			query = query.Where("student_id = ?", userID)
		}

		if studentID != "" && role.(string) != string(models.RoleStudent) {
			query = query.Where("student_id = ?", studentID)
		}
		if parentID != "" && role.(string) != string(models.RoleParent) {
			query = query.Where("parent_id = ?", parentID)
		}
		if status != "" {
			query = query.Where("status = ?", status)
		}
		if fromDate != "" {
			query = query.Where("scheduled_date >= ?", fromDate)
		}

		var conferences []models.Conference
		if err := query.Order("scheduled_date ASC, start_time ASC").Find(&conferences).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch conferences"})
			return
		}

		c.JSON(http.StatusOK, conferences)
	}
}

// ScheduleConference schedules a new parent-teacher conference
func ScheduleConference(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		teacherID, _ := c.Get("user_id")
		role, _ := c.Get("role")

		if schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		// Check permissions
		if role.(string) != string(models.RoleTeacher) &&
			role.(string) != string(models.RoleAdmin) &&
			role.(string) != string(models.RoleInstituteOwner) {
			c.JSON(http.StatusForbidden, gin.H{"error": "Only teachers and administrators can schedule conferences"})
			return
		}

		var req ScheduleConferenceRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		conference := models.Conference{
			SchoolID:      schoolID.(uuid.UUID),
			StudentID:     req.StudentID,
			TeacherID:     teacherID.(uuid.UUID),
			ParentID:      req.ParentID,
			ScheduledDate: req.ScheduledDate,
			StartTime:     req.StartTime,
			EndTime:       req.EndTime,
			Status:        models.ConferenceStatusScheduled,
			Type:          req.Type,
			Location:      req.Location,
			MeetingLink:   req.MeetingLink,
			Topic:         req.Topic,
			Agenda:        req.Agenda,
		}

		if err := db.Create(&conference).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to schedule conference"})
			return
		}

		// Notify parent
		go notifyParentOfConference(db, conference)

		c.JSON(http.StatusCreated, conference)
	}
}

// UpdateConference updates a conference
func UpdateConference(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		userID, _ := c.Get("user_id")
		role, _ := c.Get("role")
		conferenceID := c.Param("id")

		if schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		var conference models.Conference
		if err := db.Where("id = ? AND school_id = ?", conferenceID, schoolID).First(&conference).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Conference not found"})
			return
		}

		// Check permissions
		if role.(string) == string(models.RoleTeacher) && conference.TeacherID != userID.(uuid.UUID) {
			c.JSON(http.StatusForbidden, gin.H{"error": "You can only update your own conferences"})
			return
		}

		if role.(string) == string(models.RoleParent) && conference.ParentID != userID.(uuid.UUID) {
			c.JSON(http.StatusForbidden, gin.H{"error": "You can only update conferences you are invited to"})
			return
		}

		var req UpdateConferenceRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		updates := make(map[string]interface{})

		if req.Status != nil {
			updates["status"] = *req.Status
			if *req.Status == models.ConferenceStatusCompleted {
				updates["completed_at"] = time.Now()
			}
			if *req.Status == models.ConferenceStatusConfirmed && role.(string) == string(models.RoleParent) {
				updates["parent_confirmed"] = true
				updates["confirmed_at"] = time.Now()
			}
			if *req.Status == models.ConferenceStatusCancelled {
				updates["cancellation_reason"] = req.CancellationReason
			}
		}
		if req.ScheduledDate != nil {
			updates["scheduled_date"] = *req.ScheduledDate
		}
		if req.StartTime != nil {
			updates["start_time"] = *req.StartTime
		}
		if req.EndTime != nil {
			updates["end_time"] = *req.EndTime
		}
		if req.Location != nil {
			updates["location"] = *req.Location
		}
		if req.MeetingLink != nil {
			updates["meeting_link"] = *req.MeetingLink
		}

		if err := db.Model(&conference).Updates(updates).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update conference"})
			return
		}

		c.JSON(http.StatusOK, conference)
	}
}

// GetConferenceNotes returns notes for a conference
func GetConferenceNotes(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		role, _ := c.Get("role")
		userID, _ := c.Get("user_id")
		conferenceID := c.Param("id")

		if schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		// Verify conference access
		var conference models.Conference
		if err := db.Where("id = ? AND school_id = ?", conferenceID, schoolID).First(&conference).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Conference not found"})
			return
		}

		// Check access permissions
		if role.(string) == string(models.RoleParent) && conference.ParentID != userID.(uuid.UUID) {
			c.JSON(http.StatusForbidden, gin.H{"error": "Access denied"})
			return
		}
		if role.(string) == string(models.RoleTeacher) && conference.TeacherID != userID.(uuid.UUID) {
			c.JSON(http.StatusForbidden, gin.H{"error": "Access denied"})
			return
		}

		query := db.Where("conference_id = ?", conferenceID)

		// Parents can only see non-private notes
		if role.(string) == string(models.RoleParent) {
			query = query.Where("is_private = ?", false)
		}

		var notes []models.ConferenceNote
		if err := query.Order("created_at DESC").Find(&notes).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch conference notes"})
			return
		}

		c.JSON(http.StatusOK, notes)
	}
}

// AddConferenceNote adds a note to a conference
func AddConferenceNote(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		userID, _ := c.Get("user_id")
		role, _ := c.Get("role")
		conferenceID := c.Param("id")

		if schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		// Verify conference access
		var conference models.Conference
		if err := db.Where("id = ? AND school_id = ?", conferenceID, schoolID).First(&conference).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Conference not found"})
			return
		}

		// Check access permissions
		if role.(string) == string(models.RoleParent) && conference.ParentID != userID.(uuid.UUID) {
			c.JSON(http.StatusForbidden, gin.H{"error": "Access denied"})
			return
		}
		if role.(string) == string(models.RoleTeacher) && conference.TeacherID != userID.(uuid.UUID) {
			c.JSON(http.StatusForbidden, gin.H{"error": "Access denied"})
			return
		}

		var req AddConferenceNoteRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		note := models.ConferenceNote{
			ConferenceID:   uuid.MustParse(conferenceID),
			AddedBy:        userID.(uuid.UUID),
			NoteType:       req.NoteType,
			Content:        req.Content,
			IsPrivate:      req.IsPrivate,
			RequiresAction: req.RequiresAction,
			ActionDueDate:  req.ActionDueDate,
		}

		// Parents cannot create private notes
		if role.(string) == string(models.RoleParent) {
			note.IsPrivate = false
		}

		if err := db.Create(&note).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to add conference note"})
			return
		}

		c.JSON(http.StatusCreated, note)
	}
}

// CompleteConferenceNote marks a conference note action as completed
func CompleteConferenceNote(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		userID, _ := c.Get("user_id")
		noteID := c.Param("note_id")

		var note models.ConferenceNote
		if err := db.Where("id = ?", noteID).First(&note).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Note not found"})
			return
		}

		if err := db.Model(&note).Updates(map[string]interface{}{
			"action_completed": true,
			"completed_at":     time.Now(),
			"completed_by":     userID.(uuid.UUID),
		}).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to complete note action"})
			return
		}

		c.JSON(http.StatusOK, note)
	}
}

// ==================== Behavior Reports ====================

// GetStudentBehaviorReport generates a behavior report for a student
func GetStudentBehaviorReport(db *gorm.DB) gin.HandlerFunc {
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

		// Parents can only view their own children's reports
		if role.(string) == string(models.RoleParent) {
			var link models.ParentChildLink
			if err := db.Where("parent_id = ? AND child_id = ?", userID, studentUUID).First(&link).Error; err != nil {
				c.JSON(http.StatusForbidden, gin.H{"error": "You can only view your own children's reports"})
				return
			}
		}

		// Parse date range
		startDate := c.DefaultQuery("start_date", time.Now().AddDate(0, -3, 0).Format("2006-01-02"))
		endDate := c.DefaultQuery("end_date", time.Now().Format("2006-01-02"))

		// Fetch incidents
		var incidents []models.BehaviorIncident
		db.Where("school_id = ? AND student_id = ? AND incident_date BETWEEN ? AND ?",
			schoolID, studentUUID, startDate, endDate).Order("incident_date DESC").Limit(10).Find(&incidents)

		// Fetch merit points
		var merits []models.MeritPoint
		db.Where("school_id = ? AND student_id = ? AND awarded_date BETWEEN ? AND ?",
			schoolID, studentUUID, startDate, endDate).Order("awarded_date DESC").Limit(10).Find(&merits)

		// Fetch upcoming detentions
		var detentions []models.Detention
		db.Where("school_id = ? AND student_id = ? AND scheduled_date >= ? AND status = ?",
			schoolID, studentUUID, time.Now(), models.DetentionStatusScheduled).
			Order("scheduled_date ASC").Find(&detentions)

		// Calculate statistics
		report := calculateBehaviorReport(studentUUID, incidents, merits, detentions, startDate, endDate)

		c.JSON(http.StatusOK, report)
	}
}

// GetClassBehaviorReport generates a behavior report for a class
func GetClassBehaviorReport(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		classID := c.Param("class_id")

		if schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		classUUID, err := uuid.Parse(classID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid class ID"})
			return
		}

		// Parse date range
		startDate := c.DefaultQuery("start_date", time.Now().AddDate(0, -1, 0).Format("2006-01-02"))
		endDate := c.DefaultQuery("end_date", time.Now().Format("2006-01-02"))

		// Get class info
		var class models.Class
		db.Where("id = ? AND school_id = ?", classUUID, schoolID).First(&class)

		// Get students in class
		var enrollments []models.ClassEnrollment
		db.Where("class_id = ? AND role = ? AND is_active = true", classUUID, "student").Find(&enrollments)

		report := ClassBehaviorReport{
			ClassID:       classUUID,
			ClassName:     class.Name,
			PeriodStart:   parseDate(startDate),
			PeriodEnd:     parseDate(endDate),
			TotalStudents: len(enrollments),
		}

		// Analyze each student
		for _, enrollment := range enrollments {
			var incidentCount int64
			db.Model(&models.BehaviorIncident{}).
				Where("student_id = ? AND incident_date BETWEEN ? AND ?", enrollment.UserID, startDate, endDate).
				Count(&incidentCount)

			var meritSum int64
			db.Model(&models.MeritPoint{}).
				Where("student_id = ? AND awarded_date BETWEEN ? AND ?", enrollment.UserID, startDate, endDate).
				Select("COALESCE(SUM(points), 0)").Scan(&meritSum)

			if incidentCount > 0 {
				report.StudentsWithIncidents++
			}

			summary := StudentBehaviorSummary{
				StudentID:     enrollment.UserID,
				IncidentCount: int(incidentCount),
				MeritPoints:   int(meritSum),
			}

			// Get student name
			var user models.User
			if err := db.Where("id = ?", enrollment.UserID).First(&user).Error; err == nil {
				summary.StudentName = user.FirstName + " " + user.LastName
			}

			// Get last incident date
			var lastIncident models.BehaviorIncident
			if err := db.Where("student_id = ?", enrollment.UserID).
				Order("incident_date DESC").First(&lastIncident).Error; err == nil {
				summary.LastIncidentDate = &lastIncident.IncidentDate
			}

			summary.NetScore = summary.MeritPoints - summary.IncidentCount*5 // Simple scoring

			if summary.IncidentCount > 2 {
				report.StudentsNeedingAttention = append(report.StudentsNeedingAttention, summary)
			} else if summary.MeritPoints > 10 {
				report.TopStudents = append(report.TopStudents, summary)
			}
		}

		// Calculate totals
		var totalIncidents int64
		db.Model(&models.BehaviorIncident{}).
			Where("class_id = ? AND incident_date BETWEEN ? AND ?", classUUID, startDate, endDate).
			Count(&totalIncidents)
		report.IncidentCount = int(totalIncidents)

		var totalMerits int64
		db.Model(&models.MeritPoint{}).
			Joins("JOIN class_enrollments ON merit_points.student_id = class_enrollments.user_id").
			Where("class_enrollments.class_id = ? AND merit_points.awarded_date BETWEEN ? AND ?", classUUID, startDate, endDate).
			Select("COALESCE(SUM(merit_points.points), 0)").Scan(&totalMerits)
		report.MeritPointsAwarded = int(totalMerits)

		c.JSON(http.StatusOK, report)
	}
}

// ==================== Helper Functions ====================

func notifyParentOfIncident(db *gorm.DB, incident models.BehaviorIncident) {
	// Find parent of student
	var link models.ParentChildLink
	if err := db.Where("child_id = ? AND is_primary = true", incident.StudentID).First(&link).Error; err != nil {
		return
	}

	// Mark as notified
	now := time.Now()
	db.Model(&incident).Updates(map[string]interface{}{
		"parent_notified":    true,
		"parent_notified_at": now,
	})

	// TODO: Send actual notification via RabbitMQ
}

func notifyParentOfMerit(db *gorm.DB, merit models.MeritPoint) {
	// Find parent of student
	var link models.ParentChildLink
	if err := db.Where("child_id = ? AND is_primary = true", merit.StudentID).First(&link).Error; err != nil {
		return
	}

	// Mark as notified
	now := time.Now()
	db.Model(&merit).Updates(map[string]interface{}{
		"parent_notified": true,
		"notified_at":     now,
	})

	// TODO: Send actual notification via RabbitMQ
}

func notifyParentOfDetention(db *gorm.DB, detention models.Detention) {
	// Find parent of student
	var link models.ParentChildLink
	if err := db.Where("child_id = ? AND is_primary = true", detention.StudentID).First(&link).Error; err != nil {
		return
	}

	// Mark as notified
	now := time.Now()
	db.Model(&detention).Updates(map[string]interface{}{
		"parent_notified": true,
		"notified_at":     now,
	})

	// TODO: Send actual notification via RabbitMQ
}

func notifyParentOfConference(db *gorm.DB, conference models.Conference) {
	// Mark as notified
	now := time.Now()
	db.Model(&conference).Updates(map[string]interface{}{
		"reminder_sent":    true,
		"reminder_sent_at": now,
	})

	// TODO: Send actual notification via RabbitMQ
}

func calculateBehaviorReport(studentID uuid.UUID, incidents []models.BehaviorIncident,
	merits []models.MeritPoint, detentions []models.Detention,
	startDate, endDate string) BehaviorReportResponse {

	report := BehaviorReportResponse{
		StudentID:          studentID,
		PeriodStart:        parseDate(startDate),
		PeriodEnd:          parseDate(endDate),
		Incidents:          incidents,
		RecentMerits:       merits,
		UpcomingDetentions: detentions,
	}

	minorCount, moderateCount, majorCount, criticalCount := 0, 0, 0, 0
	openCount, resolvedCount := 0, 0
	totalDemeritPoints := 0

	for _, incident := range incidents {
		report.IncidentCount++
		totalDemeritPoints += incident.Points

		switch incident.Severity {
		case models.BehaviorMinor:
			minorCount++
		case models.BehaviorModerate:
			moderateCount++
		case models.BehaviorMajor:
			majorCount++
		case models.BehaviorCritical:
			criticalCount++
		}

		switch incident.Status {
		case models.BehaviorStatusOpen, models.BehaviorStatusInReview:
			openCount++
		case models.BehaviorStatusResolved:
			resolvedCount++
		}
	}

	report.MinorCount = minorCount
	report.ModerateCount = moderateCount
	report.MajorCount = majorCount
	report.CriticalCount = criticalCount
	report.OpenIncidents = openCount
	report.ResolvedIncidents = resolvedCount
	report.TotalDemeritPoints = totalDemeritPoints
	report.DetentionCount = len(detentions)

	for _, merit := range merits {
		report.MeritPointsEarned += merit.Points
	}

	report.NetBehaviorScore = report.MeritPointsEarned - totalDemeritPoints

	return report
}

// SetupBehaviorHandlers registers all behavior-related routes
func SetupBehaviorHandlers(router *gin.RouterGroup, db *gorm.DB) {
	// Behavior incidents
	router.GET("/incidents", GetBehaviorIncidents(db))
	router.POST("/incidents", middleware.RequireRole("teacher", "admin", "institute_owner"), LogBehaviorIncident(db))
	router.GET("/incidents/:id", GetBehaviorIncident(db))
	router.PUT("/incidents/:id", middleware.RequireRole("teacher", "admin", "institute_owner"), UpdateBehaviorIncident(db))

	// Merit points
	router.GET("/merits", GetMeritPoints(db))
	router.POST("/merits", middleware.RequireRole("teacher", "admin", "institute_owner"), AwardMeritPoints(db))

	// Detentions
	router.GET("/detentions", GetDetentions(db))
	router.POST("/detentions", middleware.RequireRole("teacher", "admin", "institute_owner"), ScheduleDetention(db))
	router.PUT("/detentions/:id", middleware.RequireRole("teacher", "admin", "institute_owner"), UpdateDetention(db))

	// Conferences
	router.GET("/conferences", GetConferences(db))
	router.POST("/conferences", middleware.RequireRole("teacher", "admin", "institute_owner"), ScheduleConference(db))
	router.PUT("/conferences/:id", UpdateConference(db))
	router.GET("/conferences/:id/notes", GetConferenceNotes(db))
	router.POST("/conferences/:id/notes", AddConferenceNote(db))
	router.PUT("/conferences/notes/:note_id/complete", CompleteConferenceNote(db))

	// Reports
	router.GET("/reports/student/:student_id", middleware.RequireOwnChildren(db), GetStudentBehaviorReport(db))
	router.GET("/reports/class/:class_id", middleware.RequireRole("teacher", "admin", "institute_owner"), GetClassBehaviorReport(db))
}
