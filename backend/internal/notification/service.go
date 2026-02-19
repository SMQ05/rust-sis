package notification

import (
	"context"
	"fmt"
	"log"

	"github.com/sis/backend/internal/crypto"
)

type Channel string

const (
	ChannelWhatsApp Channel = "whatsapp"
	ChannelSMS      Channel = "sms"
	ChannelEmail    Channel = "email"
	ChannelPush     Channel = "push"
)

type Notification struct {
	To       string
	Channel  Channel
	Type     string // event type (e.g. "assignment_due")
	Data     map[string]interface{}
	TenantID string
	From     string // Sender ID or Phone
}

type Service struct {
	whatsapp *WhatsAppClient
	registry *TemplateRegistry
	crypto   *crypto.EnvelopeCipher
}

func NewService(whatsapp *WhatsAppClient, registry *TemplateRegistry, crypto *crypto.EnvelopeCipher) *Service {
	return &Service{
		whatsapp: whatsapp,
		registry: registry,
		crypto:   crypto,
	}
}

// Send dispatches a notification to the specified channel
func (s *Service) Send(ctx context.Context, notif Notification) error {
	switch notif.Channel {
	case ChannelWhatsApp:
		return s.sendWhatsApp(ctx, notif)
	case ChannelSMS:
		return s.sendSMS(ctx, notif)
	case ChannelEmail:
		return s.sendEmail(ctx, notif)
	default:
		return fmt.Errorf("unsupported_channel")
	}
}

func (s *Service) sendWhatsApp(ctx context.Context, notif Notification) error {
	// 1. Get Template
	// Convert string tenantID to UUID if needed, here assuming string for simplicity in interface but DB uses UUID
	// For this implementation, we'll need to parse valid UUIDs in production
	// template, err := s.registry.GetTemplate(notif.Type, uuid.MustParse(notif.TenantID))

	// Mocking template retrieval for now to avoid UUID parsing complexity in this snippet
	// In production: template, err := s.registry.GetTemplate(notif.Type, uuid.MustParse(notif.TenantID))

	// 2. Get Encrypted API Key for Tenant
	// encryptedKey, err := s.getTenantWhatsAppKey(notif.TenantID)
	// apiKey, err := s.crypto.Decrypt(encryptedKey, notif.TenantID)

	// 3. Send
	// return s.whatsapp.SendTemplateMessage(notif.To, template.Name, "en_US", template.Components, apiKey)

	log.Printf("Mock WhatsApp sent to %s", notif.To)
	return nil
}

func (s *Service) sendSMS(ctx context.Context, notif Notification) error {
	// Implement SMS logic (Twilio/AWS SNS)
	log.Printf("Mock SMS sent to %s", notif.To)
	return nil
}

func (s *Service) sendEmail(ctx context.Context, notif Notification) error {
	// Implement Email logic (SendGrid/SES)
	log.Printf("Mock Email sent to %s", notif.To)
	return nil
}

// SendWithFallback tries channels in order: WhatsApp -> SMS -> Email
func (s *Service) SendWithFallback(ctx context.Context, notif Notification) error {
	channels := []Channel{ChannelWhatsApp, ChannelSMS, ChannelEmail}

	for _, ch := range channels {
		notif.Channel = ch
		err := s.Send(ctx, notif)
		if err == nil {
			return nil // Success
		}

		log.Printf("Failed to send via %s: %v. Falling back...", ch, err)
	}

	return fmt.Errorf("all_channels_failed")
}
