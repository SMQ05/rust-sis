# Document Upload Pipeline

This package implements a comprehensive document upload and processing pipeline for the School Information System (SIS).

## Overview

The document pipeline processes uploaded documents through the following stages:

1. **Virus Scanning** - Scans files for malware using ClamAV
2. **OCR Processing** - Extracts text from images and PDFs using Tesseract
3. **Cloud Storage** - Uploads files to S3/MinIO
4. **Database Update** - Updates document status and extracted data

## Architecture

```
Upload → Local Storage → Virus Scan → OCR → Cloud Storage → Complete
   ↓
Queued for Processing (async via worker pool)
```

## Components

### 1. Storage (`storage.go`)

Interface and implementations for file storage:

- **Storage Interface**: Common interface for all storage backends
- **S3Storage**: AWS S3 / MinIO implementation
- **LocalStorage**: Local filesystem storage (development)

```go
storage, err := documents.NewStorage(documents.StorageConfig{
    Provider: "s3", // or "minio", "local"
    Endpoint: "s3.amazonaws.com",
    Region:   "us-east-1",
    Bucket:   "sis-documents",
})
```

### 2. Virus Scanning (`virus_scan.go`)

Virus scanning interface and implementations:

- **VirusScanner Interface**: Common interface for virus scanners
- **ClamAVScanner**: Production scanner using ClamAV daemon
- **MockScanner**: Development/testing scanner

```go
scanner, err := documents.NewVirusScanner(false) // true for mock
isClean, threat, err := scanner.ScanFile("/path/to/file.pdf")
```

### 3. OCR Processing (`ocr.go`)

OCR interface and implementations:

- **OCRProcessor Interface**: Common interface for OCR engines
- **TesseractOCR**: Production OCR using Tesseract
- **MockOCR**: Development/testing OCR

```go
ocr, err := documents.NewOCRProcessor(false) // true for mock
text, confidence, err := ocr.ExtractText("/path/to/image.jpg")
structured := ocr.ExtractStructuredData("birth_cert", text)
```

### 4. Document Processor (`processor.go`)

Main orchestrator that coordinates the pipeline:

```go
processor, err := documents.NewDocumentProcessor(
    db,       // *gorm.DB
    storage,  // Storage
    scanner,  // VirusScanner
    ocr,      // OCRProcessor
    config,   // ProcessorConfig
)

// Queue for async processing
err = processor.ProcessDocument(docID)

// Or process synchronously
result, err := processor.ProcessDocumentSync(docID)

// Check status
status, err := processor.GetProcessingStatus(docID)
```

## Configuration

### Environment Variables

```bash
# Storage
STORAGE_PROVIDER=s3                    # s3, minio, local
STORAGE_ENDPOINT=http://localhost:9000
STORAGE_REGION=us-east-1
STORAGE_BUCKET=sis-documents
STORAGE_ACCESS_KEY=your-access-key
STORAGE_SECRET_KEY=your-secret-key
STORAGE_LOCAL_PATH=./uploads/documents
STORAGE_USE_SSL=true

# Document Processing
DOC_PROCESSOR_WORKERS=3
DOC_QUEUE_SIZE=100
DOC_ENABLE_VIRUS_SCAN=true
DOC_ENABLE_OCR=true
DOC_ENABLE_STORAGE=true
DOC_ASYNC_PROCESSING=true
DOC_UPLOAD_PATH=./uploads/documents
DOC_TEMP_DIR=./tmp
DOC_MAX_RETRIES=3
DOC_RETRY_DELAY=5s

# ClamAV
CLAMAV_SOCKET=/var/run/clamav/clamd.ctl
CLAMAV_TCP_ADDR=localhost:3310
CLAMAV_TIMEOUT=30s

# OCR
TESSDATA_PREFIX=/usr/share/tesseract-ocr/4.00/tessdata
OCR_LANGUAGE=eng

# Mock implementations (for development)
USE_MOCK_VIRUS_SCANNER=true
USE_MOCK_OCR=true

# Worker
DOC_WORKER_INTERVAL=30s
DOC_WORKER_BATCH_SIZE=10
```

## Processing Status

Documents move through these statuses:

| Status | Description |
|--------|-------------|
| `pending` | Document uploaded, waiting to be queued |
| `queued` | Document in processing queue |
| `scanning` | Virus scan in progress |
| `scan_failed` | Virus scan failed |
| `infected` | Virus detected in file |
| `ocr_pending` | Waiting for OCR |
| `ocr_processing` | OCR in progress |
| `ocr_failed` | OCR failed |
| `uploading` | Uploading to cloud storage |
| `upload_failed` | Cloud upload failed |
| `completed` | All processing complete |
| `failed` | General processing failure |

## Usage

### Basic Upload with Processing

```go
// Create handler
handler, err := handlers.CreateDefaultDocumentHandler(db)

// In your router
router.POST("/applications/:id/documents", handler.UploadApplicationDocument)
```

### Manual Processing

```go
// Process a specific document
processor.ProcessDocument(documentID)

// Check status
status, err := processor.GetProcessingStatus(documentID)

// Retry failed document
processor.RetryDocument(documentID)
```

### Background Worker

```go
// Create and start background worker
worker, err := workers.NewDefaultDocumentWorker(db)
worker.Start()

// Later...
worker.Stop()
```

Or run as standalone:

```go
// In your worker process main.go
workers.RunStandalone(db)
```

## API Endpoints

The document handler provides these endpoints:

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/applications/:id/documents` | Upload document |
| GET | `/applications/:id/documents` | List documents |
| DELETE | `/applications/:id/documents/:docId` | Delete document |
| GET | `/applications/:id/documents/:docId/status` | Get processing status |
| POST | `/applications/:id/documents/:docId/retry` | Retry processing |
| GET | `/applications/:id/documents/:docId/ocr` | Get OCR text |
| GET | `/document-requirements` | Get required document types |

## Security Considerations

1. **Virus Scanning**: All files are scanned before processing
2. **File Type Validation**: Only allowed extensions are accepted
3. **Size Limits**: Maximum file size is enforced (default 10MB)
4. **MIME Type Detection**: Files are validated by content, not just extension
5. **Infected File Handling**: Infected files are quarantined, not deleted

## Development Mode

For development without ClamAV or Tesseract:

```bash
export USE_MOCK_VIRUS_SCANNER=true
export USE_MOCK_OCR=true
export STORAGE_PROVIDER=local
```

## Production Deployment

1. Install ClamAV daemon
2. Install Tesseract OCR with language data
3. Configure S3 or MinIO credentials
4. Run worker pool for background processing
5. Set up monitoring for failed documents

```bash
# Install ClamAV
apt-get install clamav-daemon

# Install Tesseract
apt-get install tesseract-ocr tesseract-ocr-eng

# Start ClamAV daemon
clamd
```

## Error Handling

- Failed processing steps don't block other steps
- Documents can be retried individually
- Background worker automatically retries pending documents
- Errors are logged and stored in the database

## Testing

```go
// Use mock implementations for testing
scanner := documents.NewMockScanner(true, "") // Always clean
ocr := documents.NewMockOCR()
storage := documents.NewLocalStorage("./test-uploads", "http://localhost:8080/uploads")
```
