package integrations

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/smtp"
	"strings"
	"text/template"
	"time"

	"github.com/google/uuid"
)

// EmailProvider represents supported email providers
type EmailProvider string

const (
	ProviderSendGrid   EmailProvider = "sendgrid"
	ProviderAWSSES     EmailProvider = "aws_ses"
	ProviderMailgun    EmailProvider = "mailgun"
	ProviderSMTP       EmailProvider = "smtp"
)

// EmailClientInterface defines the interface for email operations
type EmailClientInterface interface {
	SendEmail(ctx context.Context, message *EmailMessage) (*EmailResult, error)
	SendBulkEmail(ctx context.Context, messages []EmailMessage) ([]EmailResult, error)
	GetMessageStatus(ctx context.Context, messageID string) (*EmailStatus, error)
	ValidateEmail(ctx context.Context, email string) (*EmailValidationResult, error)
}

// SendGridConfig holds SendGrid configuration
type SendGridConfig struct {
	APIKey       string
	FromEmail    string
	FromName     string
	WebhookURL   string
	ReplyToEmail string
}

// SendGridClient handles SendGrid API operations
type SendGridClient struct {
	config      *SendGridConfig
	httpClient  *http.Client
	rateLimiter *RateLimiter
	baseURL     string
}

// SMTPConfig holds SMTP configuration
type SMTPConfig struct {
	Host       string
	Port       int
	Username   string
	Password   string
	FromEmail  string
	FromName   string
	UseTLS     bool
	UseSSL     bool
}

// SMTPClient handles SMTP operations
type SMTPClient struct {
	config      *SMTPConfig
	rateLimiter *RateLimiter
}

// EmailMessage represents an email message
type EmailMessage struct {
	ID           string            `json:"id,omitempty"`
	To           []string          `json:"to"`
	Cc           []string          `json:"cc,omitempty"`
	Bcc          []string          `json:"bcc,omitempty"`
	From         string            `json:"from,omitempty"`
	FromName     string            `json:"from_name,omitempty"`
	ReplyTo      string            `json:"reply_to,omitempty"`
	Subject      string            `json:"subject"`
	Body         string            `json:"body"`
	HTMLBody     string            `json:"html_body,omitempty"`
	TemplateID   string            `json:"template_id,omitempty"`
	TemplateData map[string]string `json:"template_data,omitempty"`
	Attachments  []EmailAttachment `json:"attachments,omitempty"`
	Headers      map[string]string `json:"headers,omitempty"`
	Tags         []string          `json:"tags,omitempty"`
	Category     string            `json:"category,omitempty"`
	SendAt       *time.Time        `json:"send_at,omitempty"`
	TrackOpens   bool              `json:"track_opens,omitempty"`
	TrackClicks  bool              `json:"track_clicks,omitempty"`
}

// EmailAttachment represents an email attachment
type EmailAttachment struct {
	Filename    string `json:"filename"`
	Content     []byte `json:"content"`
	ContentType string `json:"content_type"`
	Disposition string `json:"disposition,omitempty"`
}

// EmailResult represents the result of sending an email
type EmailResult struct {
	MessageID     string    `json:"message_id"`
	Status        string    `json:"status"`
	Provider      string    `json:"provider"`
	To            []string  `json:"to"`
	SubmittedAt   time.Time `json:"submitted_at"`
	ErrorCode     string    `json:"error_code,omitempty"`
	ErrorMessage  string    `json:"error_message,omitempty"`
}

// EmailStatus represents email delivery status
type EmailStatus struct {
	MessageID     string     `json:"message_id"`
	Status        string     `json:"status"`
	To            string     `json:"to"`
	Subject       string     `json:"subject,omitempty"`
	Opens         int        `json:"opens,omitempty"`
	Clicks        int        `json:"clicks,omitempty"`
	Bounces       int        `json:"bounces,omitempty"`
	Dropped       bool       `json:"dropped,omitempty"`
	SpamReports   int        `json:"spam_reports,omitempty"`
	Unsubscribes  int        `json:"unsubscribes,omitempty"`
	ErrorCode     string     `json:"error_code,omitempty"`
	ErrorMessage  string     `json:"error_message,omitempty"`
	SubmittedAt   time.Time  `json:"submitted_at"`
	DeliveredAt   *time.Time `json:"delivered_at,omitempty"`
	OpenedAt      *time.Time `json:"opened_at,omitempty"`
	ClickedAt     *time.Time `json:"clicked_at,omitempty"`
}

// EmailValidationResult represents email validation result
type EmailValidationResult struct {
	Email        string `json:"email"`
	Valid        bool   `json:"valid"`
	Disposable   bool   `json:"disposable,omitempty"`
	Role         bool   `json:"role,omitempty"`
	FreeProvider bool   `json:"free_provider,omitempty"`
	MXRecord     bool   `json:"mx_record,omitempty"`
	Suggestion   string `json:"suggestion,omitempty"`
}

// NewSendGridClient creates a new SendGrid client
func NewSendGridClient(config *SendGridConfig) *SendGridClient {
	return &SendGridClient{
		config:      config,
		httpClient:  &http.Client{Timeout: 30 * time.Second},
		rateLimiter: NewRateLimiter(600, time.Minute), // SendGrid rate limit
		baseURL:     "https://api.sendgrid.com/v3",
	}
}

// SendEmail sends a single email via SendGrid
func (c *SendGridClient) SendEmail(ctx context.Context, message *EmailMessage) (*EmailResult, error) {
	if err := c.rateLimiter.Wait(ctx); err != nil {
		return nil, fmt.Errorf("rate limit exceeded: %w", err)
	}

	if message.ID == "" {
		message.ID = uuid.New().String()
	}

	// Build SendGrid payload
	payload := map[string]interface{}{
		"personalizations": []map[string]interface{}{
			{
				"to": c.formatRecipients(message.To),
			},
		},
		"from": map[string]string{
			"email": c.getFromEmail(message),
			"name":  c.getFromName(message),
		},
		"subject": message.Subject,
	}

	// Add CC
	if len(message.Cc) > 0 {
		payload["personalizations"].([]map[string]interface{})[0]["cc"] = c.formatRecipients(message.Cc)
	}

	// Add BCC
	if len(message.Bcc) > 0 {
		payload["personalizations"].([]map[string]interface{})[0]["bcc"] = c.formatRecipients(message.Bcc)
	}

	// Add content
	content := []map[string]string{}
	if message.HTMLBody != "" {
		content = append(content, map[string]string{
			"type":  "text/html",
			"value": message.HTMLBody,
		})
	}
	if message.Body != "" {
		content = append(content, map[string]string{
			"type":  "text/plain",
			"value": message.Body,
		})
	}
	payload["content"] = content

	// Add template
	if message.TemplateID != "" {
		payload["template_id"] = message.TemplateID
		if len(message.TemplateData) > 0 {
			payload["personalizations"].([]map[string]interface{})[0]["dynamic_template_data"] = message.TemplateData
		}
	}

	// Add reply-to
	if message.ReplyTo != "" {
		payload["reply_to"] = map[string]string{"email": message.ReplyTo}
	}

	// Add attachments
	if len(message.Attachments) > 0 {
		attachments := []map[string]interface{}{}
		for _, att := range message.Attachments {
			attachments = append(attachments, map[string]interface{}{
				"content":     att.Content,
				"filename":    att.Filename,
				"type":        att.ContentType,
				"disposition": att.Disposition,
			})
		}
		payload["attachments"] = attachments
	}

	// Add tracking settings
	payload["tracking_settings"] = map[string]interface{}{
		"click_tracking": map[string]interface{}{
			"enable": message.TrackClicks,
		},
		"open_tracking": map[string]interface{}{
			"enable": message.TrackOpens,
		},
	}

	// Add categories
	if len(message.Tags) > 0 {
		payload["categories"] = message.Tags
	}

	// Add send_at
	if message.SendAt != nil {
		payload["send_at"] = message.SendAt.Unix()
	}

	jsonPayload, err := json.Marshal(payload)
	if err != nil {
		return nil, fmt.Errorf("failed to marshal payload: %w", err)
	}

	req, err := http.NewRequestWithContext(ctx, "POST",
		fmt.Sprintf("%s/mail/send", c.baseURL),
		bytes.NewBuffer(jsonPayload))
	if err != nil {
		return nil, fmt.Errorf("failed to create request: %w", err)
	}

	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+c.config.APIKey)

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return nil, fmt.Errorf("failed to send email: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusAccepted && resp.StatusCode != http.StatusOK {
		var errorResponse struct {
			Errors []struct {
				Message string `json:"message"`
				Field   string `json:"field"`
				Help    string `json:"help"`
			} `json:"errors"`
		}
		json.NewDecoder(resp.Body).Decode(&errorResponse)
		
		errorMsg := "unknown error"
		if len(errorResponse.Errors) > 0 {
			errorMsg = errorResponse.Errors[0].Message
		}
		return nil, fmt.Errorf("failed to send email: %s", errorMsg)
	}

	// Extract message ID from headers
	messageID := resp.Header.Get("X-Message-Id")
	if messageID == "" {
		messageID = message.ID
	}

	return &EmailResult{
		MessageID:   messageID,
		Status:      "queued",
		Provider:    string(ProviderSendGrid),
		To:          message.To,
		SubmittedAt: time.Now(),
	}, nil
}

// SendBulkEmail sends multiple emails via SendGrid
func (c *SendGridClient) SendBulkEmail(ctx context.Context, messages []EmailMessage) ([]EmailResult, error) {
	results := make([]EmailResult, len(messages))
	
	for i, message := range messages {
		result, err := c.SendEmail(ctx, &message)
		if err != nil {
			results[i] = EmailResult{
				Status:       "failed",
				Provider:     string(ProviderSendGrid),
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

// GetMessageStatus retrieves the status of an email
func (c *SendGridClient) GetMessageStatus(ctx context.Context, messageID string) (*EmailStatus, error) {
	// SendGrid uses webhooks for status updates
	return &EmailStatus{
		MessageID: messageID,
		Status:    "unknown",
	}, nil
}

// ValidateEmail validates an email address
func (c *SendGridClient) ValidateEmail(ctx context.Context, email string) (*EmailValidationResult, error) {
	// Basic validation
	valid := strings.Contains(email, "@") && strings.Contains(email, ".")
	
	return &EmailValidationResult{
		Email: email,
		Valid: valid,
	}, nil
}

// formatRecipients formats email recipients for SendGrid
func (c *SendGridClient) formatRecipients(emails []string) []map[string]string {
	recipients := make([]map[string]string, len(emails))
	for i, email := range emails {
		recipients[i] = map[string]string{"email": email}
	}
	return recipients
}

// getFromEmail returns the from email
func (c *SendGridClient) getFromEmail(message *EmailMessage) string {
	if message.From != "" {
		return message.From
	}
	return c.config.FromEmail
}

// getFromName returns the from name
func (c *SendGridClient) getFromName(message *EmailMessage) string {
	if message.FromName != "" {
		return message.FromName
	}
	return c.config.FromName
}

// NewSMTPClient creates a new SMTP client
func NewSMTPClient(config *SMTPConfig) *SMTPClient {
	return &SMTPClient{
		config:      config,
		rateLimiter: NewRateLimiter(100, time.Minute),
	}
}

// SendEmail sends an email via SMTP
func (c *SMTPClient) SendEmail(ctx context.Context, message *EmailMessage) (*EmailResult, error) {
	if err := c.rateLimiter.Wait(ctx); err != nil {
		return nil, fmt.Errorf("rate limit exceeded: %w", err)
	}

	if message.ID == "" {
		message.ID = uuid.New().String()
	}

	from := c.config.FromEmail
	if message.From != "" {
		from = message.From
	}
	if message.FromName != "" {
		from = fmt.Sprintf("%s <%s>", message.FromName, from)
	}

	// Build message
	msg := []byte(fmt.Sprintf("From: %s\r\nTo: %s\r\nSubject: %s\r\n\r\n%s",
		from,
		strings.Join(message.To, ", "),
		message.Subject,
		message.Body))

	addr := fmt.Sprintf("%s:%d", c.config.Host, c.config.Port)
	auth := smtp.PlainAuth("", c.config.Username, c.config.Password, c.config.Host)

	err := smtp.SendMail(addr, auth, c.config.FromEmail, message.To, msg)
	if err != nil {
		return nil, fmt.Errorf("failed to send email: %w", err)
	}

	return &EmailResult{
		MessageID:   message.ID,
		Status:      "sent",
		Provider:    string(ProviderSMTP),
		To:          message.To,
		SubmittedAt: time.Now(),
	}, nil
}

// SendBulkEmail sends multiple emails via SMTP
func (c *SMTPClient) SendBulkEmail(ctx context.Context, messages []EmailMessage) ([]EmailResult, error) {
	results := make([]EmailResult, len(messages))
	
	for i, message := range messages {
		result, err := c.SendEmail(ctx, &message)
		if err != nil {
			results[i] = EmailResult{
				Status:       "failed",
				Provider:     string(ProviderSMTP),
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

// GetMessageStatus retrieves the status of an email
func (c *SMTPClient) GetMessageStatus(ctx context.Context, messageID string) (*EmailStatus, error) {
	return &EmailStatus{
		MessageID: messageID,
		Status:    "unknown",
	}, nil
}

// ValidateEmail validates an email address
func (c *SMTPClient) ValidateEmail(ctx context.Context, email string) (*EmailValidationResult, error) {
	valid := strings.Contains(email, "@") && strings.Contains(email, ".")
	
	return &EmailValidationResult{
		Email: email,
		Valid: valid,
	}, nil
}

// Ensure clients implement EmailClientInterface
var _ EmailClientInterface = (*SendGridClient)(nil)
var _ EmailClientInterface = (*SMTPClient)(nil)

// EmailTemplate represents an email template
type EmailTemplate struct {
	ID          string    `json:"id"`
	Name        string    `json:"name"`
	Subject     string    `json:"subject"`
	Body        string    `json:"body"`
	HTMLBody    string    `json:"html_body,omitempty"`
	Variables   []string  `json:"variables,omitempty"`
	Category    string    `json:"category,omitempty"`
	Active      bool      `json:"active"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
}

// EmailTemplateManager manages email templates
type EmailTemplateManager struct {
	templates map[string]*EmailTemplate
}

// NewEmailTemplateManager creates a new email template manager
func NewEmailTemplateManager() *EmailTemplateManager {
	return &EmailTemplateManager{
		templates: make(map[string]*EmailTemplate),
	}
}

// RegisterTemplate registers a template
func (m *EmailTemplateManager) RegisterTemplate(template *EmailTemplate) {
	if template.ID == "" {
		template.ID = uuid.New().String()
	}
	template.CreatedAt = time.Now()
	template.UpdatedAt = time.Now()
	m.templates[template.ID] = template
}

// GetTemplate retrieves a template
func (m *EmailTemplateManager) GetTemplate(id string) (*EmailTemplate, error) {
	template, ok := m.templates[id]
	if !ok {
		return nil, fmt.Errorf("template not found: %s", id)
	}
	return template, nil
}

// RenderTemplate renders a template with data
func (m *EmailTemplateManager) RenderTemplate(templateID string, data map[string]string) (subject, body, htmlBody string, err error) {
	template, err := m.GetTemplate(templateID)
	if err != nil {
		return "", "", "", err
	}

	subject = renderStringTemplate(template.Subject, data)
	body = renderStringTemplate(template.Body, data)
	htmlBody = renderStringTemplate(template.HTMLBody, data)

	return subject, body, htmlBody, nil
}

// renderStringTemplate renders a string template with data
func renderStringTemplate(tmplStr string, data map[string]string) string {
	if tmplStr == "" {
		return ""
	}

	tmpl, err := template.New("email").Parse(tmplStr)
	if err != nil {
		return tmplStr
	}

	var buf bytes.Buffer
	if err := tmpl.Execute(&buf, data); err != nil {
		return tmplStr
	}

	return buf.String()
}

// EmailManager manages multiple email providers
type EmailManager struct {
	providers map[EmailProvider]EmailClientInterface
	fallback  EmailProvider
}

// NewEmailManager creates a new email manager
func NewEmailManager() *EmailManager {
	return &EmailManager{
		providers: make(map[EmailProvider]EmailClientInterface),
	}
}

// RegisterProvider registers an email provider
func (m *EmailManager) RegisterProvider(provider EmailProvider, client EmailClientInterface, isFallback bool) {
	m.providers[provider] = client
	if isFallback {
		m.fallback = provider
	}
}

// GetProvider returns a provider client
func (m *EmailManager) GetProvider(provider EmailProvider) (EmailClientInterface, error) {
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
func (m *EmailManager) SendWithFallback(ctx context.Context, message *EmailMessage, primary EmailProvider) (*EmailResult, error) {
	client, err := m.GetProvider(primary)
	if err != nil {
		return nil, err
	}

	result, err := client.SendEmail(ctx, message)
	if err != nil && m.fallback != "" && m.fallback != primary {
		fallbackClient, fallbackErr := m.GetProvider(m.fallback)
		if fallbackErr != nil {
			return nil, err
		}
		return fallbackClient.SendEmail(ctx, message)
	}

	return result, err
}
