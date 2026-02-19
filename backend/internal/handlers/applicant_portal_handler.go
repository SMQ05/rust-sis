package handlers

import (
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/sis/backend/internal/models"
	"gorm.io/gorm"
)

// Magic link token expiration
const MagicLinkExpiry = 24 * time.Hour

// Session expiration
const SessionExpiry = 4 * time.Hour

// RequestMagicLinkRequest for applicant portal access
type RequestMagicLinkRequest struct {
	Email string `json:"email" binding:"required,email"`
}

// VerifyMagicLinkRequest for validating tokens
type VerifyMagicLinkRequest struct {
	Token string `json:"token" binding:"required"`
}

// ApplicantUpdateApplicationRequest for updating application form data
type ApplicantUpdateApplicationRequest struct {
	FormData map[string]interface{} `json:"form_data" binding:"required"`
}

// SendMessageRequest for sending message to school
type SendMessageRequest struct {
	Subject string `json:"subject" binding:"required"`
	Content string `json:"content" binding:"required"`
}

// ApplicantPaymentIntentRequest for creating payment intent
type ApplicantPaymentIntentRequest struct {
	Amount      float64 `json:"amount" binding:"required,gt=0"`
	Currency    string  `json:"currency" default:"USD"`
	Description string  `json:"description"`
}

// ScheduleChangeRequest for requesting interview schedule change
type ScheduleChangeRequest struct {
	RequestedDate string `json:"requested_date" binding:"required"`
	RequestedTime string `json:"requested_time" binding:"required"`
	Reason        string `json:"reason" binding:"required"`
}

// RequestMagicLink sends a magic link to the applicant's email
func RequestMagicLink(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req RequestMagicLinkRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// Find lead/application by email
		var lead models.Lead
		if err := db.Where("email = ? AND deleted_at IS NULL", req.Email).First(&lead).Error; err != nil {
			// Don't reveal if email exists - always show success
			c.JSON(http.StatusOK, gin.H{
				"success": true,
				"message": "If an application exists with this email, you will receive a login link shortly.",
			})
			return
		}

		// Generate secure token
		tokenBytes := make([]byte, 32)
		rand.Read(tokenBytes)
		token := hex.EncodeToString(tokenBytes)

		// Store token in database
		magicLink := models.MagicLink{
			Token:     token,
			LeadID:    lead.ID,
			ExpiresAt: time.Now().Add(MagicLinkExpiry),
		}

		if err := db.Create(&magicLink).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create access link"})
			return
		}

		// TODO: Send email with magic link
		// For now, return the token for testing
		// emailService.SendMagicLink(lead.Email, token)

		c.JSON(http.StatusOK, gin.H{
			"success": true,
			"message": "If an application exists with this email, you will receive a login link shortly.",
			// Remove this in production:
			"debug_token": token,
		})
	}
}

// VerifyMagicLink validates the token and returns applicant data
func VerifyMagicLink(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		token := c.Param("token")
		if token == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Token required"})
			return
		}

		// Find valid, non-expired token
		var magicLink models.MagicLink
		if err := db.Where("token = ? AND expires_at > ? AND used_at IS NULL", token, time.Now()).First(&magicLink).Error; err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid or expired link"})
			return
		}

		// Get lead and application data
		var lead models.Lead
		if err := db.Preload("Application").Preload("Application.Documents").First(&lead, magicLink.LeadID).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Application not found"})
			return
		}

		// Mark token as used
		now := time.Now()
		magicLink.UsedAt = &now
		db.Save(&magicLink)

		// Generate session token
		sessionBytes := make([]byte, 32)
		rand.Read(sessionBytes)
		sessionToken := hex.EncodeToString(sessionBytes)

		// Store session
		session := models.ApplicantSession{
			Token:     sessionToken,
			LeadID:    lead.ID,
			ExpiresAt: time.Now().Add(SessionExpiry),
		}
		db.Create(&session)

		c.JSON(http.StatusOK, gin.H{
			"success":       true,
			"session_token": sessionToken,
			"lead":          lead,
		})
	}
}

// GetApplicantStatus returns the current status and next steps for an applicant
func GetApplicantStatus(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		lead, err := getApplicantFromSession(c, db)
		if err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{"error": err.Error()})
			return
		}

		// Determine next steps
		nextSteps := []string{}
		if lead.Application == nil {
			nextSteps = append(nextSteps, "Complete the application form")
		} else {
			switch lead.Application.Status {
			case models.AppStatusDraft:
				nextSteps = append(nextSteps, "Complete required application fields")
				nextSteps = append(nextSteps, "Upload required documents")
				nextSteps = append(nextSteps, "Submit your application")
			case models.AppStatusSubmitted:
				nextSteps = append(nextSteps, "Your application is under review")
				nextSteps = append(nextSteps, "You'll receive updates via email")
			case models.AppStatusUnderReview:
				nextSteps = append(nextSteps, "Application is being reviewed by admissions")
			case models.AppStatusApproved:
				nextSteps = append(nextSteps, "Congratulations! Proceed to enrollment")
				nextSteps = append(nextSteps, "Complete fee payment")
			case models.AppStatusRejected:
				nextSteps = append(nextSteps, "Contact admissions for more information")
			}
		}

		c.JSON(http.StatusOK, gin.H{
			"lead":       lead,
			"next_steps": nextSteps,
			"documents_required": []string{
				"Student Photo",
				"Birth Certificate",
				"Previous Transcripts",
				"Parent/Guardian ID",
			},
		})
	}
}

// GetApplicantApplication returns the full application with progress
func GetApplicantApplication(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		lead, err := getApplicantFromSession(c, db)
		if err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{"error": err.Error()})
			return
		}

		if lead.Application == nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Application not found"})
			return
		}

		// Calculate completion percentage
		completionPercentage := calculateCompletion(lead.Application)

		c.JSON(http.StatusOK, gin.H{
			"application":           lead.Application,
			"completion_percentage": completionPercentage,
			"can_edit":              lead.Application.Status == models.AppStatusDraft,
		})
	}
}

// UpdateApplicantApplication updates application form data
func UpdateApplicantApplication(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		lead, err := getApplicantFromSession(c, db)
		if err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{"error": err.Error()})
			return
		}

		if lead.Application == nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Application not found"})
			return
		}

		// Only allow updates for draft applications
		if lead.Application.Status != models.AppStatusDraft {
			c.JSON(http.StatusForbidden, gin.H{"error": "Cannot edit submitted application"})
			return
		}

		var req ApplicantUpdateApplicationRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// Merge new form data with existing
		if lead.Application.FormDataJSON == nil {
			lead.Application.FormDataJSON = make(models.JSONB)
		}
		for key, value := range req.FormData {
			lead.Application.FormDataJSON[key] = value
		}

		if err := db.Save(&lead.Application).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update application"})
			return
		}

		c.JSON(http.StatusOK, lead.Application)
	}
}

// SubmitApplicantDocument allows applicants to upload documents
func SubmitApplicantDocument(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		lead, err := getApplicantFromSession(c, db)
		if err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{"error": err.Error()})
			return
		}

		if lead.Application == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "No application found. Please start an application first."})
			return
		}

		documentType := c.PostForm("document_type")
		if documentType == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Document type required"})
			return
		}

		file, header, err := c.Request.FormFile("file")
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "File required"})
			return
		}
		defer file.Close()

		// Save document (simplified - use proper file handling in production)
		document := models.ApplicationDocument{
			ApplicationID: lead.Application.ID,
			DocumentType:  documentType,
			FileName:      header.Filename,
			FileURL:       fmt.Sprintf("/uploads/documents/%s/%s", lead.Application.ID.String(), header.Filename),
			FileSize:      int(header.Size),
			OCRStatus:     "pending",
		}

		if err := db.Create(&document).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to save document"})
			return
		}

		c.JSON(http.StatusCreated, document)
	}
}

// GetDocuments lists all uploaded documents
func GetDocuments(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		lead, err := getApplicantFromSession(c, db)
		if err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{"error": err.Error()})
			return
		}

		if lead.Application == nil {
			c.JSON(http.StatusOK, gin.H{"documents": []models.ApplicationDocument{}})
			return
		}

		var documents []models.ApplicationDocument
		if err := db.Where("application_id = ?", lead.Application.ID).Order("created_at DESC").Find(&documents).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch documents"})
			return
		}

		c.JSON(http.StatusOK, gin.H{"documents": documents})
	}
}

// DeleteDocument removes a document
func DeleteDocument(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		lead, err := getApplicantFromSession(c, db)
		if err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{"error": err.Error()})
			return
		}

		docID := c.Param("id")
		documentUUID, err := uuid.Parse(docID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid document ID"})
			return
		}

		// Verify document belongs to applicant's application
		var document models.ApplicationDocument
		if err := db.Where("id = ? AND application_id = ?", documentUUID, lead.Application.ID).First(&document).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Document not found"})
			return
		}

		// Delete document
		if err := db.Delete(&document).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to delete document"})
			return
		}

		c.JSON(http.StatusOK, gin.H{"message": "Document deleted successfully"})
	}
}

// GetStatusTimeline returns the application status history/timeline
func GetStatusTimeline(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		lead, err := getApplicantFromSession(c, db)
		if err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{"error": err.Error()})
			return
		}

		// Build timeline from application history
		timeline := []gin.H{
			{
				"status":      "Inquiry Submitted",
				"date":        lead.CreatedAt,
				"description": "Your inquiry has been received",
				"completed":   true,
			},
		}

		if lead.Application != nil {
			timeline = append(timeline, gin.H{
				"status":      "Application Started",
				"date":        lead.Application.CreatedAt,
				"description": "You started your application",
				"completed":   true,
			})

			if lead.Application.SubmittedAt != nil {
				timeline = append(timeline, gin.H{
					"status":      "Application Submitted",
					"date":        *lead.Application.SubmittedAt,
					"description": "Your application has been submitted for review",
					"completed":   true,
				})
			}

			if lead.Application.ReviewedAt != nil {
				status := "Application Reviewed"
				description := "Your application has been reviewed"

				switch lead.Application.Status {
				case models.AppStatusApproved:
					status = "Application Approved"
					description = "Congratulations! Your application has been approved"
				case models.AppStatusRejected:
					status = "Application Not Approved"
					description = "We regret to inform you that your application was not approved"
				case models.AppStatusWaitlisted:
					status = "Application Waitlisted"
					description = "Your application has been placed on the waitlist"
				}

				timeline = append(timeline, gin.H{
					"status":      status,
					"date":        *lead.Application.ReviewedAt,
					"description": description,
					"completed":   true,
					"notes":       lead.Application.ReviewNotes,
				})
			}
		}

		c.JSON(http.StatusOK, gin.H{"timeline": timeline})
	}
}

// GetMessages returns messages from school
func GetMessages(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		lead, err := getApplicantFromSession(c, db)
		if err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{"error": err.Error()})
			return
		}

		// TODO: Implement actual message model and fetch from database
		// For now, return placeholder messages
		messages := []gin.H{
			{
				"id":             "1",
				"subject":        "Welcome to Our School",
				"content":        "Thank you for your interest in our school. We're excited to review your application!",
				"is_from_school": true,
				"is_read":        true,
				"created_at":     lead.CreatedAt,
			},
		}

		c.JSON(http.StatusOK, gin.H{"messages": messages})
	}
}

// SendMessage allows applicant to send message to school
func SendMessage(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		_, err := getApplicantFromSession(c, db)
		if err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{"error": err.Error()})
			return
		}

		var req SendMessageRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// TODO: Save message to database and notify admissions team

		c.JSON(http.StatusCreated, gin.H{
			"message": "Message sent successfully",
			"sent_at": time.Now(),
		})
	}
}

// GetPayments returns payment history
func GetPayments(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		lead, err := getApplicantFromSession(c, db)
		if err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{"error": err.Error()})
			return
		}

		var payments []models.PaymentTransaction
		query := db.Where("1=1") // Base query

		// If lead has an application, include those payments
		if lead.Application != nil {
			query = query.Where("application_id = ?", lead.Application.ID)
		} else {
			// No payments possible without application
			c.JSON(http.StatusOK, gin.H{"payments": []models.PaymentTransaction{}})
			return
		}

		if err := query.Order("created_at DESC").Find(&payments).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch payments"})
			return
		}

		c.JSON(http.StatusOK, gin.H{"payments": payments})
	}
}

// CreateApplicantPaymentIntent creates a payment intent for fees
func CreateApplicantPaymentIntent(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		lead, err := getApplicantFromSession(c, db)
		if err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{"error": err.Error()})
			return
		}

		if lead.Application == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "No application found"})
			return
		}

		var req ApplicantPaymentIntentRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// TODO: Integrate with payment provider (Stripe/PayPal) to create actual payment intent
		// For now, return a mock client secret
		clientSecret := "pi_mock_" + uuid.New().String()

		c.JSON(http.StatusOK, gin.H{
			"client_secret": clientSecret,
			"amount":        req.Amount,
			"currency":      req.Currency,
			"description":   req.Description,
		})
	}
}

// GetInterviewSchedule returns interview/assessment schedule
func GetInterviewSchedule(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		lead, err := getApplicantFromSession(c, db)
		if err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{"error": err.Error()})
			return
		}

		// TODO: Implement actual schedule model
		// For now, return mock schedule if application is under review
		var schedule interface{}
		if lead.Application != nil && lead.Application.Status == models.AppStatusUnderReview {
			schedule = gin.H{
				"interview_date":      time.Now().AddDate(0, 0, 7).Format("2006-01-02"),
				"interview_time":      "10:00 AM",
				"interview_type":      "in_person", // or "virtual"
				"location":            "Main Campus - Admissions Office",
				"duration_minutes":    30,
				"interviewer_name":    "Admissions Officer",
				"instructions":        "Please bring photo ID and arrive 15 minutes early",
				"can_reschedule":      true,
				"reschedule_deadline": time.Now().AddDate(0, 0, 2).Format("2006-01-02"),
			}
		}

		c.JSON(http.StatusOK, gin.H{
			"has_schedule": schedule != nil,
			"schedule":     schedule,
		})
	}
}

// RequestScheduleChange requests a schedule change
func RequestScheduleChange(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		_, err := getApplicantFromSession(c, db)
		if err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{"error": err.Error()})
			return
		}

		var req ScheduleChangeRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// TODO: Save schedule change request and notify admissions team

		c.JSON(http.StatusCreated, gin.H{
			"message":        "Schedule change request submitted",
			"status":         "pending",
			"requested_date": req.RequestedDate,
			"requested_time": req.RequestedTime,
		})
	}
}

// GetChecklist returns enrollment checklist with progress
func GetChecklist(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		lead, err := getApplicantFromSession(c, db)
		if err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{"error": err.Error()})
			return
		}

		// Build checklist based on application status
		checklist := []gin.H{
			{
				"id":          "inquiry",
				"title":       "Submit Inquiry",
				"description": "Complete the initial inquiry form",
				"completed":   true,
				"required":    true,
			},
			{
				"id":          "application",
				"title":       "Complete Application",
				"description": "Fill out the full application form",
				"completed":   lead.Application != nil && len(lead.Application.FormDataJSON) > 0,
				"required":    true,
			},
			{
				"id":          "documents",
				"title":       "Upload Documents",
				"description": "Submit all required documents",
				"completed":   lead.Application != nil && len(lead.Application.Documents) >= 3,
				"required":    true,
			},
			{
				"id":          "submit",
				"title":       "Submit Application",
				"description": "Review and submit your application",
				"completed":   lead.Application != nil && lead.Application.Status != models.AppStatusDraft,
				"required":    true,
			},
			{
				"id":          "interview",
				"title":       "Interview/Assessment",
				"description": "Attend the scheduled interview or assessment",
				"completed":   lead.Application != nil && lead.Application.Status != models.AppStatusUnderReview && lead.Application.Status != models.AppStatusSubmitted && lead.Application.Status != models.AppStatusDraft,
				"required":    true,
			},
			{
				"id":          "decision",
				"title":       "Receive Decision",
				"description": "Wait for the admissions decision",
				"completed":   lead.Application != nil && (lead.Application.Status == models.AppStatusApproved || lead.Application.Status == models.AppStatusRejected),
				"required":    true,
			},
		}

		// Add enrollment items if approved
		if lead.Application != nil && lead.Application.Status == models.AppStatusApproved {
			checklist = append(checklist, []gin.H{
				{
					"id":          "acceptance",
					"title":       "Accept Offer",
					"description": "Accept the admission offer",
					"completed":   false, // TODO: Track acceptance
					"required":    true,
				},
				{
					"id":          "payment",
					"title":       "Pay Enrollment Fee",
					"description": "Complete the enrollment fee payment",
					"completed":   lead.Application.FeePaymentStatus == "paid",
					"required":    true,
				},
				{
					"id":          "enrollment_forms",
					"title":       "Complete Enrollment Forms",
					"description": "Fill out required enrollment paperwork",
					"completed":   false, // TODO: Track enrollment forms
					"required":    true,
				},
			}...)
		}

		// Calculate overall progress
		totalItems := len(checklist)
		completedItems := 0
		for _, item := range checklist {
			if item["completed"].(bool) {
				completedItems++
			}
		}
		progressPercentage := (completedItems * 100) / totalItems

		c.JSON(http.StatusOK, gin.H{
			"checklist": checklist,
			"progress":  progressPercentage,
			"completed": completedItems,
			"total":     totalItems,
		})
	}
}

// Helper function to get applicant from session
func getApplicantFromSession(c *gin.Context, db *gorm.DB) (*models.Lead, error) {
	sessionToken := c.GetHeader("X-Applicant-Token")
	if sessionToken == "" {
		return nil, fmt.Errorf("Session token required")
	}

	// Validate session
	var session models.ApplicantSession
	if err := db.Where("token = ? AND expires_at > ?", sessionToken, time.Now()).First(&session).Error; err != nil {
		return nil, fmt.Errorf("Session expired")
	}

	// Get full lead data
	var lead models.Lead
	if err := db.Preload("Application").Preload("Application.Documents").First(&lead, session.LeadID).Error; err != nil {
		return nil, fmt.Errorf("Lead not found")
	}

	return &lead, nil
}

// Helper function to calculate application completion percentage
func calculateCompletion(app *models.Application) int {
	if app == nil {
		return 0
	}

	// Count form fields filled
	fieldsFilled := len(app.FormDataJSON)
	// Estimate total fields (this would come from form template in production)
	totalFields := 10
	if fieldsFilled > totalFields {
		fieldsFilled = totalFields
	}

	// Count documents uploaded
	docsUploaded := len(app.Documents)
	requiredDocs := 4
	if docsUploaded > requiredDocs {
		docsUploaded = requiredDocs
	}

	// Calculate percentage (50% form, 50% documents)
	formPercentage := (fieldsFilled * 50) / totalFields
	docPercentage := (docsUploaded * 50) / requiredDocs

	return formPercentage + docPercentage
}
