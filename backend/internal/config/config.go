package config

import (
	"os"
	"strconv"
	"time"
)

// Config holds all application configuration
type Config struct {
	// Server
	Port    string
	GinMode string
	BaseURL string

	// Database
	DatabaseURL string

	// Redis
	RedisURL string

	// RabbitMQ
	RabbitMQURL string

	// JWT
	JWTSecret      string
	JWTExpiryHours int

	// Encryption
	EncryptionKey string

	// Storage (S3/MinIO)
	Storage StorageConfig

	// Document Processing
	Documents DocumentConfig

	// Payment Configuration
	Payments PaymentConfig

	// Integration Configuration
	Integrations IntegrationConfig
}

// PaymentConfig holds payment provider configuration
type PaymentConfig struct {
	// Stripe
	StripeSecretKey      string
	StripePublishableKey string
	StripeWebhookSecret  string

	// PayPal
	PayPalClientID     string
	PayPalClientSecret string
	PayPalWebhookID    string
	PayPalSandbox      bool
}

// StorageConfig holds storage configuration
type StorageConfig struct {
	Provider  string // "s3", "minio", "local"
	Endpoint  string
	Region    string
	Bucket    string
	AccessKey string
	SecretKey string
	LocalPath string
	UseSSL    bool
}

// DocumentConfig holds document processing configuration
type DocumentConfig struct {
	// Processing settings
	EnableVirusScan   bool
	EnableOCR         bool
	EnableAsync       bool
	NumWorkers        int
	QueueSize         int
	MaxRetries        int
	RetryDelay        time.Duration

	// Paths
	UploadPath        string
	TempDir           string

	// ClamAV settings
	ClamAVSocket      string
	ClamAVTCPAddr     string
	ClamAVTimeout     time.Duration

	// OCR settings
	TessDataPath      string
	OCRLanguage       string

	// Worker settings
	WorkerPollInterval time.Duration
	WorkerBatchSize   int

	// Feature flags
	UseMockScanner    bool
	UseMockOCR        bool
}

// Load reads configuration from environment variables
func Load() *Config {
	expiryHours, _ := strconv.Atoi(getEnv("JWT_EXPIRY_HOURS", "24"))

	return &Config{
		Port:           getEnv("PORT", "8080"),
		GinMode:        getEnv("GIN_MODE", "debug"),
		BaseURL:        getEnv("BASE_URL", "http://localhost:8080"),
		DatabaseURL:    getEnv("DATABASE_URL", "postgres://sisadmin:sispass123@localhost:5432/sis_dev?sslmode=disable"),
		RedisURL:       getEnv("REDIS_URL", "redis://localhost:6379"),
		RabbitMQURL:    getEnv("RABBITMQ_URL", "amqp://sisqueue:queuepass123@localhost:5672/"),
		JWTSecret:      getEnv("JWT_SECRET", "development-secret-change-in-production"),
		JWTExpiryHours: expiryHours,
		EncryptionKey:  getEnv("ENCRYPTION_KEY", "32-byte-key-for-development-only"),
		Storage:        loadStorageConfig(),
		Documents:      loadDocumentConfig(),
		Payments:       loadPaymentConfig(),
		Integrations:   loadIntegrationConfig(),
	}
}

// loadStorageConfig loads storage configuration from environment
func loadStorageConfig() StorageConfig {
	useSSL := getEnv("STORAGE_USE_SSL", "false")
	return StorageConfig{
		Provider:  getEnv("STORAGE_PROVIDER", "local"),
		Endpoint:  getEnv("STORAGE_ENDPOINT", "http://localhost:8080/uploads"),
		Region:    getEnv("STORAGE_REGION", "us-east-1"),
		Bucket:    getEnv("STORAGE_BUCKET", "sis-documents"),
		AccessKey: os.Getenv("STORAGE_ACCESS_KEY"),
		SecretKey: os.Getenv("STORAGE_SECRET_KEY"),
		LocalPath: getEnv("STORAGE_LOCAL_PATH", "./uploads/documents"),
		UseSSL:    useSSL == "true",
	}
}

// loadDocumentConfig loads document processing configuration from environment
func loadDocumentConfig() DocumentConfig {
	enableVirusScan := getEnv("DOC_ENABLE_VIRUS_SCAN", "true") != "false"
	enableOCR := getEnv("DOC_ENABLE_OCR", "true") != "false"
	enableAsync := getEnv("DOC_ASYNC_PROCESSING", "true") != "false"
	useMockScanner := getEnv("USE_MOCK_VIRUS_SCANNER", "true") == "true"
	useMockOCR := getEnv("USE_MOCK_OCR", "true") == "true"

	numWorkers, _ := strconv.Atoi(getEnv("DOC_PROCESSOR_WORKERS", "3"))
	if numWorkers < 1 {
		numWorkers = 3
	}

	queueSize, _ := strconv.Atoi(getEnv("DOC_QUEUE_SIZE", "100"))
	if queueSize < 1 {
		queueSize = 100
	}

	maxRetries, _ := strconv.Atoi(getEnv("DOC_MAX_RETRIES", "3"))
	if maxRetries < 0 {
		maxRetries = 3
	}

	retryDelay, _ := time.ParseDuration(getEnv("DOC_RETRY_DELAY", "5s"))
	if retryDelay <= 0 {
		retryDelay = 5 * time.Second
	}

	clamAVTimeout, _ := time.ParseDuration(getEnv("CLAMAV_TIMEOUT", "30s"))
	if clamAVTimeout <= 0 {
		clamAVTimeout = 30 * time.Second
	}

	pollInterval, _ := time.ParseDuration(getEnv("DOC_WORKER_INTERVAL", "30s"))
	if pollInterval <= 0 {
		pollInterval = 30 * time.Second
	}

	batchSize, _ := strconv.Atoi(getEnv("DOC_WORKER_BATCH_SIZE", "10"))
	if batchSize < 1 {
		batchSize = 10
	}

	return DocumentConfig{
		EnableVirusScan:    enableVirusScan,
		EnableOCR:          enableOCR,
		EnableAsync:        enableAsync,
		NumWorkers:         numWorkers,
		QueueSize:          queueSize,
		MaxRetries:         maxRetries,
		RetryDelay:         retryDelay,
		UploadPath:         getEnv("DOC_UPLOAD_PATH", "./uploads/documents"),
		TempDir:            getEnv("DOC_TEMP_DIR", "./tmp"),
		ClamAVSocket:       os.Getenv("CLAMAV_SOCKET"),
		ClamAVTCPAddr:      getEnv("CLAMAV_TCP_ADDR", "localhost:3310"),
		ClamAVTimeout:      clamAVTimeout,
		TessDataPath:       os.Getenv("TESSDATA_PREFIX"),
		OCRLanguage:        getEnv("OCR_LANGUAGE", "eng"),
		WorkerPollInterval: pollInterval,
		WorkerBatchSize:    batchSize,
		UseMockScanner:     useMockScanner,
		UseMockOCR:         useMockOCR,
	}
}

func getEnv(key, defaultValue string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return defaultValue
}

// IntegrationConfig holds all third-party integration configurations
type IntegrationConfig struct {
	// Google
	Google GoogleConfig

	// Microsoft
	Microsoft MicrosoftConfig

	// Video Conferencing
	Video VideoConfig

	// LMS
	LMS LMSConfig

	// State Reporting
	StateReporting StateReportingConfig

	// IRS
	IRS IRSConfig

	// Email
	Email EmailConfig

	// SMS
	SMS SMSConfig
}

// GoogleConfig holds Google API configuration
type GoogleConfig struct {
	Enabled          bool
	ClientID         string
	ClientSecret     string
	RedirectURL      string
	ServiceAccountJSON string
}

// MicrosoftConfig holds Microsoft API configuration
type MicrosoftConfig struct {
	Enabled      bool
	ClientID     string
	ClientSecret string
	RedirectURL  string
	TenantID     string
}

// VideoConfig holds video conferencing configuration
type VideoConfig struct {
	Enabled       bool
	DefaultProvider string
	Zoom          ZoomConfig
	Teams         TeamsVideoConfig
}

// ZoomConfig holds Zoom API configuration
type ZoomConfig struct {
	Enabled      bool
	AccountID    string
	ClientID     string
	ClientSecret string
	WebhookSecret string
}

// TeamsVideoConfig holds Teams video configuration
type TeamsVideoConfig struct {
	Enabled bool
}

// LMSConfig holds LMS integration configuration
type LMSConfig struct {
	Enabled       bool
	DefaultProvider string
	Canvas        CanvasConfig
	Moodle        MoodleConfig
}

// CanvasConfig holds Canvas LMS configuration
type CanvasConfig struct {
	Enabled   bool
	BaseURL   string
	APIKey    string
	AccountID string
}

// MoodleConfig holds Moodle configuration
type MoodleConfig struct {
	Enabled bool
	BaseURL string
	Token   string
}

// StateReportingConfig holds state reporting configuration
type StateReportingConfig struct {
	Enabled      bool
	Provider     string
	EdFiBaseURL  string
	ClientID     string
	ClientSecret string
	SchoolYear   int
}

// IRSConfig holds IRS integration configuration
type IRSConfig struct {
	Enabled      bool
	TCC          string
	TIN          string
	Production   bool
}

// EmailConfig holds email service configuration
type EmailConfig struct {
	Enabled      bool
	Provider     string
	SendGrid     SendGridConfig
	SES          SESConfig
}

// SendGridConfig holds SendGrid configuration
type SendGridConfig struct {
	APIKey        string
	FromEmail     string
	FromName      string
	WebhookSecret string
}

// SESConfig holds AWS SES configuration
type SESConfig struct {
	Region       string
	FromEmail    string
	FromName     string
}

// SMSConfig holds SMS service configuration
type SMSConfig struct {
	Enabled        bool
	Provider       string
	Twilio         TwilioConfig
	LocalSMS       LocalSMSConfig
}

// TwilioConfig holds Twilio configuration
type TwilioConfig struct {
	AccountSID          string
	AuthToken           string
	FromNumber          string
	MessagingServiceSID string
}

// LocalSMSConfig holds local SMS provider configuration
type LocalSMSConfig struct {
	APIURL   string
	APIKey   string
	SenderID string
}

// loadIntegrationConfig loads integration configuration from environment
func loadIntegrationConfig() IntegrationConfig {
	return IntegrationConfig{
		Google: GoogleConfig{
			Enabled:            getEnv("GOOGLE_ENABLED", "false") == "true",
			ClientID:           os.Getenv("GOOGLE_CLIENT_ID"),
			ClientSecret:       os.Getenv("GOOGLE_CLIENT_SECRET"),
			RedirectURL:        getEnv("GOOGLE_REDIRECT_URL", "http://localhost:8080/api/auth/google/callback"),
			ServiceAccountJSON: os.Getenv("GOOGLE_SERVICE_ACCOUNT_JSON"),
		},
		Microsoft: MicrosoftConfig{
			Enabled:      getEnv("MICROSOFT_ENABLED", "false") == "true",
			ClientID:     os.Getenv("MICROSOFT_CLIENT_ID"),
			ClientSecret: os.Getenv("MICROSOFT_CLIENT_SECRET"),
			RedirectURL:  getEnv("MICROSOFT_REDIRECT_URL", "http://localhost:8080/api/auth/microsoft/callback"),
			TenantID:     os.Getenv("MICROSOFT_TENANT_ID"),
		},
		Video: VideoConfig{
			Enabled:         getEnv("VIDEO_ENABLED", "false") == "true",
			DefaultProvider: getEnv("VIDEO_DEFAULT_PROVIDER", "zoom"),
			Zoom: ZoomConfig{
				Enabled:       getEnv("ZOOM_ENABLED", "false") == "true",
				AccountID:     os.Getenv("ZOOM_ACCOUNT_ID"),
				ClientID:      os.Getenv("ZOOM_CLIENT_ID"),
				ClientSecret:  os.Getenv("ZOOM_CLIENT_SECRET"),
				WebhookSecret: os.Getenv("ZOOM_WEBHOOK_SECRET"),
			},
			Teams: TeamsVideoConfig{
				Enabled: getEnv("TEAMS_VIDEO_ENABLED", "false") == "true",
			},
		},
		LMS: LMSConfig{
			Enabled:         getEnv("LMS_ENABLED", "false") == "true",
			DefaultProvider: getEnv("LMS_DEFAULT_PROVIDER", "canvas"),
			Canvas: CanvasConfig{
				Enabled:   getEnv("CANVAS_ENABLED", "false") == "true",
				BaseURL:   os.Getenv("CANVAS_BASE_URL"),
				APIKey:    os.Getenv("CANVAS_API_KEY"),
				AccountID: os.Getenv("CANVAS_ACCOUNT_ID"),
			},
			Moodle: MoodleConfig{
				Enabled: getEnv("MOODLE_ENABLED", "false") == "true",
				BaseURL: os.Getenv("MOODLE_BASE_URL"),
				Token:   os.Getenv("MOODLE_TOKEN"),
			},
		},
		StateReporting: StateReportingConfig{
			Enabled:      getEnv("STATE_REPORTING_ENABLED", "false") == "true",
			Provider:     getEnv("STATE_REPORTING_PROVIDER", "edfi"),
			EdFiBaseURL:  os.Getenv("EDFI_BASE_URL"),
			ClientID:     os.Getenv("EDFI_CLIENT_ID"),
			ClientSecret: os.Getenv("EDFI_CLIENT_SECRET"),
			SchoolYear:   loadSchoolYear(),
		},
		IRS: IRSConfig{
			Enabled:    getEnv("IRS_ENABLED", "false") == "true",
			TCC:        os.Getenv("IRS_TCC"),
			TIN:        os.Getenv("IRS_TIN"),
			Production: getEnv("IRS_PRODUCTION", "false") == "true",
		},
		Email: EmailConfig{
			Enabled:  getEnv("EMAIL_ENABLED", "false") == "true",
			Provider: getEnv("EMAIL_PROVIDER", "sendgrid"),
			SendGrid: SendGridConfig{
				APIKey:        os.Getenv("SENDGRID_API_KEY"),
				FromEmail:     os.Getenv("SENDGRID_FROM_EMAIL"),
				FromName:      getEnv("SENDGRID_FROM_NAME", "School Information System"),
				WebhookSecret: os.Getenv("SENDGRID_WEBHOOK_SECRET"),
			},
			SES: SESConfig{
				Region:    getEnv("AWS_REGION", "us-east-1"),
				FromEmail: os.Getenv("SES_FROM_EMAIL"),
				FromName:  getEnv("SES_FROM_NAME", "School Information System"),
			},
		},
		SMS: SMSConfig{
			Enabled:  getEnv("SMS_ENABLED", "false") == "true",
			Provider: getEnv("SMS_PROVIDER", "twilio"),
			Twilio: TwilioConfig{
				AccountSID:          os.Getenv("TWILIO_ACCOUNT_SID"),
				AuthToken:           os.Getenv("TWILIO_AUTH_TOKEN"),
				FromNumber:          os.Getenv("TWILIO_FROM_NUMBER"),
				MessagingServiceSID: os.Getenv("TWILIO_MESSAGING_SERVICE_SID"),
			},
			LocalSMS: LocalSMSConfig{
				APIURL:   os.Getenv("LOCAL_SMS_API_URL"),
				APIKey:   os.Getenv("LOCAL_SMS_API_KEY"),
				SenderID: os.Getenv("LOCAL_SMS_SENDER_ID"),
			},
		},
	}
}

// loadPaymentConfig loads payment provider configuration
func loadPaymentConfig() PaymentConfig {
	payPalSandbox := getEnv("PAYPAL_SANDBOX", "true")
	return PaymentConfig{
		StripeSecretKey:      os.Getenv("STRIPE_SECRET_KEY"),
		StripePublishableKey: os.Getenv("STRIPE_PUBLISHABLE_KEY"),
		StripeWebhookSecret:  os.Getenv("STRIPE_WEBHOOK_SECRET"),
		PayPalClientID:       os.Getenv("PAYPAL_CLIENT_ID"),
		PayPalClientSecret:   os.Getenv("PAYPAL_CLIENT_SECRET"),
		PayPalWebhookID:      os.Getenv("PAYPAL_WEBHOOK_ID"),
		PayPalSandbox:        payPalSandbox == "true",
	}
}

// loadSchoolYear loads the school year from environment or defaults to current year
func loadSchoolYear() int {
	yearStr := os.Getenv("EDFI_SCHOOL_YEAR")
	if yearStr == "" {
		return time.Now().Year()
	}
	year, err := strconv.Atoi(yearStr)
	if err != nil || year == 0 {
		return time.Now().Year()
	}
	return year
}
