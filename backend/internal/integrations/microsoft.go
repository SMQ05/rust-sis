package integrations

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"time"

	"golang.org/x/oauth2"
	"golang.org/x/oauth2/microsoft"
)

// MicrosoftConfig holds Microsoft API configuration
type MicrosoftConfig struct {
	ClientID        string
	ClientSecret    string
	RedirectURL     string
	TenantID        string // "common" for multi-tenant, or specific tenant ID
	Scopes          []string
}

// MicrosoftClientInterface defines the interface for Microsoft operations (for mocking)
type MicrosoftClientInterface interface {
	GetAuthURL(state string) string
	ExchangeCode(ctx context.Context, code string) (*oauth2.Token, error)
	RefreshToken(ctx context.Context, token *oauth2.Token) (*oauth2.Token, error)
	GetUserInfo(ctx context.Context, token *oauth2.Token) (*MicrosoftUserInfo, error)
	HandleOAuthCallback(ctx context.Context, code string) (*MicrosoftUserInfo, *oauth2.Token, error)
	CreateTeamsMeeting(ctx context.Context, meeting *TeamsMeeting) (string, error)
	GetTeamsMeeting(ctx context.Context, meetingID string) (*TeamsMeeting, error)
	UploadOneDriveFile(ctx context.Context, fileData []byte, filename string, folderPath string) (string, error)
	GetOneDriveFile(ctx context.Context, fileID string) ([]byte, error)
	CreateCalendarEvent(ctx context.Context, event *OutlookEvent) (string, error)
	DeleteCalendarEvent(ctx context.Context, eventID string) error
	SendOutlookEmail(ctx context.Context, message *OutlookMessage) error
	ListUsers(ctx context.Context) ([]MicrosoftUserInfo, error)
	GetUserCalendars(ctx context.Context) ([]CalendarInfo, error)
}

// MicrosoftClient handles Microsoft Graph API operations
type MicrosoftClient struct {
	config       *MicrosoftConfig
	oauthConfig  *oauth2.Config
	httpClient   *http.Client
	rateLimiter  *RateLimiter
	baseURL      string
}

// MicrosoftUserInfo represents Microsoft user information
type MicrosoftUserInfo struct {
	ID                string `json:"id"`
	DisplayName       string `json:"displayName"`
	GivenName         string `json:"givenName"`
	Surname           string `json:"surname"`
	Email             string `json:"mail"`
	UserPrincipalName string `json:"userPrincipalName"`
	MobilePhone       string `json:"mobilePhone"`
	OfficeLocation    string `json:"officeLocation"`
	JobTitle          string `json:"jobTitle"`
	Department        string `json:"department"`
	Photo             string `json:"photo,omitempty"`
}

// TeamsMeeting represents a Microsoft Teams meeting
type TeamsMeeting struct {
	ID              string    `json:"id,omitempty"`
	Subject         string    `json:"subject"`
	Body            string    `json:"body,omitempty"`
	StartTime       time.Time `json:"startDateTime"`
	EndTime         time.Time `json:"endDateTime"`
	TimeZone        string    `json:"timeZone"`
	JoinURL         string    `json:"joinUrl,omitempty"`
	MeetingID       string    `json:"meetingId,omitempty"`
	Organizer       *MicrosoftUserInfo `json:"organizer,omitempty"`
	Attendees       []MeetingAttendee  `json:"attendees,omitempty"`
	IsOnlineMeeting bool      `json:"isOnlineMeeting"`
	OnlineMeetingProvider string `json:"onlineMeetingProvider,omitempty"`
}

// MeetingAttendee represents a meeting attendee
type MeetingAttendee struct {
	EmailAddress  MSGraphEmailAddress `json:"emailAddress"`
	Type          string       `json:"type"` // required, optional, resource
	Status        string       `json:"status,omitempty"`
}

// MSGraphEmailAddress represents a Microsoft Graph email address
type MSGraphEmailAddress struct {
	Address string `json:"address"`
	Name    string `json:"name,omitempty"`
}

// OutlookEvent represents an Outlook calendar event
type OutlookEvent struct {
	ID           string            `json:"id,omitempty"`
	Subject      string            `json:"subject"`
	Body         ItemBody          `json:"body,omitempty"`
	Start        DateTimeTimeZone  `json:"start"`
	End          DateTimeTimeZone  `json:"end"`
	Location     *Location         `json:"location,omitempty"`
	Attendees    []MeetingAttendee `json:"attendees,omitempty"`
	Recurrence   *PatternedRecurrence `json:"recurrence,omitempty"`
	IsOnlineMeeting bool           `json:"isOnlineMeeting,omitempty"`
	OnlineMeeting   *OnlineMeetingInfo `json:"onlineMeeting,omitempty"`
	CalendarID   string            `json:"calendarId,omitempty"`
}

// ItemBody represents the body of an item
type ItemBody struct {
	ContentType string `json:"contentType"` // text, html
	Content     string `json:"content"`
}

// DateTimeTimeZone represents a date/time with timezone
type DateTimeTimeZone struct {
	DateTime string `json:"dateTime"`
	TimeZone string `json:"timeZone"`
}

// Location represents an event location
type Location struct {
	DisplayName string `json:"displayName"`
	Address     *PhysicalAddress `json:"address,omitempty"`
	Coordinates *GeoCoordinates  `json:"coordinates,omitempty"`
}

// PhysicalAddress represents a physical address
type PhysicalAddress struct {
	Street          string `json:"street"`
	City            string `json:"city"`
	State           string `json:"state"`
	CountryOrRegion string `json:"countryOrRegion"`
	PostalCode      string `json:"postalCode"`
}

// GeoCoordinates represents geographic coordinates
type GeoCoordinates struct {
	Latitude  float64 `json:"latitude"`
	Longitude float64 `json:"longitude"`
}

// PatternedRecurrence represents recurrence pattern
type PatternedRecurrence struct {
	Pattern RecurrencePattern `json:"pattern"`
	Range   RecurrenceRange   `json:"range"`
}

// RecurrencePattern represents the recurrence pattern
type RecurrencePattern struct {
	Type           string   `json:"type"` // daily, weekly, absoluteMonthly, relativeMonthly, absoluteYearly, relativeYearly
	Interval       int      `json:"interval"`
	DayOfMonth     int      `json:"dayOfMonth,omitempty"`
	Month          int      `json:"month,omitempty"`
	DaysOfWeek     []string `json:"daysOfWeek,omitempty"`
	FirstDayOfWeek string   `json:"firstDayOfWeek,omitempty"`
	Index          string   `json:"index,omitempty"` // first, second, third, fourth, last
}

// RecurrenceRange represents the recurrence range
type RecurrenceRange struct {
	Type                string `json:"type"` // endDate, noEnd, numbered
	StartDate           string `json:"startDate"`
	EndDate             string `json:"endDate,omitempty"`
	NumberOfOccurrences int    `json:"numberOfOccurrences,omitempty"`
}

// OnlineMeetingInfo represents online meeting information
type OnlineMeetingInfo struct {
	JoinURL string `json:"joinUrl,omitempty"`
}

// OutlookMessage represents an email to be sent via Outlook
type OutlookMessage struct {
	Message      MessagePayload `json:"message"`
	SaveToSentItems bool        `json:"saveToSentItems"`
}

// MessagePayload represents the message payload
type MessagePayload struct {
	Subject      string            `json:"subject"`
	Body         ItemBody          `json:"body"`
	ToRecipients []Recipient       `json:"toRecipients"`
	CCRecipients []Recipient       `json:"ccRecipients,omitempty"`
	BCCRecipients []Recipient      `json:"bccRecipients,omitempty"`
	Attachments  []FileAttachment  `json:"attachments,omitempty"`
}

// Recipient represents an email recipient
type Recipient struct {
	EmailAddress MSGraphEmailAddress `json:"emailAddress"`
}

// FileAttachment represents a file attachment
type FileAttachment struct {
	ODataType    string `json:"@odata.type"` // #microsoft.graph.fileAttachment
	Name         string `json:"name"`
	ContentType  string `json:"contentType"`
	ContentBytes string `json:"contentBytes"` // base64 encoded
}

// CalendarInfo represents calendar information
type CalendarInfo struct {
	ID       string `json:"id"`
	Name     string `json:"name"`
	Owner    *MicrosoftUserInfo `json:"owner,omitempty"`
	CanShare bool   `json:"canShare"`
}

// OneDriveFile represents a file in OneDrive
type OneDriveFile struct {
	ID          string    `json:"id"`
	Name        string    `json:"name"`
	Size        int64     `json:"size"`
	WebURL      string    `json:"webUrl"`
	DownloadURL string    `json:"@microsoft.graph.downloadUrl,omitempty"`
	CreatedAt   time.Time `json:"createdDateTime"`
	ModifiedAt  time.Time `json:"lastModifiedDateTime"`
}

// NewMicrosoftClient creates a new Microsoft client
func NewMicrosoftClient(config *MicrosoftConfig) *MicrosoftClient {
	if config.TenantID == "" {
		config.TenantID = "common"
	}

	scopes := config.Scopes
	if len(scopes) == 0 {
		scopes = []string{
			"https://graph.microsoft.com/User.Read",
			"https://graph.microsoft.com/Calendars.ReadWrite",
			"https://graph.microsoft.com/OnlineMeetings.ReadWrite",
			"https://graph.microsoft.com/Files.ReadWrite",
			"https://graph.microsoft.com/Mail.Send",
			"https://graph.microsoft.com/TeamMember.ReadWrite.All",
		}
	}

	oauthConfig := &oauth2.Config{
		ClientID:     config.ClientID,
		ClientSecret: config.ClientSecret,
		RedirectURL:  config.RedirectURL,
		Scopes:       scopes,
		Endpoint:     microsoft.AzureADEndpoint(config.TenantID),
	}

	return &MicrosoftClient{
		config:      config,
		oauthConfig: oauthConfig,
		httpClient:  &http.Client{Timeout: 30 * time.Second},
		rateLimiter: NewRateLimiter(100, time.Minute),
		baseURL:     "https://graph.microsoft.com/v1.0",
	}
}

// GetAuthURL returns the OAuth2 authorization URL
func (c *MicrosoftClient) GetAuthURL(state string) string {
	return c.oauthConfig.AuthCodeURL(state, oauth2.AccessTypeOffline)
}

// ExchangeCode exchanges an authorization code for an access token
func (c *MicrosoftClient) ExchangeCode(ctx context.Context, code string) (*oauth2.Token, error) {
	if err := c.rateLimiter.Wait(ctx); err != nil {
		return nil, fmt.Errorf("rate limit exceeded: %w", err)
	}

	token, err := c.oauthConfig.Exchange(ctx, code)
	if err != nil {
		return nil, fmt.Errorf("failed to exchange code: %w", err)
	}

	return token, nil
}

// RefreshToken refreshes an access token
func (c *MicrosoftClient) RefreshToken(ctx context.Context, token *oauth2.Token) (*oauth2.Token, error) {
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

// GetUserInfo retrieves user information
func (c *MicrosoftClient) GetUserInfo(ctx context.Context, token *oauth2.Token) (*MicrosoftUserInfo, error) {
	if err := c.rateLimiter.Wait(ctx); err != nil {
		return nil, fmt.Errorf("rate limit exceeded: %w", err)
	}

	client := c.oauthConfig.Client(ctx, token)
	resp, err := client.Get(c.baseURL + "/me")
	if err != nil {
		return nil, fmt.Errorf("failed to get user info: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("failed to get user info: status %d", resp.StatusCode)
	}

	var userInfo MicrosoftUserInfo
	if err := json.NewDecoder(resp.Body).Decode(&userInfo); err != nil {
		return nil, fmt.Errorf("failed to decode user info: %w", err)
	}

	return &userInfo, nil
}

// CreateTeamsMeeting creates a new Teams meeting
func (c *MicrosoftClient) CreateTeamsMeeting(ctx context.Context, meeting *TeamsMeeting) (string, error) {
	if err := c.rateLimiter.Wait(ctx); err != nil {
		return "", fmt.Errorf("rate limit exceeded: %w", err)
	}

	// Convert to Outlook event format for creation
	event := &OutlookEvent{
		Subject:         meeting.Subject,
		Body:            ItemBody{ContentType: "html", Content: meeting.Body},
		Start:           DateTimeTimeZone{DateTime: meeting.StartTime.Format(time.RFC3339), TimeZone: meeting.TimeZone},
		End:             DateTimeTimeZone{DateTime: meeting.EndTime.Format(time.RFC3339), TimeZone: meeting.TimeZone},
		Attendees:       meeting.Attendees,
		IsOnlineMeeting: true,
	}

	// Get authenticated client
	token, ok := ctx.Value("oauth_token").(*oauth2.Token)
	if !ok {
		return "", fmt.Errorf("oauth token not found in context")
	}

	client := c.oauthConfig.Client(ctx, token)

	body, err := json.Marshal(event)
	if err != nil {
		return "", fmt.Errorf("failed to marshal event: %w", err)
	}

	resp, err := client.Post(c.baseURL+"/me/events", "application/json", bytes.NewBuffer(body))
	if err != nil {
		return "", fmt.Errorf("failed to create meeting: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusCreated {
		return "", fmt.Errorf("failed to create meeting: status %d", resp.StatusCode)
	}

	var createdEvent OutlookEvent
	if err := json.NewDecoder(resp.Body).Decode(&createdEvent); err != nil {
		return "", fmt.Errorf("failed to decode response: %w", err)
	}

	return createdEvent.ID, nil
}

// GetTeamsMeeting retrieves a Teams meeting by ID
func (c *MicrosoftClient) GetTeamsMeeting(ctx context.Context, meetingID string) (*TeamsMeeting, error) {
	if err := c.rateLimiter.Wait(ctx); err != nil {
		return nil, fmt.Errorf("rate limit exceeded: %w", err)
	}

	token, ok := ctx.Value("oauth_token").(*oauth2.Token)
	if !ok {
		return nil, fmt.Errorf("oauth token not found in context")
	}

	client := c.oauthConfig.Client(ctx, token)
	resp, err := client.Get(c.baseURL + "/me/events/" + meetingID)
	if err != nil {
		return nil, fmt.Errorf("failed to get meeting: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("failed to get meeting: status %d", resp.StatusCode)
	}

	var event OutlookEvent
	if err := json.NewDecoder(resp.Body).Decode(&event); err != nil {
		return nil, fmt.Errorf("failed to decode response: %w", err)
	}

	meeting := &TeamsMeeting{
		ID:              event.ID,
		Subject:         event.Subject,
		Body:            event.Body.Content,
		TimeZone:        event.Start.TimeZone,
		IsOnlineMeeting: event.IsOnlineMeeting,
	}

	if event.OnlineMeeting != nil {
		meeting.JoinURL = event.OnlineMeeting.JoinURL
	}

	startTime, _ := time.Parse(time.RFC3339, event.Start.DateTime)
	endTime, _ := time.Parse(time.RFC3339, event.End.DateTime)
	meeting.StartTime = startTime
	meeting.EndTime = endTime

	return meeting, nil
}

// UploadOneDriveFile uploads a file to OneDrive
func (c *MicrosoftClient) UploadOneDriveFile(ctx context.Context, fileData []byte, filename string, folderPath string) (string, error) {
	if err := c.rateLimiter.Wait(ctx); err != nil {
		return "", fmt.Errorf("rate limit exceeded: %w", err)
	}

	token, ok := ctx.Value("oauth_token").(*oauth2.Token)
	if !ok {
		return "", fmt.Errorf("oauth token not found in context")
	}

	client := c.oauthConfig.Client(ctx, token)

	path := "/me/drive/root:/" + filename + ":/content"
	if folderPath != "" {
		path = "/me/drive/root:/" + folderPath + "/" + filename + ":/content"
	}

	req, err := http.NewRequest("PUT", c.baseURL+path, bytes.NewBuffer(fileData))
	if err != nil {
		return "", fmt.Errorf("failed to create request: %w", err)
	}

	req.Header.Set("Content-Type", "application/octet-stream")

	resp, err := client.Do(req)
	if err != nil {
		return "", fmt.Errorf("failed to upload file: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusCreated && resp.StatusCode != http.StatusOK {
		return "", fmt.Errorf("failed to upload file: status %d", resp.StatusCode)
	}

	var file OneDriveFile
	if err := json.NewDecoder(resp.Body).Decode(&file); err != nil {
		return "", fmt.Errorf("failed to decode response: %w", err)
	}

	return file.ID, nil
}

// GetOneDriveFile retrieves a file from OneDrive
func (c *MicrosoftClient) GetOneDriveFile(ctx context.Context, fileID string) ([]byte, error) {
	if err := c.rateLimiter.Wait(ctx); err != nil {
		return nil, fmt.Errorf("rate limit exceeded: %w", err)
	}

	token, ok := ctx.Value("oauth_token").(*oauth2.Token)
	if !ok {
		return nil, fmt.Errorf("oauth token not found in context")
	}

	client := c.oauthConfig.Client(ctx, token)

	// First, get the download URL
	resp, err := client.Get(c.baseURL + "/me/drive/items/" + fileID)
	if err != nil {
		return nil, fmt.Errorf("failed to get file metadata: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("failed to get file metadata: status %d", resp.StatusCode)
	}

	var file OneDriveFile
	if err := json.NewDecoder(resp.Body).Decode(&file); err != nil {
		return nil, fmt.Errorf("failed to decode response: %w", err)
	}

	// Download the file content
	resp, err = client.Get(file.DownloadURL)
	if err != nil {
		return nil, fmt.Errorf("failed to download file: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("failed to download file: status %d", resp.StatusCode)
	}

	buf := new(bytes.Buffer)
	_, err = buf.ReadFrom(resp.Body)
	if err != nil {
		return nil, fmt.Errorf("failed to read file content: %w", err)
	}

	return buf.Bytes(), nil
}

// CreateCalendarEvent creates a calendar event
func (c *MicrosoftClient) CreateCalendarEvent(ctx context.Context, event *OutlookEvent) (string, error) {
	if err := c.rateLimiter.Wait(ctx); err != nil {
		return "", fmt.Errorf("rate limit exceeded: %w", err)
	}

	token, ok := ctx.Value("oauth_token").(*oauth2.Token)
	if !ok {
		return "", fmt.Errorf("oauth token not found in context")
	}

	client := c.oauthConfig.Client(ctx, token)

	calendarPath := "/me/events"
	if event.CalendarID != "" {
		calendarPath = "/me/calendars/" + event.CalendarID + "/events"
	}

	body, err := json.Marshal(event)
	if err != nil {
		return "", fmt.Errorf("failed to marshal event: %w", err)
	}

	resp, err := client.Post(c.baseURL+calendarPath, "application/json", bytes.NewBuffer(body))
	if err != nil {
		return "", fmt.Errorf("failed to create event: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusCreated {
		return "", fmt.Errorf("failed to create event: status %d", resp.StatusCode)
	}

	var createdEvent OutlookEvent
	if err := json.NewDecoder(resp.Body).Decode(&createdEvent); err != nil {
		return "", fmt.Errorf("failed to decode response: %w", err)
	}

	return createdEvent.ID, nil
}

// DeleteCalendarEvent deletes a calendar event
func (c *MicrosoftClient) DeleteCalendarEvent(ctx context.Context, eventID string) error {
	if err := c.rateLimiter.Wait(ctx); err != nil {
		return fmt.Errorf("rate limit exceeded: %w", err)
	}

	token, ok := ctx.Value("oauth_token").(*oauth2.Token)
	if !ok {
		return fmt.Errorf("oauth token not found in context")
	}

	client := c.oauthConfig.Client(ctx, token)

	req, err := http.NewRequest("DELETE", c.baseURL+"/me/events/"+eventID, nil)
	if err != nil {
		return fmt.Errorf("failed to create request: %w", err)
	}

	resp, err := client.Do(req)
	if err != nil {
		return fmt.Errorf("failed to delete event: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusNoContent {
		return fmt.Errorf("failed to delete event: status %d", resp.StatusCode)
	}

	return nil
}

// SendOutlookEmail sends an email via Outlook
func (c *MicrosoftClient) SendOutlookEmail(ctx context.Context, message *OutlookMessage) error {
	if err := c.rateLimiter.Wait(ctx); err != nil {
		return fmt.Errorf("rate limit exceeded: %w", err)
	}

	token, ok := ctx.Value("oauth_token").(*oauth2.Token)
	if !ok {
		return fmt.Errorf("oauth token not found in context")
	}

	client := c.oauthConfig.Client(ctx, token)

	body, err := json.Marshal(message)
	if err != nil {
		return fmt.Errorf("failed to marshal message: %w", err)
	}

	resp, err := client.Post(c.baseURL+"/me/sendMail", "application/json", bytes.NewBuffer(body))
	if err != nil {
		return fmt.Errorf("failed to send email: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusAccepted {
		return fmt.Errorf("failed to send email: status %d", resp.StatusCode)
	}

	return nil
}

// ListUsers lists users in the organization
func (c *MicrosoftClient) ListUsers(ctx context.Context) ([]MicrosoftUserInfo, error) {
	if err := c.rateLimiter.Wait(ctx); err != nil {
		return nil, fmt.Errorf("rate limit exceeded: %w", err)
	}

	token, ok := ctx.Value("oauth_token").(*oauth2.Token)
	if !ok {
		return nil, fmt.Errorf("oauth token not found in context")
	}

	client := c.oauthConfig.Client(ctx, token)
	resp, err := client.Get(c.baseURL + "/users?$select=id,displayName,mail,userPrincipalName,jobTitle,department")
	if err != nil {
		return nil, fmt.Errorf("failed to list users: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("failed to list users: status %d", resp.StatusCode)
	}

	var result struct {
		Value []MicrosoftUserInfo `json:"value"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return nil, fmt.Errorf("failed to decode response: %w", err)
	}

	return result.Value, nil
}

// GetUserCalendars retrieves user's calendars
func (c *MicrosoftClient) GetUserCalendars(ctx context.Context) ([]CalendarInfo, error) {
	if err := c.rateLimiter.Wait(ctx); err != nil {
		return nil, fmt.Errorf("rate limit exceeded: %w", err)
	}

	token, ok := ctx.Value("oauth_token").(*oauth2.Token)
	if !ok {
		return nil, fmt.Errorf("oauth token not found in context")
	}

	client := c.oauthConfig.Client(ctx, token)
	resp, err := client.Get(c.baseURL + "/me/calendars")
	if err != nil {
		return nil, fmt.Errorf("failed to get calendars: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("failed to get calendars: status %d", resp.StatusCode)
	}

	var result struct {
		Value []CalendarInfo `json:"value"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return nil, fmt.Errorf("failed to decode response: %w", err)
	}

	return result.Value, nil
}

// HandleOAuthCallback handles the OAuth callback from Microsoft
func (c *MicrosoftClient) HandleOAuthCallback(ctx context.Context, code string) (*MicrosoftUserInfo, *oauth2.Token, error) {
	token, err := c.ExchangeCode(ctx, code)
	if err != nil {
		return nil, nil, fmt.Errorf("failed to exchange code: %w", err)
	}

	// Add token to context
	ctx = context.WithValue(ctx, "oauth_token", token)

	userInfo, err := c.GetUserInfo(ctx, token)
	if err != nil {
		return nil, nil, fmt.Errorf("failed to get user info: %w", err)
	}

	return userInfo, token, nil
}

// MicrosoftWebhookHandler handles webhook events from Microsoft
type MicrosoftWebhookHandler struct {
	client         MicrosoftClientInterface
	validationToken string
	handlers       map[string]WebhookEventHandler
}

// WebhookEventHandler is a function that handles webhook events
type WebhookEventHandler func(ctx context.Context, notification ChangeNotification) error

// ChangeNotification represents a Microsoft Graph change notification
type ChangeNotification struct {
	ChangeType         string    `json:"changeType"`
	ClientState        string    `json:"clientState"`
	Resource           string    `json:"resource"`
	ResourceData       ResourceData `json:"resourceData"`
	SubscriptionExpirationDateTime time.Time `json:"subscriptionExpirationDateTime"`
	SubscriptionID     string    `json:"subscriptionId"`
	TenantID           string    `json:"tenantId"`
}

// ResourceData represents the resource data in a change notification
type ResourceData struct {
	ID   string `json:"id"`
	Type string `json:"@odata.type"`
	ETag string `json:"@odata.etag"`
}

// ChangeNotificationCollection represents a collection of change notifications
type ChangeNotificationCollection struct {
	Value            []ChangeNotification `json:"value"`
	ValidationTokens []string             `json:"validationTokens,omitempty"`
}

// NewMicrosoftWebhookHandler creates a new Microsoft webhook handler
func NewMicrosoftWebhookHandler(client MicrosoftClientInterface, validationToken string) *MicrosoftWebhookHandler {
	return &MicrosoftWebhookHandler{
		client:          client,
		validationToken: validationToken,
		handlers:        make(map[string]WebhookEventHandler),
	}
}

// RegisterHandler registers a handler for a specific resource type
func (h *MicrosoftWebhookHandler) RegisterHandler(resourceType string, handler WebhookEventHandler) {
	h.handlers[resourceType] = handler
}

// HandleNotification processes incoming webhook notifications
func (h *MicrosoftWebhookHandler) HandleNotification(ctx context.Context, notifications ChangeNotificationCollection) error {
	for _, notification := range notifications.Value {
		// Verify client state
		if notification.ClientState != h.validationToken {
			return fmt.Errorf("invalid client state")
		}

		// Get handler for resource type
		resourceType := notification.ResourceData.Type
		handler, ok := h.handlers[resourceType]
		if !ok {
			// No handler registered, skip
			continue
		}

		// Call handler
		if err := handler(ctx, notification); err != nil {
			return fmt.Errorf("handler error for %s: %w", resourceType, err)
		}
	}

	return nil
}

// ValidateSubscription validates a webhook subscription
func (h *MicrosoftWebhookHandler) ValidateSubscription(ctx context.Context, validationToken string) (string, error) {
	if validationToken == "" {
		return "", fmt.Errorf("validation token is required")
	}

	// Return the validation token to confirm the subscription
	return validationToken, nil
}

// SubscriptionRequest represents a subscription request
type SubscriptionRequest struct {
	ChangeType          string `json:"changeType"`
	NotificationURL     string `json:"notificationUrl"`
	Resource            string `json:"resource"`
	ExpirationDateTime  string `json:"expirationDateTime"`
	ClientState         string `json:"clientState"`
}

// CreateSubscription creates a new webhook subscription
func (c *MicrosoftClient) CreateSubscription(ctx context.Context, req *SubscriptionRequest) (string, error) {
	if err := c.rateLimiter.Wait(ctx); err != nil {
		return "", fmt.Errorf("rate limit exceeded: %w", err)
	}

	token, ok := ctx.Value("oauth_token").(*oauth2.Token)
	if !ok {
		return "", fmt.Errorf("oauth token not found in context")
	}

	client := c.oauthConfig.Client(ctx, token)

	body, err := json.Marshal(req)
	if err != nil {
		return "", fmt.Errorf("failed to marshal request: %w", err)
	}

	resp, err := client.Post(c.baseURL+"/subscriptions", "application/json", bytes.NewBuffer(body))
	if err != nil {
		return "", fmt.Errorf("failed to create subscription: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusCreated {
		return "", fmt.Errorf("failed to create subscription: status %d", resp.StatusCode)
	}

	var result struct {
		ID string `json:"id"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return "", fmt.Errorf("failed to decode response: %w", err)
	}

	return result.ID, nil
}

// Ensure MicrosoftClient implements MicrosoftClientInterface
var _ MicrosoftClientInterface = (*MicrosoftClient)(nil)
