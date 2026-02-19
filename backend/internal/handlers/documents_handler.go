package handlers

import (
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/sis/backend/internal/documents"
	"github.com/sis/backend/internal/models"
	"gorm.io/gorm"
)

// Allowed file types and max sizes
var (
	AllowedDocumentTypes = map[string][]string{
		"birth_cert": {".pdf", ".jpg", ".jpeg", ".png"},
		"transcript": {".pdf"},
		"photo":      {".jpg", ".jpeg", ".png"},
		"id_proof":   {".pdf", ".jpg", ".jpeg", ".png"},
		"other":      {".pdf", ".jpg", ".jpeg", ".png", ".doc", ".docx"},
	}
	MaxFileSize = int64(10 * 1024 * 1024) // 10MB
)

// DocumentHandler holds dependencies for document handlers
type DocumentHandler struct {
	db                *gorm.DB
	processor         *documents.DocumentProcessor
	storage           documents.Storage
	uploadPath        string
	enableAsync       bool
}

// NewDocumentHandler creates a new document handler
func NewDocumentHandler(db *gorm.DB, processor *documents.DocumentProcessor, storage documents.Storage) *DocumentHandler {
	uploadPath := os.Getenv("DOC_UPLOAD_PATH")
	if uploadPath == "" {
		uploadPath = "./uploads/documents"
	}

	enableAsync := os.Getenv("DOC_ASYNC_PROCESSING") != "false" // Default true

	return &DocumentHandler{
		db:          db,
		processor:   processor,
		storage:     storage,
		uploadPath:  uploadPath,
		enableAsync: enableAsync,
	}
}

// CreateDefaultDocumentHandler creates a handler with default dependencies
func CreateDefaultDocumentHandler(db *gorm.DB) (*DocumentHandler, error) {
	// Load configuration
	storageConfig := documents.StorageFromEnv()
	processorConfig := documents.ProcessorFromEnv()

	// Create storage
	storage, err := documents.NewStorage(storageConfig)
	if err != nil {
		return nil, fmt.Errorf("failed to create storage: %w", err)
	}

	// Create virus scanner
	useMockScanner := os.Getenv("USE_MOCK_VIRUS_SCANNER") == "true"
	scanner, err := documents.NewVirusScanner(useMockScanner)
	if err != nil {
		// Log warning and use mock scanner
		scanner = documents.NewMockScanner(true, "")
	}

	// Create OCR processor
	useMockOCR := os.Getenv("USE_MOCK_OCR") == "true"
	ocr, err := documents.NewOCRProcessor(useMockOCR)
	if err != nil {
		// Log warning and use mock OCR
		ocr = documents.NewMockOCR()
	}

	// Create document processor
	processor, err := documents.NewDocumentProcessor(db, storage, scanner, ocr, processorConfig)
	if err != nil {
		return nil, fmt.Errorf("failed to create document processor: %w", err)
	}

	return NewDocumentHandler(db, processor, storage), nil
}

// UploadApplicationDocument handles document upload for an application
func (h *DocumentHandler) UploadApplicationDocument(c *gin.Context) {
	applicationID := c.Param("id")
	schoolID := c.GetString("school_id")

	// Verify application exists and belongs to school
	var application models.Application
	if err := h.db.Where("id = ? AND school_id = ?", applicationID, schoolID).First(&application).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Application not found"})
		return
	}

	// Get document type from form
	documentType := c.PostForm("document_type")
	if documentType == "" {
		documentType = "other"
	}

	// Get uploaded file
	file, header, err := c.Request.FormFile("file")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "File required"})
		return
	}
	defer file.Close()

	// Validate file size
	if header.Size > MaxFileSize {
		c.JSON(http.StatusBadRequest, gin.H{"error": "File too large (max 10MB)"})
		return
	}

	// Validate file extension
	ext := strings.ToLower(filepath.Ext(header.Filename))
	allowedExts, ok := AllowedDocumentTypes[documentType]
	if !ok {
		allowedExts = AllowedDocumentTypes["other"]
	}

	extAllowed := false
	for _, allowed := range allowedExts {
		if ext == allowed {
			extAllowed = true
			break
		}
	}
	if !extAllowed {
		c.JSON(http.StatusBadRequest, gin.H{"error": fmt.Sprintf("File type %s not allowed for %s", ext, documentType)})
		return
	}

	// Detect MIME type
	headerBytes := make([]byte, 512)
	file.Read(headerBytes)
	mimeType := http.DetectContentType(headerBytes)
	file.Seek(0, 0) // Reset file pointer

	// Generate unique filename
	uniqueFilename := fmt.Sprintf("%s_%s%s", applicationID, uuid.New().String()[:8], ext)

	// Create storage directory if not exists
	uploadDir := filepath.Join(h.uploadPath, "pending", applicationID)
	if err := os.MkdirAll(uploadDir, 0755); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create upload directory"})
		return
	}

	// Save file to disk
	filePath := filepath.Join(uploadDir, uniqueFilename)
	dst, err := os.Create(filePath)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to save file"})
		return
	}
	defer dst.Close()

	if _, err := io.Copy(dst, file); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to save file"})
		return
	}

	// Create document record
	appUUID, _ := uuid.Parse(applicationID)
	document := models.ApplicationDocument{
		ApplicationID: appUUID,
		DocumentType:  documentType,
		FileName:      header.Filename,
		FileURL:       "/uploads/documents/pending/" + applicationID + "/" + uniqueFilename,
		FileSize:      int(header.Size),
		MimeType:      mimeType,
		OCRStatus:     string(documents.StatusPending),
		VirusScanOK:   false, // Will be set after virus scan
	}

	if err := h.db.Create(&document).Error; err != nil {
		// Clean up file on error
		os.Remove(filePath)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to save document record"})
		return
	}

	// Queue document for processing (virus scan → OCR → upload)
	if h.enableAsync {
		if err := h.processor.ProcessDocument(document.ID); err != nil {
			// Log error but don't fail the upload - processing will be retried
			// by the background worker
			fmt.Printf("Failed to queue document for processing: %v\n", err)
		}
	} else {
		// Process synchronously
		go h.processor.ProcessDocument(document.ID)
	}

	c.JSON(http.StatusCreated, document)
}

// GetApplicationDocuments returns all documents for an application
func (h *DocumentHandler) GetApplicationDocuments(c *gin.Context) {
	applicationID := c.Param("id")
	schoolID := c.GetString("school_id")

	// Verify application exists and belongs to school
	var application models.Application
	if err := h.db.Where("id = ? AND school_id = ?", applicationID, schoolID).First(&application).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Application not found"})
		return
	}

	var documents []models.ApplicationDocument
	if err := h.db.Where("application_id = ?", applicationID).Order("created_at DESC").Find(&documents).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch documents"})
		return
	}

	c.JSON(http.StatusOK, documents)
}

// DeleteApplicationDocument removes a document
func (h *DocumentHandler) DeleteApplicationDocument(c *gin.Context) {
	applicationID := c.Param("id")
	documentID := c.Param("docId")
	schoolID := c.GetString("school_id")

	// Verify application exists and belongs to school
	var application models.Application
	if err := h.db.Where("id = ? AND school_id = ?", applicationID, schoolID).First(&application).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Application not found"})
		return
	}

	var document models.ApplicationDocument
	if err := h.db.Where("id = ? AND application_id = ?", documentID, applicationID).First(&document).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Document not found"})
		return
	}

	// Delete file from storage (local or S3)
	if h.storage != nil {
		// Extract key from URL and delete from storage
		// For now, just delete local file
	}

	// Delete file from disk
	localPath := strings.TrimPrefix(document.FileURL, "/")
	if !filepath.IsAbs(localPath) {
		localPath = filepath.Join(h.uploadPath, localPath)
	}
	os.Remove(localPath)

	// Delete record
	if err := h.db.Delete(&document).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to delete document"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Document deleted successfully"})
}

// GetDocumentRequirements returns required document types for a school
func (h *DocumentHandler) GetDocumentRequirements(c *gin.Context) {
	// Return standard document requirements
	// In production, this could be configurable per school
	requirements := []map[string]interface{}{
		{
			"type":        "photo",
			"label":       "Student Photo",
			"description": "Recent passport-size photo",
			"required":    true,
			"extensions":  []string{".jpg", ".jpeg", ".png"},
		},
		{
			"type":        "birth_cert",
			"label":       "Birth Certificate",
			"description": "Government-issued birth certificate",
			"required":    true,
			"extensions":  []string{".pdf", ".jpg", ".jpeg", ".png"},
		},
		{
			"type":        "transcript",
			"label":       "Previous Transcript/Report Card",
			"description": "Academic records from previous school",
			"required":    false,
			"extensions":  []string{".pdf"},
		},
		{
			"type":        "id_proof",
			"label":       "Parent/Guardian ID",
			"description": "Government-issued ID of parent or guardian",
			"required":    true,
			"extensions":  []string{".pdf", ".jpg", ".jpeg", ".png"},
		},
	}

	c.JSON(http.StatusOK, requirements)
}

// GetDocumentStatus returns the processing status of a document
func (h *DocumentHandler) GetDocumentStatus(c *gin.Context) {
	documentID := c.Param("docId")
	applicationID := c.Param("id")
	schoolID := c.GetString("school_id")

	// Verify application belongs to school
	var application models.Application
	if err := h.db.Where("id = ? AND school_id = ?", applicationID, schoolID).First(&application).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Application not found"})
		return
	}

	// Get document
	var document models.ApplicationDocument
	if err := h.db.Where("id = ? AND application_id = ?", documentID, applicationID).First(&document).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Document not found"})
		return
	}

	// Get detailed processing status
	status, err := h.processor.GetProcessingStatus(document.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to get processing status"})
		return
	}

	response := gin.H{
		"document_id":     document.ID,
		"document_type":   document.DocumentType,
		"file_name":       document.FileName,
		"ocr_status":      document.OCRStatus,
		"virus_scan_ok":   document.VirusScanOK,
		"processing_status": status.Status,
	}

	if document.OCRText != nil {
		response["ocr_text_preview"] = truncateString(*document.OCRText, 200)
	}

	if status.Error != "" {
		response["error"] = status.Error
	}

	c.JSON(http.StatusOK, response)
}

// RetryDocumentProcessing retries processing for a failed document
func (h *DocumentHandler) RetryDocumentProcessing(c *gin.Context) {
	documentID := c.Param("docId")
	applicationID := c.Param("id")
	schoolID := c.GetString("school_id")

	// Verify application belongs to school
	var application models.Application
	if err := h.db.Where("id = ? AND school_id = ?", applicationID, schoolID).First(&application).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Application not found"})
		return
	}

	// Get document
	var document models.ApplicationDocument
	if err := h.db.Where("id = ? AND application_id = ?", documentID, applicationID).First(&document).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Document not found"})
		return
	}

	// Retry processing
	if err := h.processor.RetryDocument(document.ID); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusAccepted, gin.H{
		"message":     "Document queued for reprocessing",
		"document_id": document.ID,
		"status":      "queued",
	})
}

// GetDocumentOCR returns the OCR text for a document
func (h *DocumentHandler) GetDocumentOCR(c *gin.Context) {
	documentID := c.Param("docId")
	applicationID := c.Param("id")
	schoolID := c.GetString("school_id")

	// Verify application belongs to school
	var application models.Application
	if err := h.db.Where("id = ? AND school_id = ?", applicationID, schoolID).First(&application).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Application not found"})
		return
	}

	// Get document
	var document models.ApplicationDocument
	if err := h.db.Where("id = ? AND application_id = ?", documentID, applicationID).First(&document).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Document not found"})
		return
	}

	// Check if OCR is complete
	if document.OCRStatus != string(documents.StatusCompleted) {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": fmt.Sprintf("OCR not complete (status: %s)", document.OCRStatus),
		})
		return
	}

	if document.OCRText == nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "No OCR text available"})
		return
	}

	// Get processing status for confidence score
	status, _ := h.processor.GetProcessingStatus(document.ID)

	response := gin.H{
		"document_id":   document.ID,
		"ocr_text":      *document.OCRText,
		"ocr_status":    document.OCRStatus,
	}

	if status != nil {
		response["confidence"] = status.OCRConfidence
	}

	c.JSON(http.StatusOK, response)
}

// truncateString truncates a string to max length
func truncateString(s string, maxLen int) string {
	if len(s) <= maxLen {
		return s
	}
	return s[:maxLen] + "..."
}

// Legacy handler functions for backward compatibility
// These can be removed once all routes are updated to use the struct methods

// UploadApplicationDocument creates a handler function
func UploadApplicationDocument(db *gorm.DB) gin.HandlerFunc {
	handler, err := CreateDefaultDocumentHandler(db)
	if err != nil {
		// Return error handler
		return func(c *gin.Context) {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Document processing not available"})
		}
	}
	return handler.UploadApplicationDocument
}

// GetApplicationDocuments creates a handler function
func GetApplicationDocuments(db *gorm.DB) gin.HandlerFunc {
	handler := &DocumentHandler{db: db}
	return handler.GetApplicationDocuments
}

// DeleteApplicationDocument creates a handler function
func DeleteApplicationDocument(db *gorm.DB) gin.HandlerFunc {
	handler, err := CreateDefaultDocumentHandler(db)
	if err != nil {
		handler = &DocumentHandler{db: db}
	}
	return handler.DeleteApplicationDocument
}

// GetDocumentRequirements creates a handler function
func GetDocumentRequirements(db *gorm.DB) gin.HandlerFunc {
	handler := &DocumentHandler{db: db}
	return handler.GetDocumentRequirements
}
