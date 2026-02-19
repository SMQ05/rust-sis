package integrations

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"

	"github.com/google/uuid"
)

// SMSProvider represents supported SMS providers
type SMSProvider string

const (
	ProviderTwilio      SMSProvider = "twilio"
	ProviderMessageBird SMSProvider = "messagebird"
	ProviderNexmo       SMSProvider = "nexmo"
	ProviderLocal       SMSProvider = "local"
)

// SMSClientInterface defines the interface for SMS operations
type SMSClientInterface interface {
	SendSMS(ctx context.Context, message *SMSMessage) (*SMSResult, error)
	SendBulkSMS(ctx context.Context, messages []SMSMessage) ([]SMSResult, error)
	GetMessageStatus(ctx context.Context, messageID string) (*SMSStatus, error)
	ValidatePhoneNumber(ctx context.Context, phoneNumber string) (*PhoneValidationResult, error)
	GetDeliveryReports(ctx context.Context, startTime, endTime time.Time) ([]SMSDeliveryReport, error)
}

// TwilioConfig holds Twilio configuration
type TwilioConfig struct {
	AccountSID        string
	AuthToken         string
	FromNumber        string
	MessagingServiceSID string
	WebhookURL        string
	StatusCallbackURL string
}

// TwilioClient handles Twilio API operations
type TwilioClient struct {
	config      *TwilioConfig
	httpClient  *http.Client
	rateLimiter *RateLimiter
	baseURL     string
}

// LocalSMSConfig holds local SMS provider configuration
type LocalSMSConfig struct {
	APIURL       string
	APIKey       string
	APISecret    string
	SenderID     string
	DLRCallbackURL string
}

// LocalSMSClient handles local SMS provider operations
type LocalSMSClient struct {
	config      *LocalSMSConfig
	httpClient  *http.Client
	rateLimiter *RateLimiter
}

// SMSMessage represents an SMS message
type SMSMessage struct {
	ID               string            `json:"id,omitempty"`
	To               string            `json:"to"`
	From             string            `json:"from,omitempty"`
	Body             string            `json:"body"`
	MediaURLs        []string          `json:"media_urls,omitempty"` // For MMS
	StatusCallback   string            `json:"status_callback,omitempty"`
	TemplateID       string            `json:"template_id,omitempty"`
	TemplateData     map[string]string `json:"template_data,omitempty"`
	ScheduleTime     *time.Time        `json:"schedule_time,omitempty"`
	ValidityPeriod   int               `json:"validity_period,omitempty"` // seconds
	Priority         int               `json:"priority,omitempty"`        // 0-3, higher is more urgent
	TrackClicks      bool              `json:"track_clicks,omitempty"`
	ShortenLinks     bool              `json:"shorten_links,omitempty"`
	Tags             []string          `json:"tags,omitempty"`
}

// SMSResult represents the result of sending an SMS
type SMSResult struct {
	MessageID      string    `json:"message_id"`
	Status         string    `json:"status"` // queued, sent, delivered, failed, etc.
	Provider       string    `json:"provider"`
	To             string    `json:"to"`
	From           string    `json:"from"`
	Segments       int       `json:"segments"` // Number of message segments
	Price          float64   `json:"price,omitempty"`
	PriceUnit      string    `json:"price_unit,omitempty"`
	SubmittedAt    time.Time `json:"submitted_at"`
	ErrorCode      string    `json:"error_code,omitempty"`
	ErrorMessage   string    `json:"error_message,omitempty"`
}

// SMSStatus represents SMS delivery status
type SMSStatus struct {
	MessageID      string    `json:"message_id"`
	Status         string    `json:"status"`
	To             string    `json:"to"`
	From           string    `json:"from"`
	Body           string    `json:"body,omitempty"`
	NumSegments    int       `json:"num_segments"`
	NumMedia       int       `json:"num_media"`
	Direction      string    `json:"direction"`
	Price          float64   `json:"price,omitempty"`
	PriceUnit      string    `json:"price_unit,omitempty"`
	ErrorCode      string    `json:"error_code,omitempty"`
	ErrorMessage   string    `json:"error_message,omitempty"`
	DateCreated    time.Time `json:"date_created"`
	DateSent       *time.Time `json:"date_sent,omitempty"`
	DateUpdated    time.Time `json:"date_updated"`
	DateDelivered  *time.Time `json:"date_delivered,omitempty"`
}

// PhoneValidationResult represents phone number validation result
type PhoneValidationResult struct {
	PhoneNumber     string `json:"phone_number"`
	Valid           bool   `json:"valid"`
	Formatted       string `json:"formatted,omitempty"`
	CountryCode     string `json:"country_code,omitempty"`
	CountryName     string `json:"country_name,omitempty"`
	Carrier         string `json:"carrier,omitempty"`
	PhoneType       string `json:"phone_type,omitempty"` // mobile, landline, voip
	NationalFormat  string `json:"national_format,omitempty"`
	InternationalFormat string `json:"international_format,omitempty"`
}

// SMSDeliveryReport represents a delivery report
type SMSDeliveryReport struct {
	MessageID      string    `json:"message_id"`
	Status         string    `json:"status"`
	To             string    `json:"to"`
	DeliveredAt    time.Time `json:"delivered_at,omitempty"`
	ErrorCode      string    `json:"error_code,omitempty"`
	ErrorMessage   string    `json:"error_message,omitempty"`
}

// SMSTemplate represents an SMS template
type SMSTemplate struct {
	ID          string    `json:"id"`
	Name        string    `json:"name"`
	Body        string    `json:"body"`
	Variables   []string  `json:"variables,omitempty"`
	Active      bool      `json:"active"`
	Category    string    `json:"category,omitempty"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
}

// NewTwilioClient creates a new Twilio client
func NewTwilioClient(config *TwilioConfig) *TwilioClient {
	return &TwilioClient{
		config:      config,
		httpClient:  &http.Client{Timeout: 30 * time.Second},
		rateLimiter: NewRateLimiter(100, time.Second), // Twilio has high rate limits
		baseURL:     "https://api.twilio.com/2010-04-01",
	}
}

// SendSMS sends a single SMS via Twilio
func (c *TwilioClient) SendSMS(ctx context.Context, message *SMSMessage) (*SMSResult, error) {
	if err := c.rateLimiter.Wait(ctx); err != nil {
		return nil, fmt.Errorf("rate limit exceeded: %w", err)
	}

	// Generate message ID if not provided
	if message.ID == "" {
		message.ID = uuid.New().String()
	}

	// Build request data
	data := url.Values{}
	data.Set("To", message.To)
	data.Set("Body", message.Body)

	// Use Messaging Service SID if available, otherwise use From number
	if c.config.MessagingServiceSID != "" {
		data.Set("MessagingServiceSid", c.config.MessagingServiceSID)
	} else if message.From != "" {
		data.Set("From", message.From)
	} else {
		data.Set("From", c.config.FromNumber)
	}

	// Add status callback if configured
	if c.config.StatusCallbackURL != "" {
		data.Set("StatusCallback", c.config.StatusCallbackURL)
	}

	// Add media URLs for MMS
	for i, mediaURL := range message.MediaURLs {
		data.Set(fmt.Sprintf("MediaUrl%d", i), mediaURL)
	}

	req, err := http.NewRequestWithContext(ctx, "POST",
		fmt.Sprintf("%s/Accounts/%s/Messages.json", c.baseURL, c.config.AccountSID),
		bytes.NewBufferString(data.Encode()))
	if err != nil {
		return nil, fmt.Errorf("failed to create request: %w", err)
	}

	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	req.SetBasicAuth(c.config.AccountSID, c.config.AuthToken)

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return nil, fmt.Errorf("failed to send SMS: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusCreated && resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("failed to send SMS: status %d", resp.StatusCode)
	}

	var result struct {
		SID         string  `json:"sid"`
		Status      string  `json:"status"`
		To          string  `json:"to"`
		From        string  `json:"from"`
		NumSegments string  `json:"num_segments"`
		Price       string  `json:"price"`
		PriceUnit   string  `json:"price_unit"`
		ErrorCode   string  `json:"error_code"`
		ErrorMessage string `json:"error_message"`
		DateCreated string  `json:"date_created"`
	}

	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return nil, fmt.Errorf("failed to decode response: %w", err)
	}

	segments, _ := strconv.Atoi(result.NumSegments)
	price, _ := strconv.ParseFloat(result.Price, 64)

	return &SMSResult{
		MessageID:   result.SID,
		Status:      result.Status,
		Provider:    string(ProviderTwilio),
		To:          result.To,
		From:        result.From,
		Segments:    segments,
		Price:       price,
		PriceUnit:   result.PriceUnit,
		SubmittedAt: time.Now(),
		ErrorCode:   result.ErrorCode,
		ErrorMessage: result.ErrorMessage,
	}, nil
}

// SendBulkSMS sends multiple SMS messages
func (c *TwilioClient) SendBulkSMS(ctx context.Context, messages []SMSMessage) ([]SMSResult, error) {
	results := make([]SMSResult, len(messages))

	for i, message := range messages {
		result, err := c.SendSMS(ctx, &message)
		if err != nil {
			results[i] = SMSResult{
				Status:       "failed",
				Provider:     string(ProviderTwilio),
				To:           message.To,
				SubmittedAt:  time.Now(),
				ErrorMessage: err.Error(),
			}
		} else {
			results[i] = *result
		}
	}

	return results, nil
}

// GetMessageStatus retrieves the status of a message
func (c *TwilioClient) GetMessageStatus(ctx context.Context, messageID string) (*SMSStatus, error) {
	if err := c.rateLimiter.Wait(ctx); err != nil {
		return nil, fmt.Errorf("rate limit exceeded: %w", err)
	}

	req, err := http.NewRequestWithContext(ctx, "GET",
		fmt.Sprintf("%s/Accounts/%s/Messages/%s.json", c.baseURL, c.config.AccountSID, messageID),
		nil)
	if err != nil {
		return nil, fmt.Errorf("failed to create request: %w", err)
	}

	req.SetBasicAuth(c.config.AccountSID, c.config.AuthToken)

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return nil, fmt.Errorf("failed to get message status: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("failed to get message status: status %d", resp.StatusCode)
	}

	var result struct {
		SID         string `json:"sid"`
		Status      string `json:"status"`
		To          string `json:"to"`
		From        string `json:"from"`
		Body        string `json:"body"`
		NumSegments string `json:"num_segments"`
		NumMedia    string `json:"num_media"`
		Direction   string `json:"direction"`
		Price       string `json:"price"`
		PriceUnit   string `json:"price_unit"`
		ErrorCode   string `json:"error_code"`
		ErrorMessage string `json:"error_message"`
		DateCreated string `json:"date_created"`
		DateSent    string `json:"date_sent"`
		DateUpdated string `json:"date_updated"`
	}

	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return nil, fmt.Errorf("failed to decode response: %w", err)
	}

	segments, _ := strconv.Atoi(result.NumSegments)
	media, _ := strconv.Atoi(result.NumMedia)
	price, _ := strconv.ParseFloat(result.Price, 64)

	dateCreated, _ := time.Parse(time.RFC3339, result.DateCreated)
	dateUpdated, _ := time.Parse(time.RFC3339, result.DateUpdated)
	
	var dateSent *time.Time
	if result.DateSent != "" {
		ds, _ := time.Parse(time.RFC3339, result.DateSent)
		dateSent = &ds
	}

	return &SMSStatus{
		MessageID:   result.SID,
		Status:      result.Status,
		To:          result.To,
		From:        result.From,
		Body:        result.Body,
		NumSegments: segments,
		NumMedia:    media,
		Direction:   result.Direction,
		Price:       price,
		PriceUnit:   result.PriceUnit,
		ErrorCode:   result.ErrorCode,
		ErrorMessage: result.ErrorMessage,
		DateCreated: dateCreated,
		DateSent:    dateSent,
		DateUpdated: dateUpdated,
	}, nil
}

// ValidatePhoneNumber validates a phone number
func (c *TwilioClient) ValidatePhoneNumber(ctx context.Context, phoneNumber string) (*PhoneValidationResult, error) {
	if err := c.rateLimiter.Wait(ctx); err != nil {
		return nil, fmt.Errorf("rate limit exceeded: %w", err)
	}

	// Use Twilio Lookup API
	lookupURL := fmt.Sprintf("https://lookups.twilio.com/v1/PhoneNumbers/%s?Type=carrier", 
		url.QueryEscape(phoneNumber))

	req, err := http.NewRequestWithContext(ctx, "GET", lookupURL, nil)
	if err != nil {
		return nil, fmt.Errorf("failed to create request: %w", err)
	}

	req.SetBasicAuth(c.config.AccountSID, c.config.AuthToken)

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return nil, fmt.Errorf("failed to validate phone: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return &PhoneValidationResult{
			PhoneNumber: phoneNumber,
			Valid:       false,
		}, nil
	}

	var result struct {
		PhoneNumber    string `json:"phone_number"`
		NationalFormat string `json:"national_format"`
		CountryCode    string `json:"country_code"`
		Carrier        struct {
			Name            string `json:"name"`
			Type            string `json:"type"`
			MobileCountryCode string `json:"mobile_country_code"`
			MobileNetworkCode string `json:"mobile_network_code"`
		} `json:"carrier"`
	}

	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return nil, fmt.Errorf("failed to decode response: %w", err)
	}

	return &PhoneValidationResult{
		PhoneNumber:     result.PhoneNumber,
		Valid:           true,
		Formatted:       result.NationalFormat,
		CountryCode:     result.CountryCode,
		Carrier:         result.Carrier.Name,
		PhoneType:       result.Carrier.Type,
		NationalFormat:  result.NationalFormat,
	}, nil
}

// GetDeliveryReports retrieves delivery reports
func (c *TwilioClient) GetDeliveryReports(ctx context.Context, startTime, endTime time.Time) ([]SMSDeliveryReport, error) {
	// Twilio uses webhooks for delivery reports, this would query a database
	return []SMSDeliveryReport{}, nil
}

// NewLocalSMSClient creates a new local SMS client
func NewLocalSMSClient(config *LocalSMSConfig) *LocalSMSClient {
	return &LocalSMSClient{
		config:      config,
		httpClient:  &http.Client{Timeout: 30 * time.Second},
		rateLimiter: NewRateLimiter(50, time.Minute), // Adjust based on local provider limits
	}
}

// SendSMS sends an SMS via local provider
func (c *LocalSMSClient) SendSMS(ctx context.Context, message *SMSMessage) (*SMSResult, error) {
	if err := c.rateLimiter.Wait(ctx); err != nil {
		return nil, fmt.Errorf("rate limit exceeded: %w", err)
	}

	data := url.Values{}
	data.Set("to", message.To)
	data.Set("message", message.Body)
	data.Set("api_key", c.config.APIKey)

	if message.From != "" {
		data.Set("from", message.From)
	} else if c.config.SenderID != "" {
		data.Set("from", c.config.SenderID)
	}

	if c.config.DLRCallbackURL != "" {
		data.Set("dlr_url", c.config.DLRCallbackURL)
	}

	req, err := http.NewRequestWithContext(ctx, "POST", c.config.APIURL,
		bytes.NewBufferString(data.Encode()))
	if err != nil {
		return nil, fmt.Errorf("failed to create request: %w", err)
	}

	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return nil, fmt.Errorf("failed to send SMS: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK && resp.StatusCode != http.StatusCreated {
		return nil, fmt.Errorf("failed to send SMS: status %d", resp.StatusCode)
	}

	// Parse response (format depends on local provider)
	var result struct {
		MessageID string `json:"message_id"`
		Status    string `json:"status"`
	}

	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		// If JSON decode fails, generate a local ID
		result.MessageID = uuid.New().String()
		result.Status = "sent"
	}

	return &SMSResult{
		MessageID:   result.MessageID,
		Status:      result.Status,
		Provider:    string(ProviderLocal),
		To:          message.To,
		From:        message.From,
		SubmittedAt: time.Now(),
	}, nil
}

// SendBulkSMS sends bulk SMS via local provider
func (c *LocalSMSClient) SendBulkSMS(ctx context.Context, messages []SMSMessage) ([]SMSResult, error) {
	results := make([]SMSResult, len(messages))
	for i, message := range messages {
		result, err := c.SendSMS(ctx, &message)
		if err != nil {
			results[i] = SMSResult{
				Status:       "failed",
				Provider:     string(ProviderLocal),
				To:           message.To,
				SubmittedAt:  time.Now(),
				ErrorMessage: err.Error(),
			}
		} else {
			results[i] = *result
		}
	}
	return results, nil
}

// GetMessageStatus gets message status from local provider
func (c *LocalSMSClient) GetMessageStatus(ctx context.Context, messageID string) (*SMSStatus, error) {
	// Implementation depends on local provider API
	return &SMSStatus{
		MessageID: messageID,
		Status:    "unknown",
	}, nil
}

// ValidatePhoneNumber validates a phone number
func (c *LocalSMSClient) ValidatePhoneNumber(ctx context.Context, phoneNumber string) (*PhoneValidationResult, error) {
	// Basic validation
	cleaned := cleanPhoneNumber(phoneNumber)
	valid := len(cleaned) >= 10 && len(cleaned) <= 15

	return &PhoneValidationResult{
		PhoneNumber: phoneNumber,
		Valid:       valid,
		Formatted:   cleaned,
	}, nil
}

// GetDeliveryReports gets delivery reports from local provider
func (c *LocalSMSClient) GetDeliveryReports(ctx context.Context, startTime, endTime time.Time) ([]SMSDeliveryReport, error) {
	return []SMSDeliveryReport{}, nil
}

// Ensure clients implement SMSClientInterface
var _ SMSClientInterface = (*TwilioClient)(nil)
var _ SMSClientInterface = (*LocalSMSClient)(nil)

// TemplateManager manages SMS templates
type SMSTemplateManager struct {
	templates map[string]*SMSTemplate
}

// NewSMSTemplateManager creates a new SMS template manager
func NewSMSTemplateManager() *SMSTemplateManager {
	return &SMSTemplateManager{
		templates: make(map[string]*SMSTemplate),
	}
}

// RegisterTemplate registers a template
func (m *SMSTemplateManager) RegisterTemplate(template *SMSTemplate) {
	if template.ID == "" {
		template.ID = uuid.New().String()
	}
	template.CreatedAt = time.Now()
	template.UpdatedAt = time.Now()
	m.templates[template.ID] = template
}

// GetTemplate retrieves a template
func (m *SMSTemplateManager) GetTemplate(id string) (*SMSTemplate, error) {
	template, ok := m.templates[id]
	if !ok {
		return nil, fmt.Errorf("template not found: %s", id)
	}
	return template, nil
}

// RenderTemplate renders a template with data
func (m *SMSTemplateManager) RenderTemplate(templateID string, data map[string]string) (string, error) {
	template, err := m.GetTemplate(templateID)
	if err != nil {
		return "", err
	}

	body := template.Body
	for key, value := range data {
		placeholder := fmt.Sprintf("{{%s}}", key)
		body = strings.ReplaceAll(body, placeholder, value)
	}

	return body, nil
}

// SMSWebhookHandler handles SMS webhook events
type SMSWebhookHandler struct {
	providers map[SMSProvider]SMSClientInterface
	handlers  map[string]SMSEventHandler
}

// SMSEventHandler handles SMS events
type SMSEventHandler func(event *SMSWebhookEvent) error

// SMSWebhookEvent represents an SMS webhook event
type SMSWebhookEvent struct {
	Provider      string            `json:"provider"`
	EventType     string            `json:"event_type"`
	MessageID     string            `json:"message_id"`
	To            string            `json:"to"`
	From          string            `json:"from"`
	Body          string            `json:"body,omitempty"`
	Status        string            `json:"status"`
	ErrorCode     string            `json:"error_code,omitempty"`
	ErrorMessage  string            `json:"error_message,omitempty"`
	Timestamp     time.Time         `json:"timestamp"`
	Price         float64           `json:"price,omitempty"`
	Metadata      map[string]string `json:"metadata,omitempty"`
}

// NewSMSWebhookHandler creates a new SMS webhook handler
func NewSMSWebhookHandler() *SMSWebhookHandler {
	return &SMSWebhookHandler{
		providers: make(map[SMSProvider]SMSClientInterface),
		handlers:  make(map[string]SMSEventHandler),
	}
}

// RegisterHandler registers an event handler
func (h *SMSWebhookHandler) RegisterHandler(eventType string, handler SMSEventHandler) {
	h.handlers[eventType] = handler
}

// HandleEvent processes an SMS webhook event
func (h *SMSWebhookHandler) HandleEvent(event *SMSWebhookEvent) error {
	handler, ok := h.handlers[event.EventType]
	if !ok {
		return nil // No handler registered
	}
	return handler(event)
}

// Common SMS event types
const (
	SMSEventQueued      = "queued"
	SMSEventSent        = "sent"
	SMSEventDelivered   = "delivered"
	SMSEventUndelivered = "undelivered"
	SMSEventFailed      = "failed"
	SMSEventReceived    = "received"
	SMSEventAccepted    = "accepted"
	SMSEventScheduled   = "scheduled"
	SMSEventCanceled    = "canceled"
)

// Helper functions

// cleanPhoneNumber removes non-numeric characters from phone number
func cleanPhoneNumber(phone string) string {
	var result strings.Builder
	for _, r := range phone {
		if r >= '0' && r <= '9' {
			result.WriteRune(r)
		}
	}
	return result.String()
}

// formatPhoneNumberE164 formats phone number to E.164 format
func formatPhoneNumberE164(phone, countryCode string) string {
	cleaned := cleanPhoneNumber(phone)
	
	if len(cleaned) == 0 {
		return ""
	}
	
	// If it already starts with +, return as-is
	if strings.HasPrefix(phone, "+") {
		return "+" + cleaned
	}
	
	// Add country code if not present
	if len(cleaned) == 10 && countryCode != "" {
		return "+" + countryCode + cleaned
	}
	
	return "+" + cleaned
}

// calculateSegments calculates number of SMS segments needed
func calculateSegments(body string) int {
	// GSM-7 encoding: 160 chars per segment, 153 for concatenated
	// UCS-2 encoding: 70 chars per segment, 67 for concatenated
	
	isGSM7 := isGSM7Charset(body)
	length := len(body)
	
	if isGSM7 {
		if length <= 160 {
			return 1
		}
		return (length-1)/153 + 1
	}
	
	if length <= 70 {
		return 1
	}
	return (length-1)/67 + 1
}

// isGSM7Charset checks if string uses only GSM-7 characters
func isGSM7Charset(s string) bool {
	// Basic GSM-7 charset check
	gsm7 := "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞ\x1bÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?" +
		"¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà"
	
	for _, r := range s {
		if !strings.ContainsRune(gsm7, r) {
			return false
		}
	}
	return true
}

// SMSManager manages multiple SMS providers
type SMSManager struct {
	providers map[SMSProvider]SMSClientInterface
	fallback  SMSProvider
}

// NewSMSManager creates a new SMS manager
func NewSMSManager() *SMSManager {
	return &SMSManager{
		providers: make(map[SMSProvider]SMSClientInterface),
	}
}

// RegisterProvider registers an SMS provider
func (m *SMSManager) RegisterProvider(provider SMSProvider, client SMSClientInterface, isFallback bool) {
	m.providers[provider] = client
	if isFallback {
		m.fallback = provider
	}
}

// GetProvider returns a provider client
func (m *SMSManager) GetProvider(provider SMSProvider) (SMSClientInterface, error) {
	if provider == "" {
		provider = m.fallback
	}
	
	client, ok := m.providers[provider]
	if !ok {
		return nil, fmt.Errorf("provider %s not found", provider)
	}
	return client, nil
}

// SendWithFallback tries primary provider, falls back if needed
func (m *SMSManager) SendWithFallback(ctx context.Context, message *SMSMessage, primary SMSProvider) (*SMSResult, error) {
	client, err := m.GetProvider(primary)
	if err != nil {
		return nil, err
	}

	result, err := client.SendSMS(ctx, message)
	if err != nil && m.fallback != "" && m.fallback != primary {
		// Try fallback provider
		fallbackClient, fallbackErr := m.GetProvider(m.fallback)
		if fallbackErr != nil {
			return nil, err
		}
		return fallbackClient.SendSMS(ctx, message)
	}

	return result, err
}
