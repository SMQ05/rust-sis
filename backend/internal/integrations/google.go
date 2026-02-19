package integrations

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"time"

	"github.com/google/uuid"
	"golang.org/x/oauth2"
	"golang.org/x/oauth2/google"
)

// GoogleConfig holds Google API configuration
type GoogleConfig struct {
	ClientID         string
	ClientSecret     string
	RedirectURL      string
	Scopes           []string
	ServiceAccountJSON string
}

// GoogleClientInterface defines the interface for Google operations (for mocking)
type GoogleClientInterface interface {
	GetAuthURL(state string) string
	ExchangeCode(ctx context.Context, code string) (*oauth2.Token, error)
	RefreshToken(ctx context.Context, token *oauth2.Token) (*oauth2.Token, error)
	HandleOAuthCallback(ctx context.Context, code string) (*GoogleUserInfo, *oauth2.Token, error)
	SyncClassroom(ctx context.Context, courseID string) (*ClassroomSyncResult, error)
	CreateCalendarEvent(ctx context.Context, event *CalendarEvent) (string, error)
	DeleteCalendarEvent(ctx context.Context, eventID string) error
	UploadDriveFile(ctx context.Context, fileData []byte, filename, mimeType string, folderID string) (string, error)
	GetDriveFile(ctx context.Context, fileID string) ([]byte, error)
	SendGmail(ctx context.Context, message *GmailMessage) error
	GetUserInfo(ctx context.Context, token *oauth2.Token) (*GoogleUserInfo, error)
}

// GoogleClient handles Google API operations
type GoogleClient struct {
	config       *GoogleConfig
	oauthConfig  *oauth2.Config
	httpClient   *http.Client
	rateLimiter  *RateLimiter
}

// GoogleUserInfo represents Google OAuth user information
type GoogleUserInfo struct {
	ID            string `json:"id"`
	Email         string `json:"email"`
	VerifiedEmail bool   `json:"verified_email"`
	Name          string `json:"name"`
	GivenName     string `json:"given_name"`
	FamilyName    string `json:"family_name"`
	Picture       string `json:"picture"`
	Locale        string `json:"locale"`
}

// ClassroomSyncResult represents the result of a classroom sync
type ClassroomSyncResult struct {
	CourseID      string              `json:"course_id"`
	CourseName    string              `json:"course_name"`
	StudentsAdded int                 `json:"students_added"`
	Assignments   []ClassroomAssignment `json:"assignments"`
	SyncedAt      time.Time           `json:"synced_at"`
	Errors        []string            `json:"errors,omitempty"`
}

// ClassroomAssignment represents a Google Classroom assignment
type ClassroomAssignment struct {
	ID          string    `json:"id"`
	Title       string    `json:"title"`
	Description string    `json:"description"`
	DueDate     *time.Time `json:"due_date,omitempty"`
	MaxPoints   float64   `json:"max_points"`
	State       string    `json:"state"`
}

// CalendarEvent represents a Google Calendar event
type CalendarEvent struct {
	ID          string    `json:"id,omitempty"`
	Summary     string    `json:"summary"`
	Description string    `json:"description,omitempty"`
	Location    string    `json:"location,omitempty"`
	StartTime   time.Time `json:"start_time"`
	EndTime     time.Time `json:"end_time"`
	Attendees   []string  `json:"attendees,omitempty"`
	Recurrence  []string  `json:"recurrence,omitempty"`
	TimeZone    string    `json:"time_zone,omitempty"`
	CalendarID  string    `json:"calendar_id,omitempty"`
}

// GmailMessage represents an email to be sent via Gmail
type GmailMessage struct {
	To          string            `json:"to"`
	CC          []string          `json:"cc,omitempty"`
	BCC         []string          `json:"bcc,omitempty"`
	Subject     string            `json:"subject"`
	Body        string            `json:"body"`
	HTML        bool              `json:"html"`
	Attachments []GmailAttachment `json:"attachments,omitempty"`
}

// GmailAttachment represents an email attachment
type GmailAttachment struct {
	Filename    string `json:"filename"`
	ContentType string `json:"content_type"`
	Data        []byte `json:"data"`
}

// NewGoogleClient creates a new Google client
func NewGoogleClient(config *GoogleConfig) *GoogleClient {
	oauthConfig := &oauth2.Config{
		ClientID:     config.ClientID,
		ClientSecret: config.ClientSecret,
		RedirectURL:  config.RedirectURL,
		Scopes:       config.Scopes,
		Endpoint:     google.Endpoint,
	}

	// Default scopes if not provided
	if len(config.Scopes) == 0 {
		oauthConfig.Scopes = []string{
			"https://www.googleapis.com/auth/userinfo.email",
			"https://www.googleapis.com/auth/userinfo.profile",
			"https://www.googleapis.com/auth/classroom.courses",
			"https://www.googleapis.com/auth/classroom.rosters",
			"https://www.googleapis.com/auth/calendar",
			"https://www.googleapis.com/auth/drive.file",
			"https://www.googleapis.com/auth/gmail.send",
		}
	}

	return &GoogleClient{
		config:      config,
		oauthConfig: oauthConfig,
		httpClient:  &http.Client{Timeout: 30 * time.Second},
		rateLimiter: NewRateLimiter(100, time.Minute), // 100 requests per minute
	}
}

// GetAuthURL returns the OAuth2 authorization URL
func (c *GoogleClient) GetAuthURL(state string) string {
	return c.oauthConfig.AuthCodeURL(state, oauth2.AccessTypeOffline, oauth2.ApprovalForce)
}

// ExchangeCode exchanges an authorization code for an access token
func (c *GoogleClient) ExchangeCode(ctx context.Context, code string) (*oauth2.Token, error) {
	if err := c.rateLimiter.Wait(ctx); err != nil {
		return nil, fmt.Errorf("rate limit exceeded: %w", err)
	}

	token, err := c.oauthConfig.Exchange(ctx, code)
	if err != nil {
		return nil, fmt.Errorf("failed to exchange code: %w", err)
	}

	return token, nil
}

// RefreshToken refreshes an access token using a refresh token
func (c *GoogleClient) RefreshToken(ctx context.Context, token *oauth2.Token) (*oauth2.Token, error) {
	if err := c.rateLimiter.Wait(ctx); err != nil {
		return nil, fmt.Errorf("rate limit exceeded: %w", err)
	}

	tokenSource := c.oauthConfig.TokenSource(ctx, token)
	newToken, err := tokenSource.Token()
	if err != nil {
		return nil, fmt.Errorf("failed to refresh token: %w", err)
	}

	return newToken, nil
}

// GetUserInfo retrieves user information using an access token
func (c *GoogleClient) GetUserInfo(ctx context.Context, token *oauth2.Token) (*GoogleUserInfo, error) {
	if err := c.rateLimiter.Wait(ctx); err != nil {
		return nil, fmt.Errorf("rate limit exceeded: %w", err)
	}

	client := c.oauthConfig.Client(ctx, token)
	resp, err := client.Get("https://www.googleapis.com/oauth2/v2/userinfo")
	if err != nil {
		return nil, fmt.Errorf("failed to get user info: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("failed to get user info: status %d", resp.StatusCode)
	}

	var userInfo GoogleUserInfo
	if err := json.NewDecoder(resp.Body).Decode(&userInfo); err != nil {
		return nil, fmt.Errorf("failed to decode user info: %w", err)
	}

	return &userInfo, nil
}

// SyncClassroom syncs a Google Classroom course with local data
func (c *GoogleClient) SyncClassroom(ctx context.Context, courseID string) (*ClassroomSyncResult, error) {
	if err := c.rateLimiter.Wait(ctx); err != nil {
		return nil, fmt.Errorf("rate limit exceeded: %w", err)
	}

	// This is a mock implementation - in production, use Google Classroom API
	result := &ClassroomSyncResult{
		CourseID:      courseID,
		CourseName:    fmt.Sprintf("Course %s", courseID),
		StudentsAdded: 0,
		Assignments:   []ClassroomAssignment{},
		SyncedAt:      time.Now(),
		Errors:        []string{},
	}

	// TODO: Implement actual Google Classroom API integration
	// 1. Get course details
	// 2. Get student roster
	// 3. Get assignments
	// 4. Sync grades

	return result, nil
}

// CreateCalendarEvent creates a new Google Calendar event
func (c *GoogleClient) CreateCalendarEvent(ctx context.Context, event *CalendarEvent) (string, error) {
	if err := c.rateLimiter.Wait(ctx); err != nil {
		return "", fmt.Errorf("rate limit exceeded: %w", err)
	}

	if event.CalendarID == "" {
		event.CalendarID = "primary"
	}

	// This is a mock implementation - in production, use Google Calendar API
	event.ID = uuid.New().String()

	// TODO: Implement actual Google Calendar API integration
	// POST https://www.googleapis.com/calendar/v3/calendars/{calendarId}/events

	return event.ID, nil
}

// DeleteCalendarEvent deletes a Google Calendar event
func (c *GoogleClient) DeleteCalendarEvent(ctx context.Context, eventID string) error {
	if err := c.rateLimiter.Wait(ctx); err != nil {
		return fmt.Errorf("rate limit exceeded: %w", err)
	}

	// TODO: Implement actual Google Calendar API integration
	// DELETE https://www.googleapis.com/calendar/v3/calendars/{calendarId}/events/{eventId}

	return nil
}

// UploadDriveFile uploads a file to Google Drive
func (c *GoogleClient) UploadDriveFile(ctx context.Context, fileData []byte, filename, mimeType string, folderID string) (string, error) {
	if err := c.rateLimiter.Wait(ctx); err != nil {
		return "", fmt.Errorf("rate limit exceeded: %w", err)
	}

	// This is a mock implementation - in production, use Google Drive API
	fileID := uuid.New().String()

	// TODO: Implement actual Google Drive API integration
	// POST https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart

	return fileID, nil
}

// GetDriveFile retrieves a file from Google Drive
func (c *GoogleClient) GetDriveFile(ctx context.Context, fileID string) ([]byte, error) {
	if err := c.rateLimiter.Wait(ctx); err != nil {
		return nil, fmt.Errorf("rate limit exceeded: %w", err)
	}

	// TODO: Implement actual Google Drive API integration
	// GET https://www.googleapis.com/drive/v3/files/{fileId}?alt=media

	return []byte{}, nil
}

// SendGmail sends an email using Gmail API
func (c *GoogleClient) SendGmail(ctx context.Context, message *GmailMessage) error {
	if err := c.rateLimiter.Wait(ctx); err != nil {
		return fmt.Errorf("rate limit exceeded: %w", err)
	}

	// TODO: Implement actual Gmail API integration
	// POST https://gmail.googleapis.com/gmail/v1/users/{userId}/messages/send

	return nil
}

// HandleOAuthCallback handles the OAuth callback from Google
func (c *GoogleClient) HandleOAuthCallback(ctx context.Context, code string) (*GoogleUserInfo, *oauth2.Token, error) {
	token, err := c.ExchangeCode(ctx, code)
	if err != nil {
		return nil, nil, fmt.Errorf("failed to exchange code: %w", err)
	}

	userInfo, err := c.GetUserInfo(ctx, token)
	if err != nil {
		return nil, nil, fmt.Errorf("failed to get user info: %w", err)
	}

	return userInfo, token, nil
}

// GoogleWebhookHandler handles webhook events from Google
type GoogleWebhookHandler struct {
	client GoogleClientInterface
	secret string
}

// NewGoogleWebhookHandler creates a new Google webhook handler
func NewGoogleWebhookHandler(client GoogleClientInterface, secret string) *GoogleWebhookHandler {
	return &GoogleWebhookHandler{
		client: client,
		secret: secret,
	}
}

// HandlePushNotification handles Google push notifications
func (h *GoogleWebhookHandler) HandlePushNotification(ctx context.Context, channelID, resourceID string, headers map[string]string) error {
	// Verify the notification
	if headers["X-Goog-Channel-Token"] != h.secret {
		return fmt.Errorf("invalid channel token")
	}

	// Handle different resource types
	switch headers["X-Goog-Resource-State"] {
	case "sync":
		// Initial sync notification
		return nil
	case "exists":
		// Resource was created or updated
		return h.handleResourceChange(ctx, resourceID, headers["X-Goog-Resource-URI"])
	case "not_exists":
		// Resource was deleted
		return h.handleResourceDelete(ctx, resourceID)
	default:
		return fmt.Errorf("unknown resource state: %s", headers["X-Goog-Resource-State"])
	}
}

func (h *GoogleWebhookHandler) handleResourceChange(ctx context.Context, resourceID, resourceURI string) error {
	// Parse the resource URI to determine the type
	parsedURL, err := url.Parse(resourceURI)
	if err != nil {
		return fmt.Errorf("failed to parse resource URI: %w", err)
	}

	// Handle based on resource type
	if contains(parsedURL.Path, "/calendar/") {
		// Handle calendar event change
		return nil
	} else if contains(parsedURL.Path, "/drive/") {
		// Handle drive file change
		return nil
	}

	return nil
}

func (h *GoogleWebhookHandler) handleResourceDelete(ctx context.Context, resourceID string) error {
	// Handle resource deletion
	return nil
}

func contains(s, substr string) bool {
	return len(s) >= len(substr) && (s == substr || len(s) > len(substr) && (s[:len(substr)] == substr || s[len(s)-len(substr):] == substr || containsSubstring(s, substr)))
}

func containsSubstring(s, substr string) bool {
	for i := 0; i <= len(s)-len(substr); i++ {
		if s[i:i+len(substr)] == substr {
			return true
		}
	}
	return false
}

// Ensure GoogleClient implements GoogleClientInterface
var _ GoogleClientInterface = (*GoogleClient)(nil)
