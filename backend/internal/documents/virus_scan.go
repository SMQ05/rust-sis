package documents

import (
	"bufio"
	"fmt"
	"net"
	"os"
	"strings"
	"time"
)

// ScanResult represents the result of a virus scan
type ScanResult struct {
	IsClean bool   `json:"is_clean"`
	Threat  string `json:"threat,omitempty"`
	Error   string `json:"error,omitempty"`
}

// VirusScanner defines the interface for virus scanning
type VirusScanner interface {
	ScanFile(filePath string) (isClean bool, threat string, err error)
	Ping() error
}

// ClamAVScanner implements VirusScanner using ClamAV's clamd
type ClamAVScanner struct {
	socketPath string
	tcpAddr    string
	timeout    time.Duration
}

// ClamAVConfig holds configuration for ClamAV scanner
type ClamAVConfig struct {
	SocketPath string        // Unix socket path (e.g., /var/run/clamav/clamd.ctl)
	TCPAddr    string        // TCP address (e.g., localhost:3310)
	Timeout    time.Duration // Connection timeout
}

// NewClamAVScanner creates a new ClamAV scanner instance
func NewClamAVScanner(config ClamAVConfig) *ClamAVScanner {
	timeout := config.Timeout
	if timeout == 0 {
		timeout = 30 * time.Second
	}

	return &ClamAVScanner{
		socketPath: config.SocketPath,
		tcpAddr:    config.TCPAddr,
		timeout:    timeout,
	}
}

// ClamAVScannerFromEnv creates a ClamAV scanner from environment variables
func ClamAVScannerFromEnv() *ClamAVScanner {
	socketPath := os.Getenv("CLAMAV_SOCKET")
	tcpAddr := os.Getenv("CLAMAV_TCP_ADDR")
	if tcpAddr == "" {
		tcpAddr = "localhost:3310"
	}

	timeout, _ := time.ParseDuration(os.Getenv("CLAMAV_TIMEOUT"))
	if timeout == 0 {
		timeout = 30 * time.Second
	}

	return NewClamAVScanner(ClamAVConfig{
		SocketPath: socketPath,
		TCPAddr:    tcpAddr,
		Timeout:    timeout,
	})
}

// connect establishes a connection to clamd
func (c *ClamAVScanner) connect() (net.Conn, error) {
	if c.socketPath != "" {
		return net.DialTimeout("unix", c.socketPath, c.timeout)
	}
	return net.DialTimeout("tcp", c.tcpAddr, c.timeout)
}

// sendCommand sends a command to clamd and returns the response
func (c *ClamAVScanner) sendCommand(cmd string) (string, error) {
	conn, err := c.connect()
	if err != nil {
		return "", fmt.Errorf("failed to connect to clamd: %w", err)
	}
	defer conn.Close()

	// Set deadline
	conn.SetDeadline(time.Now().Add(c.timeout))

	// Send command
	if _, err := conn.Write([]byte(cmd)); err != nil {
		return "", fmt.Errorf("failed to send command: %w", err)
	}

	// Read response
	reader := bufio.NewReader(conn)
	response, err := reader.ReadString('\n')
	if err != nil {
		return "", fmt.Errorf("failed to read response: %w", err)
	}

	return strings.TrimSpace(response), nil
}

// Ping checks if clamd is alive
func (c *ClamAVScanner) Ping() error {
	response, err := c.sendCommand("PING\n")
	if err != nil {
		return err
	}
	if response != "PONG" {
		return fmt.Errorf("unexpected ping response: %s", response)
	}
	return nil
}

// ScanFile scans a file for viruses using clamd
func (c *ClamAVScanner) ScanFile(filePath string) (bool, string, error) {
	// Use INSTREAM command for scanning file streams
	// Alternatively, use SCAN command for file paths clamd can access

	file, err := os.Open(filePath)
	if err != nil {
		return false, "", fmt.Errorf("failed to open file: %w", err)
	}
	defer file.Close()

	conn, err := c.connect()
	if err != nil {
		return false, "", fmt.Errorf("failed to connect to clamd: %w", err)
	}
	defer conn.Close()

	// Set deadline
	conn.SetDeadline(time.Now().Add(c.timeout))

	// Send INSTREAM command
	if _, err := conn.Write([]byte("nINSTREAM\n")); err != nil {
		return false, "", fmt.Errorf("failed to send INSTREAM command: %w", err)
	}

	// Send file data in chunks
	const chunkSize = 4096
	buffer := make([]byte, chunkSize)
	for {
		n, err := file.Read(buffer)
		if n > 0 {
			// Write chunk size (4 bytes, big-endian)
			sizeBuf := make([]byte, 4)
			sizeBuf[0] = byte(n >> 24)
			sizeBuf[1] = byte(n >> 16)
			sizeBuf[2] = byte(n >> 8)
			sizeBuf[3] = byte(n)
			if _, err := conn.Write(sizeBuf); err != nil {
				return false, "", fmt.Errorf("failed to write chunk size: %w", err)
			}
			if _, err := conn.Write(buffer[:n]); err != nil {
				return false, "", fmt.Errorf("failed to write chunk data: %w", err)
			}
		}
		if err != nil {
			break
		}
	}

	// Send zero-length chunk to indicate end
	if _, err := conn.Write([]byte{0, 0, 0, 0}); err != nil {
		return false, "", fmt.Errorf("failed to send end marker: %w", err)
	}

	// Read response
	reader := bufio.NewReader(conn)
	response, err := reader.ReadString('\n')
	if err != nil {
		return false, "", fmt.Errorf("failed to read scan response: %w", err)
	}

	response = strings.TrimSpace(response)

	// Parse response
	// "OK" means clean
	// "FOUND" means virus detected
	// "ERROR" means scan error
	if strings.HasSuffix(response, "OK") {
		return true, "", nil
	}

	if strings.Contains(response, "FOUND") {
		// Extract threat name from response like: "stream: Eicar-Test-Signature FOUND"
		parts := strings.Split(response, ":")
		if len(parts) >= 2 {
			threatInfo := strings.TrimSpace(parts[1])
			threatParts := strings.Split(threatInfo, " ")
			if len(threatParts) >= 2 {
				return false, threatParts[0], nil
			}
		}
		return false, "unknown threat", nil
	}

	return false, "", fmt.Errorf("scan error: %s", response)
}

// MockScanner is a mock implementation for development and testing
type MockScanner struct {
	alwaysClean bool
	simulatedThreat string
}

// NewMockScanner creates a new mock scanner
// If alwaysClean is true, all files are reported as clean
// If simulatedThreat is provided, all files will report that threat
func NewMockScanner(alwaysClean bool, simulatedThreat string) *MockScanner {
	return &MockScanner{
		alwaysClean:     alwaysClean,
		simulatedThreat: simulatedThreat,
	}
}

// ScanFile simulates a virus scan
func (m *MockScanner) ScanFile(filePath string) (bool, string, error) {
	// Simulate some processing time
	time.Sleep(100 * time.Millisecond)

	if m.simulatedThreat != "" {
		return false, m.simulatedThreat, nil
	}

	if m.alwaysClean {
		return true, "", nil
	}

	// Simulate finding threats in test files
	if strings.Contains(strings.ToLower(filePath), "eicar") {
		return false, "Eicar-Test-Signature", nil
	}

	return true, "", nil
}

// Ping always returns success for mock
func (m *MockScanner) Ping() error {
	return nil
}

// NewVirusScanner creates a virus scanner based on configuration
func NewVirusScanner(useMock bool) (VirusScanner, error) {
	if useMock || os.Getenv("USE_MOCK_VIRUS_SCANNER") == "true" {
		return NewMockScanner(true, ""), nil
	}

	scanner := ClamAVScannerFromEnv()
	if err := scanner.Ping(); err != nil {
		return nil, fmt.Errorf("clamav not available: %w", err)
	}

	return scanner, nil
}

// Ensure interfaces are implemented
var _ VirusScanner = (*ClamAVScanner)(nil)
var _ VirusScanner = (*MockScanner)(nil)
