package notification

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"time"

	"github.com/sony/gobreaker"
)

type WhatsAppClient struct {
	httpClient *http.Client
	baseURL    string // https://graph.facebook.com/v18.0
	phoneID    string // WhatsApp Business Account ID
	circuit    *gobreaker.CircuitBreaker
}

type WhatsAppPayload struct {
	MessagingProduct string   `json:"messaging_product"`
	RecipientType    string   `json:"recipient_type"`
	To               string   `json:"to"`
	Type             string   `json:"type"`
	Template         Template `json:"template"`
}

type Template struct {
	Name       string              `json:"name"`
	Language   Language            `json:"language"`
	Components []TemplateComponent `json:"components"`
}

type Language struct {
	Code string `json:"code"`
}

type TemplateComponent struct {
	Type       string  `json:"type"`
	SubType    string  `json:"sub_type,omitempty"`
	Parameters []Param `json:"parameters"`
}

type Param struct {
	Type string `json:"type"`
	Text string `json:"text,omitempty"`
}

type MetaAPIError struct {
	Error struct {
		Message string `json:"message"`
		Type    string `json:"type"`
		Code    int    `json:"code"`
	} `json:"error"`
}

func NewWhatsAppClient(phoneID string) *WhatsAppClient {
	return &WhatsAppClient{
		httpClient: &http.Client{Timeout: 10 * time.Second},
		baseURL:    "https://graph.facebook.com/v18.0",
		phoneID:    phoneID,
		circuit: gobreaker.NewCircuitBreaker(gobreaker.Settings{
			Name:        "whatsapp-api",
			MaxRequests: 100,
			Interval:    10 * time.Second,
			Timeout:     30 * time.Second,
			ReadyToTrip: func(counts gobreaker.Counts) bool {
				// Circuit opens if 50% failures in 10 requests
				return counts.ConsecutiveFailures > 5
			},
		}),
	}
}

// SendTemplateMessage sends a template message using the Circuit Breaker
func (w *WhatsAppClient) SendTemplateMessage(
	to string,
	templateName string,
	langCode string,
	components []TemplateComponent,
	apiKey string, // Decrypted from DB
) error {
	// Circuit breaker pattern
	_, err := w.circuit.Execute(func() (interface{}, error) {
		payload := WhatsAppPayload{
			MessagingProduct: "whatsapp",
			RecipientType:    "individual",
			To:               to,
			Type:             "template",
			Template: Template{
				Name:       templateName,
				Language:   Language{Code: langCode},
				Components: components,
			},
		}

		jsonData, _ := json.Marshal(payload)
		req, _ := http.NewRequest("POST",
			fmt.Sprintf("%s/%s/messages", w.baseURL, w.phoneID),
			bytes.NewBuffer(jsonData),
		)

		req.Header.Set("Authorization", "Bearer "+apiKey)
		req.Header.Set("Content-Type", "application/json")

		resp, err := w.httpClient.Do(req)
		if err != nil {
			return nil, err
		}
		defer resp.Body.Close()

		if resp.StatusCode != 200 {
			// Parse Meta API error
			var apiError MetaAPIError
			if err := json.NewDecoder(resp.Body).Decode(&apiError); err != nil {
				return nil, fmt.Errorf("whatsapp_api_status_%d", resp.StatusCode)
			}
			return nil, fmt.Errorf("whatsapp_api_error: %s", apiError.Error.Message)
		}
		return nil, nil
	})

	return err
}
