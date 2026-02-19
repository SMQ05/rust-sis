package handlers

import (
	"encoding/json"
	"io"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/sis/backend/internal/integrations"
)

// IntegrationHandler handles integration-related endpoints
type IntegrationHandler struct {
	provider *integrations.Provider
}

// NewIntegrationHandler creates a new integration handler
func NewIntegrationHandler(provider *integrations.Provider) *IntegrationHandler {
	return &IntegrationHandler{provider: provider}
}

// RegisterRoutes registers integration routes
func (h *IntegrationHandler) RegisterRoutes(router *gin.RouterGroup) {
	// Health check endpoint
	router.GET("/integrations/health", h.GetHealthStatus)

	// Google OAuth endpoints
	router.GET("/auth/google", h.GoogleAuth)
	router.GET("/auth/google/callback", h.GoogleCallback)
	router.POST("/webhooks/google", h.GoogleWebhook)

	// Microsoft OAuth endpoints
	router.GET("/auth/microsoft", h.MicrosoftAuth)
	router.GET("/auth/microsoft/callback", h.MicrosoftCallback)
	router.POST("/webhooks/microsoft", h.MicrosoftWebhook)

	// Video conferencing endpoints
	router.POST("/video/meetings", h.CreateVideoMeeting)
	router.GET("/video/meetings/:id", h.GetVideoMeeting)
	router.DELETE("/video/meetings/:id", h.DeleteVideoMeeting)
	router.POST("/webhooks/zoom", h.ZoomWebhook)

	// LMS endpoints
	router.GET("/lms/courses", h.ListLMSCourses)
	router.POST("/lms/sync", h.SyncLMS)
	router.POST("/lms/grades/passback", h.LMSGradePassback)

	// State reporting endpoints
	router.POST("/state-reporting/submit", h.SubmitStateReport)
	router.GET("/state-reporting/status/:id", h.GetStateReportStatus)

	// IRS endpoints
	router.POST("/irs/1098t/generate", h.Generate1098T)
	router.POST("/irs/1098t/submit", h.Submit1098T)
	router.GET("/irs/1098t/status/:id", h.Get1098TStatus)

	// Email endpoints
	router.POST("/email/send", h.SendEmail)
	router.POST("/email/send-bulk", h.SendBulkEmail)
	router.POST("/webhooks/sendgrid", h.SendGridWebhook)

	// SMS endpoints
	router.POST("/sms/send", h.SendSMS)
	router.POST("/sms/send-bulk", h.SendBulkSMS)
	router.POST("/webhooks/twilio", h.TwilioWebhook)
}

// HealthResponse represents health check response
type HealthResponse struct {
	Status       string                                    `json:"status"`
	Integrations map[string]integrations.IntegrationHealth `json:"integrations"`
	CheckedAt    time.Time                                 `json:"checked_at"`
}

// GetHealthStatus returns health status of all integrations
func (h *IntegrationHandler) GetHealthStatus(c *gin.Context) {
	health := h.provider.HealthChecks(c.Request.Context())

	overallStatus := "healthy"
	for _, h := range health {
		if h.Status == integrations.HealthDown {
			overallStatus = "degraded"
			break
		}
	}

	c.JSON(http.StatusOK, HealthResponse{
		Status:       overallStatus,
		Integrations: health,
		CheckedAt:    time.Now(),
	})
}

// Google OAuth

// GoogleAuth initiates Google OAuth flow
func (h *IntegrationHandler) GoogleAuth(c *gin.Context) {
	if h.provider.GoogleClient == nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Google integration not enabled"})
		return
	}

	state := generateState()
	// Store state in session/cache
	authURL := h.provider.GoogleClient.GetAuthURL(state)
	c.Redirect(http.StatusTemporaryRedirect, authURL)
}

// GoogleCallback handles Google OAuth callback
func (h *IntegrationHandler) GoogleCallback(c *gin.Context) {
	if h.provider.GoogleClient == nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Google integration not enabled"})
		return
	}

	code := c.Query("code")
	if code == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "authorization code not provided"})
		return
	}

	userInfo, token, err := h.provider.GoogleClient.HandleOAuthCallback(c.Request.Context(), code)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"user":  userInfo,
		"token": token,
	})
}

// GoogleWebhook handles Google push notifications
func (h *IntegrationHandler) GoogleWebhook(c *gin.Context) {
	channelID := c.GetHeader("X-Goog-Channel-ID")
	resourceID := c.GetHeader("X-Goog-Resource-ID")
	resourceState := c.GetHeader("X-Goog-Resource-State")

	// Handle webhook
	handler := integrations.NewGoogleWebhookHandler(h.provider.GoogleClient, "")
	headers := map[string]string{
		"X-Goog-Channel-Token":  c.GetHeader("X-Goog-Channel-Token"),
		"X-Goog-Resource-State": resourceState,
		"X-Goog-Resource-URI":   c.GetHeader("X-Goog-Resource-URI"),
	}

	if err := handler.HandlePushNotification(c.Request.Context(), channelID, resourceID, headers); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	c.Status(http.StatusOK)
}

// Microsoft OAuth

// MicrosoftAuth initiates Microsoft OAuth flow
func (h *IntegrationHandler) MicrosoftAuth(c *gin.Context) {
	if h.provider.MicrosoftClient == nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Microsoft integration not enabled"})
		return
	}

	state := generateState()
	authURL := h.provider.MicrosoftClient.GetAuthURL(state)
	c.Redirect(http.StatusTemporaryRedirect, authURL)
}

// MicrosoftCallback handles Microsoft OAuth callback
func (h *IntegrationHandler) MicrosoftCallback(c *gin.Context) {
	if h.provider.MicrosoftClient == nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Microsoft integration not enabled"})
		return
	}

	code := c.Query("code")
	if code == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "authorization code not provided"})
		return
	}

	userInfo, token, err := h.provider.MicrosoftClient.HandleOAuthCallback(c.Request.Context(), code)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"user":  userInfo,
		"token": token,
	})
}

// MicrosoftWebhook handles Microsoft webhook notifications
func (h *IntegrationHandler) MicrosoftWebhook(c *gin.Context) {
	body, err := io.ReadAll(c.Request.Body)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "failed to read body"})
		return
	}

	// Handle validation request
	validationToken := c.Query("validationToken")
	if validationToken != "" {
		handler := integrations.NewMicrosoftWebhookHandler(h.provider.MicrosoftClient, "")
		response, err := handler.ValidateSubscription(c.Request.Context(), validationToken)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}
		c.String(http.StatusOK, response)
		return
	}

	// Handle notification
	var notifications integrations.ChangeNotificationCollection
	if err := json.Unmarshal(body, &notifications); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid notification format"})
		return
	}

	handler := integrations.NewMicrosoftWebhookHandler(h.provider.MicrosoftClient, "")
	if err := handler.HandleNotification(c.Request.Context(), notifications); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	c.Status(http.StatusAccepted)
}

// Video Conferencing

// CreateVideoMeetingRequest represents a request to create a video meeting
type CreateVideoMeetingRequest struct {
	Provider    string    `json:"provider" binding:"required"`
	Title       string    `json:"title" binding:"required"`
	Description string    `json:"description"`
	StartTime   time.Time `json:"start_time" binding:"required"`
	Duration    int       `json:"duration" binding:"required"` // minutes
	TimeZone    string    `json:"timezone"`
}

// CreateVideoMeeting creates a new video meeting
func (h *IntegrationHandler) CreateVideoMeeting(c *gin.Context) {
	if h.provider.VideoManager == nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Video integration not enabled"})
		return
	}

	var req CreateVideoMeetingRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	client, err := h.provider.VideoManager.GetProvider(integrations.VideoProvider(req.Provider))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	meeting, err := client.CreateMeeting(c.Request.Context(), &integrations.VideoMeeting{
		Topic:     req.Title,
		Agenda:    req.Description,
		StartTime: req.StartTime,
		Duration:  req.Duration,
		Timezone:  req.TimeZone,
	})
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusCreated, meeting)
}

// GetVideoMeeting retrieves a video meeting
func (h *IntegrationHandler) GetVideoMeeting(c *gin.Context) {
	if h.provider.VideoManager == nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Video integration not enabled"})
		return
	}

	provider := c.Query("provider")
	if provider == "" {
		provider = "zoom"
	}

	client, err := h.provider.VideoManager.GetProvider(integrations.VideoProvider(provider))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	meeting, err := client.GetMeeting(c.Request.Context(), c.Param("id"))
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, meeting)
}

// DeleteVideoMeeting deletes a video meeting
func (h *IntegrationHandler) DeleteVideoMeeting(c *gin.Context) {
	if h.provider.VideoManager == nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Video integration not enabled"})
		return
	}

	provider := c.Query("provider")
	if provider == "" {
		provider = "zoom"
	}

	client, err := h.provider.VideoManager.GetProvider(integrations.VideoProvider(provider))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if err := client.DeleteMeeting(c.Request.Context(), c.Param("id")); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.Status(http.StatusNoContent)
}

// ZoomWebhook handles Zoom webhook events
func (h *IntegrationHandler) ZoomWebhook(c *gin.Context) {
	c.Status(http.StatusOK)
}

// LMS Integration

// ListLMSCourses lists courses from LMS
func (h *IntegrationHandler) ListLMSCourses(c *gin.Context) {
	if h.provider.LMSManager == nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "LMS integration not enabled"})
		return
	}

	provider := c.Query("provider")
	if provider == "" {
		provider = "canvas"
	}

	client, err := h.provider.LMSManager.GetProvider(integrations.LMSProvider(provider))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	courses, err := client.GetCourses(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, courses)
}

// SyncLMSRequest represents a sync request
type SyncLMSRequest struct {
	CourseID     string `json:"course_id" binding:"required"`
	Provider     string `json:"provider"`
	Direction    string `json:"direction"` // to_lms, from_lms, bidirectional
	SyncStudents bool   `json:"sync_students"`
	SyncGrades   bool   `json:"sync_grades"`
}

// SyncLMS syncs data with LMS
func (h *IntegrationHandler) SyncLMS(c *gin.Context) {
	if h.provider.LMSManager == nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "LMS integration not enabled"})
		return
	}

	var req SyncLMSRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if req.Provider == "" {
		req.Provider = "canvas"
	}

	_, err := h.provider.LMSManager.GetProvider(integrations.LMSProvider(req.Provider))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	result, err := h.provider.LMSManager.SyncCourse(c.Request.Context(), integrations.LMSProvider(req.Provider), &integrations.LMSCourse{
		ID: req.CourseID,
	})
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, result)
}

// LMSGradePassback handles LTI grade passback
func (h *IntegrationHandler) LMSGradePassback(c *gin.Context) {
	c.Status(http.StatusNotImplemented)
}

// State Reporting

// SubmitStateReportRequest represents a state report submission
type SubmitStateReportRequest struct {
	ReportType string      `json:"report_type" binding:"required"`
	SchoolYear int         `json:"school_year"`
	Data       interface{} `json:"data"`
}

// SubmitStateReport submits data to state reporting system
func (h *IntegrationHandler) SubmitStateReport(c *gin.Context) {
	if h.provider.StateReportingService == nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "State reporting not enabled"})
		return
	}

	var req SubmitStateReportRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	var result *integrations.ReportingResult
	var err error

	switch req.ReportType {
	case "enrollment":
		// Convert data to enrollment data
		result, err = h.provider.StateReportingService.SubmitEnrollmentReport(
			c.Request.Context(),
			req.SchoolYear,
			nil, // Convert req.Data to []StudentEnrollmentData
		)
	case "transcript":
		result, err = h.provider.StateReportingService.SubmitTranscriptReport(
			c.Request.Context(),
			req.SchoolYear,
			nil, // Convert req.Data to []TranscriptData
		)
	case "assessment":
		result, err = h.provider.StateReportingService.SubmitAssessmentReport(
			c.Request.Context(),
			nil, // Convert req.Data to []AssessmentData
		)
	default:
		c.JSON(http.StatusBadRequest, gin.H{"error": "unknown report type"})
		return
	}

	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, result)
}

// GetStateReportStatus retrieves state report status
func (h *IntegrationHandler) GetStateReportStatus(c *gin.Context) {
	if h.provider.StateReportingService == nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "State reporting not enabled"})
		return
	}

	// Implementation would query status from state reporting service
	c.JSON(http.StatusOK, gin.H{
		"submission_id": c.Param("id"),
		"status":        "processing",
	})
}

// IRS Integration

// Generate1098TRequest represents a 1098-T generation request
type Generate1098TRequest struct {
	TaxYear int                          `json:"tax_year"`
	Forms   []integrations.Form1098TData `json:"forms"`
}

// Generate1098T generates 1098-T forms
func (h *IntegrationHandler) Generate1098T(c *gin.Context) {
	if h.provider.IRSClient == nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "IRS integration not enabled"})
		return
	}

	var req Generate1098TRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	forms := make([]*integrations.GeneratedForm1098T, len(req.Forms))
	for i, formData := range req.Forms {
		form, err := h.provider.IRSClient.Generate1098T(c.Request.Context(), &formData)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}
		forms[i] = form
	}

	c.JSON(http.StatusCreated, forms)
}

// Submit1098T submits 1098-T forms to IRS
func (h *IntegrationHandler) Submit1098T(c *gin.Context) {
	if h.provider.IRSClient == nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "IRS integration not enabled"})
		return
	}

	var req Generate1098TRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	result, err := h.provider.IRSClient.Submit1098T(c.Request.Context(), req.Forms)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, result)
}

// Get1098TStatus retrieves 1098-T submission status
func (h *IntegrationHandler) Get1098TStatus(c *gin.Context) {
	if h.provider.IRSClient == nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "IRS integration not enabled"})
		return
	}

	status, err := h.provider.IRSClient.GetFormStatus(c.Request.Context(), c.Param("id"))
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, status)
}

// Email

// SendEmailRequest represents an email send request
type SendEmailRequest struct {
	To          []string                       `json:"to" binding:"required"`
	Subject     string                         `json:"subject" binding:"required"`
	TextBody    string                         `json:"text_body,omitempty"`
	HTMLBody    string                         `json:"html_body,omitempty"`
	TemplateID  string                         `json:"template_id,omitempty"`
	Attachments []integrations.EmailAttachment `json:"attachments,omitempty"`
}

// SendEmail sends a single email
func (h *IntegrationHandler) SendEmail(c *gin.Context) {
	if h.provider.EmailClient == nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Email integration not enabled"})
		return
	}

	var req SendEmailRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	email := &integrations.EmailMessage{
		To:          req.To,
		Subject:     req.Subject,
		Body:        req.TextBody, // Mapping TextBody to Body
		HTMLBody:    req.HTMLBody,
		TemplateID:  req.TemplateID,
		Attachments: req.Attachments,
	}

	result, err := h.provider.EmailClient.SendEmail(c.Request.Context(), email)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, result)
}

// SendBulkEmail sends bulk emails
func (h *IntegrationHandler) SendBulkEmail(c *gin.Context) {
	if h.provider.EmailClient == nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Email integration not enabled"})
		return
	}

	var emails []integrations.EmailMessage
	if err := c.ShouldBindJSON(&emails); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	results, err := h.provider.EmailClient.SendBulkEmail(c.Request.Context(), emails)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, results)
}

// SendGridWebhook handles SendGrid webhook events
func (h *IntegrationHandler) SendGridWebhook(c *gin.Context) {
	// Stubbed since EmailWebhookEvent and NewEmailWebhookHandler are missing
	c.Status(http.StatusOK)
}

// SMS

// SendSMSRequest represents an SMS send request
type SendSMSRequest struct {
	To       string `json:"to" binding:"required"`
	Body     string `json:"body" binding:"required"`
	Provider string `json:"provider,omitempty"`
}

// SendSMS sends a single SMS
func (h *IntegrationHandler) SendSMS(c *gin.Context) {
	if h.provider.SMSManager == nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "SMS integration not enabled"})
		return
	}

	var req SendSMSRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	provider := integrations.SMSProvider(req.Provider)
	if provider == "" {
		provider = integrations.ProviderTwilio
	}

	client, err := h.provider.SMSManager.GetProvider(provider)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	result, err := client.SendSMS(c.Request.Context(), &integrations.SMSMessage{
		To:   req.To,
		Body: req.Body,
	})
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, result)
}

// SendBulkSMS sends bulk SMS
func (h *IntegrationHandler) SendBulkSMS(c *gin.Context) {
	if h.provider.SMSManager == nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "SMS integration not enabled"})
		return
	}

	var messages []integrations.SMSMessage
	if err := c.ShouldBindJSON(&messages); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Use default provider
	client, err := h.provider.SMSManager.GetProvider("")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	results, err := client.SendBulkSMS(c.Request.Context(), messages)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, results)
}

// TwilioWebhook handles Twilio webhook events
func (h *IntegrationHandler) TwilioWebhook(c *gin.Context) {
	// Handle incoming SMS or delivery status
	messageSID := c.PostForm("MessageSid")
	messageStatus := c.PostForm("MessageStatus")
	from := c.PostForm("From")
	body := c.PostForm("Body")

	_ = messageSID
	_ = messageStatus
	_ = from
	_ = body

	// Process webhook event
	c.Status(http.StatusOK)
}

// Helper function to generate state for OAuth
func generateState() string {
	return time.Now().Format(time.RFC3339Nano)
}
