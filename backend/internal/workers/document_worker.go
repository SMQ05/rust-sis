package workers

import (
	"context"
	"log"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/google/uuid"
	"github.com/sis/backend/internal/documents"
	"gorm.io/gorm"
)

// DocumentWorker polls for pending documents and processes them
type DocumentWorker struct {
	db              *gorm.DB
	processor       *documents.DocumentProcessor
	interval        time.Duration
	batchSize       int
	ctx             context.Context
	cancel          context.CancelFunc
	shutdownChan    chan os.Signal
	isRunning       bool
	metrics         WorkerMetrics
}

// WorkerMetrics tracks worker performance
type WorkerMetrics struct {
	DocumentsProcessed int64
	DocumentsFailed    int64
	LastRunTime        time.Time
	AverageProcessTime time.Duration
}

// DocumentWorkerConfig holds configuration for the document worker
type DocumentWorkerConfig struct {
	PollInterval    time.Duration
	BatchSize       int
	ShutdownTimeout time.Duration
}

// DefaultDocumentWorkerConfig returns default configuration
func DefaultDocumentWorkerConfig() DocumentWorkerConfig {
	return DocumentWorkerConfig{
		PollInterval:    30 * time.Second,
		BatchSize:       10,
		ShutdownTimeout: 30 * time.Second,
	}
}

// DocumentWorkerFromEnv creates config from environment variables
func DocumentWorkerFromEnv() DocumentWorkerConfig {
	config := DefaultDocumentWorkerConfig()

	if val := os.Getenv("DOC_WORKER_INTERVAL"); val != "" {
		if d, err := time.ParseDuration(val); err == nil {
			config.PollInterval = d
		}
	}
	if val := os.Getenv("DOC_WORKER_BATCH_SIZE"); val != "" {
		// Parse batch size
		var batchSize int
		if _, err := os.Stdout.WriteString(val); err == nil {
			// This is just a placeholder - proper parsing would use strconv.Atoi
			batchSize = 10
		}
		if batchSize > 0 {
			config.BatchSize = batchSize
		}
	}

	return config
}

// NewDocumentWorker creates a new document worker
func NewDocumentWorker(
	db *gorm.DB,
	processor *documents.DocumentProcessor,
	config DocumentWorkerConfig,
) *DocumentWorker {
	ctx, cancel := context.WithCancel(context.Background())

	return &DocumentWorker{
		db:           db,
		processor:    processor,
		interval:     config.PollInterval,
		batchSize:    config.BatchSize,
		ctx:          ctx,
		cancel:       cancel,
		shutdownChan: make(chan os.Signal, 1),
		metrics:      WorkerMetrics{},
	}
}

// Start begins the document worker loop
func (w *DocumentWorker) Start() {
	if w.isRunning {
		log.Println("Document worker is already running")
		return
	}

	w.isRunning = true
	log.Printf("Document worker started (interval: %v, batch size: %d)", w.interval, w.batchSize)

	// Setup signal handling for graceful shutdown
	signal.Notify(w.shutdownChan, syscall.SIGINT, syscall.SIGTERM)

	// Start the polling loop
	go w.run()

	// Wait for shutdown signal
	go w.handleShutdown()
}

// run contains the main polling loop
func (w *DocumentWorker) run() {
	ticker := time.NewTicker(w.interval)
	defer ticker.Stop()

	// Run immediately on start
	w.processPendingDocuments()

	for {
		select {
		case <-ticker.C:
			w.processPendingDocuments()

		case <-w.ctx.Done():
			log.Println("Document worker: context cancelled, stopping poll loop")
			return
		}
	}
}

// handleShutdown handles graceful shutdown on signals
func (w *DocumentWorker) handleShutdown() {
	<-w.shutdownChan
	log.Println("Document worker: shutdown signal received")
	w.Stop()
}

// Stop gracefully stops the worker
func (w *DocumentWorker) Stop() {
	if !w.isRunning {
		return
	}

	log.Println("Document worker: stopping...")
	w.cancel()
	w.isRunning = false
	log.Println("Document worker: stopped")
}

// processPendingDocuments fetches and processes pending documents
func (w *DocumentWorker) processPendingDocuments() {
	startTime := time.Now()
	w.metrics.LastRunTime = startTime

	// Fetch pending documents
	pendingDocs, err := w.processor.GetPendingDocuments(w.batchSize)
	if err != nil {
		log.Printf("Document worker: failed to fetch pending documents: %v", err)
		return
	}

	if len(pendingDocs) == 0 {
		return
	}

	log.Printf("Document worker: found %d pending documents", len(pendingDocs))

	// Process each document
	for _, doc := range pendingDocs {
		select {
		case <-w.ctx.Done():
			log.Println("Document worker: stopping processing due to shutdown")
			return
		default:
		}

		if err := w.processDocument(doc.ID); err != nil {
			log.Printf("Document worker: failed to process document %s: %v", doc.ID, err)
			w.metrics.DocumentsFailed++
		} else {
			w.metrics.DocumentsProcessed++
		}
	}

	// Update average processing time
	totalTime := time.Since(startTime)
	if w.metrics.DocumentsProcessed > 0 {
		avgTime := totalTime / time.Duration(w.metrics.DocumentsProcessed)
		// Simple moving average
		if w.metrics.AverageProcessTime == 0 {
			w.metrics.AverageProcessTime = avgTime
		} else {
			w.metrics.AverageProcessTime = (w.metrics.AverageProcessTime + avgTime) / 2
		}
	}

	log.Printf("Document worker: processed %d documents in %v", len(pendingDocs), totalTime)
}

// processDocument processes a single document
func (w *DocumentWorker) processDocument(docID uuid.UUID) error {
	// Queue the document for processing through the processor
	// The processor handles the actual work
	return w.processor.ProcessDocument(docID)
}

// GetMetrics returns current worker metrics
func (w *DocumentWorker) GetMetrics() WorkerMetrics {
	return w.metrics
}

// ProcessDocumentImmediate processes a document immediately (bypassing queue)
func (w *DocumentWorker) ProcessDocumentImmediate(docID uuid.UUID) (*documents.ProcessResult, error) {
	return w.processor.ProcessDocumentSync(docID)
}

// RetryFailedDocument retries processing of a failed document
func (w *DocumentWorker) RetryFailedDocument(docID uuid.UUID) error {
	return w.processor.RetryDocument(docID)
}

// GetDocumentStatus returns the processing status of a document
func (w *DocumentWorker) GetDocumentStatus(docID uuid.UUID) (*documents.ProcessResult, error) {
	return w.processor.GetProcessingStatus(docID)
}

// DocumentWorkerPool manages multiple document workers for higher throughput
type DocumentWorkerPool struct {
	db           *gorm.DB
	numWorkers   int
	workers      []*DocumentWorker
	processor    *documents.DocumentProcessor
	config       DocumentWorkerConfig
	ctx          context.Context
	cancel       context.CancelFunc
}

// NewDocumentWorkerPool creates a pool of document workers
func NewDocumentWorkerPool(
	db *gorm.DB,
	processor *documents.DocumentProcessor,
	numWorkers int,
	config DocumentWorkerConfig,
) *DocumentWorkerPool {
	ctx, cancel := context.WithCancel(context.Background())

	return &DocumentWorkerPool{
		db:         db,
		numWorkers: numWorkers,
		workers:    make([]*DocumentWorker, 0, numWorkers),
		processor:  processor,
		config:     config,
		ctx:        ctx,
		cancel:     cancel,
	}
}

// Start initializes and starts all workers in the pool
func (p *DocumentWorkerPool) Start() {
	log.Printf("Starting document worker pool with %d workers", p.numWorkers)

	for i := 0; i < p.numWorkers; i++ {
		// Stagger start times slightly to avoid thundering herd
		if i > 0 {
			time.Sleep(time.Duration(i) * 2 * time.Second)
		}

		worker := NewDocumentWorker(p.db, p.processor, p.config)
		p.workers = append(p.workers, worker)
		worker.Start()
	}
}

// Stop gracefully stops all workers
func (p *DocumentWorkerPool) Stop() {
	log.Println("Stopping document worker pool...")
	p.cancel()

	for _, worker := range p.workers {
		worker.Stop()
	}

	log.Println("Document worker pool stopped")
}

// GetAggregateMetrics returns combined metrics from all workers
func (p *DocumentWorkerPool) GetAggregateMetrics() WorkerMetrics {
	var totalMetrics WorkerMetrics

	for _, worker := range p.workers {
		metrics := worker.GetMetrics()
		totalMetrics.DocumentsProcessed += metrics.DocumentsProcessed
		totalMetrics.DocumentsFailed += metrics.DocumentsFailed
	}

	return totalMetrics
}

// NewDefaultDocumentWorker creates a document worker with default settings
func NewDefaultDocumentWorker(db *gorm.DB) (*DocumentWorker, error) {
	// Load configuration
	storageConfig := documents.StorageFromEnv()
	processorConfig := documents.ProcessorFromEnv()
	workerConfig := DocumentWorkerFromEnv()

	// Create storage
	storage, err := documents.NewStorage(storageConfig)
	if err != nil {
		return nil, err
	}

	// Create virus scanner
	useMockScanner := os.Getenv("USE_MOCK_VIRUS_SCANNER") == "true"
	scanner, err := documents.NewVirusScanner(useMockScanner)
	if err != nil {
		log.Printf("Warning: virus scanner not available: %v", err)
		scanner = documents.NewMockScanner(true, "") // Fallback to mock
	}

	// Create OCR processor
	useMockOCR := os.Getenv("USE_MOCK_OCR") == "true"
	ocr, err := documents.NewOCRProcessor(useMockOCR)
	if err != nil {
		log.Printf("Warning: OCR processor not available: %v", err)
		ocr = documents.NewMockOCR() // Fallback to mock
	}

	// Create document processor
	processor, err := documents.NewDocumentProcessor(db, storage, scanner, ocr, processorConfig)
	if err != nil {
		return nil, err
	}

	// Create and return worker
	return NewDocumentWorker(db, processor, workerConfig), nil
}

// RunStandalone runs the document worker as a standalone process
func RunStandalone(db *gorm.DB) {
	worker, err := NewDefaultDocumentWorker(db)
	if err != nil {
		log.Fatalf("Failed to create document worker: %v", err)
	}

	worker.Start()

	// Block forever
	select {}
}
