package integrations

import (
	"context"
	"fmt"
	"sync"

	"github.com/sis/backend/internal/config"
)

// Provider manages all integration clients
type Provider struct {
	config *config.IntegrationConfig

	// Google
	GoogleClient GoogleClientInterface

	// Microsoft
	MicrosoftClient MicrosoftClientInterface

	// Video
	VideoManager *VideoManager

	// LMS
	LMSManager *LMSManager

	// State Reporting
	StateReportingService *StateReportingService

	// IRS
	IRSClient IRSClientInterface

	// Email
	EmailClient EmailClientInterface

	// SMS
	SMSManager *SMSManager

	// Circuit breakers
	circuitBreakers map[string]*CircuitBreaker

	// Health checker
	HealthChecker *HealthChecker

	mu sync.RWMutex
}

// NewProvider creates a new integration provider
func NewProvider(cfg *config.IntegrationConfig) (*Provider, error) {
	p := &Provider{
		config:          cfg,
		circuitBreakers: make(map[string]*CircuitBreaker),
		HealthChecker:   NewHealthChecker(),
	}

	if err := p.initClients(); err != nil {
		return nil, fmt.Errorf("failed to initialize integration clients: %w", err)
	}

	return p, nil
}

// initClients initializes all configured clients
func (p *Provider) initClients() error {
	// Initialize Google client
	if p.config.Google.Enabled {
		googleClient := NewGoogleClient(&GoogleConfig{
			ClientID:           p.config.Google.ClientID,
			ClientSecret:       p.config.Google.ClientSecret,
			RedirectURL:        p.config.Google.RedirectURL,
			ServiceAccountJSON: p.config.Google.ServiceAccountJSON,
		})
		p.GoogleClient = googleClient
		p.circuitBreakers["google"] = NewCircuitBreaker(5, 60)
		p.HealthChecker.Register("google", p.createGoogleHealthCheck())
	}

	// Initialize Microsoft client
	if p.config.Microsoft.Enabled {
		microsoftClient := NewMicrosoftClient(&MicrosoftConfig{
			ClientID:     p.config.Microsoft.ClientID,
			ClientSecret: p.config.Microsoft.ClientSecret,
			RedirectURL:  p.config.Microsoft.RedirectURL,
			TenantID:     p.config.Microsoft.TenantID,
		})
		p.MicrosoftClient = microsoftClient
		p.circuitBreakers["microsoft"] = NewCircuitBreaker(5, 60)
		p.HealthChecker.Register("microsoft", p.createMicrosoftHealthCheck())
	}

	// Initialize Video clients
	if p.config.Video.Enabled {
		p.VideoManager = NewVideoManager()

		if p.config.Video.Zoom.Enabled {
			zoomClient := NewZoomClient(&ZoomConfig{
				AccountID:     p.config.Video.Zoom.AccountID,
				ClientID:      p.config.Video.Zoom.ClientID,
				ClientSecret:  p.config.Video.Zoom.ClientSecret,
				WebhookSecret: p.config.Video.Zoom.WebhookSecret,
			})
			p.VideoManager.RegisterProvider(VideoZoom, zoomClient)
			p.HealthChecker.Register("zoom", p.createZoomHealthCheck(zoomClient))
		}

		// if p.config.Video.Teams.Enabled && p.MicrosoftClient != nil {
		// 	teamsClient := NewTeamsVideoClient(p.MicrosoftClient)
		// 	p.VideoManager.RegisterClient(ProviderTeams, teamsClient)
		// }

		p.circuitBreakers["video"] = NewCircuitBreaker(5, 60)
	}

	// Initialize LMS clients
	if p.config.LMS.Enabled {
		p.LMSManager = NewLMSManager()

		// if p.config.LMS.Canvas.Enabled {
		// 	canvasClient := NewCanvasClient(&CanvasConfig{
		// 		BaseURL:   p.config.LMS.Canvas.BaseURL,
		// 		APIKey:    p.config.LMS.Canvas.APIKey,
		// 		AccountID: p.config.LMS.Canvas.AccountID,
		// 	})
		// 	p.LMSManager.RegisterClient(LMSProviderCanvas, canvasClient)
		// 	p.HealthChecker.Register("canvas", p.createCanvasHealthCheck(canvasClient))
		// }

		// if p.config.LMS.Moodle.Enabled {
		// 	moodleClient := NewMoodleClient(p.config.LMS.Moodle.BaseURL, p.config.LMS.Moodle.Token)
		// 	p.LMSManager.RegisterClient(LMSProviderMoodle, moodleClient)
		// }

		p.circuitBreakers["lms"] = NewCircuitBreaker(5, 60)
	}

	// Initialize State Reporting
	if p.config.StateReporting.Enabled {
		edfiClient := NewEdFiClient(&EdFiConfig{
			BaseURL:      p.config.StateReporting.EdFiBaseURL,
			ClientID:     p.config.StateReporting.ClientID,
			ClientSecret: p.config.StateReporting.ClientSecret,
			SchoolYear:   p.config.StateReporting.SchoolYear,
		})
		p.StateReportingService = NewStateReportingService(edfiClient, "uri://sis.local")
		p.circuitBreakers["state_reporting"] = NewCircuitBreaker(5, 60)
		p.HealthChecker.Register("state_reporting", p.createStateReportingHealthCheck(edfiClient))
	}

	// Initialize IRS client
	if p.config.IRS.Enabled {
		p.IRSClient = NewIRSClient(&IRSConfig{
			TCC:        p.config.IRS.TCC,
			TIN:        p.config.IRS.TIN,
			Production: p.config.IRS.Production,
		})
		p.circuitBreakers["irs"] = NewCircuitBreaker(5, 300) // 5 minute timeout for IRS
	}

	// Initialize Email client
	if p.config.Email.Enabled {
		switch p.config.Email.Provider {
		case "sendgrid":
			p.EmailClient = NewSendGridClient(&SendGridConfig{
				APIKey:    p.config.Email.SendGrid.APIKey,
				FromEmail: p.config.Email.SendGrid.FromEmail,
				FromName:  p.config.Email.SendGrid.FromName,
				// WebhookSecret: p.config.Email.SendGrid.WebhookSecret,
			})
			p.HealthChecker.Register("email", p.createSendGridHealthCheck())
			// case "ses":
			// 	p.EmailClient = NewSESClient(&SESConfig{
			// 		Region:    p.config.Email.SES.Region,
			// 		FromEmail: p.config.Email.SES.FromEmail,
			// 		FromName:  p.config.Email.SES.FromName,
			// 	})
		}
		p.circuitBreakers["email"] = NewCircuitBreaker(5, 60)
	}

	// Initialize SMS client
	if p.config.SMS.Enabled {
		p.SMSManager = NewSMSManager()

		switch p.config.SMS.Provider {
		case "twilio":
			twilioClient := NewTwilioClient(&TwilioConfig{
				AccountSID:          p.config.SMS.Twilio.AccountSID,
				AuthToken:           p.config.SMS.Twilio.AuthToken,
				FromNumber:          p.config.SMS.Twilio.FromNumber,
				MessagingServiceSID: p.config.SMS.Twilio.MessagingServiceSID,
			})
			p.SMSManager.RegisterProvider(ProviderTwilio, twilioClient, true)
			p.HealthChecker.Register("sms", p.createTwilioHealthCheck(twilioClient))
		case "local":
			localClient := NewLocalSMSClient(&LocalSMSConfig{
				APIURL:   p.config.SMS.LocalSMS.APIURL,
				APIKey:   p.config.SMS.LocalSMS.APIKey,
				SenderID: p.config.SMS.LocalSMS.SenderID,
			})
			p.SMSManager.RegisterProvider(ProviderLocal, localClient, true)
		}

		p.circuitBreakers["sms"] = NewCircuitBreaker(5, 60)
	}

	return nil
}

// HealthChecks runs all health checks
func (p *Provider) HealthChecks(ctx context.Context) map[string]IntegrationHealth {
	return p.HealthChecker.CheckAll(ctx)
}

// CircuitBreakerState returns the state of a circuit breaker
func (p *Provider) CircuitBreakerState(name string) (CircuitState, error) {
	p.mu.RLock()
	cb, exists := p.circuitBreakers[name]
	p.mu.RUnlock()

	if !exists {
		return StateClosed, fmt.Errorf("circuit breaker not found: %s", name)
	}

	return cb.State(), nil
}

// ResetCircuitBreaker manually resets a circuit breaker
func (p *Provider) ResetCircuitBreaker(name string) error {
	p.mu.RLock()
	cb, exists := p.circuitBreakers[name]
	p.mu.RUnlock()

	if !exists {
		return fmt.Errorf("circuit breaker not found: %s", name)
	}

	cb.Reset()
	return nil
}

// ExecuteWithBreaker executes an operation with circuit breaker protection
func (p *Provider) ExecuteWithBreaker(name string, operation func() error) error {
	p.mu.RLock()
	cb, exists := p.circuitBreakers[name]
	p.mu.RUnlock()

	if !exists {
		return operation() // No circuit breaker, just execute
	}

	return cb.Execute(operation)
}

// Health check functions

func (p *Provider) createGoogleHealthCheck() HealthCheckFunc {
	return func(ctx context.Context) error {
		if p.GoogleClient == nil {
			return fmt.Errorf("google client not initialized")
		}
		// Try to get auth URL as a health check
		_ = p.GoogleClient.GetAuthURL("health-check")
		return nil
	}
}

func (p *Provider) createMicrosoftHealthCheck() HealthCheckFunc {
	return func(ctx context.Context) error {
		if p.MicrosoftClient == nil {
			return fmt.Errorf("microsoft client not initialized")
		}
		_ = p.MicrosoftClient.GetAuthURL("health-check")
		return nil
	}
}

func (p *Provider) createZoomHealthCheck(client *ZoomClient) HealthCheckFunc {
	return func(ctx context.Context) error {
		// Check by attempting to get access token
		_, err := client.getAccessToken(ctx)
		return err
	}
}

// func (p *Provider) createCanvasHealthCheck(client *CanvasClient) HealthCheckFunc {
// 	return func(ctx context.Context) error {
// 		_, err := client.GetCourses(ctx)
// 		return err
// 	}
// }

func (p *Provider) createStateReportingHealthCheck(client EdFiClientInterface) HealthCheckFunc {
	return func(ctx context.Context) error {
		// Try to get access token as health check
		_, err := client.GetAccessToken(ctx)
		return err
	}
}

func (p *Provider) createSendGridHealthCheck() HealthCheckFunc {
	return func(ctx context.Context) error {
		if p.EmailClient == nil {
			return fmt.Errorf("email client not initialized")
		}
		// Validate a test email address
		_, err := p.EmailClient.ValidateEmail(ctx, "test@example.com")
		return err
	}
}

func (p *Provider) createTwilioHealthCheck(client *TwilioClient) HealthCheckFunc {
	return func(ctx context.Context) error {
		// Validate a test phone number
		_, err := client.ValidatePhoneNumber(ctx, "+1234567890")
		return err
	}
}

// Close closes all integration clients
func (p *Provider) Close() error {
	// Cleanup resources if needed
	return nil
}
