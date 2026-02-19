package admissions

import (
	"context"
	"fmt"
	"mime/multipart"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// DocumentService handles file uploads and processing pipeline
type DocumentService struct {
	db *gorm.DB
	// s3Client *S3Client (Placeholder)
	// rabbitMQ *RabbitMQ (Placeholder)
}

func NewDocumentService(db *gorm.DB) *DocumentService {
	return &DocumentService{db: db}
}

// Document represents a file associated with an applicant
type Document struct {
	ID              uuid.UUID `gorm:"type:uuid;primary_key;default:uuid_generate_v4()" json:"id"`
	TenantID        uuid.UUID `gorm:"type:uuid;not null;index" json:"tenant_id"`
	ApplicantID     uuid.UUID `gorm:"type:uuid;not null;index" json:"applicant_id"`
	FileName        string    `gorm:"size:255;not null" json:"file_name"`
	FileType        string    `gorm:"size:50" json:"file_type"` // pdf, jpg, png
	FileSize        int64     `json:"file_size"`
	S3Key           string    `gorm:"size:512" json:"s3_key"`
	Status          string    `gorm:"size:50;default:'scanning'" json:"status"` // scanning, clean, infected, processing_ocr, complete
	ExtractedText   string    `gorm:"type:text" json:"extracted_text,omitempty"`
	ConfidenceScore float64   `json:"confidence_score,omitempty"`
	VirusScanResult string    `gorm:"size:255" json:"virus_scan_result,omitempty"`
}

// ProcessUpload handles the initial upload and queues for scanning
func (s *DocumentService) ProcessUpload(ctx context.Context, header *multipart.FileHeader, applicantID uuid.UUID, tenantID uuid.UUID) (*Document, error) {
	// 1. Generate S3 Key
	docID := uuid.New()
	key := fmt.Sprintf("%s/%s/%s", tenantID, applicantID, docID)

	// 2. Upload to S3 (Mock)
	// err := s.s3Client.Upload(key, file)
	fmt.Printf("Mock S3 Upload: %s (Size: %d)\n", key, header.Size)

	// 3. Create Record
	doc := &Document{
		ID:          docID,
		TenantID:    tenantID,
		ApplicantID: applicantID,
		FileName:    header.Filename,
		FileSize:    header.Size,
		S3Key:       key,
		Status:      "scanning",
	}

	if err := s.db.Create(doc).Error; err != nil {
		return nil, err
	}

	// 4. Queue for Virus Scan (Mock RabbitMQ)
	// s.rabbitMQ.Publish("document.scan", DocumentMessage{...})
	fmt.Printf("Mock RabbitMQ Publish: document.scan for %s\n", doc.ID)

	return doc, nil
}

// HandleScanResult updates status after virus scan
func (s *DocumentService) HandleScanResult(docID uuid.UUID, isInfected bool, details string) error {
	status := "clean"
	if isInfected {
		status = "infected"
	}

	return s.db.Model(&Document{}).Where("id = ?", docID).Updates(map[string]interface{}{
		"status":            status,
		"virus_scan_result": details,
	}).Error
}

// HandleOCRResult updates extracted text
func (s *DocumentService) HandleOCRResult(docID uuid.UUID, text string, confidence float64) error {
	return s.db.Model(&Document{}).Where("id = ?", docID).Updates(map[string]interface{}{
		"status":           "complete",
		"extracted_text":   text,
		"confidence_score": confidence,
	}).Error
}
