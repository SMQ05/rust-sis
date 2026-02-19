package payments

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"time"
)

const (
	paypalSandboxAPI = "https://api.sandbox.paypal.com"
	paypalLiveAPI    = "https://api.paypal.com"
)

// PayPalClient handles PayPal payment operations
type PayPalClient struct {
	clientID     string
	clientSecret string
	webhookID    string
	sandbox      bool
	accessToken  string
	tokenExpiry  time.Time
	httpClient   *http.Client
}

// PayPalOrder represents a PayPal order
type PayPalOrder struct {
	ID              string                 `json:"id"`
	Status          string                 `json:"status"`
	Intent          string                 `json:"intent"`
	PurchaseUnits   []PayPalPurchaseUnit   `json:"purchase_units"`
	CreateTime      string                 `json:"create_time"`
	UpdateTime      string                 `json:"update_time"`
	Links           []PayPalLink           `json:"links"`
	Payer           *PayPalPayer           `json:"payer,omitempty"`
}

// PayPalPurchaseUnit represents a purchase unit in an order
type PayPalPurchaseUnit struct {
	ReferenceID    string                 `json:"reference_id"`
	Amount         PayPalAmount           `json:"amount"`
	Description    string                 `json:"description,omitempty"`
	CustomID       string                 `json:"custom_id,omitempty"`
	InvoiceID      string                 `json:"invoice_id,omitempty"`
	SoftDescriptor string                 `json:"soft_descriptor,omitempty"`
	Payments       *PayPalPayments        `json:"payments,omitempty"`
}

// PayPalAmount represents the amount details
type PayPalAmount struct {
	CurrencyCode string `json:"currency_code"`
	Value        string `json:"value"`
	Breakdown    *PayPalAmountBreakdown `json:"breakdown,omitempty"`
}

// PayPalAmountBreakdown provides detailed amount breakdown
type PayPalAmountBreakdown struct {
	ItemTotal        *PayPalMoney `json:"item_total,omitempty"`
	TaxTotal         *PayPalMoney `json:"tax_total,omitempty"`
	Shipping         *PayPalMoney `json:"shipping,omitempty"`
	Handling         *PayPalMoney `json:"handling,omitempty"`
	Insurance        *PayPalMoney `json:"insurance,omitempty"`
	ShippingDiscount *PayPalMoney `json:"shipping_discount,omitempty"`
}

// PayPalMoney represents a monetary amount
type PayPalMoney struct {
	CurrencyCode string `json:"currency_code"`
	Value        string `json:"value"`
}

// PayPalPayer represents the payer information
type PayPalPayer struct {
	Name         *PayPalPayerName  `json:"name,omitempty"`
	EmailAddress string            `json:"email_address,omitempty"`
	PayerID      string            `json:"payer_id,omitempty"`
}

// PayPalPayerName represents payer name
type PayPalPayerName struct {
	GivenName string `json:"given_name"`
	Surname   string `json:"surname"`
}

// PayPalPayments contains payment captures
type PayPalPayments struct {
	Captures []PayPalCapture `json:"captures,omitempty"`
}

// PayPalCapture represents a captured payment
type PayPalCapture struct {
	ID             string            `json:"id"`
	Status         string            `json:"status"`
	Amount         PayPalAmount      `json:"amount"`
	FinalCapture   bool              `json:"final_capture"`
	SellerProtection *PayPalSellerProtection `json:"seller_protection,omitempty"`
	CreateTime     string            `json:"create_time"`
	UpdateTime     string            `json:"update_time"`
}

// PayPalSellerProtection represents seller protection details
type PayPalSellerProtection struct {
	Status            string   `json:"status"`
	DisputeCategories []string `json:"dispute_categories"`
}

// PayPalLink represents a HATEOAS link
type PayPalLink struct {
	Href   string `json:"href"`
	Rel    string `json:"rel"`
	Method string `json:"method"`
}

// CaptureOrderResponse represents the response from capturing an order
type CaptureOrderResponse struct {
	ID            string               `json:"id"`
	Status        string               `json:"status"`
	PurchaseUnits []PayPalPurchaseUnit `json:"purchase_units"`
	Payer         *PayPalPayer         `json:"payer,omitempty"`
	Links         []PayPalLink         `json:"links"`
}

// RefundResponse represents a PayPal refund response
type RefundResponse struct {
	ID            string       `json:"id"`
	Status        string       `json:"status"`
	Amount        PayPalAmount `json:"amount"`
	NoteToPayer   string       `json:"note_to_payer,omitempty"`
	SellerPayableBreakdown *PayPalSellerPayableBreakdown `json:"seller_payable_breakdown,omitempty"`
	CreateTime    string       `json:"create_time"`
	UpdateTime    string       `json:"update_time"`
	Links         []PayPalLink `json:"links"`
}

// PayPalSellerPayableBreakdown represents the breakdown of a refund
type PayPalSellerPayableBreakdown struct {
	GrossAmount   PayPalMoney `json:"gross_amount"`
	PayPalFee     *PayPalMoney `json:"paypal_fee,omitempty"`
	NetAmount     *PayPalMoney `json:"net_amount,omitempty"`
}

// PayPalWebhookEvent represents a webhook event
type PayPalWebhookEvent struct {
	ID              string          `json:"id"`
	EventType       string          `json:"event_type"`
	ResourceType    string          `json:"resource_type"`
	Resource        json.RawMessage `json:"resource"`
	Summary         string          `json:"summary"`
	CreateTime      string          `json:"create_time"`
	ResourceVersion string          `json:"resource_version"`
	EventVersion    string          `json:"event_version"`
}

// PayPalWebhookVerificationRequest for verifying webhook signatures
type PayPalWebhookVerificationRequest struct {
	AuthAlgo         string `json:"auth_algo"`
	CertURL          string `json:"cert_url"`
	TransmissionID   string `json:"transmission_id"`
	TransmissionSig  string `json:"transmission_sig"`
	TransmissionTime string `json:"transmission_time"`
	WebhookID        string `json:"webhook_id"`
	WebhookEvent     json.RawMessage `json:"webhook_event"`
}

// PayPalWebhookVerificationResponse represents verification response
type PayPalWebhookVerificationResponse struct {
	VerificationStatus string `json:"verification_status"`
}

// NewPayPalClient creates a new PayPal client
func NewPayPalClient(clientID, clientSecret, webhookID string, sandbox bool) *PayPalClient {
	return &PayPalClient{
		clientID:     clientID,
		clientSecret: clientSecret,
		webhookID:    webhookID,
		sandbox:      sandbox,
		httpClient:   &http.Client{Timeout: 30 * time.Second},
	}
}

// getBaseURL returns the appropriate base URL based on environment
func (c *PayPalClient) getBaseURL() string {
	if c.sandbox {
		return paypalSandboxAPI
	}
	return paypalLiveAPI
}

// getAccessToken retrieves and caches an access token
func (c *PayPalClient) getAccessToken() (string, error) {
	// Return cached token if still valid
	if c.accessToken != "" && time.Now().Before(c.tokenExpiry) {
		return c.accessToken, nil
	}

	// Create basic auth header
	auth := base64.StdEncoding.EncodeToString([]byte(c.clientID + ":" + c.clientSecret))

	req, err := http.NewRequest("POST", c.getBaseURL()+"/v1/oauth2/token", 
		bytes.NewBufferString("grant_type=client_credentials"))
	if err != nil {
		return "", fmt.Errorf("failed to create token request: %w", err)
	}

	req.Header.Set("Authorization", "Basic "+auth)
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return "", fmt.Errorf("failed to request access token: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		return "", fmt.Errorf("failed to get access token: %s", string(body))
	}

	var result struct {
		AccessToken string `json:"access_token"`
		ExpiresIn   int    `json:"expires_in"`
	}

	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return "", fmt.Errorf("failed to decode token response: %w", err)
	}

	c.accessToken = result.AccessToken
	c.tokenExpiry = time.Now().Add(time.Duration(result.ExpiresIn-60) * time.Second) // Refresh 1 min early

	return c.accessToken, nil
}

// doRequest makes an authenticated request to PayPal API
func (c *PayPalClient) doRequest(method, path string, body interface{}) (*http.Response, error) {
	token, err := c.getAccessToken()
	if err != nil {
		return nil, err
	}

	var bodyReader io.Reader
	if body != nil {
		jsonBody, err := json.Marshal(body)
		if err != nil {
			return nil, fmt.Errorf("failed to marshal request body: %w", err)
		}
		bodyReader = bytes.NewBuffer(jsonBody)
	}

	req, err := http.NewRequest(method, c.getBaseURL()+path, bodyReader)
	if err != nil {
		return nil, fmt.Errorf("failed to create request: %w", err)
	}

	req.Header.Set("Authorization", "Bearer "+token)
	req.Header.Set("Content-Type", "application/json")

	return c.httpClient.Do(req)
}

// CreateOrder creates a new PayPal order
func (c *PayPalClient) CreateOrder(amount float64, currency, description string, 
	applicationID string, metadata map[string]interface{}) (*PayPalOrder, error) {
	
	if amount <= 0 {
		return nil, errors.New("amount must be greater than zero")
	}

	orderReq := map[string]interface{}{
		"intent": "CAPTURE",
		"purchase_units": []map[string]interface{}{
			{
				"reference_id": applicationID,
				"amount": map[string]interface{}{
					"currency_code": currency,
					"value":         fmt.Sprintf("%.2f", amount),
				},
				"description": description,
				"custom_id":   applicationID,
			},
		},
		"application_context": map[string]interface{}{
			"return_url": metadata["return_url"],
			"cancel_url": metadata["cancel_url"],
		},
	}

	resp, err := c.doRequest("POST", "/v2/checkout/orders", orderReq)
	if err != nil {
		return nil, fmt.Errorf("failed to create order: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusCreated {
		body, _ := io.ReadAll(resp.Body)
		return nil, fmt.Errorf("failed to create order: %s", string(body))
	}

	var order PayPalOrder
	if err := json.NewDecoder(resp.Body).Decode(&order); err != nil {
		return nil, fmt.Errorf("failed to decode order response: %w", err)
	}

	return &order, nil
}

// CaptureOrder captures an authorized order
func (c *PayPalClient) CaptureOrder(orderID string) (*CaptureOrderResponse, error) {
	if orderID == "" {
		return nil, errors.New("order ID is required")
	}

	resp, err := c.doRequest("POST", fmt.Sprintf("/v2/checkout/orders/%s/capture", orderID), nil)
	if err != nil {
		return nil, fmt.Errorf("failed to capture order: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusCreated && resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		return nil, fmt.Errorf("failed to capture order: %s", string(body))
	}

	var capture CaptureOrderResponse
	if err := json.NewDecoder(resp.Body).Decode(&capture); err != nil {
		return nil, fmt.Errorf("failed to decode capture response: %w", err)
	}

	return &capture, nil
}

// GetOrder retrieves an order by ID
func (c *PayPalClient) GetOrder(orderID string) (*PayPalOrder, error) {
	if orderID == "" {
		return nil, errors.New("order ID is required")
	}

	resp, err := c.doRequest("GET", fmt.Sprintf("/v2/checkout/orders/%s", orderID), nil)
	if err != nil {
		return nil, fmt.Errorf("failed to get order: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		return nil, fmt.Errorf("failed to get order: %s", string(body))
	}

	var order PayPalOrder
	if err := json.NewDecoder(resp.Body).Decode(&order); err != nil {
		return nil, fmt.Errorf("failed to decode order response: %w", err)
	}

	return &order, nil
}

// RefundOrder refunds a captured payment
func (c *PayPalClient) RefundOrder(captureID string, amount float64, currency, reason string) (*RefundResponse, error) {
	if captureID == "" {
		return nil, errors.New("capture ID is required")
	}

	refundReq := map[string]interface{}{}
	
	// If amount is specified, do a partial refund
	if amount > 0 && currency != "" {
		refundReq["amount"] = map[string]string{
			"currency_code": currency,
			"value":         fmt.Sprintf("%.2f", amount),
		}
	}

	if reason != "" {
		refundReq["note_to_payer"] = reason
	}

	resp, err := c.doRequest("POST", fmt.Sprintf("/v2/payments/captures/%s/refund", captureID), refundReq)
	if err != nil {
		return nil, fmt.Errorf("failed to refund order: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusCreated && resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		return nil, fmt.Errorf("failed to refund order: %s", string(body))
	}

	var refund RefundResponse
	if err := json.NewDecoder(resp.Body).Decode(&refund); err != nil {
		return nil, fmt.Errorf("failed to decode refund response: %w", err)
	}

	return &refund, nil
}

// VerifyWebhookSignature verifies a PayPal webhook signature
func (c *PayPalClient) VerifyWebhookSignature(headers map[string]string, body []byte) error {
	if c.webhookID == "" {
		return errors.New("webhook ID is not configured")
	}

	verificationReq := PayPalWebhookVerificationRequest{
		AuthAlgo:         headers["PAYPAL-AUTH-ALGO"],
		CertURL:          headers["PAYPAL-CERT-URL"],
		TransmissionID:   headers["PAYPAL-TRANSMISSION-ID"],
		TransmissionSig:  headers["PAYPAL-TRANSMISSION-SIG"],
		TransmissionTime: headers["PAYPAL-TRANSMISSION-TIME"],
		WebhookID:        c.webhookID,
		WebhookEvent:     body,
	}

	resp, err := c.doRequest("POST", "/v1/notifications/verify-webhook-signature", verificationReq)
	if err != nil {
		return fmt.Errorf("failed to verify webhook: %w", err)
	}
	defer resp.Body.Close()

	var verification PayPalWebhookVerificationResponse
	if err := json.NewDecoder(resp.Body).Decode(&verification); err != nil {
		return fmt.Errorf("failed to decode verification response: %w", err)
	}

	if verification.VerificationStatus != "SUCCESS" {
		return errors.New("webhook signature verification failed")
	}

	return nil
}

// ParseWebhookEvent parses a webhook event from the request body
func (c *PayPalClient) ParseWebhookEvent(body []byte) (*PayPalWebhookEvent, error) {
	var event PayPalWebhookEvent
	if err := json.Unmarshal(body, &event); err != nil {
		return nil, fmt.Errorf("failed to parse webhook event: %w", err)
	}
	return &event, nil
}

// HandleWebhookEvent processes a PayPal webhook event
func (c *PayPalClient) HandleWebhookEvent(event *PayPalWebhookEvent) (*TransactionUpdate, error) {
	update := &TransactionUpdate{
		Provider: PaymentMethodPayPal,
		RawEvent: event,
	}

	switch event.EventType {
	case "CHECKOUT.ORDER.APPROVED":
		var order PayPalOrder
		if err := json.Unmarshal(event.Resource, &order); err != nil {
			return nil, fmt.Errorf("failed to unmarshal order: %w", err)
		}
		update.Status = PaymentStatusProcessing
		update.ProviderTransactionID = order.ID
		if len(order.PurchaseUnits) > 0 {
			update.Amount = parseAmount(order.PurchaseUnits[0].Amount.Value)
			update.Currency = order.PurchaseUnits[0].Amount.CurrencyCode
		}

	case "CHECKOUT.ORDER.COMPLETED", "PAYMENT.CAPTURE.COMPLETED":
		var capture CaptureOrderResponse
		if err := json.Unmarshal(event.Resource, &capture); err != nil {
			// Try parsing as a capture object
			var cap PayPalCapture
			if err := json.Unmarshal(event.Resource, &cap); err != nil {
				return nil, fmt.Errorf("failed to unmarshal capture: %w", err)
			}
			update.Status = PaymentStatusCompleted
			update.ProviderTransactionID = cap.ID
			update.Amount = parseAmount(cap.Amount.Value)
			update.Currency = cap.Amount.CurrencyCode
			update.PaidAt, _ = time.Parse(time.RFC3339, cap.CreateTime)
		} else {
			update.Status = PaymentStatusCompleted
			update.ProviderTransactionID = capture.ID
			if len(capture.PurchaseUnits) > 0 && capture.PurchaseUnits[0].Payments != nil {
				if len(capture.PurchaseUnits[0].Payments.Captures) > 0 {
					cap := capture.PurchaseUnits[0].Payments.Captures[0]
					update.Amount = parseAmount(cap.Amount.Value)
					update.Currency = cap.Amount.CurrencyCode
					update.PaidAt, _ = time.Parse(time.RFC3339, cap.CreateTime)
				}
			}
		}

	case "PAYMENT.CAPTURE.DENIED", "CHECKOUT.PAYMENT-APPROVAL.REVERSED":
		update.Status = PaymentStatusFailed
		var capture PayPalCapture
		if err := json.Unmarshal(event.Resource, &capture); err == nil {
			update.ProviderTransactionID = capture.ID
		}

	case "PAYMENT.CAPTURE.REFUNDED":
		var refund RefundResponse
		if err := json.Unmarshal(event.Resource, &refund); err != nil {
			return nil, fmt.Errorf("failed to unmarshal refund: %w", err)
		}
		update.Status = PaymentStatusRefunded
		update.ProviderTransactionID = refund.ID
		update.Amount = parseAmount(refund.Amount.Value)
		update.Currency = refund.Amount.CurrencyCode
		update.Metadata = map[string]interface{}{
			"refund_id": refund.ID,
		}

	default:
		return nil, fmt.Errorf("unhandled event type: %s", event.EventType)
	}

	return update, nil
}

// GetCaptureIDFromOrder extracts the capture ID from a completed order
func (c *PayPalClient) GetCaptureIDFromOrder(orderID string) (string, error) {
	order, err := c.GetOrder(orderID)
	if err != nil {
		return "", err
	}

	for _, unit := range order.PurchaseUnits {
		if unit.Payments != nil {
			for _, capture := range unit.Payments.Captures {
				if capture.ID != "" {
					return capture.ID, nil
				}
			}
		}
	}

	return "", errors.New("no capture found for order")
}

// GenerateReceipt generates receipt data for a PayPal order
func (c *PayPalClient) GenerateReceipt(orderID string) (map[string]interface{}, error) {
	order, err := c.GetOrder(orderID)
	if err != nil {
		return nil, err
	}

	receiptData := map[string]interface{}{
		"order_id":    order.ID,
		"status":      order.Status,
		"create_time": order.CreateTime,
	}

	if len(order.PurchaseUnits) > 0 {
		unit := order.PurchaseUnits[0]
		receiptData["amount"] = unit.Amount.Value
		receiptData["currency"] = unit.Amount.CurrencyCode
		receiptData["description"] = unit.Description

		if unit.Payments != nil && len(unit.Payments.Captures) > 0 {
			capture := unit.Payments.Captures[0]
			receiptData["capture_id"] = capture.ID
			receiptData["capture_time"] = capture.CreateTime
			receiptData["seller_protection"] = capture.SellerProtection
		}
	}

	if order.Payer != nil {
		receiptData["payer_email"] = order.Payer.EmailAddress
		if order.Payer.Name != nil {
			receiptData["payer_name"] = order.Payer.Name.GivenName + " " + order.Payer.Name.Surname
		}
	}

	return receiptData, nil
}

// GetApprovalURL extracts the approval URL from order links
func (c *PayPalClient) GetApprovalURL(order *PayPalOrder) string {
	for _, link := range order.Links {
		if link.Rel == "approve" {
			return link.Href
		}
	}
	return ""
}

// MapPayPalStatus maps PayPal order status to our payment status
func MapPayPalStatus(status string) PaymentStatus {
	switch status {
	case "COMPLETED":
		return PaymentStatusCompleted
	case "APPROVED":
		return PaymentStatusProcessing
	case "VOIDED", "PAYER_ACTION_REQUIRED":
		return PaymentStatusPending
	default:
		return PaymentStatusPending
	}
}

// parseAmount parses a string amount to float64
func parseAmount(amount string) float64 {
	var value float64
	fmt.Sscanf(amount, "%f", &value)
	return value
}
