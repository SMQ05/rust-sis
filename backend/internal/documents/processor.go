package documents

import (
	"context"
	"fmt"
	"log"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"github.com/google/uuid"
	"github.com/sis/backend/internal/models"
	"gorm.io/gorm"
)

// ProcessingStatus represents the current status of document processing
type ProcessingStatus string

const (
	StatusPending      ProcessingStatus = "pending"
	StatusQueued       ProcessingStatus = "queued"
	StatusScanning     ProcessingStatus = "scanning"
	StatusScanFailed   ProcessingStatus = "scan_failed"
	StatusInfected     ProcessingStatus = "infected"
	StatusOCRPending   ProcessingStatus = "ocr_pending"
	StatusOCRProcessing ProcessingStatus = "ocr_processing"
	StatusOCRFailed    ProcessingStatus = "ocr_failed"
	StatusUploading    ProcessingStatus = "uploading"
	StatusUploadFailed ProcessingStatus = "upload_failed"
	StatusCompleted    ProcessingStatus = "completed"
	StatusFailed       ProcessingStatus = "failed"
)

// ProcessResult represents the result of processing a document
type ProcessResult struct {
	DocumentID    uuid.UUID        `json:"document_id"`
	Status        ProcessingStatus `json:"status"`
	Error         string           `json:"error,omitempty"`
	VirusScanOK   bool             `json:"virus_scan_ok"`
	ThreatFound   string           `json:"threat_found,omitempty"`
	OCRText       string           `json:"ocr_text,omitempty"`
	OCRConfidence float64          `json:"ocr_confidence,omitempty"`
	StorageURL    string           `json:"storage_url,omitempty"`
	ProcessedAt   time.Time        `json:"processed_at"`
}

// DocumentProcessor orchestrates the document processing pipeline
type DocumentProcessor struct {
	db            *gorm.DB
	storage       Storage
	virusScanner  VirusScanner
	ocrProcessor  OCRProcessor
	config        ProcessorConfig
	workQueue     chan uuid.UUID
	workerWG      sync.WaitGroup
	ctx           context.Context
	cancel        context.CancelFunc
	statusCache   map[uuid.UUID]*ProcessResult
	cacheMu       sync.RWMutex
}

// ProcessorConfig holds configuration for the document processor
type ProcessorConfig struct {
	NumWorkers        int
	QueueSize         int
	EnableVirusScan   bool
	EnableOCR         bool
	EnableStorage     bool
	LocalUploadPath   string
	TempDir           string
	MaxRetries        int
	RetryDelay        time.Duration
}

// DefaultProcessorConfig returns default configuration
func DefaultProcessorConfig() ProcessorConfig {
	return ProcessorConfig{
		NumWorkers:      3,
		QueueSize:       100,
		EnableVirusScan: true,
		EnableOCR:       true,
		EnableStorage:   true,
		LocalUploadPath: "./uploads/documents",
		TempDir:         "./tmp",
		MaxRetries:      3,
		RetryDelay:      5 * time.Second,
	}
}

// ProcessorFromEnv creates processor config from environment variables
func ProcessorFromEnv() ProcessorConfig {
	config := DefaultProcessorConfig()

	if val := os.Getenv("DOC_PROCESSOR_WORKERS"); val != "" {
		fmt.Sscanf(val, "%d", &config.NumWorkers)
	}
	if os.Getenv("DOC_ENABLE_VIRUS_SCAN") == "false" {
		config.EnableVirusScan = false
	}
	if os.Getenv("DOC_ENABLE_OCR") == "false" {
		config.EnableOCR = false
	}
	if os.Getenv("DOC_ENABLE_STORAGE") == "false" {
		config.EnableStorage = false
	}
	if val := os.Getenv("DOC_UPLOAD_PATH"); val != "" {
		config.LocalUploadPath = val
	}
	if val := os.Getenv("DOC_TEMP_DIR"); val != "" {
		config.TempDir = val
	}

	return config
}

// NewDocumentProcessor creates a new document processor
func NewDocumentProcessor(
	db *gorm.DB,
	storage Storage,
	virusScanner VirusScanner,
	ocrProcessor OCRProcessor,
	config ProcessorConfig,
) (*DocumentProcessor, error) {
	ctx, cancel := context.WithCancel(context.Background())

	processor := &DocumentProcessor{
		db:           db,
		storage:      storage,
		virusScanner: virusScanner,
		ocrProcessor: ocrProcessor,
		config:       config,
		workQueue:    make(chan uuid.UUID, config.QueueSize),
		ctx:          ctx,
		cancel:       cancel,
		statusCache:  make(map[uuid.UUID]*ProcessResult),
	}

	// Start worker pool
	for i := 0; i < config.NumWorkers; i++ {
		processor.workerWG.Add(1)
		go processor.worker(i)
	}

	log.Printf("Document processor started with %d workers", config.NumWorkers)
	return processor, nil
}

// Stop gracefully shuts down the processor
func (p *DocumentProcessor) Stop() {
	log.Println("Stopping document processor...")
	p.cancel()
	close(p.workQueue)
	p.workerWG.Wait()
	log.Println("Document processor stopped")
}

// ProcessDocument queues a document for processing
func (p *DocumentProcessor) ProcessDocument(docID uuid.UUID) error {
	// Update document status to queued
	if err := p.db.Model(&models.ApplicationDocument{}).
		Where("id = ?", docID).
		Updates(map[string]interface{}{
			"ocr_status": string(StatusQueued),
		}).Error; err != nil {
		return fmt.Errorf("failed to queue document: %w", err)
	}

	// Add to cache
	p.cacheMu.Lock()
	p.statusCache[docID] = &ProcessResult{
		DocumentID: docID,
		Status:     StatusQueued,
	}
	p.cacheMu.Unlock()

	// Send to work queue (non-blocking with timeout)
	select {
	case p.workQueue <- docID:
		return nil
	case <-time.After(5 * time.Second):
		return fmt.Errorf("work queue is full")
	}
}

// ProcessDocumentSync processes a document synchronously
func (p *DocumentProcessor) ProcessDocumentSync(docID uuid.UUID) (*ProcessResult, error) {
	return p.processDocumentInternal(docID)
}

// GetProcessingStatus returns the current processing status of a document
func (p *DocumentProcessor) GetProcessingStatus(docID uuid.UUID) (*ProcessResult, error) {
	// Check cache first
	p.cacheMu.RLock()
	if result, ok := p.statusCache[docID]; ok {
		p.cacheMu.RUnlock()
		return result, nil
	}
	p.cacheMu.RUnlock()

	// Fetch from database
	var doc models.ApplicationDocument
	if err := p.db.First(&doc, docID).Error; err != nil {
		return nil, fmt.Errorf("document not found: %w", err)
	}

	result := &ProcessResult{
		DocumentID:  docID,
		Status:      ProcessingStatus(doc.OCRStatus),
		VirusScanOK: doc.VirusScanOK,
	}
	if doc.OCRText != nil {
		result.OCRText = *doc.OCRText
	}

	return result, nil
}

// worker processes documents from the work queue
func (p *DocumentProcessor) worker(id int) {
	defer p.workerWG.Done()

	log.Printf("Worker %d started", id)
	for {
		select {
		case docID, ok := <-p.workQueue:
			if !ok {
				log.Printf("Worker %d: queue closed, shutting down", id)
				return
			}
			log.Printf("Worker %d: processing document %s", id, docID)
			if _, err := p.processDocumentInternal(docID); err != nil {
				log.Printf("Worker %d: failed to process document %s: %v", id, docID, err)
			}

		case <-p.ctx.Done():
			log.Printf("Worker %d: context cancelled, shutting down", id)
			return
		}
	}
}

// processDocumentInternal performs the actual document processing
func (p *DocumentProcessor) processDocumentInternal(docID uuid.UUID) (*ProcessResult, error) {
	result := &ProcessResult{
		DocumentID: docID,
		Status:     StatusPending,
	}

	// Fetch document
	var doc models.ApplicationDocument
	if err := p.db.First(&doc, docID).Error; err != nil {
		result.Status = StatusFailed
		result.Error = fmt.Sprintf("document not found: %v", err)
		p.updateStatusCache(result)
		return result, err
	}

	// Get local file path
	localPath := p.getLocalFilePath(doc.FileURL)

	// Verify file exists
	if _, err := os.Stat(localPath); os.IsNotExist(err) {
		result.Status = StatusFailed
		result.Error = "file not found on disk"
		p.updateDocumentStatus(docID, result)
		p.updateStatusCache(result)
		return result, fmt.Errorf("file not found: %s", localPath)
	}

	// Step 1: Virus Scan
	if p.config.EnableVirusScan && p.virusScanner != nil {
		result.Status = StatusScanning
		p.updateDocumentStatus(docID, result)
		p.updateStatusCache(result)

		isClean, threat, err := p.virusScanner.ScanFile(localPath)
		if err != nil {
			result.Status = StatusScanFailed
			result.Error = fmt.Sprintf("virus scan failed: %v", err)
			p.updateDocumentStatus(docID, result)
			p.updateStatusCache(result)
			return result, err
		}

		result.VirusScanOK = isClean
		if !isClean {
			result.Status = StatusInfected
			result.ThreatFound = threat
			result.Error = fmt.Sprintf("threat detected: %s", threat)
			p.updateDocumentStatus(docID, result)
			p.updateStatusCache(result)

			// Optionally quarantine or delete the infected file
			p.handleInfectedFile(localPath)
			return result, fmt.Errorf("virus detected: %s", threat)
		}
	} else {
		result.VirusScanOK = true
	}

	// Update virus scan status in DB
	p.db.Model(&models.ApplicationDocument{}).Where("id = ?", docID).Update("virus_scan_ok", true)

	// Step 2: OCR Processing (for images and PDFs)
	if p.config.EnableOCR && p.ocrProcessor != nil && p.isOCRSupported(doc.MimeType) {
		result.Status = StatusOCRProcessing
		p.updateDocumentStatus(docID, result)
		p.updateStatusCache(result)

		text, confidence, err := p.ocrProcessor.ExtractText(localPath)
		if err != nil {
			result.Status = StatusOCRFailed
			result.Error = fmt.Sprintf("OCR failed: %v", err)
			p.updateDocumentStatus(docID, result)
			p.updateStatusCache(result)
			// Continue processing even if OCR fails
		} else {
			result.OCRText = text
			result.OCRConfidence = confidence

			// Extract structured data (could be stored separately if needed)
			// structured := p.ocrProcessor.ExtractStructuredData(doc.DocumentType, text)
			// TODO: Store structured data in a separate field or table
		}
	}

	// Step 3: Upload to Storage (S3/MinIO)
	if p.config.EnableStorage && p.storage != nil {
		result.Status = StatusUploading
		p.updateDocumentStatus(docID, result)
		p.updateStatusCache(result)

		storageURL, err := p.uploadToStorage(&doc, localPath)
		if err != nil {
			result.Status = StatusUploadFailed
			result.Error = fmt.Sprintf("upload failed: %v", err)
			p.updateDocumentStatus(docID, result)
			p.updateStatusCache(result)
			return result, err
		}

		result.StorageURL = storageURL
	}

	// Mark as completed
	result.Status = StatusCompleted
	result.ProcessedAt = time.Now()
	p.updateDocumentStatus(docID, result)
	p.updateStatusCache(result)

	log.Printf("Document %s processed successfully", docID)
	return result, nil
}

// uploadToStorage uploads a file to the configured storage
func (p *DocumentProcessor) uploadToStorage(doc *models.ApplicationDocument, localPath string) (string, error) {
	file, err := os.Open(localPath)
	if err != nil {
		return "", fmt.Errorf("failed to open file: %w", err)
	}
	defer file.Close()

	stat, err := file.Stat()
	if err != nil {
		return "", fmt.Errorf("failed to stat file: %w", err)
	}

	// Generate storage key
	// We need tenant and application info - fetch it
	var application models.Application
	if err := p.db.First(&application, doc.ApplicationID).Error; err != nil {
		// Fallback to simple key if we can't get application details
		key := fmt.Sprintf("documents/%s/%s", doc.ApplicationID, doc.ID)
		url, err := p.storage.UploadFile(key, file, stat.Size(), doc.MimeType)
		if err != nil {
			return "", err
		}
		return url, nil
	}

	key := GenerateStorageKey(application.SchoolID, doc.ApplicationID, doc.DocumentType, doc.FileName)
	url, err := p.storage.UploadFile(key, file, stat.Size(), doc.MimeType)
	if err != nil {
		return "", err
	}

	// Update document with new URL
	p.db.Model(&models.ApplicationDocument{}).Where("id = ?", doc.ID).Update("file_url", url)

	return url, nil
}

// updateDocumentStatus updates the document record in the database
func (p *DocumentProcessor) updateDocumentStatus(docID uuid.UUID, result *ProcessResult) {
	updates := map[string]interface{}{
		"ocr_status":    string(result.Status),
		"virus_scan_ok": result.VirusScanOK,
		"updated_at":    time.Now(),
	}

	if result.OCRText != "" {
		updates["ocr_text"] = result.OCRText
	}

	p.db.Model(&models.ApplicationDocument{}).Where("id = ?", docID).Updates(updates)
}

// updateStatusCache updates the in-memory status cache
func (p *DocumentProcessor) updateStatusCache(result *ProcessResult) {
	p.cacheMu.Lock()
	defer p.cacheMu.Unlock()
	p.statusCache[result.DocumentID] = result
}

// getLocalFilePath converts a file URL to local filesystem path
func (p *DocumentProcessor) getLocalFilePath(fileURL string) string {
	// Remove leading slash if present
	path := strings.TrimPrefix(fileURL, "/")
	// If it's already an absolute path, return as is
	if filepath.IsAbs(path) {
		return path
	}
	// Otherwise, join with upload path
	return filepath.Join(p.config.LocalUploadPath, path)
}

// isOCRSupported checks if the MIME type supports OCR
func (p *DocumentProcessor) isOCRSupported(mimeType string) bool {
	supported := []string{
		"image/jpeg",
		"image/jpg",
		"image/png",
		"image/tiff",
		"image/bmp",
		"application/pdf",
	}

	for _, supportedType := range supported {
		if strings.HasPrefix(mimeType, supportedType) {
			return true
		}
	}
	return false
}

// handleInfectedFile handles an infected file (quarantine or delete)
func (p *DocumentProcessor) handleInfectedFile(filePath string) {
	// Option 1: Delete the file
	// os.Remove(filePath)

	// Option 2: Move to quarantine
	quarantineDir := filepath.Join(p.config.LocalUploadPath, "quarantine")
	os.MkdirAll(quarantineDir, 0755)
	quarantinePath := filepath.Join(quarantineDir, filepath.Base(filePath)+".quarantine")
	os.Rename(filePath, quarantinePath)

	log.Printf("Infected file quarantined: %s -> %s", filePath, quarantinePath)
}

// RetryDocument retries processing of a failed document
func (p *DocumentProcessor) RetryDocument(docID uuid.UUID) error {
	// Check current status
	result, err := p.GetProcessingStatus(docID)
	if err != nil {
		return err
	}

	// Only allow retry for failed statuses
	if result.Status != StatusScanFailed &&
		result.Status != StatusOCRFailed &&
		result.Status != StatusUploadFailed &&
		result.Status != StatusFailed {
		return fmt.Errorf("document is not in a failed state (current: %s)", result.Status)
	}

	// Reset status and queue
	p.db.Model(&models.ApplicationDocument{}).Where("id = ?", docID).Update("ocr_status", string(StatusQueued))
	return p.ProcessDocument(docID)
}

// GetPendingDocuments returns documents that need processing
func (p *DocumentProcessor) GetPendingDocuments(limit int) ([]models.ApplicationDocument, error) {
	var docs []models.ApplicationDocument
	err := p.db.Where("ocr_status IN ?", []string{
		string(StatusPending),
		string(StatusQueued),
		string(StatusScanFailed),
		string(StatusOCRFailed),
		string(StatusUploadFailed),
	}).Limit(limit).Find(&docs).Error
	return docs, err
}

// Ensure DocumentProcessor implements the required interface
var _ interface {
	ProcessDocument(docID uuid.UUID) error
	GetProcessingStatus(docID uuid.UUID) (*ProcessResult, error)
} = (*DocumentProcessor)(nil)

// Helper function to get environment variable with default
func getEnv(key, defaultValue string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return defaultValue
}
