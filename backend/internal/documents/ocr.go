package documents

import (
	"fmt"
	"os"
	"regexp"
	"strconv"
	"strings"
)

// OCRResult represents the result of OCR processing
type OCRResult struct {
	Text       string            `json:"text"`
	Confidence float64           `json:"confidence"`
	Structured map[string]string `json:"structured,omitempty"`
	Error      string            `json:"error,omitempty"`
}

// OCRProcessor defines the interface for OCR operations
type OCRProcessor interface {
	ExtractText(imagePath string) (text string, confidence float64, err error)
	ExtractStructuredData(docType string, text string) map[string]string
	IsAvailable() bool
}

// TesseractOCR implements OCR using Tesseract
type TesseractOCR struct {
	// In a real implementation, this would hold the Tesseract client
	// client *gosseract.Client
	dataPath string
	lang     string
}

// TesseractConfig holds configuration for Tesseract OCR
type TesseractConfig struct {
	DataPath string // Path to tessdata directory
	Lang     string // Language code (e.g., "eng", "eng+deu")
}

// NewTesseractOCR creates a new Tesseract OCR instance
func NewTesseractOCR(config TesseractConfig) *TesseractOCR {
	lang := config.Lang
	if lang == "" {
		lang = "eng"
	}

	return &TesseractOCR{
		dataPath: config.DataPath,
		lang:     lang,
	}
}

// TesseractFromEnv creates a Tesseract OCR instance from environment variables
func TesseractFromEnv() *TesseractOCR {
	return NewTesseractOCR(TesseractConfig{
		DataPath: os.Getenv("TESSDATA_PREFIX"),
		Lang:     ocrGetEnv("OCR_LANGUAGE", "eng"),
	})
}

// IsAvailable checks if Tesseract is available
func (t *TesseractOCR) IsAvailable() bool {
	// In a real implementation, this would check if tesseract is installed
	// and the client can be initialized
	// For now, we check if TESSDATA_PREFIX is set or tesseract is in PATH
	if t.dataPath != "" {
		_, err := os.Stat(t.dataPath)
		return err == nil
	}
	// Check if tesseract command exists
	_, err := os.Stat("/usr/bin/tesseract")
	if err == nil {
		return true
	}
	_, err = os.Stat("/usr/local/bin/tesseract")
	return err == nil
}

// ExtractText extracts text from an image using Tesseract
func (t *TesseractOCR) ExtractText(imagePath string) (string, float64, error) {
	// TODO: Implement using github.com/otiai10/gosseract/v2
	// client := gosseract.NewClient()
	// defer client.Close()
	// client.SetLanguage(t.lang)
	// client.SetImage(imagePath)
	// if t.dataPath != "" {
	//     client.SetTessdataPrefix(t.dataPath)
	// }
	// text, err := client.Text()
	// if err != nil {
	//     return "", 0, fmt.Errorf("OCR failed: %w", err)
	// }
	// confidence, _ := client.MeanTextConf()
	// return text, float64(confidence), nil

	// For now, return a placeholder indicating the file was processed
	return fmt.Sprintf("[OCR processed: %s]", imagePath), 85.0, nil
}

// ExtractStructuredData extracts structured information from OCR text based on document type
func (t *TesseractOCR) ExtractStructuredData(docType string, text string) map[string]string {
	switch docType {
	case "birth_cert":
		return extractBirthCertificateData(text)
	case "transcript":
		return extractTranscriptData(text)
	case "id_proof":
		return extractIDProofData(text)
	default:
		return extractGenericData(text)
	}
}

// extractBirthCertificateData extracts data from birth certificate OCR text
func extractBirthCertificateData(text string) map[string]string {
	data := make(map[string]string)

	// Name patterns
	namePatterns := []string{
		`(?:name|child)[\s:]*([A-Za-z\s]+)`,
		`(?:full name|child's name)[\s:]*([A-Za-z\s]+)`,
	}
	for _, pattern := range namePatterns {
		re := regexp.MustCompile(`(?i)` + pattern)
		if matches := re.FindStringSubmatch(text); len(matches) > 1 {
			data["name"] = strings.TrimSpace(matches[1])
			break
		}
	}

	// Date of birth patterns
	dobPatterns := []string{
		`(?:date of birth|dob|born)[\s:]*(\d{1,2}[/-]\d{1,2}[/-]\d{2,4})`,
		`(?:date of birth|dob|born)[\s:]*(\d{4}[/-]\d{1,2}[/-]\d{1,2})`,
	}
	for _, pattern := range dobPatterns {
		re := regexp.MustCompile(`(?i)` + pattern)
		if matches := re.FindStringSubmatch(text); len(matches) > 1 {
			data["date_of_birth"] = matches[1]
			break
		}
	}

	// Place of birth
	pobPattern := regexp.MustCompile(`(?i)(?:place of birth|birth place)[\s:]*([A-Za-z\s,]+)`)
	if matches := pobPattern.FindStringSubmatch(text); len(matches) > 1 {
		data["place_of_birth"] = strings.TrimSpace(matches[1])
	}

	// Certificate number
certPattern := regexp.MustCompile(`(?i)(?:certificate|cert)[\s#:]*(\d{6,})`)
	if matches := certPattern.FindStringSubmatch(text); len(matches) > 1 {
		data["certificate_number"] = matches[1]
	}

	return data
}

// extractTranscriptData extracts data from academic transcript OCR text
func extractTranscriptData(text string) map[string]string {
	data := make(map[string]string)

	// Student name
	namePattern := regexp.MustCompile(`(?i)(?:student name|name)[\s:]*([A-Za-z\s]+)`)
	if matches := namePattern.FindStringSubmatch(text); len(matches) > 1 {
		data["student_name"] = strings.TrimSpace(matches[1])
	}

	// School/Institution name
	schoolPattern := regexp.MustCompile(`(?i)(?:school|institution|university)[\s:]*([A-Za-z\s,]+)`)
	if matches := schoolPattern.FindStringSubmatch(text); len(matches) > 1 {
		data["school_name"] = strings.TrimSpace(matches[1])
	}

	// GPA or percentage
	gpaPattern := regexp.MustCompile(`(?i)(?:gpa|grade point average)[\s:]*([0-4]\.\d{1,2})`)
	if matches := gpaPattern.FindStringSubmatch(text); len(matches) > 1 {
		data["gpa"] = matches[1]
	}

	percentPattern := regexp.MustCompile(`(?i)(\d{1,3}(?:\.\d+)?)\s*%`)
	if matches := percentPattern.FindStringSubmatch(text); len(matches) > 1 {
		if pct, err := strconv.ParseFloat(matches[1], 64); err == nil && pct <= 100 {
			data["percentage"] = matches[1]
		}
	}

	// Academic year/graduation date
	yearPattern := regexp.MustCompile(`(?i)(?:academic year|year|graduation)[\s:]*(\d{4}[/-]\d{4}|\d{4})`)
	if matches := yearPattern.FindStringSubmatch(text); len(matches) > 1 {
		data["academic_year"] = matches[1]
	}

	return data
}

// extractIDProofData extracts data from ID proof documents (passport, driver's license, etc.)
func extractIDProofData(text string) map[string]string {
	data := make(map[string]string)

	// ID Number patterns
	idPatterns := []string{
		`(?i)(?:id|document|license|passport)[\s#:]*(\d{6,})`,
		`(?i)(?:id number|document number)[\s:]*([A-Z0-9]{6,})`,
	}
	for _, pattern := range idPatterns {
		re := regexp.MustCompile(pattern)
		if matches := re.FindStringSubmatch(text); len(matches) > 1 {
			data["id_number"] = matches[1]
			break
		}
	}

	// Name
	namePattern := regexp.MustCompile(`(?i)(?:name|full name)[\s:]*([A-Za-z\s]+)`)
	if matches := namePattern.FindStringSubmatch(text); len(matches) > 1 {
		data["name"] = strings.TrimSpace(matches[1])
	}

	// Date of birth
	dobPattern := regexp.MustCompile(`(?i)(?:dob|date of birth)[\s:]*(\d{1,2}[/-]\d{1,2}[/-]\d{2,4})`)
	if matches := dobPattern.FindStringSubmatch(text); len(matches) > 1 {
		data["date_of_birth"] = matches[1]
	}

	// Expiry date
	expPattern := regexp.MustCompile(`(?i)(?:expiry|valid until|expires)[\s:]*(\d{1,2}[/-]\d{1,2}[/-]\d{2,4})`)
	if matches := expPattern.FindStringSubmatch(text); len(matches) > 1 {
		data["expiry_date"] = matches[1]
	}

	return data
}

// extractGenericData extracts generic data from any document
func extractGenericData(text string) map[string]string {
	data := make(map[string]string)

	// Look for dates
	datePattern := regexp.MustCompile(`\d{1,2}[/-]\d{1,2}[/-]\d{2,4}`)
	dates := datePattern.FindAllString(text, -1)
	if len(dates) > 0 {
		data["dates_found"] = strings.Join(dates, ", ")
	}

	// Look for email addresses
	emailPattern := regexp.MustCompile(`[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}`)
	emails := emailPattern.FindAllString(text, -1)
	if len(emails) > 0 {
		data["emails_found"] = strings.Join(emails, ", ")
	}

	// Look for phone numbers
	phonePattern := regexp.MustCompile(`\+?[\d\s\-\(\)]{10,}`)
	phones := phonePattern.FindAllString(text, -1)
	if len(phones) > 0 {
		data["phone_numbers_found"] = strings.Join(phones, ", ")
	}

	// Word count
	words := strings.Fields(text)
	data["word_count"] = strconv.Itoa(len(words))

	return data
}

// MockOCR is a mock implementation for development and testing
type MockOCR struct {
	simulatedText       string
	simulatedConfidence float64
}

// NewMockOCR creates a new mock OCR instance
func NewMockOCR() *MockOCR {
	return &MockOCR{
		simulatedConfidence: 95.0,
	}
}

// SetSimulatedText sets the text to return for testing
func (m *MockOCR) SetSimulatedText(text string) {
	m.simulatedText = text
}

// IsAvailable always returns true for mock
func (m *MockOCR) IsAvailable() bool {
	return true
}

// ExtractText returns simulated OCR text
func (m *MockOCR) ExtractText(imagePath string) (string, float64, error) {
	if m.simulatedText != "" {
		return m.simulatedText, m.simulatedConfidence, nil
	}

	// Generate sample text based on file path for testing
	return fmt.Sprintf("Sample OCR text from %s\nName: John Doe\nDate: 2024-01-15", imagePath), m.simulatedConfidence, nil
}

// ExtractStructuredData delegates to the standard extraction
func (m *MockOCR) ExtractStructuredData(docType string, text string) map[string]string {
	return extractStructuredDataByType(docType, text)
}

// extractStructuredDataByType is a helper function that can be used by both implementations
func extractStructuredDataByType(docType string, text string) map[string]string {
	switch docType {
	case "birth_cert":
		return extractBirthCertificateData(text)
	case "transcript":
		return extractTranscriptData(text)
	case "id_proof":
		return extractIDProofData(text)
	default:
		return extractGenericData(text)
	}
}

// NewOCRProcessor creates an OCR processor based on configuration
func NewOCRProcessor(useMock bool) (OCRProcessor, error) {
	if useMock || os.Getenv("USE_MOCK_OCR") == "true" {
		return NewMockOCR(), nil
	}

	ocr := TesseractFromEnv()
	if !ocr.IsAvailable() {
		return nil, fmt.Errorf("tesseract OCR is not available")
	}

	return ocr, nil
}

// Helper function
func ocrGetEnv(key, defaultValue string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return defaultValue
}

// Ensure interfaces are implemented
var _ OCRProcessor = (*TesseractOCR)(nil)
var _ OCRProcessor = (*MockOCR)(nil)
