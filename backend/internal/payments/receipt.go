package payments

import (
	"bytes"
	"encoding/json"
	"fmt"
	"html/template"
	"io"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jung-kurt/gofpdf"
)

// ReceiptGenerator defines the interface for receipt generation
type ReceiptGenerator interface {
	GeneratePDF(transaction *Transaction, data *ReceiptData) ([]byte, error)
	GenerateHTML(transaction *Transaction, data *ReceiptData) (string, error)
}

// PDFReceiptGenerator generates PDF receipts
type PDFReceiptGenerator struct {
	templateDir string
	storageDir  string
}

// HTMLReceiptGenerator generates HTML receipts for email
type HTMLReceiptGenerator struct {
	templateDir string
}

// ReceiptStorage handles receipt storage and retrieval
type ReceiptStorage struct {
	basePath   string
	baseURL    string
	storageDir string
}

// NewPDFReceiptGenerator creates a new PDF receipt generator
func NewPDFReceiptGenerator(templateDir, storageDir string) *PDFReceiptGenerator {
	return &PDFReceiptGenerator{
		templateDir: templateDir,
		storageDir:  storageDir,
	}
}

// NewHTMLReceiptGenerator creates a new HTML receipt generator
func NewHTMLReceiptGenerator(templateDir string) *HTMLReceiptGenerator {
	return &HTMLReceiptGenerator{
		templateDir: templateDir,
	}
}

// NewReceiptStorage creates a new receipt storage handler
func NewReceiptStorage(basePath, baseURL string) *ReceiptStorage {
	return &ReceiptStorage{
		basePath:   basePath,
		baseURL:    baseURL,
		storageDir: filepath.Join(basePath, "receipts"),
	}
}

// GeneratePDF creates a PDF receipt for a transaction
func (g *PDFReceiptGenerator) GeneratePDF(transaction *Transaction, data *ReceiptData) ([]byte, error) {
	pdf := gofpdf.New("P", "mm", "A4", "")
	pdf.SetAutoPageBreak(true, 10)
	pdf.AddPage()

	// Set default font
	pdf.SetFont("Arial", "", 11)

	// Header with school branding
	if data.SchoolLogoURL != "" {
		// In production, download and embed logo
		// For now, use a placeholder approach
	}

	pdf.SetFont("Arial", "B", 24)
	pdf.SetTextColor(40, 60, 100)
	pdf.Cell(0, 15, "PAYMENT RECEIPT")
	pdf.Ln(15)

	// School information
	pdf.SetFont("Arial", "B", 14)
	pdf.SetTextColor(0, 0, 0)
	pdf.Cell(0, 8, data.SchoolName)
	pdf.Ln(8)

	if data.SchoolAddress != "" {
		pdf.SetFont("Arial", "", 10)
		pdf.SetTextColor(80, 80, 80)
		pdf.MultiCell(0, 5, data.SchoolAddress, "", "L", false)
		pdf.Ln(5)
	}

	// Separator
	pdf.SetDrawColor(200, 200, 200)
	pdf.Line(10, pdf.GetY(), 200, pdf.GetY())
	pdf.Ln(10)

	// Receipt details section
	pdf.SetFont("Arial", "B", 12)
	pdf.SetTextColor(40, 60, 100)
	pdf.Cell(0, 8, "Receipt Information")
	pdf.Ln(10)

	// Two-column layout for receipt details
	pdf.SetFont("Arial", "", 10)
	pdf.SetTextColor(60, 60, 60)

	leftCol := 50
	rightCol := 140
	rowHeight := 7

	// Receipt ID
	pdf.SetX(10)
	pdf.Cell(float64(leftCol), float64(rowHeight), "Receipt ID:")
	pdf.SetX(float64(leftCol) + 10)
	pdf.SetFont("Arial", "B", 10)
	pdf.Cell(float64(rightCol), float64(rowHeight), data.ReceiptID)
	pdf.Ln(float64(rowHeight))

	// Transaction ID
	pdf.SetX(10)
	pdf.SetFont("Arial", "", 10)
	pdf.Cell(float64(leftCol), float64(rowHeight), "Transaction ID:")
	pdf.SetX(float64(leftCol) + 10)
	pdf.SetFont("Arial", "B", 10)
	pdf.Cell(float64(rightCol), float64(rowHeight), data.TransactionID)
	pdf.Ln(float64(rowHeight))

	// Date
	pdf.SetX(10)
	pdf.SetFont("Arial", "", 10)
	pdf.Cell(float64(leftCol), float64(rowHeight), "Payment Date:")
	pdf.SetX(float64(leftCol) + 10)
	pdf.SetFont("Arial", "B", 10)
	pdf.Cell(float64(rightCol), float64(rowHeight), data.PaidAt.Format("January 2, 2006 at 3:04 PM"))
	pdf.Ln(float64(rowHeight))

	// Payment Method
	pdf.SetX(10)
	pdf.SetFont("Arial", "", 10)
	pdf.Cell(float64(leftCol), float64(rowHeight), "Payment Method:")
	pdf.SetX(float64(leftCol) + 10)
	pdf.SetFont("Arial", "B", 10)
	methodDisplay := strings.ToUpper(string(data.PaymentMethod))
	if data.Last4Digits != "" {
		methodDisplay = fmt.Sprintf("%s ending in %s", data.CardBrand, data.Last4Digits)
	}
	pdf.Cell(float64(rightCol), float64(rowHeight), methodDisplay)
	pdf.Ln(float64(rowHeight))

	pdf.Ln(5)
	pdf.SetDrawColor(200, 200, 200)
	pdf.Line(10, pdf.GetY(), 200, pdf.GetY())
	pdf.Ln(10)

	// Payer information
	pdf.SetFont("Arial", "B", 12)
	pdf.SetTextColor(40, 60, 100)
	pdf.Cell(0, 8, "Payer Information")
	pdf.Ln(10)

	pdf.SetFont("Arial", "", 10)
	pdf.SetTextColor(60, 60, 60)

	pdf.SetX(10)
	pdf.Cell(float64(leftCol), float64(rowHeight), "Name:")
	pdf.SetX(float64(leftCol) + 10)
	pdf.SetFont("Arial", "B", 10)
	pdf.Cell(float64(rightCol), float64(rowHeight), data.PayerName)
	pdf.Ln(float64(rowHeight))

	if data.PayerEmail != "" {
		pdf.SetX(10)
		pdf.SetFont("Arial", "", 10)
		pdf.Cell(float64(leftCol), float64(rowHeight), "Email:")
		pdf.SetX(float64(leftCol) + 10)
		pdf.SetFont("Arial", "B", 10)
		pdf.Cell(float64(rightCol), float64(rowHeight), data.PayerEmail)
		pdf.Ln(float64(rowHeight))
	}

	if data.StudentName != "" {
		pdf.SetX(10)
		pdf.SetFont("Arial", "", 10)
		pdf.Cell(float64(leftCol), float64(rowHeight), "Student Name:")
		pdf.SetX(float64(leftCol) + 10)
		pdf.SetFont("Arial", "B", 10)
		pdf.Cell(float64(rightCol), float64(rowHeight), data.StudentName)
		pdf.Ln(float64(rowHeight))
	}

	pdf.Ln(5)
	pdf.SetDrawColor(200, 200, 200)
	pdf.Line(10, pdf.GetY(), 200, pdf.GetY())
	pdf.Ln(10)

	// Payment details
	pdf.SetFont("Arial", "B", 12)
	pdf.SetTextColor(40, 60, 100)
	pdf.Cell(0, 8, "Payment Details")
	pdf.Ln(10)

	// Amount box
	pdf.SetFillColor(240, 248, 255)
	pdf.SetDrawColor(40, 60, 100)
	pdf.Rect(10, pdf.GetY(), 190, 25, "DF")

	pdf.SetXY(15, pdf.GetY()+5)
	pdf.SetFont("Arial", "", 11)
	pdf.SetTextColor(60, 60, 60)
	pdf.Cell(80, 8, "Total Amount Paid")
	pdf.SetX(120)
	pdf.SetFont("Arial", "B", 16)
	pdf.SetTextColor(40, 60, 100)
	pdf.Cell(80, 8, fmt.Sprintf("%s %.2f", data.Currency, data.Amount))
	pdf.Ln(20)

	// Footer
	pdf.SetY(265)
	pdf.SetFont("Arial", "I", 8)
	pdf.SetTextColor(120, 120, 120)
	pdf.Cell(0, 5, "This is an official receipt for your payment. Please keep it for your records.")
	pdf.Ln(5)
	pdf.Cell(0, 5, fmt.Sprintf("Receipt generated on %s", time.Now().Format("January 2, 2006")))

	// Output to buffer
	var buf bytes.Buffer
	if err := pdf.Output(&buf); err != nil {
		return nil, fmt.Errorf("failed to generate PDF: %w", err)
	}

	return buf.Bytes(), nil
}

// GenerateHTML creates an HTML receipt for email
func (g *HTMLReceiptGenerator) GenerateHTML(transaction *Transaction, data *ReceiptData) (string, error) {
	htmlTemplate := `<!DOCTYPE html>
<html>
<head>
	<meta charset="UTF-8">
	<meta name="viewport" content="width=device-width, initial-scale=1.0">
	<title>Payment Receipt - {{.ReceiptID}}</title>
	<style>
		body {
			font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
			line-height: 1.6;
			color: #333;
			max-width: 600px;
			margin: 0 auto;
			padding: 20px;
			background-color: #f5f5f5;
		}
		.receipt-container {
			background-color: white;
			border-radius: 8px;
			box-shadow: 0 2px 4px rgba(0,0,0,0.1);
			padding: 30px;
		}
		.header {
			text-align: center;
			border-bottom: 2px solid #283c64;
			padding-bottom: 20px;
			margin-bottom: 30px;
		}
		.header h1 {
			color: #283c64;
			margin: 0;
			font-size: 28px;
		}
		.school-info {
			text-align: center;
			margin-bottom: 20px;
		}
		.school-info h2 {
			margin: 0;
			color: #333;
		}
		.school-info p {
			margin: 5px 0;
			color: #666;
			font-size: 14px;
		}
		.section {
			margin-bottom: 25px;
		}
		.section-title {
			font-size: 14px;
			font-weight: bold;
			color: #283c64;
			text-transform: uppercase;
			letter-spacing: 0.5px;
			margin-bottom: 10px;
			border-bottom: 1px solid #eee;
			padding-bottom: 5px;
		}
		.details-table {
			width: 100%;
		}
		.details-table td {
			padding: 8px 0;
			vertical-align: top;
		}
		.details-table td:first-child {
			color: #666;
			width: 40%;
		}
		.details-table td:last-child {
			font-weight: 600;
			color: #333;
		}
		.amount-box {
			background-color: #f0f8ff;
			border: 2px solid #283c64;
			border-radius: 8px;
			padding: 20px;
			text-align: center;
			margin: 20px 0;
		}
		.amount-label {
			font-size: 14px;
			color: #666;
			margin-bottom: 5px;
		}
		.amount-value {
			font-size: 32px;
			font-weight: bold;
			color: #283c64;
		}
		.footer {
			text-align: center;
			margin-top: 30px;
			padding-top: 20px;
			border-top: 1px solid #eee;
			color: #999;
			font-size: 12px;
		}
		.status-badge {
			display: inline-block;
			padding: 4px 12px;
			border-radius: 12px;
			font-size: 12px;
			font-weight: 600;
			text-transform: uppercase;
		}
		.status-completed {
			background-color: #d4edda;
			color: #155724;
		}
		.status-pending {
			background-color: #fff3cd;
			color: #856404;
		}
		.status-failed {
			background-color: #f8d7da;
			color: #721c24;
		}
		.download-button {
			display: inline-block;
			background-color: #283c64;
			color: white;
			padding: 12px 30px;
			text-decoration: none;
			border-radius: 5px;
			margin-top: 20px;
			font-weight: 600;
		}
		.download-button:hover {
			background-color: #1a2844;
		}
	</style>
</head>
<body>
	<div class="receipt-container">
		<div class="header">
			<h1>PAYMENT RECEIPT</h1>
			<span class="status-badge status-{{.Status}}">{{.Status}}</span>
		</div>
		
		<div class="school-info">
			<h2>{{.SchoolName}}</h2>
			{{if .SchoolAddress}}<p>{{.SchoolAddress}}</p>{{end}}
		</div>
		
		<div class="section">
			<div class="section-title">Receipt Information</div>
			<table class="details-table">
				<tr>
					<td>Receipt ID</td>
					<td>{{.ReceiptID}}</td>
				</tr>
				<tr>
					<td>Transaction ID</td>
					<td>{{.TransactionID}}</td>
				</tr>
				<tr>
					<td>Payment Date</td>
					<td>{{.PaidAt.Format "January 2, 2006 at 3:04 PM"}}</td>
				</tr>
				<tr>
					<td>Payment Method</td>
					<td>{{.PaymentMethod}}</td>
				</tr>
			</table>
		</div>
		
		<div class="section">
			<div class="section-title">Payer Information</div>
			<table class="details-table">
				<tr>
					<td>Name</td>
					<td>{{.PayerName}}</td>
				</tr>
				{{if .PayerEmail}}
				<tr>
					<td>Email</td>
					<td>{{.PayerEmail}}</td>
				</tr>
				{{end}}
				{{if .StudentName}}
				<tr>
					<td>Student Name</td>
					<td>{{.StudentName}}</td>
				</tr>
				{{end}}
			</table>
		</div>
		
		<div class="amount-box">
			<div class="amount-label">Total Amount Paid</div>
			<div class="amount-value">{{.Currency}} {{printf "%.2f" .Amount}}</div>
		</div>
		
		<div class="footer">
			<p>This is an official receipt for your payment. Please keep it for your records.</p>
			<p>Receipt generated on {{.GeneratedAt.Format "January 2, 2006"}}</p>
			{{if .ReceiptURL}}
			<a href="{{.ReceiptURL}}" class="download-button" download>Download PDF Receipt</a>
			{{end}}
		</div>
	</div>
</body>
</html>`

	tmpl, err := template.New("receipt").Parse(htmlTemplate)
	if err != nil {
		return "", fmt.Errorf("failed to parse HTML template: %w", err)
	}

	var buf bytes.Buffer
	if err := tmpl.Execute(&buf, data); err != nil {
		return "", fmt.Errorf("failed to execute HTML template: %w", err)
	}

	return buf.String(), nil
}

// StoreReceipt stores a receipt file and returns its URL
func (s *ReceiptStorage) StoreReceipt(transactionID string, data []byte, extension string) (string, error) {
	if err := os.MkdirAll(s.storageDir, 0755); err != nil {
		return "", fmt.Errorf("failed to create receipts directory: %w", err)
	}

	filename := fmt.Sprintf("receipt_%s%s", transactionID, extension)
	filepath := filepath.Join(s.storageDir, filename)

	if err := os.WriteFile(filepath, data, 0644); err != nil {
		return "", fmt.Errorf("failed to write receipt file: %w", err)
	}

	url := fmt.Sprintf("%s/receipts/%s", s.baseURL, filename)
	return url, nil
}

// GetReceipt retrieves a receipt by transaction ID
func (s *ReceiptStorage) GetReceipt(transactionID string) (string, []byte, error) {
	// Try PDF first
	pdfPath := filepath.Join(s.storageDir, fmt.Sprintf("receipt_%s.pdf", transactionID))
	if data, err := os.ReadFile(pdfPath); err == nil {
		url := fmt.Sprintf("%s/receipts/receipt_%s.pdf", s.baseURL, transactionID)
		return url, data, nil
	}

	// Try other extensions
	extensions := []string{".html", ".json", ".txt"}
	for _, ext := range extensions {
		path := filepath.Join(s.storageDir, fmt.Sprintf("receipt_%s%s", transactionID, ext))
		if data, err := os.ReadFile(path); err == nil {
			url := fmt.Sprintf("%s/receipts/receipt_%s%s", s.baseURL, transactionID, ext)
			return url, data, nil
		}
	}

	return "", nil, fmt.Errorf("receipt not found for transaction %s", transactionID)
}

// StoreReceiptData stores receipt metadata as JSON
func (s *ReceiptStorage) StoreReceiptData(transactionID string, data *ReceiptData) (string, error) {
	jsonData, err := json.MarshalIndent(data, "", "  ")
	if err != nil {
		return "", fmt.Errorf("failed to marshal receipt data: %w", err)
	}

	return s.StoreReceipt(transactionID, jsonData, ".json")
}

// ReceiptManager combines generators and storage for complete receipt handling
type ReceiptManager struct {
	pdfGen    *PDFReceiptGenerator
	htmlGen   *HTMLReceiptGenerator
	storage   *ReceiptStorage
	baseURL   string
}

// NewReceiptManager creates a new receipt manager
func NewReceiptManager(templateDir, storagePath, baseURL string) *ReceiptManager {
	return &ReceiptManager{
		pdfGen:  NewPDFReceiptGenerator(templateDir, storagePath),
		htmlGen: NewHTMLReceiptGenerator(templateDir),
		storage: NewReceiptStorage(storagePath, baseURL),
		baseURL: baseURL,
	}
}

// GenerateAndStore generates both PDF and HTML receipts and stores them
func (m *ReceiptManager) GenerateAndStore(transaction *Transaction, data *ReceiptData) (*ReceiptGenerationResult, error) {
	result := &ReceiptGenerationResult{
		TransactionID: transaction.ID.String(),
		GeneratedAt:   time.Now(),
	}

	// Generate PDF
	pdfData, err := m.pdfGen.GeneratePDF(transaction, data)
	if err != nil {
		return nil, fmt.Errorf("failed to generate PDF receipt: %w", err)
	}

	pdfURL, err := m.storage.StoreReceipt(transaction.ID.String(), pdfData, ".pdf")
	if err != nil {
		return nil, fmt.Errorf("failed to store PDF receipt: %w", err)
	}
	result.PDFURL = pdfURL
	result.PDFData = pdfData

	// Generate HTML
	htmlData, err := m.htmlGen.GenerateHTML(transaction, data)
	if err != nil {
		return nil, fmt.Errorf("failed to generate HTML receipt: %w", err)
	}

	htmlURL, err := m.storage.StoreReceipt(transaction.ID.String(), []byte(htmlData), ".html")
	if err != nil {
		return nil, fmt.Errorf("failed to store HTML receipt: %w", err)
	}
	result.HTMLURL = htmlURL
	result.HTMLData = htmlData

	// Store JSON metadata
	data.ReceiptURL = pdfURL
	_, err = m.storage.StoreReceiptData(transaction.ID.String(), data)
	if err != nil {
		return nil, fmt.Errorf("failed to store receipt metadata: %w", err)
	}

	return result, nil
}

// GetReceipt retrieves a receipt by transaction ID
func (m *ReceiptManager) GetReceipt(transactionID string) (string, []byte, error) {
	return m.storage.GetReceipt(transactionID)
}

// GenerateReceiptData creates receipt data from a transaction
func GenerateReceiptData(transaction *Transaction, schoolName, schoolAddress, schoolLogoURL, payerName, payerEmail, studentName string) *ReceiptData {
	return &ReceiptData{
		ReceiptID:       "RCP-" + transaction.ID.String()[:8],
		TransactionID:   transaction.ID.String(),
		Provider:        string(transaction.PaymentMethod),
		Amount:          transaction.Amount,
		Currency:        transaction.Currency,
		Status:          string(transaction.Status),
		PayerName:       payerName,
		PayerEmail:      payerEmail,
		SchoolName:      schoolName,
		SchoolAddress:   schoolAddress,
		SchoolLogoURL:   schoolLogoURL,
		StudentName:     studentName,
		PaymentMethod:   string(transaction.PaymentMethod),
		PaidAt:          transaction.UpdatedAt,
		GeneratedAt:     time.Now(),
	}
}

// ReceiptGenerationResult contains the results of receipt generation
type ReceiptGenerationResult struct {
	TransactionID string    `json:"transaction_id"`
	PDFURL        string    `json:"pdf_url"`
	HTMLURL       string    `json:"html_url"`
	PDFData       []byte    `json:"-"`
	HTMLData      string    `json:"-"`
	GeneratedAt   time.Time `json:"generated_at"`
}

// ServeReceipt serves a receipt file for HTTP download
func ServeReceipt(w io.Writer, transactionID string, storagePath string) error {
	storage := NewReceiptStorage(storagePath, "")
	url, data, err := storage.GetReceipt(transactionID)
	if err != nil {
		return err
	}

	// Determine content type based on extension
	contentType := "application/pdf"
	if strings.HasSuffix(url, ".html") {
		contentType = "text/html"
	} else if strings.HasSuffix(url, ".json") {
		contentType = "application/json"
	}

	// Write headers if the writer is an http.ResponseWriter
	if rw, ok := w.(interface{ Header() map[string][]string }); ok {
		headers := rw.Header()
		headers["Content-Type"] = []string{contentType}
		headers["Content-Disposition"] = []string{fmt.Sprintf("attachment; filename=\"receipt_%s\"", filepath.Base(url))}
	}

	_, err = w.Write(data)
	return err
}

// ReceiptTemplateData for custom receipt templates
type ReceiptTemplateData struct {
	ReceiptID       string
	TransactionID   string
	Provider        string
	Amount          float64
	Currency        string
	Status          string
	PayerName       string
	PayerEmail      string
	PayerPhone      string
	SchoolName      string
	SchoolAddress   string
	SchoolLogoURL   string
	SchoolPhone     string
	SchoolEmail     string
	ApplicationID   string
	StudentName     string
	StudentID       string
	GradeLevel      string
	PaymentMethod   string
	Last4Digits     string
	CardBrand       string
	CheckNumber     string
	BankName        string
	PaidAt          time.Time
	ReceiptURL      string
	GeneratedAt     time.Time
	CustomFields    map[string]string
	Items           []ReceiptItem
}

// ReceiptItem represents a line item on a receipt
type ReceiptItem struct {
	Description string
	Quantity    int
	UnitPrice   float64
	Total       float64
}

// GenerateCustomReceipt generates a receipt with custom template data
func (g *PDFReceiptGenerator) GenerateCustomReceipt(data *ReceiptTemplateData) ([]byte, error) {
	pdf := gofpdf.New("P", "mm", "A4", "")
	pdf.SetAutoPageBreak(true, 10)
	pdf.AddPage()

	// Header
	pdf.SetFont("Arial", "B", 20)
	pdf.SetTextColor(40, 60, 100)
	pdf.Cell(0, 12, "PAYMENT RECEIPT")
	pdf.Ln(12)

	// School Info
	pdf.SetFont("Arial", "B", 14)
	pdf.SetTextColor(0, 0, 0)
	pdf.Cell(0, 8, data.SchoolName)
	pdf.Ln(8)

	if data.SchoolAddress != "" {
		pdf.SetFont("Arial", "", 9)
		pdf.SetTextColor(80, 80, 80)
		pdf.MultiCell(0, 4, data.SchoolAddress, "", "L", false)
		pdf.Ln(2)
	}

	pdf.Ln(5)

	// Receipt Details Box
	pdf.SetFillColor(245, 248, 252)
	pdf.Rect(10, pdf.GetY(), 190, 35, "F")
	pdf.SetXY(15, pdf.GetY()+5)
	
	pdf.SetFont("Arial", "B", 10)
	pdf.SetTextColor(40, 60, 100)
	pdf.Cell(0, 6, fmt.Sprintf("Receipt #: %s", data.ReceiptID))
	pdf.Ln(6)
	
	pdf.SetFont("Arial", "", 9)
	pdf.SetTextColor(60, 60, 60)
	pdf.Cell(0, 5, fmt.Sprintf("Date: %s", data.PaidAt.Format("January 2, 2006")))
	pdf.Ln(5)
	pdf.Cell(0, 5, fmt.Sprintf("Status: %s", strings.ToUpper(data.Status)))
	pdf.Ln(15)

	// Line items if present
	if len(data.Items) > 0 {
		pdf.SetFont("Arial", "B", 10)
		pdf.SetTextColor(40, 60, 100)
		pdf.Cell(0, 8, "Items")
		pdf.Ln(10)

		// Table header
		pdf.SetFillColor(230, 235, 242)
		pdf.SetFont("Arial", "B", 9)
		pdf.SetTextColor(40, 60, 100)
		pdf.Cell(100, 7, "Description")
		pdf.Cell(20, 7, "Qty")
		pdf.Cell(35, 7, "Unit Price")
		pdf.Cell(35, 7, "Total")
		pdf.Ln(7)

		// Table rows
		pdf.SetFont("Arial", "", 9)
		pdf.SetTextColor(60, 60, 60)
		for _, item := range data.Items {
			pdf.Cell(100, 6, item.Description)
			pdf.Cell(20, 6, fmt.Sprintf("%d", item.Quantity))
			pdf.Cell(35, 6, fmt.Sprintf("%.2f", item.UnitPrice))
			pdf.Cell(35, 6, fmt.Sprintf("%.2f", item.Total))
			pdf.Ln(6)
		}
		pdf.Ln(5)
	}

	// Total
	pdf.SetDrawColor(200, 200, 200)
	pdf.Line(10, pdf.GetY(), 200, pdf.GetY())
	pdf.Ln(5)
	
	pdf.SetFont("Arial", "B", 12)
	pdf.SetTextColor(40, 60, 100)
	pdf.Cell(130, 8, "")
	pdf.Cell(30, 8, "Total:")
	pdf.Cell(40, 8, fmt.Sprintf("%s %.2f", data.Currency, data.Amount))
	pdf.Ln(12)

	// Footer
	pdf.SetY(270)
	pdf.SetFont("Arial", "I", 8)
	pdf.SetTextColor(120, 120, 120)
	pdf.Cell(0, 4, "Thank you for your payment!")

	var buf bytes.Buffer
	if err := pdf.Output(&buf); err != nil {
		return nil, fmt.Errorf("failed to generate custom PDF receipt: %w", err)
	}

	return buf.Bytes(), nil
}

// Helper function to generate unique receipt ID
func GenerateReceiptID() string {
	return fmt.Sprintf("RCP-%s", uuid.New().String()[:8])
}
