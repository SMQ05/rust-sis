package integrations

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"time"

	"github.com/google/uuid"
)

// EdFiConfig holds Ed-Fi API configuration
type EdFiConfig struct {
	BaseURL        string
	ClientID       string
	ClientSecret   string
	SchoolYear     int
	APIVersion     string // "v3.3", "v5.0", etc.
	OAuthURL       string
	Namespace      string
	PageSize       int
}

// EdFiClientInterface defines the interface for Ed-Fi operations
type EdFiClientInterface interface {
	// Authentication
	GetAccessToken(ctx context.Context) (string, error)
	RefreshToken(ctx context.Context) error

	// Student operations
	GetStudents(ctx context.Context, offset, limit int) ([]EdFiStudent, error)
	GetStudent(ctx context.Context, studentUniqueID string) (*EdFiStudent, error)
	CreateStudent(ctx context.Context, student *EdFiStudent) error
	UpdateStudent(ctx context.Context, studentUniqueID string, student *EdFiStudent) error
	DeleteStudent(ctx context.Context, studentUniqueID string) error

	// Enrollment operations
	GetStudentSchoolAssociations(ctx context.Context, studentUniqueID string) ([]EdFiStudentSchoolAssociation, error)
	CreateStudentSchoolAssociation(ctx context.Context, association *EdFiStudentSchoolAssociation) error
	UpdateEnrollment(ctx context.Context, studentUniqueID string, association *EdFiStudentSchoolAssociation) error

	// Assessment operations
	GetStudentAssessments(ctx context.Context, studentUniqueID string) ([]EdFiStudentAssessment, error)
	CreateStudentAssessment(ctx context.Context, assessment *EdFiStudentAssessment) error
	GetAssessments(ctx context.Context) ([]EdFiAssessment, error)

	// Academic record operations
	GetCourseTranscripts(ctx context.Context, studentUniqueID string) ([]EdFiCourseTranscript, error)
	CreateCourseTranscript(ctx context.Context, transcript *EdFiCourseTranscript) error
	
	// Bulk operations
	BulkUpload(ctx context.Context, resourceType string, data []byte) (*BulkUploadResult, error)
	GetBulkUploadStatus(ctx context.Context, uploadID string) (*BulkUploadStatus, error)

	// Change queries (for incremental sync)
	GetChanges(ctx context.Context, resourceType string, since time.Time, offset, limit int) ([]EdFiChange, error)

	// Descriptors
	GetDescriptors(ctx context.Context, descriptorName string) ([]EdFiDescriptor, error)
}

// EdFiClient handles Ed-Fi API operations
type EdFiClient struct {
	config      *EdFiConfig
	httpClient  *http.Client
	rateLimiter *RateLimiter
	accessToken string
	tokenExpiry time.Time
}

// EdFiStudent represents a student in Ed-Fi format
type EdFiStudent struct {
	StudentUniqueID           string                  `json:"studentUniqueId"`
	PersonalTitlePrefix       string                  `json:"personalTitlePrefix,omitempty"`
	FirstName                 string                  `json:"firstName"`
	MiddleName                string                  `json:"middleName,omitempty"`
	LastSurname               string                  `json:"lastSurname"`
	GenerationCodeSuffix      string                  `json:"generationCodeSuffix,omitempty"`
	MaidenName                string                  `json:"maidenName,omitempty"`
	BirthDate                 string                  `json:"birthDate"`
	BirthSexDescriptor        string                  `json:"birthSexDescriptor,omitempty"`
	CitizenshipStatusDescriptor string                `json:"citizenshipStatusDescriptor,omitempty"`
	StudentIdentifications    []EdFiStudentIdentification `json:"studentIdentifications,omitempty"`
	ElectronicMails           []EdFiElectronicMail      `json:"electronicMails,omitempty"`
	Telephones                []EdFiTelephone           `json:"telephones,omitempty"`
	Languages                 []EdFiLanguage            `json:"languages,omitempty"`
	RaceDescriptors           []string                  `json:"raceDescriptors,omitempty"`
	HispanicLatinoEthnicity   bool                      `json:"hispanicLatinoEthnicity,omitempty"`
	Addresses                 []EdFiAddress             `json:"addresses,omitempty"`
}

// EdFiStudentIdentification represents a student identification code
type EdFiStudentIdentification struct {
	AssigningOrganizationIdentificationCode string `json:"assigningOrganizationIdentificationCode,omitempty"`
	IdentificationCode                      string `json:"identificationCode"`
	StudentIdentificationSystemDescriptor   string `json:"studentIdentificationSystemDescriptor"`
}

// EdFiElectronicMail represents an email address
type EdFiElectronicMail struct {
	ElectronicMailAddress string `json:"electronicMailAddress"`
	ElectronicMailTypeDescriptor string `json:"electronicMailTypeDescriptor"`
	PrimaryEmailAddressIndicator bool   `json:"primaryEmailAddressIndicator,omitempty"`
}

// EdFiTelephone represents a phone number
type EdFiTelephone struct {
	TelephoneNumber string `json:"telephoneNumber"`
	TelephoneNumberTypeDescriptor string `json:"telephoneNumberTypeDescriptor"`
	PrimaryTelephoneNumberIndicator bool `json:"primaryTelephoneNumberIndicator,omitempty"`
}

// EdFiLanguage represents a language
type EdFiLanguage struct {
	LanguageDescriptor string `json:"languageDescriptor"`
	Uses               []EdFiLanguageUse `json:"uses,omitempty"`
}

// EdFiLanguageUse represents language usage
type EdFiLanguageUse struct {
	LanguageUseDescriptor string `json:"languageUseDescriptor"`
}

// EdFiAddress represents an address
type EdFiAddress struct {
	AddressTypeDescriptor string `json:"addressTypeDescriptor"`
	StreetNumberName      string `json:"streetNumberName"`
	ApartmentRoomSuiteNumber string `json:"apartmentRoomSuiteNumber,omitempty"`
	City                  string `json:"city"`
	StateAbbreviationDescriptor string `json:"stateAbbreviationDescriptor"`
	PostalCode            string `json:"postalCode"`
	NameOfCounty          string `json:"nameOfCounty,omitempty"`
}

// EdFiStudentSchoolAssociation represents a student enrollment
type EdFiStudentSchoolAssociation struct {
	SchoolReference                   EdFiSchoolReference  `json:"schoolReference"`
	StudentReference                  EdFiStudentReference `json:"studentReference"`
	EntryDate                         string               `json:"entryDate"`
	EntryGradeLevelDescriptor         string               `json:"entryGradeLevelDescriptor"`
	EntryTypeDescriptor               string               `json:"entryTypeDescriptor,omitempty"`
	ExitWithdrawDate                  string               `json:"exitWithdrawDate,omitempty"`
	ExitWithdrawTypeDescriptor        string               `json:"exitWithdrawTypeDescriptor,omitempty"`
	ResidencyStatusDescriptor         string               `json:"residencyStatusDescriptor,omitempty"`
	PrimarySchool                     bool                 `json:"primarySchool,omitempty"`
	SchoolChoiceTransfer              bool                 `json:"schoolChoiceTransfer,omitempty"`
	EducationPlans                    []string             `json:"educationPlans,omitempty"`
}

// EdFiSchoolReference represents a school reference
type EdFiSchoolReference struct {
	SchoolID int `json:"schoolId"`
}

// EdFiStudentReference represents a student reference
type EdFiStudentReference struct {
	StudentUniqueID string `json:"studentUniqueId"`
}

// EdFiAssessment represents an assessment
type EdFiAssessment struct {
	AssessmentIdentifier string `json:"assessmentIdentifier"`
	Namespace            string `json:"namespace"`
	AssessmentTitle      string `json:"assessmentTitle"`
	AssessmentVersion    int    `json:"assessmentVersion,omitempty"`
	AssessmentCategoryDescriptor string `json:"assessmentCategoryDescriptor,omitempty"`
	AssessmentForm         string `json:"assessmentForm,omitempty"`
	AssessmentFamily       string `json:"assessmentFamily,omitempty"`
}

// EdFiStudentAssessment represents a student assessment result
type EdFiStudentAssessment struct {
	AssessmentReference     EdFiAssessmentReference `json:"assessmentReference"`
	StudentReference        EdFiStudentReference    `json:"studentReference"`
	StudentAssessmentIdentifier string              `json:"studentAssessmentIdentifier"`
	AdministrationDate          string              `json:"administrationDate"`
	AdministrationEndDate       string              `json:"administrationEndDate,omitempty"`
	EventDescription            string              `json:"eventDescription,omitempty"`
	SerialNumber                string              `json:"serialNumber,omitempty"`
	StudentScoreAssociations    []EdFiStudentScore  `json:"studentScoreAssociations,omitempty"`
	StudentObjectiveAssessments []EdFiStudentObjectiveAssessment `json:"studentObjectiveAssessments,omitempty"`
	PerformanceLevels           []EdFiPerformanceLevel `json:"performanceLevels,omitempty"`
}

// EdFiAssessmentReference represents an assessment reference
type EdFiAssessmentReference struct {
	AssessmentIdentifier string `json:"assessmentIdentifier"`
	Namespace            string `json:"namespace"`
}

// EdFiStudentScore represents a score
type EdFiStudentScore struct {
	AssessmentReportingMethodDescriptor string  `json:"assessmentReportingMethodDescriptor"`
	ResultDatatypeTypeDescriptor        string  `json:"resultDatatypeTypeDescriptor"`
	Result                              string  `json:"result"`
}

// EdFiStudentObjectiveAssessment represents an objective assessment
type EdFiStudentObjectiveAssessment struct {
	ObjectiveAssessmentReference EdFiObjectiveAssessmentReference `json:"objectiveAssessmentReference"`
	StudentScoreAssociations     []EdFiStudentScore               `json:"studentScoreAssociations,omitempty"`
}

// EdFiObjectiveAssessmentReference represents an objective assessment reference
type EdFiObjectiveAssessmentReference struct {
	AssessmentIdentifier string `json:"assessmentIdentifier"`
	IdentificationCode   string `json:"identificationCode"`
	Namespace            string `json:"namespace"`
}

// EdFiPerformanceLevel represents a performance level
type EdFiPerformanceLevel struct {
	AssessmentReportingMethodDescriptor string `json:"assessmentReportingMethodDescriptor"`
	PerformanceLevelDescriptor          string `json:"performanceLevelDescriptor"`
	PerformanceLevelMet                 bool   `json:"performanceLevelMet"`
}

// EdFiCourseTranscript represents a course transcript entry
type EdFiCourseTranscript struct {
	EducationOrganizationReference EdFiEducationOrganizationReference `json:"educationOrganizationReference"`
	StudentReference               EdFiStudentReference               `json:"studentReference"`
	CourseReference                EdFiCourseReference                `json:"courseReference"`
	CourseAttemptResultDescriptor  string                             `json:"courseAttemptResultDescriptor"`
	EarnedCredits                  EdFiCredits                        `json:"earnedCredits,omitempty"`
	AttemptedCredits               EdFiCredits                        `json:"attemptedCredits,omitempty"`
	FinalLetterGradeEarned         string                             `json:"finalLetterGradeEarned,omitempty"`
	FinalNumericGradeEarned        float64                            `json:"finalNumericGradeEarned,omitempty"`
	MethodCreditEarnedDescriptor   string                             `json:"methodCreditEarnedDescriptor,omitempty"`
	WhenTakenGradeLevelDescriptor  string                             `json:"whenTakenGradeLevelDescriptor,omitempty"`
}

// EdFiEducationOrganizationReference represents an education organization reference
type EdFiEducationOrganizationReference struct {
	EducationOrganizationID int `json:"educationOrganizationId"`
}

// EdFiCourseReference represents a course reference
type EdFiCourseReference struct {
	CourseCode  string `json:"courseCode"`
	EducationOrganizationID int `json:"educationOrganizationId"`
}

// EdFiCredits represents credit information
type EdFiCredits struct {
	Credit float64 `json:"credit"`
	CreditTypeDescriptor string `json:"creditTypeDescriptor,omitempty"`
	CreditConversion     float64 `json:"creditConversion,omitempty"`
}

// EdFiDescriptor represents an Ed-Fi descriptor
type EdFiDescriptor struct {
	Namespace          string `json:"namespace"`
	CodeValue          string `json:"codeValue"`
	ShortDescription   string `json:"shortDescription"`
	Description        string `json:"description,omitempty"`
}

// EdFiChange represents a change entry for incremental sync
type EdFiChange struct {
	ID        string          `json:"id"`
	ChangeType string         `json:"changeType"` // Create, Update, Delete
	OldValue  json.RawMessage `json:"oldValue,omitempty"`
	NewValue  json.RawMessage `json:"newValue,omitempty"`
	Timestamp time.Time       `json:"timestamp"`
}

// BulkUploadResult represents bulk upload result
type BulkUploadResult struct {
	UploadID  string    `json:"uploadId"`
	Status    string    `json:"status"`
	Submitted time.Time `json:"submitted"`
}

// BulkUploadStatus represents bulk upload status
type BulkUploadStatus struct {
	UploadID       string    `json:"uploadId"`
	Status         string    `json:"status"` // Pending, InProgress, Completed, Failed
	TotalRecords   int       `json:"totalRecords"`
	ProcessedCount int       `json:"processedCount"`
	SuccessCount   int       `json:"successCount"`
	ErrorCount     int       `json:"errorCount"`
	Errors         []BulkError `json:"errors,omitempty"`
	StartedAt      time.Time `json:"startedAt,omitempty"`
	CompletedAt    time.Time `json:"completedAt,omitempty"`
}

// BulkError represents a bulk processing error
type BulkError struct {
	RecordNumber int    `json:"recordNumber"`
	ErrorMessage string `json:"errorMessage"`
}

// NewEdFiClient creates a new Ed-Fi client
func NewEdFiClient(config *EdFiConfig) *EdFiClient {
	if config.PageSize == 0 {
		config.PageSize = 100
	}
	if config.APIVersion == "" {
		config.APIVersion = "v3.3"
	}

	return &EdFiClient{
		config:      config,
		httpClient:  &http.Client{Timeout: 60 * time.Second},
		rateLimiter: NewRateLimiter(100, time.Minute), // Ed-Fi typically has rate limits
	}
}

// GetAccessToken retrieves an OAuth access token
func (c *EdFiClient) GetAccessToken(ctx context.Context) (string, error) {
	if c.accessToken != "" && time.Now().Before(c.tokenExpiry) {
		return c.accessToken, nil
	}

	oauthURL := c.config.OAuthURL
	if oauthURL == "" {
		oauthURL = c.config.BaseURL + "/oauth/token"
	}

	data := fmt.Sprintf("grant_type=client_credentials&client_id=%s&client_secret=%s",
		c.config.ClientID, c.config.ClientSecret)

	req, err := http.NewRequestWithContext(ctx, "POST", oauthURL, bytes.NewBufferString(data))
	if err != nil {
		return "", fmt.Errorf("failed to create token request: %w", err)
	}

	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return "", fmt.Errorf("failed to request token: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return "", fmt.Errorf("failed to get access token: status %d", resp.StatusCode)
	}

	var result struct {
		AccessToken string `json:"access_token"`
		ExpiresIn   int    `json:"expires_in"`
		TokenType   string `json:"token_type"`
	}

	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return "", fmt.Errorf("failed to decode token response: %w", err)
	}

	c.accessToken = result.AccessToken
	c.tokenExpiry = time.Now().Add(time.Duration(result.ExpiresIn-60) * time.Second)

	return c.accessToken, nil
}

// RefreshToken forces a token refresh
func (c *EdFiClient) RefreshToken(ctx context.Context) error {
	c.accessToken = ""
	_, err := c.GetAccessToken(ctx)
	return err
}

// doRequest makes an authenticated request to Ed-Fi API
func (c *EdFiClient) doRequest(ctx context.Context, method, path string, body interface{}) (*http.Response, error) {
	if err := c.rateLimiter.Wait(ctx); err != nil {
		return nil, fmt.Errorf("rate limit exceeded: %w", err)
	}

	token, err := c.GetAccessToken(ctx)
	if err != nil {
		return nil, err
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

	url := fmt.Sprintf("%s/data/%s%s", c.config.BaseURL, c.config.APIVersion, path)
	req, err := http.NewRequestWithContext(ctx, method, url, bodyReader)
	if err != nil {
		return nil, fmt.Errorf("failed to create request: %w", err)
	}

	req.Header.Set("Authorization", "Bearer "+token)
	req.Header.Set("Content-Type", "application/json")

	return c.httpClient.Do(req)
}

// GetStudents retrieves students from Ed-Fi
func (c *EdFiClient) GetStudents(ctx context.Context, offset, limit int) ([]EdFiStudent, error) {
	if limit == 0 {
		limit = c.config.PageSize
	}

	path := fmt.Sprintf("/ed-fi/students?offset=%d&limit=%d", offset, limit)
	resp, err := c.doRequest(ctx, "GET", path, nil)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("failed to get students: status %d", resp.StatusCode)
	}

	var students []EdFiStudent
	if err := json.NewDecoder(resp.Body).Decode(&students); err != nil {
		return nil, fmt.Errorf("failed to decode response: %w", err)
	}

	return students, nil
}

// GetStudent retrieves a specific student
func (c *EdFiClient) GetStudent(ctx context.Context, studentUniqueID string) (*EdFiStudent, error) {
	path := fmt.Sprintf("/ed-fi/students/%s", studentUniqueID)
	resp, err := c.doRequest(ctx, "GET", path, nil)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("failed to get student: status %d", resp.StatusCode)
	}

	var student EdFiStudent
	if err := json.NewDecoder(resp.Body).Decode(&student); err != nil {
		return nil, fmt.Errorf("failed to decode response: %w", err)
	}

	return &student, nil
}

// CreateStudent creates a new student in Ed-Fi
func (c *EdFiClient) CreateStudent(ctx context.Context, student *EdFiStudent) error {
	resp, err := c.doRequest(ctx, "POST", "/ed-fi/students", student)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusCreated && resp.StatusCode != http.StatusOK {
		return fmt.Errorf("failed to create student: status %d", resp.StatusCode)
	}

	return nil
}

// UpdateStudent updates an existing student
func (c *EdFiClient) UpdateStudent(ctx context.Context, studentUniqueID string, student *EdFiStudent) error {
	path := fmt.Sprintf("/ed-fi/students/%s", studentUniqueID)
	resp, err := c.doRequest(ctx, "PUT", path, student)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusNoContent && resp.StatusCode != http.StatusOK {
		return fmt.Errorf("failed to update student: status %d", resp.StatusCode)
	}

	return nil
}

// DeleteStudent deletes a student
func (c *EdFiClient) DeleteStudent(ctx context.Context, studentUniqueID string) error {
	path := fmt.Sprintf("/ed-fi/students/%s", studentUniqueID)
	resp, err := c.doRequest(ctx, "DELETE", path, nil)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusNoContent && resp.StatusCode != http.StatusOK {
		return fmt.Errorf("failed to delete student: status %d", resp.StatusCode)
	}

	return nil
}

// GetStudentSchoolAssociations retrieves student enrollments
func (c *EdFiClient) GetStudentSchoolAssociations(ctx context.Context, studentUniqueID string) ([]EdFiStudentSchoolAssociation, error) {
	path := fmt.Sprintf("/ed-fi/studentSchoolAssociations?studentUniqueId=%s", studentUniqueID)
	resp, err := c.doRequest(ctx, "GET", path, nil)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("failed to get associations: status %d", resp.StatusCode)
	}

	var associations []EdFiStudentSchoolAssociation
	if err := json.NewDecoder(resp.Body).Decode(&associations); err != nil {
		return nil, fmt.Errorf("failed to decode response: %w", err)
	}

	return associations, nil
}

// CreateStudentSchoolAssociation creates a student enrollment
func (c *EdFiClient) CreateStudentSchoolAssociation(ctx context.Context, association *EdFiStudentSchoolAssociation) error {
	resp, err := c.doRequest(ctx, "POST", "/ed-fi/studentSchoolAssociations", association)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusCreated {
		return fmt.Errorf("failed to create association: status %d", resp.StatusCode)
	}

	return nil
}

// UpdateEnrollment updates a student enrollment
func (c *EdFiClient) UpdateEnrollment(ctx context.Context, studentUniqueID string, association *EdFiStudentSchoolAssociation) error {
	// Ed-Fi uses composite keys, so we need to identify the specific record
	// This is a simplified implementation
	return c.CreateStudentSchoolAssociation(ctx, association)
}

// GetStudentAssessments retrieves student assessment results
func (c *EdFiClient) GetStudentAssessments(ctx context.Context, studentUniqueID string) ([]EdFiStudentAssessment, error) {
	path := fmt.Sprintf("/ed-fi/studentAssessments?studentUniqueId=%s", studentUniqueID)
	resp, err := c.doRequest(ctx, "GET", path, nil)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("failed to get assessments: status %d", resp.StatusCode)
	}

	var assessments []EdFiStudentAssessment
	if err := json.NewDecoder(resp.Body).Decode(&assessments); err != nil {
		return nil, fmt.Errorf("failed to decode response: %w", err)
	}

	return assessments, nil
}

// CreateStudentAssessment creates a student assessment result
func (c *EdFiClient) CreateStudentAssessment(ctx context.Context, assessment *EdFiStudentAssessment) error {
	resp, err := c.doRequest(ctx, "POST", "/ed-fi/studentAssessments", assessment)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusCreated {
		return fmt.Errorf("failed to create assessment: status %d", resp.StatusCode)
	}

	return nil
}

// GetAssessments retrieves available assessments
func (c *EdFiClient) GetAssessments(ctx context.Context) ([]EdFiAssessment, error) {
	resp, err := c.doRequest(ctx, "GET", "/ed-fi/assessments", nil)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("failed to get assessments: status %d", resp.StatusCode)
	}

	var assessments []EdFiAssessment
	if err := json.NewDecoder(resp.Body).Decode(&assessments); err != nil {
		return nil, fmt.Errorf("failed to decode response: %w", err)
	}

	return assessments, nil
}

// GetCourseTranscripts retrieves course transcripts for a student
func (c *EdFiClient) GetCourseTranscripts(ctx context.Context, studentUniqueID string) ([]EdFiCourseTranscript, error) {
	path := fmt.Sprintf("/ed-fi/courseTranscripts?studentUniqueId=%s", studentUniqueID)
	resp, err := c.doRequest(ctx, "GET", path, nil)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("failed to get transcripts: status %d", resp.StatusCode)
	}

	var transcripts []EdFiCourseTranscript
	if err := json.NewDecoder(resp.Body).Decode(&transcripts); err != nil {
		return nil, fmt.Errorf("failed to decode response: %w", err)
	}

	return transcripts, nil
}

// CreateCourseTranscript creates a course transcript entry
func (c *EdFiClient) CreateCourseTranscript(ctx context.Context, transcript *EdFiCourseTranscript) error {
	resp, err := c.doRequest(ctx, "POST", "/ed-fi/courseTranscripts", transcript)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusCreated {
		return fmt.Errorf("failed to create transcript: status %d", resp.StatusCode)
	}

	return nil
}

// BulkUpload performs a bulk upload
func (c *EdFiClient) BulkUpload(ctx context.Context, resourceType string, data []byte) (*BulkUploadResult, error) {
	// Ed-Fi bulk upload typically uses a different endpoint or mechanism
	// This is a placeholder implementation
	return &BulkUploadResult{
		UploadID:  uuid.New().String(),
		Status:    "Pending",
		Submitted: time.Now(),
	}, nil
}

// GetBulkUploadStatus retrieves bulk upload status
func (c *EdFiClient) GetBulkUploadStatus(ctx context.Context, uploadID string) (*BulkUploadStatus, error) {
	// Placeholder implementation
	return &BulkUploadStatus{
		UploadID: uploadID,
		Status:   "Completed",
	}, nil
}

// GetChanges retrieves changes since a given time (for incremental sync)
func (c *EdFiClient) GetChanges(ctx context.Context, resourceType string, since time.Time, offset, limit int) ([]EdFiChange, error) {
	// Ed-Fi 3.x uses the Change Queries API
	path := fmt.Sprintf("/changeQueries/%s?changeVersion=%d&offset=%d&limit=%d",
		resourceType, since.Unix(), offset, limit)
	
	resp, err := c.doRequest(ctx, "GET", path, nil)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("failed to get changes: status %d", resp.StatusCode)
	}

	var changes []EdFiChange
	if err := json.NewDecoder(resp.Body).Decode(&changes); err != nil {
		return nil, fmt.Errorf("failed to decode response: %w", err)
	}

	return changes, nil
}

// GetDescriptors retrieves descriptors
func (c *EdFiClient) GetDescriptors(ctx context.Context, descriptorName string) ([]EdFiDescriptor, error) {
	path := fmt.Sprintf("/ed-fi/%sDescriptors", descriptorName)
	resp, err := c.doRequest(ctx, "GET", path, nil)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("failed to get descriptors: status %d", resp.StatusCode)
	}

	var descriptors []EdFiDescriptor
	if err := json.NewDecoder(resp.Body).Decode(&descriptors); err != nil {
		return nil, fmt.Errorf("failed to decode response: %w", err)
	}

	return descriptors, nil
}

// StateReportingService provides high-level state reporting functionality
type StateReportingService struct {
	edFiClient EdFiClientInterface
	namespace  string
}

// NewStateReportingService creates a new state reporting service
func NewStateReportingService(edFiClient EdFiClientInterface, namespace string) *StateReportingService {
	return &StateReportingService{
		edFiClient: edFiClient,
		namespace:  namespace,
	}
}

// SubmitEnrollmentReport submits an enrollment report
func (s *StateReportingService) SubmitEnrollmentReport(ctx context.Context, schoolYear int, students []StudentEnrollmentData) (*ReportingResult, error) {
	result := &ReportingResult{
		ReportType: "Enrollment",
		SubmittedAt: time.Now(),
		Details: make(map[string]interface{}),
	}

	var successCount, errorCount int
	var errors []string

	for _, student := range students {
		// Convert to Ed-Fi format
		edFiStudent := s.convertToEdFiStudent(&student)
		association := s.convertToEdFiAssociation(&student, schoolYear)

		// Submit to Ed-Fi
		if err := s.edFiClient.CreateStudent(ctx, edFiStudent); err != nil {
			errorCount++
			errors = append(errors, fmt.Sprintf("student %s: %v", student.StudentID, err))
			continue
		}

		if err := s.edFiClient.CreateStudentSchoolAssociation(ctx, association); err != nil {
			errorCount++
			errors = append(errors, fmt.Sprintf("enrollment %s: %v", student.StudentID, err))
			continue
		}

		successCount++
	}

	result.SuccessCount = successCount
	result.ErrorCount = errorCount
	result.Errors = errors
	result.Details["total_students"] = len(students)

	return result, nil
}

// SubmitTranscriptReport submits a transcript report
func (s *StateReportingService) SubmitTranscriptReport(ctx context.Context, schoolYear int, transcripts []TranscriptData) (*ReportingResult, error) {
	result := &ReportingResult{
		ReportType: "Transcript",
		SubmittedAt: time.Now(),
		Details: make(map[string]interface{}),
	}

	var successCount, errorCount int
	var errors []string

	for _, transcript := range transcripts {
		edFiTranscript := s.convertToEdFiTranscript(&transcript, schoolYear)

		if err := s.edFiClient.CreateCourseTranscript(ctx, edFiTranscript); err != nil {
			errorCount++
			errors = append(errors, fmt.Sprintf("transcript %s-%s: %v", 
				transcript.StudentID, transcript.CourseCode, err))
			continue
		}

		successCount++
	}

	result.SuccessCount = successCount
	result.ErrorCount = errorCount
	result.Errors = errors
	result.Details["total_transcripts"] = len(transcripts)

	return result, nil
}

// SubmitAssessmentReport submits an assessment report
func (s *StateReportingService) SubmitAssessmentReport(ctx context.Context, assessments []AssessmentData) (*ReportingResult, error) {
	result := &ReportingResult{
		ReportType: "Assessment",
		SubmittedAt: time.Now(),
		Details: make(map[string]interface{}),
	}

	var successCount, errorCount int
	var errors []string

	for _, assessment := range assessments {
		edFiAssessment := s.convertToEdFiStudentAssessment(&assessment)

		if err := s.edFiClient.CreateStudentAssessment(ctx, edFiAssessment); err != nil {
			errorCount++
			errors = append(errors, fmt.Sprintf("assessment %s-%s: %v",
				assessment.StudentID, assessment.AssessmentID, err))
			continue
		}

		successCount++
	}

	result.SuccessCount = successCount
	result.ErrorCount = errorCount
	result.Errors = errors
	result.Details["total_assessments"] = len(assessments)

	return result, nil
}

// ReportingResult represents a reporting operation result
type ReportingResult struct {
	ReportType   string                 `json:"report_type"`
	SuccessCount int                    `json:"success_count"`
	ErrorCount   int                    `json:"error_count"`
	SubmittedAt  time.Time              `json:"submitted_at"`
	Errors       []string               `json:"errors,omitempty"`
	Details      map[string]interface{} `json:"details,omitempty"`
}

// Data conversion types
type StudentEnrollmentData struct {
	StudentID       string
	FirstName       string
	LastName        string
	BirthDate       string
	GradeLevel      string
	SchoolID        int
	EntryDate       string
	EntryType       string
	ResidencyStatus string
	Gender          string
	Race            []string
	HispanicLatino  bool
	Email           string
	Phone           string
	Address         AddressData
}

type AddressData struct {
	Street     string
	City       string
	State      string
	PostalCode string
}

type TranscriptData struct {
	StudentID        string
	SchoolID         int
	CourseCode       string
	CourseTitle      string
	SchoolYear       int
	GradeLevel       string
	CreditsAttempted float64
	CreditsEarned    float64
	FinalGrade       string
	FinalScore       float64
}

type AssessmentData struct {
	StudentID           string
	AssessmentID        string
	AssessmentTitle     string
	AdministrationDate  string
	Score               float64
	PerformanceLevel    string
}

// Helper conversion methods
func (s *StateReportingService) convertToEdFiStudent(data *StudentEnrollmentData) *EdFiStudent {
	return &EdFiStudent{
		StudentUniqueID: data.StudentID,
		FirstName:       data.FirstName,
		LastSurname:     data.LastName,
		BirthDate:       data.BirthDate,
		BirthSexDescriptor: fmt.Sprintf("uri://ed-fi.org/SexDescriptor#%s", data.Gender),
		RaceDescriptors: data.Race,
		HispanicLatinoEthnicity: data.HispanicLatino,
		ElectronicMails: []EdFiElectronicMail{
			{
				ElectronicMailAddress: data.Email,
				ElectronicMailTypeDescriptor: "uri://ed-fi.org/ElectronicMailTypeDescriptor#Home",
			},
		},
		Telephones: []EdFiTelephone{
			{
				TelephoneNumber: data.Phone,
				TelephoneNumberTypeDescriptor: "uri://ed-fi.org/TelephoneNumberTypeDescriptor#Home",
			},
		},
		Addresses: []EdFiAddress{
			{
				AddressTypeDescriptor: "uri://ed-fi.org/AddressTypeDescriptor#Home",
				StreetNumberName:      data.Address.Street,
				City:                  data.Address.City,
				StateAbbreviationDescriptor: fmt.Sprintf("uri://ed-fi.org/StateAbbreviationDescriptor#%s", data.Address.State),
				PostalCode:            data.Address.PostalCode,
			},
		},
	}
}

func (s *StateReportingService) convertToEdFiAssociation(data *StudentEnrollmentData, schoolYear int) *EdFiStudentSchoolAssociation {
	return &EdFiStudentSchoolAssociation{
		SchoolReference: EdFiSchoolReference{
			SchoolID: data.SchoolID,
		},
		StudentReference: EdFiStudentReference{
			StudentUniqueID: data.StudentID,
		},
		EntryDate:                 data.EntryDate,
		EntryGradeLevelDescriptor: fmt.Sprintf("uri://ed-fi.org/GradeLevelDescriptor#%s", data.GradeLevel),
		EntryTypeDescriptor:       fmt.Sprintf("uri://ed-fi.org/EntryTypeDescriptor#%s", data.EntryType),
		ResidencyStatusDescriptor: fmt.Sprintf("uri://ed-fi.org/ResidencyStatusDescriptor#%s", data.ResidencyStatus),
		PrimarySchool:             true,
	}
}

func (s *StateReportingService) convertToEdFiTranscript(data *TranscriptData, schoolYear int) *EdFiCourseTranscript {
	return &EdFiCourseTranscript{
		EducationOrganizationReference: EdFiEducationOrganizationReference{
			EducationOrganizationID: data.SchoolID,
		},
		StudentReference: EdFiStudentReference{
			StudentUniqueID: data.StudentID,
		},
		CourseReference: EdFiCourseReference{
			CourseCode:              data.CourseCode,
			EducationOrganizationID: data.SchoolID,
		},
		CourseAttemptResultDescriptor: "uri://ed-fi.org/CourseAttemptResultDescriptor#Pass",
		EarnedCredits: EdFiCredits{
			Credit: data.CreditsEarned,
		},
		AttemptedCredits: EdFiCredits{
			Credit: data.CreditsAttempted,
		},
		FinalLetterGradeEarned: data.FinalGrade,
		FinalNumericGradeEarned: data.FinalScore,
	}
}

func (s *StateReportingService) convertToEdFiStudentAssessment(data *AssessmentData) *EdFiStudentAssessment {
	return &EdFiStudentAssessment{
		AssessmentReference: EdFiAssessmentReference{
			AssessmentIdentifier: data.AssessmentID,
			Namespace:            s.namespace,
		},
		StudentReference: EdFiStudentReference{
			StudentUniqueID: data.StudentID,
		},
		StudentAssessmentIdentifier: fmt.Sprintf("%s-%s", data.StudentID, data.AssessmentID),
		AdministrationDate:          data.AdministrationDate,
		StudentScoreAssociations: []EdFiStudentScore{
			{
				AssessmentReportingMethodDescriptor: "uri://ed-fi.org/AssessmentReportingMethodDescriptor#Raw score",
				ResultDatatypeTypeDescriptor:        "uri://ed-fi.org/ResultDatatypeTypeDescriptor#Integer",
				Result:                              fmt.Sprintf("%v", data.Score),
			},
		},
	}
}

// Ensure EdFiClient implements EdFiClientInterface
var _ EdFiClientInterface = (*EdFiClient)(nil)

// Common descriptor namespaces
const (
	EdFiSexDescriptor                = "uri://ed-fi.org/SexDescriptor"
	EdFiGradeLevelDescriptor         = "uri://ed-fi.org/GradeLevelDescriptor"
	EdFiEntryTypeDescriptor          = "uri://ed-fi.org/EntryTypeDescriptor"
	EdFiExitWithdrawTypeDescriptor   = "uri://ed-fi.org/ExitWithdrawTypeDescriptor"
	EdFiResidencyStatusDescriptor    = "uri://ed-fi.org/ResidencyStatusDescriptor"
	EdFiRaceDescriptor               = "uri://ed-fi.org/RaceDescriptor"
	EdFiLanguageDescriptor           = "uri://ed-fi.org/LanguageDescriptor"
	EdFiStateAbbreviationDescriptor  = "uri://ed-fi.org/StateAbbreviationDescriptor"
)
