package integrations

import (
	"bytes"
	"context"
	"encoding/csv"
	"encoding/json"
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/google/uuid"
)

// IRSConfig holds IRS API configuration
type IRSConfig struct {
	TCC               string // Transmitter Control Code
	ETIN              string // Electronic Transmitter Identification Number
	Production        bool
	TIN               string // School's Taxpayer Identification Number
	APIBaseURL        string
	ClientID          string
	ClientSecret      string
	EncryptionCert    []byte
	SignatureCert     []byte
}

// IRSClientInterface defines the interface for IRS operations
type IRSClientInterface interface {
	// Authentication
	Authenticate(ctx context.Context) (*IRSToken, error)
	RefreshToken(ctx context.Context, token *IRSToken) (*IRSToken, error)

	// 1098-T operations
	Generate1098T(ctx context.Context, data *Form1098TData) (*GeneratedForm1098T, error)
	Submit1098T(ctx context.Context, forms []Form1098TData) (*SubmissionResult, error)
	GetSubmissionStatus(ctx context.Context, submissionID string) (*SubmissionStatus, error)
	GetFormStatus(ctx context.Context, formID string) (*FormStatus, error)
	Correct1098T(ctx context.Context, originalFormID string, corrections *Form1098TData) (*GeneratedForm1098T, error)

	// EIN verification
	VerifyEIN(ctx context.Context, ein, name string) (*EINVerificationResult, error)
	BatchVerifyEIN(ctx context.Context, entities []EINEntity) ([]EINVerificationResult, error)

	// Donation receipt validation
	ValidateDonationReceipt(ctx context.Context, receipt *DonationReceipt) (*IRSValidationResult, error)

	// File operations
	GenerateTransmittalFile(ctx context.Context, taxYear int, forms []Form1098TData) ([]byte, error)
	ParseAcknowledgmentFile(ctx context.Context, data []byte) (*AcknowledgmentFile, error)
}

// IRSClient handles IRS API operations
type IRSClient struct {
	config      *IRSConfig
	httpClient  *http.Client
	rateLimiter *RateLimiter
}

// IRSToken represents an IRS API authentication token
type IRSToken struct {
	AccessToken  string    `json:"access_token"`
	TokenType    string    `json:"token_type"`
	ExpiresIn    int       `json:"expires_in"`
	ExpiresAt    time.Time `json:"expires_at"`
	RefreshToken string    `json:"refresh_token,omitempty"`
}

// Form1098TData represents the data for a 1098-T form
type Form1098TData struct {
	FormID        string    `json:"form_id,omitempty"`
	TaxYear       int       `json:"tax_year"`
	PriorYearForm bool      `json:"prior_year_form,omitempty"`
	CorrectedForm bool      `json:"corrected_form,omitempty"`
	
	// Filer (School) Information
	SchoolTIN          string `json:"school_tin"`
	SchoolName         string `json:"school_name"`
	SchoolAddress      Address `json:"school_address"`
	SchoolPhone        string `json:"school_phone,omitempty"`
	
	// Student Information
	StudentTIN         string `json:"student_tin"`
	StudentName        Name   `json:"student_name"`
	StudentAddress     Address `json:"student_address,omitempty"`
	StudentAccountNumber string `json:"student_account_number,omitempty"`
	
	// Amounts
	PaymentsReceived          float64 `json:"payments_received,omitempty"`           // Box 1
	AmountsBilled             float64 `json:"amounts_billed,omitempty"`              // Box 2 (legacy)
	AdjustmentsPriorYear      float64 `json:"adjustments_prior_year,omitempty"`      // Box 4
	ScholarshipsGrants        float64 `json:"scholarships_grants,omitempty"`         // Box 5
	AdjustmentsScholarships   float64 `json:"adjustments_scholarships,omitempty"`    // Box 6
	InsuranceReimbursements   float64 `json:"insurance_reimbursements,omitempty"`    // Box 10
	
	// Checkboxes
	GraduateStudent           bool    `json:"graduate_student,omitempty"`            // Box 9
	HalfTimeStudent           bool    `json:"half_time_student,omitempty"`           // Box 8
	
	// Additional Information
	ContactPerson           string `json:"contact_person,omitempty"`
	ContactPhone            string `json:"contact_phone,omitempty"`
	ContactEmail            string `json:"contact_email,omitempty"`
}

// Name represents a person's name
type Name struct {
	First    string `json:"first"`
	Middle   string `json:"middle,omitempty"`
	Last     string `json:"last"`
	Suffix   string `json:"suffix,omitempty"`
}

// Address represents a physical address
type Address struct {
	Street1  string `json:"street1"`
	Street2  string `json:"street2,omitempty"`
	City     string `json:"city"`
	State    string `json:"state"`
	ZIP      string `json:"zip"`
	Country  string `json:"country,omitempty"` // For foreign addresses
}

// GeneratedForm1098T represents a generated 1098-T form
type GeneratedForm1098T struct {
	FormID           string    `json:"form_id"`
	SubmissionID     string    `json:"submission_id,omitempty"`
	TaxYear          int       `json:"tax_year"`
	ControlNumber    string    `json:"control_number"`
	PDFURL           string    `json:"pdf_url,omitempty"`
	GeneratedAt      time.Time `json:"generated_at"`
	Status           string    `json:"status"` // Generated, Submitted, Accepted, Rejected
}

// SubmissionResult represents a batch submission result
type SubmissionResult struct {
	SubmissionID     string    `json:"submission_id"`
	SubmittedAt      time.Time `json:"submitted_at"`
	TotalForms       int       `json:"total_forms"`
	AcceptedForms    int       `json:"accepted_forms"`
	RejectedForms    int       `json:"rejected_forms"`
	PendingForms     int       `json:"pending_forms"`
	Errors           []SubmissionError `json:"errors,omitempty"`
}

// SubmissionError represents a submission error
type SubmissionError struct {
	FormID      string `json:"form_id"`
	ErrorCode   string `json:"error_code"`
	ErrorMessage string `json:"error_message"`
	Field       string `json:"field,omitempty"`
}

// SubmissionStatus represents the status of a submission
type SubmissionStatus struct {
	SubmissionID     string    `json:"submission_id"`
	Status           string    `json:"status"` // Received, Processing, Completed
	SubmittedAt      time.Time `json:"submitted_at"`
	CompletedAt      *time.Time `json:"completed_at,omitempty"`
	TotalForms       int       `json:"total_forms"`
	ProcessedForms   int       `json:"processed_forms"`
	ErrorCount       int       `json:"error_count"`
}

// FormStatus represents the status of an individual form
type FormStatus struct {
	FormID        string    `json:"form_id"`
	SubmissionID  string    `json:"submission_id"`
	Status        string    `json:"status"` // Pending, Accepted, Rejected
	IRSControlNum string    `json:"irs_control_number,omitempty"`
	ProcessedAt   *time.Time `json:"processed_at,omitempty"`
	Errors        []FormError `json:"errors,omitempty"`
}

// FormError represents a form-level error
type FormError struct {
	ErrorCode    string `json:"error_code"`
	ErrorMessage string `json:"error_message"`
	Field        string `json:"field,omitempty"`
}

// EINEntity represents an entity for EIN verification
type EINEntity struct {
	EIN          string `json:"ein"`
	Name         string `json:"name"`
	Address      string `json:"address,omitempty"`
	City         string `json:"city,omitempty"`
	State        string `json:"state,omitempty"`
	ZIP          string `json:"zip,omitempty"`
}

// EINVerificationResult represents EIN verification result
type EINVerificationResult struct {
	EIN           string    `json:"ein"`
	Name          string    `json:"name"`
	Verified      bool      `json:"verified"`
	MatchLevel    string    `json:"match_level,omitempty"` // Exact, Partial, None
	VerifiedName  string    `json:"verified_name,omitempty"`
	VerifiedAt    time.Time `json:"verified_at"`
	ErrorMessage  string    `json:"error_message,omitempty"`
}

// DonationReceipt represents a donation receipt
type DonationReceipt struct {
	ReceiptID        string    `json:"receipt_id"`
	DonorTIN         string    `json:"donor_tin,omitempty"`
	DonorName        Name      `json:"donor_name"`
	DonorAddress     Address   `json:"donor_address,omitempty"`
	SchoolTIN        string    `json:"school_tin"`
	SchoolName       string    `json:"school_name"`
	DonationDate     time.Time `json:"donation_date"`
	Amount           float64   `json:"amount"`
	DonationType     string    `json:"donation_type"` // Cash, Property, Services
	PropertyDesc     string    `json:"property_description,omitempty"`
	QuidProQuo       float64   `json:"quid_pro_quo,omitempty"`
	IntangibleReligious bool   `json:"intangible_religious_benefits,omitempty"`
}

// IRSValidationResult represents receipt validation result
type IRSValidationResult struct {
	ReceiptID      string    `json:"receipt_id"`
	Valid          bool      `json:"valid"`
	Issues         []ValidationIssue `json:"issues,omitempty"`
	ValidatedAt    time.Time `json:"validated_at"`
}

// ValidationIssue represents a validation issue
type ValidationIssue struct {
	Severity string `json:"severity"` // Error, Warning
	Field    string `json:"field"`
	Message  string `json:"message"`
}

// AcknowledgmentFile represents an IRS acknowledgment file
type AcknowledgmentFile struct {
	TransmitterTIN   string    `json:"transmitter_tin"`
	TCC              string    `json:"tcc"`
	TaxYear          int       `json:"tax_year"`
	SubmissionDate   time.Time `json:"submission_date"`
	TotalRecords     int       `json:"total_records"`
	AcceptedRecords  int       `json:"accepted_records"`
	ErrorRecords     int       `json:"error_records"`
	Records          []AckRecord `json:"records"`
}

// AckRecord represents an acknowledgment record
type AckRecord struct {
	RecordNumber      int      `json:"record_number"`
	Status            string   `json:"status"` // A=Accepted, E=Error
	PayerTIN          string   `json:"payer_tin,omitempty"`
	PayerName         string   `json:"payer_name,omitempty"`
	PayeeTIN          string   `json:"payee_tin,omitempty"`
	PayeeName         string   `json:"payee_name,omitempty"`
	AccountNumber     string   `json:"account_number,omitempty"`
	ControlNumber     string   `json:"control_number,omitempty"`
	Errors            []string `json:"errors,omitempty"`
}

// NewIRSClient creates a new IRS client
func NewIRSClient(config *IRSConfig) *IRSClient {
	baseURL := config.APIBaseURL
	if baseURL == "" {
		if config.Production {
			baseURL = "https://api.irs.gov/air/"
		} else {
			baseURL = "https://uat-api.irs.gov/air/"
		}
	}

	return &IRSClient{
		config:      config,
		httpClient:  &http.Client{Timeout: 60 * time.Second},
		rateLimiter: NewRateLimiter(10, time.Minute), // IRS typically has strict rate limits
	}
}

// Authenticate authenticates with the IRS API
func (c *IRSClient) Authenticate(ctx context.Context) (*IRSToken, error) {
	if err := c.rateLimiter.Wait(ctx); err != nil {
		return nil, fmt.Errorf("rate limit exceeded: %w", err)
	}

	// IRS uses OAuth 2.0 client credentials flow
	data := fmt.Sprintf("grant_type=client_credentials&client_id=%s&client_secret=%s&scope=air",
		c.config.ClientID, c.config.ClientSecret)

	authURL := c.config.APIBaseURL + "oauth2/token"
	req, err := http.NewRequestWithContext(ctx, "POST", authURL, bytes.NewBufferString(data))
	if err != nil {
		return nil, fmt.Errorf("failed to create auth request: %w", err)
	}

	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return nil, fmt.Errorf("failed to authenticate: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("authentication failed: status %d", resp.StatusCode)
	}

	var token IRSToken
	if err := json.NewDecoder(resp.Body).Decode(&token); err != nil {
		return nil, fmt.Errorf("failed to decode token: %w", err)
	}

	token.ExpiresAt = time.Now().Add(time.Duration(token.ExpiresIn) * time.Second)

	return &token, nil
}

// RefreshToken refreshes an IRS access token
func (c *IRSClient) RefreshToken(ctx context.Context, token *IRSToken) (*IRSToken, error) {
	// IRS typically uses the same endpoint for refresh
	return c.Authenticate(ctx)
}

// doRequest makes an authenticated request to IRS API
func (c *IRSClient) doRequest(ctx context.Context, token *IRSToken, method, path string, body interface{}) (*http.Response, error) {
	if err := c.rateLimiter.Wait(ctx); err != nil {
		return nil, fmt.Errorf("rate limit exceeded: %w", err)
	}

	var bodyReader *bytes.Buffer
	if body != nil {
		jsonBody, err := json.Marshal(body)
		if err != nil {
			return nil, fmt.Errorf("failed to marshal request body: %w", err)
		}
		bodyReader = bytes.NewBuffer(jsonBody)
	} else {
		bodyReader = bytes.NewBuffer(nil)
	}

	url := c.config.APIBaseURL + path
	req, err := http.NewRequestWithContext(ctx, method, url, bodyReader)
	if err != nil {
		return nil, fmt.Errorf("failed to create request: %w", err)
	}

	req.Header.Set("Authorization", "Bearer "+token.AccessToken)
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-TCC", c.config.TCC)
	req.Header.Set("X-ETIN", c.config.ETIN)

	return c.httpClient.Do(req)
}

// Generate1098T generates a 1098-T form
func (c *IRSClient) Generate1098T(ctx context.Context, data *Form1098TData) (*GeneratedForm1098T, error) {
	// Validate required fields
	if err := c.validate1098TData(data); err != nil {
		return nil, fmt.Errorf("validation failed: %w", err)
	}

	// Generate form ID if not provided
	if data.FormID == "" {
		data.FormID = uuid.New().String()
	}

	// Generate control number
	controlNumber := c.generateControlNumber(data.TaxYear)

	// In a real implementation, you would submit to IRS AIR system
	// For this mock, we return a generated form
	form := &GeneratedForm1098T{
		FormID:        data.FormID,
		TaxYear:       data.TaxYear,
		ControlNumber: controlNumber,
		GeneratedAt:   time.Now(),
		Status:        "Generated",
	}

	return form, nil
}

// Submit1098T submits 1098-T forms to the IRS
func (c *IRSClient) Submit1098T(ctx context.Context, forms []Form1098TData) (*SubmissionResult, error) {
	if _, err := c.Authenticate(ctx); err != nil {
		return nil, err
	}

	submissionID := uuid.New().String()
	result := &SubmissionResult{
		SubmissionID:  submissionID,
		SubmittedAt:   time.Now(),
		TotalForms:    len(forms),
		AcceptedForms: 0,
		RejectedForms: 0,
		PendingForms:  len(forms),
		Errors:        []SubmissionError{},
	}

	// In production, this would submit to IRS AIR API
	// For now, simulate processing
	for _, form := range forms {
		if err := c.validate1098TData(&form); err != nil {
			result.RejectedForms++
			result.PendingForms--
			result.Errors = append(result.Errors, SubmissionError{
				FormID:       form.FormID,
				ErrorCode:    "VALIDATION_ERROR",
				ErrorMessage: err.Error(),
			})
		} else {
			result.AcceptedForms++
			result.PendingForms--
		}
	}

	return result, nil
}

// GetSubmissionStatus retrieves submission status
func (c *IRSClient) GetSubmissionStatus(ctx context.Context, submissionID string) (*SubmissionStatus, error) {
	token, err := c.Authenticate(ctx)
	if err != nil {
		return nil, err
	}

	resp, err := c.doRequest(ctx, token, "GET", "/submissions/"+submissionID, nil)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("failed to get submission status: status %d", resp.StatusCode)
	}

	var status SubmissionStatus
	if err := json.NewDecoder(resp.Body).Decode(&status); err != nil {
		return nil, fmt.Errorf("failed to decode response: %w", err)
	}

	return &status, nil
}

// GetFormStatus retrieves individual form status
func (c *IRSClient) GetFormStatus(ctx context.Context, formID string) (*FormStatus, error) {
	token, err := c.Authenticate(ctx)
	if err != nil {
		return nil, err
	}

	resp, err := c.doRequest(ctx, token, "GET", "/forms/"+formID, nil)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("failed to get form status: status %d", resp.StatusCode)
	}

	var status FormStatus
	if err := json.NewDecoder(resp.Body).Decode(&status); err != nil {
		return nil, fmt.Errorf("failed to decode response: %w", err)
	}

	return &status, nil
}

// Correct1098T submits a corrected 1098-T form
func (c *IRSClient) Correct1098T(ctx context.Context, originalFormID string, corrections *Form1098TData) (*GeneratedForm1098T, error) {
	corrections.CorrectedForm = true
	corrections.FormID = "" // New form ID for correction

	return c.Generate1098T(ctx, corrections)
}

// VerifyEIN verifies an Employer Identification Number
func (c *IRSClient) VerifyEIN(ctx context.Context, ein, name string) (*EINVerificationResult, error) {
	if err := c.rateLimiter.Wait(ctx); err != nil {
		return nil, fmt.Errorf("rate limit exceeded: %w", err)
	}

	// EIN format: XX-XXXXXXX
	ein = strings.ReplaceAll(ein, "-", "")
	if len(ein) != 9 {
		return nil, fmt.Errorf("invalid EIN format")
	}

	// In production, this would call the IRS EIN verification service
	// For now, return a mock result
	result := &EINVerificationResult{
		EIN:        ein,
		Name:       name,
		Verified:   true,
		MatchLevel: "Exact",
		VerifiedAt: time.Now(),
	}

	return result, nil
}

// BatchVerifyEIN verifies multiple EINs
func (c *IRSClient) BatchVerifyEIN(ctx context.Context, entities []EINEntity) ([]EINVerificationResult, error) {
	results := make([]EINVerificationResult, len(entities))
	
	for i, entity := range entities {
		result, err := c.VerifyEIN(ctx, entity.EIN, entity.Name)
		if err != nil {
			results[i] = EINVerificationResult{
				EIN:          entity.EIN,
				Name:         entity.Name,
				Verified:     false,
				ErrorMessage: err.Error(),
				VerifiedAt:   time.Now(),
			}
		} else {
			results[i] = *result
		}
	}

	return results, nil
}

// ValidateDonationReceipt validates a donation receipt
func (c *IRSClient) ValidateDonationReceipt(ctx context.Context, receipt *DonationReceipt) (*IRSValidationResult, error) {
	result := &IRSValidationResult{
		ReceiptID:   receipt.ReceiptID,
		Valid:       true,
		ValidatedAt: time.Now(),
		Issues:      []ValidationIssue{},
	}

	// Validate required fields
	if receipt.SchoolTIN == "" {
		result.Issues = append(result.Issues, ValidationIssue{
			Severity: "Error",
			Field:    "school_tin",
			Message:  "School TIN is required",
		})
		result.Valid = false
	}

	if receipt.DonorName.First == "" || receipt.DonorName.Last == "" {
		result.Issues = append(result.Issues, ValidationIssue{
			Severity: "Error",
			Field:    "donor_name",
			Message:  "Donor first and last name are required",
		})
		result.Valid = false
	}

	if receipt.Amount <= 0 {
		result.Issues = append(result.Issues, ValidationIssue{
			Severity: "Error",
			Field:    "amount",
			Message:  "Donation amount must be greater than zero",
		})
		result.Valid = false
	}

	if receipt.DonationType == "Property" && receipt.PropertyDesc == "" {
		result.Issues = append(result.Issues, ValidationIssue{
			Severity: "Warning",
			Field:    "property_description",
			Message:  "Property description recommended for non-cash donations",
		})
	}

	// Check quid pro quo rules
	if receipt.QuidProQuo > 0 {
		if receipt.QuidProQuo >= receipt.Amount {
			result.Issues = append(result.Issues, ValidationIssue{
				Severity: "Error",
				Field:    "quid_pro_quo",
				Message:  "Quid pro quo amount cannot equal or exceed donation amount",
			})
			result.Valid = false
		}
		if receipt.Amount <= 75 && receipt.QuidProQuo > 0 {
			result.Issues = append(result.Issues, ValidationIssue{
				Severity: "Warning",
				Field:    "quid_pro_quo",
				Message:  "Quid pro quo disclosure not required for donations under $75",
			})
		}
	}

	return result, nil
}

// GenerateTransmittalFile generates an IRS 1096/1094 transmittal file
func (c *IRSClient) GenerateTransmittalFile(ctx context.Context, taxYear int, forms []Form1098TData) ([]byte, error) {
	var buf bytes.Buffer
	
	// Generate in pipe-delimited format for IRS FIRE system
	writer := csv.NewWriter(&buf)
	writer.Comma = '|'

	// Write transmitter record
	transmitterRecord := []string{
		"T",                                      // Record Type
		c.config.TCC,                             // TCC
		c.config.TIN,                             // Transmitter TIN
		"",                                       // Blank
		"School Information System",              // Transmitter Name
		"",                                       // Name Continuation
		"123 Main St",                           // Street Address
		"",                                       // Street Address 2
		"City",                                   // City
		"ST",                                     // State
		"12345",                                  // ZIP
		strconv.Itoa(len(forms)),                 // Total Number of Payees
		"James Smith",                           // Contact Name
		"555-0100",                              // Contact Phone
		"jsmith@school.edu",                     // Contact Email
	}
	
	if err := writer.Write(transmitterRecord); err != nil {
		return nil, fmt.Errorf("failed to write transmitter record: %w", err)
	}

	// Write payer (school) record
	if len(forms) > 0 {
		form := forms[0]
		payerRecord := []string{
			"A",                                      // Record Type
			form.SchoolTIN,                          // Payer TIN
			form.SchoolName,                         // Payer Name
			form.SchoolAddress.Street1,              // Street Address
			"",                                       // Street Address 2
			form.SchoolAddress.City,                 // City
			form.SchoolAddress.State,                // State
			form.SchoolAddress.ZIP,                  // ZIP
			form.SchoolPhone,                        // Phone
		}
		
		if err := writer.Write(payerRecord); err != nil {
			return nil, fmt.Errorf("failed to write payer record: %w", err)
		}
	}

	// Write payee (student) records
	for _, form := range forms {
		payeeRecord := []string{
			"B",                                      // Record Type
			"",                                       // Payment Year (blank for current)
			"1",                                      // Corrected Return Indicator
			"",                                       // Name Control
			"2",                                      // Type of TIN (2 = SSN)
			form.StudentTIN,                         // Payee TIN
			fmt.Sprintf("%s %s", form.StudentName.First, form.StudentName.Last), // Payee Name
			"",                                       // Name Continuation
			"",                                       // Street Address (optional for students)
			"",                                       // Street Address 2
			"",                                       // City
			"",                                       // State
			"",                                       // ZIP
			fmt.Sprintf("%.2f", form.PaymentsReceived), // Box 1
			"",                                       // Box 2 (deprecated)
			"",                                       // Blank
			"",                                       // Blank
			fmt.Sprintf("%.2f", form.AdjustmentsPriorYear), // Box 4
			fmt.Sprintf("%.2f", form.ScholarshipsGrants),   // Box 5
			fmt.Sprintf("%.2f", form.AdjustmentsScholarships), // Box 6
			"",                                       // Box 7 (blank for current forms)
			boolToCheck(form.HalfTimeStudent),       // Box 8
			boolToCheck(form.GraduateStudent),       // Box 9
			"",                                       // Blank
			fmt.Sprintf("%.2f", form.InsuranceReimbursements), // Box 10
			form.StudentAccountNumber,               // Account Number
		}

		if err := writer.Write(payeeRecord); err != nil {
			return nil, fmt.Errorf("failed to write payee record: %w", err)
		}
	}

	// Write end of file record
	eofRecord := []string{
		"C",                                      // Record Type
		strconv.Itoa(len(forms) + 2),             // Total Number of Records
	}
	
	if err := writer.Write(eofRecord); err != nil {
		return nil, fmt.Errorf("failed to write EOF record: %w", err)
	}

	writer.Flush()
	return buf.Bytes(), nil
}

// ParseAcknowledgmentFile parses an IRS acknowledgment file
func (c *IRSClient) ParseAcknowledgmentFile(ctx context.Context, data []byte) (*AcknowledgmentFile, error) {
	reader := csv.NewReader(bytes.NewReader(data))
	reader.Comma = '|'

	records, err := reader.ReadAll()
	if err != nil {
		return nil, fmt.Errorf("failed to parse acknowledgment file: %w", err)
	}

	ackFile := &AcknowledgmentFile{
		Records: []AckRecord{},
	}

	for i, record := range records {
		if len(record) == 0 {
			continue
		}

		switch record[0] {
		case "1": // Transmitter record
			if len(record) >= 4 {
				ackFile.TransmitterTIN = record[2]
				ackFile.TCC = record[3]
			}
		case "2": // Acceptance/Rejection summary
			if len(record) >= 5 {
				ackFile.TotalRecords, _ = strconv.Atoi(record[1])
				ackFile.AcceptedRecords, _ = strconv.Atoi(record[2])
				ackFile.ErrorRecords, _ = strconv.Atoi(record[3])
			}
		case "A", "E": // Individual record status (A=Accepted, E=Error)
			ackRecord := AckRecord{
				RecordNumber: i + 1,
				Status:       record[0],
			}
			if len(record) >= 4 {
				ackRecord.PayeeTIN = record[1]
				ackRecord.PayeeName = record[2]
				ackRecord.ControlNumber = record[3]
			}
			if record[0] == "E" && len(record) >= 5 {
				ackRecord.Errors = strings.Split(record[4], ";")
			}
			ackFile.Records = append(ackFile.Records, ackRecord)
		}
	}

	return ackFile, nil
}

// Helper methods

func (c *IRSClient) validate1098TData(data *Form1098TData) error {
	if data.TaxYear == 0 {
		return fmt.Errorf("tax year is required")
	}
	if data.SchoolTIN == "" {
		return fmt.Errorf("school TIN is required")
	}
	if data.SchoolName == "" {
		return fmt.Errorf("school name is required")
	}
	if data.StudentTIN == "" {
		return fmt.Errorf("student TIN is required")
	}
	if data.StudentName.First == "" || data.StudentName.Last == "" {
		return fmt.Errorf("student first and last name are required")
	}
	
	// Validate TIN format
	if len(data.StudentTIN) != 9 && len(data.StudentTIN) != 11 {
		return fmt.Errorf("invalid student TIN format")
	}
	
	return nil
}

func (c *IRSClient) generateControlNumber(taxYear int) string {
	// Format: YYYY-XXXXXXXX where X is unique identifier
	return fmt.Sprintf("%d-%s", taxYear, uuid.New().String()[:8])
}

func boolToCheck(b bool) string {
	if b {
		return "X"
	}
	return ""
}

// Ensure IRSClient implements IRSClientInterface
var _ IRSClientInterface = (*IRSClient)(nil)

// TaxDocumentService provides high-level tax document functionality
type TaxDocumentService struct {
	irsClient IRSClientInterface
}

// NewTaxDocumentService creates a new tax document service
func NewTaxDocumentService(irsClient IRSClientInterface) *TaxDocumentService {
	return &TaxDocumentService{irsClient: irsClient}
}

// GenerateAndSubmit1098T generates and submits 1098-T forms for students
func (s *TaxDocumentService) GenerateAndSubmit1098T(ctx context.Context, taxYear int, students []StudentTuitionData) (*SubmissionResult, error) {
	forms := make([]Form1098TData, len(students))
	
	for i, student := range students {
		forms[i] = Form1098TData{
			TaxYear:               taxYear,
			SchoolTIN:             student.SchoolTIN,
			SchoolName:            student.SchoolName,
			SchoolAddress:         student.SchoolAddress,
			SchoolPhone:           student.SchoolPhone,
			StudentTIN:            student.StudentTIN,
			StudentName:           student.StudentName,
			StudentAddress:        student.StudentAddress,
			StudentAccountNumber:  student.StudentID,
			PaymentsReceived:      student.PaymentsReceived,
			ScholarshipsGrants:    student.ScholarshipsGrants,
			AdjustmentsPriorYear:  student.AdjustmentsPriorYear,
			AdjustmentsScholarships: student.AdjustmentsScholarships,
			InsuranceReimbursements: student.InsuranceReimbursements,
			GraduateStudent:       student.GraduateStudent,
			HalfTimeStudent:       student.HalfTimeStudent,
		}
	}

	return s.irsClient.Submit1098T(ctx, forms)
}

// StudentTuitionData represents student tuition data for 1098-T generation
type StudentTuitionData struct {
	StudentID               string
	SchoolTIN               string
	SchoolName              string
	SchoolAddress           Address
	SchoolPhone             string
	StudentTIN              string
	StudentName             Name
	StudentAddress          Address
	PaymentsReceived        float64
	ScholarshipsGrants      float64
	AdjustmentsPriorYear    float64
	AdjustmentsScholarships float64
	InsuranceReimbursements float64
	GraduateStudent         bool
	HalfTimeStudent         bool
}
