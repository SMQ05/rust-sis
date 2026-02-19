package documents

import (
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/google/uuid"
)

// Storage defines the interface for file storage operations
type Storage interface {
	UploadFile(key string, file io.Reader, size int64, contentType string) (url string, err error)
	DeleteFile(key string) error
	GetSignedURL(key string, expiry time.Duration) (url string, err error)
	GetPublicURL(key string) (url string, err error)
}

// StorageConfig holds configuration for storage
type StorageConfig struct {
	Provider    string // "s3", "minio", "local"
	Endpoint    string
	Region      string
	Bucket      string
	AccessKey   string
	SecretKey   string
	LocalPath   string // for local storage
	UseSSL      bool
}

// S3Storage implements Storage interface using AWS S3 or MinIO
type S3Storage struct {
	config StorageConfig
	// client *s3.Client // Would be initialized in real implementation
}

// NewS3Storage creates a new S3/MinIO storage instance
func NewS3Storage(config StorageConfig) (*S3Storage, error) {
	// In a real implementation, this would initialize the AWS S3 or MinIO client
	// For now, we return a struct that can be extended
	return &S3Storage{
		config: config,
	}, nil
}

// UploadFile uploads a file to S3/MinIO
func (s *S3Storage) UploadFile(key string, file io.Reader, size int64, contentType string) (string, error) {
	// TODO: Implement actual S3 upload using AWS SDK
	// Example:
	// ctx := context.Background()
	// _, err := s.client.PutObject(ctx, &s3.PutObjectInput{
	//     Bucket:        aws.String(s.config.Bucket),
	//     Key:           aws.String(key),
	//     Body:          file,
	//     ContentLength: aws.Int64(size),
	//     ContentType:   aws.String(contentType),
	// })
	// if err != nil {
	//     return "", fmt.Errorf("failed to upload file: %w", err)
	// }

	// Return the public URL for now (simulated)
	return fmt.Sprintf("%s/%s/%s", s.config.Endpoint, s.config.Bucket, key), nil
}

// DeleteFile removes a file from S3/MinIO
func (s *S3Storage) DeleteFile(key string) error {
	// TODO: Implement actual S3 delete
	// ctx := context.Background()
	// _, err := s.client.DeleteObject(ctx, &s3.DeleteObjectInput{
	//     Bucket: aws.String(s.config.Bucket),
	//     Key:    aws.String(key),
	// })
	// return err
	return nil
}

// GetSignedURL generates a pre-signed URL for temporary access
func (s *S3Storage) GetSignedURL(key string, expiry time.Duration) (string, error) {
	// TODO: Implement using s3.PresignClient
	// presignClient := s3.NewPresignClient(s.client)
	// req, err := presignClient.PresignGetObject(context.Background(), &s3.GetObjectInput{
	//     Bucket: aws.String(s.config.Bucket),
	//     Key:    aws.String(key),
	// }, s3.WithPresignExpires(expiry))
	// return req.URL, err
	return fmt.Sprintf("%s/%s/%s?signature=temp", s.config.Endpoint, s.config.Bucket, key), nil
}

// GetPublicURL returns the public URL for a file
func (s *S3Storage) GetPublicURL(key string) (string, error) {
	return fmt.Sprintf("%s/%s/%s", s.config.Endpoint, s.config.Bucket, key), nil
}

// LocalStorage implements Storage interface for local file system
type LocalStorage struct {
	basePath string
	baseURL  string
}

// NewLocalStorage creates a new local storage instance
func NewLocalStorage(basePath, baseURL string) (*LocalStorage, error) {
	// Ensure the base directory exists
	if err := os.MkdirAll(basePath, 0755); err != nil {
		return nil, fmt.Errorf("failed to create storage directory: %w", err)
	}

	return &LocalStorage{
		basePath: basePath,
		baseURL:  baseURL,
	}, nil
}

// validateKey checks that the key doesn't contain path traversal sequences
func (l *LocalStorage) validateKey(key string) error {
	if key == "" {
		return fmt.Errorf("invalid key: key must not be empty")
	}
	// Reject keys with path traversal sequences before cleaning
	if strings.Contains(key, "..") {
		return fmt.Errorf("invalid key: path traversal not allowed")
	}
	// Verify the resolved path stays within the base directory
	fullPath := filepath.Join(l.basePath, filepath.Clean(key))
	basePath := filepath.Clean(l.basePath)
	if !strings.HasPrefix(fullPath, basePath+string(os.PathSeparator)) {
		return fmt.Errorf("invalid key: path escapes base directory")
	}
	return nil
}

// UploadFile saves a file to the local filesystem
func (l *LocalStorage) UploadFile(key string, file io.Reader, size int64, contentType string) (string, error) {
	if err := l.validateKey(key); err != nil {
		return "", err
	}

	// Create directory structure if needed
	fullPath := filepath.Join(l.basePath, key)
	dir := filepath.Dir(fullPath)
	if err := os.MkdirAll(dir, 0755); err != nil {
		return "", fmt.Errorf("failed to create directory: %w", err)
	}

	// Create the file
	dst, err := os.Create(fullPath)
	if err != nil {
		return "", fmt.Errorf("failed to create file: %w", err)
	}
	defer dst.Close()

	// Copy the content
	written, err := io.Copy(dst, file)
	if err != nil {
		return "", fmt.Errorf("failed to write file: %w", err)
	}

	if written != size {
		return "", fmt.Errorf("written bytes mismatch: expected %d, got %d", size, written)
	}

	// Return the public URL
	return fmt.Sprintf("%s/%s", l.baseURL, key), nil
}

// DeleteFile removes a file from local storage
func (l *LocalStorage) DeleteFile(key string) error {
	if err := l.validateKey(key); err != nil {
		return err
	}
	fullPath := filepath.Join(l.basePath, key)
	if err := os.Remove(fullPath); err != nil && !os.IsNotExist(err) {
		return fmt.Errorf("failed to delete file: %w", err)
	}
	return nil
}

// GetSignedURL for local storage just returns the public URL (no signing needed)
func (l *LocalStorage) GetSignedURL(key string, expiry time.Duration) (string, error) {
	return l.GetPublicURL(key)
}

// GetPublicURL returns the URL for accessing the file
func (l *LocalStorage) GetPublicURL(key string) (string, error) {
	return fmt.Sprintf("%s/%s", l.baseURL, key), nil
}

// GenerateStorageKey generates a unique storage key for a document
func GenerateStorageKey(tenantID, applicationID uuid.UUID, docType, filename string) string {
	ext := filepath.Ext(filename)
	uniqueID := uuid.New().String()
	return fmt.Sprintf("tenants/%s/applications/%s/%s/%s%s",
		tenantID.String(),
		applicationID.String(),
		docType,
		uniqueID,
		ext,
	)
}

// NewStorage creates a storage instance based on configuration
func NewStorage(config StorageConfig) (Storage, error) {
	switch config.Provider {
	case "s3", "minio":
		return NewS3Storage(config)
	case "local":
		return NewLocalStorage(config.LocalPath, config.Endpoint)
	default:
		return nil, fmt.Errorf("unsupported storage provider: %s", config.Provider)
	}
}

// StorageFromEnv creates storage configuration from environment variables
func StorageFromEnv() StorageConfig {
	provider := os.Getenv("STORAGE_PROVIDER")
	if provider == "" {
		provider = "local"
	}

	return StorageConfig{
		Provider:  provider,
		Endpoint:  storageGetEnv("STORAGE_ENDPOINT", "http://localhost:8080/uploads"),
		Region:    storageGetEnv("STORAGE_REGION", "us-east-1"),
		Bucket:    storageGetEnv("STORAGE_BUCKET", "sis-documents"),
		AccessKey: os.Getenv("STORAGE_ACCESS_KEY"),
		SecretKey: os.Getenv("STORAGE_SECRET_KEY"),
		LocalPath: storageGetEnv("STORAGE_LOCAL_PATH", "./uploads/documents"),
		UseSSL:    os.Getenv("STORAGE_USE_SSL") == "true",
	}
}

func storageGetEnv(key, defaultValue string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return defaultValue
}

// Ensure LocalStorage implements Storage interface
var _ Storage = (*LocalStorage)(nil)
var _ Storage = (*S3Storage)(nil)
