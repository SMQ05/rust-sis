package integrations

import (
	"context"
	"fmt"
	"sync"
	"time"
)

// RateLimiter provides rate limiting functionality
type RateLimiter struct {
	limit     int           // requests per window
	window    time.Duration // time window
	tokens    int           // available tokens
	lastCheck time.Time     // last token refill
	mu        sync.Mutex
}

// NewRateLimiter creates a new rate limiter
func NewRateLimiter(limit int, window time.Duration) *RateLimiter {
	return &RateLimiter{
		limit:     limit,
		window:    window,
		tokens:    limit,
		lastCheck: time.Now(),
	}
}

// Wait blocks until a token is available or context is cancelled
func (r *RateLimiter) Wait(ctx context.Context) error {
	r.mu.Lock()
	defer r.mu.Unlock()

	now := time.Now()
	elapsed := now.Sub(r.lastCheck)
	
	// Refill tokens based on elapsed time
	refill := int(elapsed / r.window * time.Duration(r.limit))
	if refill > 0 {
		r.tokens = min(r.tokens+refill, r.limit)
		r.lastCheck = now
	}

	// If no tokens available, wait
	if r.tokens <= 0 {
		r.mu.Unlock()
		waitTime := r.window / time.Duration(r.limit)
		select {
		case <-time.After(waitTime):
			r.mu.Lock()
			r.tokens--
			return nil
		case <-ctx.Done():
			r.mu.Lock()
			return ctx.Err()
		}
	}

	r.tokens--
	return nil
}

// Allow checks if a request is allowed without blocking
func (r *RateLimiter) Allow() bool {
	r.mu.Lock()
	defer r.mu.Unlock()

	now := time.Now()
	elapsed := now.Sub(r.lastCheck)
	
	// Refill tokens
	refill := int(elapsed / r.window * time.Duration(r.limit))
	if refill > 0 {
		r.tokens = min(r.tokens+refill, r.limit)
		r.lastCheck = now
	}

	if r.tokens > 0 {
		r.tokens--
		return true
	}

	return false
}

// RetryConfig configures retry behavior
type RetryConfig struct {
	MaxRetries  int
	InitialDelay time.Duration
	MaxDelay    time.Duration
	BackoffFactor float64
}

// DefaultRetryConfig returns default retry configuration
func DefaultRetryConfig() *RetryConfig {
	return &RetryConfig{
		MaxRetries:    3,
		InitialDelay:  1 * time.Second,
		MaxDelay:      30 * time.Second,
		BackoffFactor: 2.0,
	}
}

// Retry executes a function with retry logic
func Retry(ctx context.Context, config *RetryConfig, operation func() error) error {
	if config == nil {
		config = DefaultRetryConfig()
	}

	var err error
	delay := config.InitialDelay

	for attempt := 0; attempt <= config.MaxRetries; attempt++ {
		err = operation()
		if err == nil {
			return nil
		}

		// Don't retry on last attempt
		if attempt == config.MaxRetries {
			break
		}

		// Wait before retry
		select {
		case <-ctx.Done():
			return ctx.Err()
		case <-time.After(delay):
			// Calculate next delay with exponential backoff
			delay = time.Duration(float64(delay) * config.BackoffFactor)
			if delay > config.MaxDelay {
				delay = config.MaxDelay
			}
		}
	}

	return fmt.Errorf("max retries exceeded: %w", err)
}

// CircuitBreaker implements circuit breaker pattern
type CircuitBreaker struct {
	failureThreshold int
	resetTimeout     time.Duration
	failures         int
	lastFailureTime  time.Time
	state            CircuitState
	mu               sync.RWMutex
}

// CircuitState represents circuit breaker state
type CircuitState int

const (
	StateClosed CircuitState = iota
	StateOpen
	StateHalfOpen
)

// String returns string representation of circuit state
func (s CircuitState) String() string {
	switch s {
	case StateClosed:
		return "closed"
	case StateOpen:
		return "open"
	case StateHalfOpen:
		return "half-open"
	default:
		return "unknown"
	}
}

// NewCircuitBreaker creates a new circuit breaker
func NewCircuitBreaker(failureThreshold int, resetTimeout time.Duration) *CircuitBreaker {
	return &CircuitBreaker{
		failureThreshold: failureThreshold,
		resetTimeout:     resetTimeout,
		state:            StateClosed,
	}
}

// Execute runs an operation with circuit breaker protection
func (cb *CircuitBreaker) Execute(operation func() error) error {
	if !cb.canExecute() {
		return fmt.Errorf("circuit breaker is %s", cb.state)
	}

	err := operation()
	cb.recordResult(err)
	
	return err
}

// canExecute checks if operation can be executed
func (cb *CircuitBreaker) canExecute() bool {
	cb.mu.RLock()
	defer cb.mu.RUnlock()

	switch cb.state {
	case StateClosed:
		return true
	case StateOpen:
		if time.Since(cb.lastFailureTime) > cb.resetTimeout {
			cb.mu.RUnlock()
			cb.mu.Lock()
			cb.state = StateHalfOpen
			cb.mu.Unlock()
			cb.mu.RLock()
			return true
		}
		return false
	case StateHalfOpen:
		return true
	default:
		return false
	}
}

// recordResult records operation result
func (cb *CircuitBreaker) recordResult(err error) {
	cb.mu.Lock()
	defer cb.mu.Unlock()

	if err != nil {
		cb.failures++
		cb.lastFailureTime = time.Now()

		switch cb.state {
		case StateClosed:
			if cb.failures >= cb.failureThreshold {
				cb.state = StateOpen
			}
		case StateHalfOpen:
			cb.state = StateOpen
		}
	} else {
		switch cb.state {
		case StateHalfOpen:
			cb.state = StateClosed
			cb.failures = 0
		case StateClosed:
			cb.failures = 0
		}
	}
}

// State returns current circuit state
func (cb *CircuitBreaker) State() CircuitState {
	cb.mu.RLock()
	defer cb.mu.RUnlock()
	return cb.state
}

// Reset manually resets the circuit breaker
func (cb *CircuitBreaker) Reset() {
	cb.mu.Lock()
	defer cb.mu.Unlock()
	cb.state = StateClosed
	cb.failures = 0
}

// APIError represents an API error
type APIError struct {
	StatusCode int
	Code       string
	Message    string
	RequestID  string
}

// Error implements error interface
func (e *APIError) Error() string {
	return fmt.Sprintf("API error: status=%d code=%s message=%s request_id=%s",
		e.StatusCode, e.Code, e.Message, e.RequestID)
}

// IsRetryable checks if error is retryable
func (e *APIError) IsRetryable() bool {
	// 5xx errors and specific 4xx errors are retryable
	if e.StatusCode >= 500 {
		return true
	}
	switch e.StatusCode {
	case 408, 429, 502, 503, 504:
		return true
	default:
		return false
	}
}

// TokenManager manages OAuth tokens
type TokenManager struct {
	mu          sync.RWMutex
	tokens      map[string]*TokenInfo
	refreshFunc func(refreshToken string) (*TokenInfo, error)
}

// TokenInfo holds token information
type TokenInfo struct {
	AccessToken  string
	RefreshToken string
	TokenType    string
	ExpiresAt    time.Time
	Scope        string
}

// IsExpired checks if token is expired
func (t *TokenInfo) IsExpired() bool {
	return time.Now().After(t.ExpiresAt.Add(-60 * time.Second)) // 60 second buffer
}

// NewTokenManager creates a new token manager
func NewTokenManager(refreshFunc func(refreshToken string) (*TokenInfo, error)) *TokenManager {
	return &TokenManager{
		tokens:      make(map[string]*TokenInfo),
		refreshFunc: refreshFunc,
	}
}

// GetToken retrieves a token, refreshing if necessary
func (m *TokenManager) GetToken(key string) (string, error) {
	m.mu.RLock()
	tokenInfo, exists := m.tokens[key]
	m.mu.RUnlock()

	if !exists {
		return "", fmt.Errorf("token not found for key: %s", key)
	}

	if tokenInfo.IsExpired() && m.refreshFunc != nil {
		m.mu.Lock()
		defer m.mu.Unlock()

		// Double-check after acquiring write lock
		tokenInfo = m.tokens[key]
		if tokenInfo.IsExpired() {
			newToken, err := m.refreshFunc(tokenInfo.RefreshToken)
			if err != nil {
				return "", fmt.Errorf("failed to refresh token: %w", err)
			}
			m.tokens[key] = newToken
			tokenInfo = newToken
		}
	}

	return tokenInfo.AccessToken, nil
}

// SetToken stores a token
func (m *TokenManager) SetToken(key string, token *TokenInfo) {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.tokens[key] = token
}

// RemoveToken removes a token
func (m *TokenManager) RemoveToken(key string) {
	m.mu.Lock()
	defer m.mu.Unlock()
	delete(m.tokens, key)
}

// WebhookSignatureVerifier verifies webhook signatures
type WebhookSignatureVerifier struct {
	secret []byte
}

// NewWebhookSignatureVerifier creates a new signature verifier
func NewWebhookSignatureVerifier(secret string) *WebhookSignatureVerifier {
	return &WebhookSignatureVerifier{
		secret: []byte(secret),
	}
}

// VerifyHMAC verifies HMAC signature
func (v *WebhookSignatureVerifier) VerifyHMAC(payload []byte, signature string) bool {
	// Implementation would use crypto/hmac
	// This is a placeholder
	return true
}

// IntegrationHealth represents the health status of an integration
type IntegrationHealth struct {
	Name          string        `json:"name"`
	Status        HealthStatus  `json:"status"`
	LastChecked   time.Time     `json:"last_checked"`
	LastError     string        `json:"last_error,omitempty"`
	ResponseTime  time.Duration `json:"response_time,omitempty"`
	ConsecutiveFailures int     `json:"consecutive_failures"`
}

// HealthStatus represents health status
type HealthStatus string

const (
	HealthOK       HealthStatus = "ok"
	HealthDegraded HealthStatus = "degraded"
	HealthDown     HealthStatus = "down"
)

// HealthChecker performs health checks on integrations
type HealthChecker struct {
	checks map[string]HealthCheckFunc
	mu     sync.RWMutex
}

// HealthCheckFunc is a function that checks integration health
type HealthCheckFunc func(ctx context.Context) error

// NewHealthChecker creates a new health checker
func NewHealthChecker() *HealthChecker {
	return &HealthChecker{
		checks: make(map[string]HealthCheckFunc),
	}
}

// Register registers a health check
func (h *HealthChecker) Register(name string, check HealthCheckFunc) {
	h.mu.Lock()
	defer h.mu.Unlock()
	h.checks[name] = check
}

// CheckAll runs all health checks
func (h *HealthChecker) CheckAll(ctx context.Context) map[string]IntegrationHealth {
	h.mu.RLock()
	checks := make(map[string]HealthCheckFunc, len(h.checks))
	for k, v := range h.checks {
		checks[k] = v
	}
	h.mu.RUnlock()

	results := make(map[string]IntegrationHealth)
	var wg sync.WaitGroup
	var mu sync.Mutex

	for name, check := range checks {
		wg.Add(1)
		go func(n string, c HealthCheckFunc) {
			defer wg.Done()

			start := time.Now()
			err := c(ctx)
			duration := time.Since(start)

			health := IntegrationHealth{
				Name:         n,
				LastChecked:  time.Now(),
				ResponseTime: duration,
			}

			if err != nil {
				health.Status = HealthDown
				health.LastError = err.Error()
				health.ConsecutiveFailures = 1
			} else {
				health.Status = HealthOK
			}

			mu.Lock()
			results[n] = health
			mu.Unlock()
		}(name, check)
	}

	wg.Wait()
	return results
}

// Check runs a specific health check
func (h *HealthChecker) Check(ctx context.Context, name string) (*IntegrationHealth, error) {
	h.mu.RLock()
	check, exists := h.checks[name]
	h.mu.RUnlock()

	if !exists {
		return nil, fmt.Errorf("health check not found: %s", name)
	}

	start := time.Now()
	err := check(ctx)
	duration := time.Since(start)

	health := &IntegrationHealth{
		Name:         name,
		LastChecked:  time.Now(),
		ResponseTime: duration,
	}

	if err != nil {
		health.Status = HealthDown
		health.LastError = err.Error()
	} else {
		health.Status = HealthOK
	}

	return health, nil
}

// min returns the minimum of two ints
func min(a, b int) int {
	if a < b {
		return a
	}
	return b
}

// max returns the maximum of two ints
func max(a, b int) int {
	if a > b {
		return a
	}
	return b
}

// containsString checks if a string slice contains a value
func containsString(slice []string, value string) bool {
	for _, s := range slice {
		if s == value {
			return true
		}
	}
	return false
}

// removeString removes a value from a string slice
func removeString(slice []string, value string) []string {
	result := make([]string, 0, len(slice))
	for _, s := range slice {
		if s != value {
			result = append(result, s)
		}
	}
	return result
}

// uniqueStrings returns unique strings from a slice
func uniqueStrings(slice []string) []string {
	seen := make(map[string]bool)
	result := make([]string, 0, len(slice))
	for _, s := range slice {
		if !seen[s] {
			seen[s] = true
			result = append(result, s)
		}
	}
	return result
}

// Paginator provides pagination utilities
type Paginator struct {
	PageSize  int
	PageToken string
}

// NewPaginator creates a new paginator
func NewPaginator(pageSize int, pageToken string) *Paginator {
	if pageSize <= 0 {
		pageSize = 100
	}
	return &Paginator{
		PageSize:  pageSize,
		PageToken: pageToken,
	}
}

// NextToken generates next page token
func (p *Paginator) NextToken(lastID string) string {
	return lastID
}

// Offset calculates offset from token
func (p *Paginator) Offset() int {
	// Simple implementation - in production, use encoded tokens
	return 0
}

// Limit returns page size
func (p *Paginator) Limit() int {
	return p.PageSize
}

// PaginatedResult represents a paginated result
type PaginatedResult struct {
	Data       interface{} `json:"data"`
	NextToken  string      `json:"next_token,omitempty"`
	HasMore    bool        `json:"has_more"`
	TotalCount int         `json:"total_count,omitempty"`
}
