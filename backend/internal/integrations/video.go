package integrations

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/google/uuid"
)

// VideoProvider represents supported video conferencing providers
type VideoProvider string

const (
	VideoZoom       VideoProvider = "zoom"
	VideoTeams      VideoProvider = "microsoft_teams"
	VideoWebex      VideoProvider = "webex"
	VideoGoogleMeet VideoProvider = "google_meet"
)

// VideoClientInterface defines the interface for video conferencing operations
type VideoClientInterface interface {
	CreateMeeting(ctx context.Context, meeting *VideoMeeting) (*VideoMeeting, error)
	UpdateMeeting(ctx context.Context, meetingID string, meeting *VideoMeeting) (*VideoMeeting, error)
	DeleteMeeting(ctx context.Context, meetingID string) error
	GetMeeting(ctx context.Context, meetingID string) (*VideoMeeting, error)
	
	StartMeeting(ctx context.Context, meetingID string) (*VideoMeeting, error)
	EndMeeting(ctx context.Context, meetingID string) error
	
	GetParticipants(ctx context.Context, meetingID string) ([]VideoParticipant, error)
	InviteParticipant(ctx context.Context, meetingID string, participant *VideoParticipant) error
	RemoveParticipant(ctx context.Context, meetingID string, participantID string) error
	
	GetRecordings(ctx context.Context, meetingID string) ([]VideoRecording, error)
	GetRecording(ctx context.Context, recordingID string) (*VideoRecording, error)
	DeleteRecording(ctx context.Context, recordingID string) error
	
	GetMeetingReports(ctx context.Context, meetingID string) (*VideoMeetingReport, error)
}

// ZoomConfig holds Zoom API configuration
type ZoomConfig struct {
	APIKey      string
	APISecret   string
	AccountID   string
	ClientID    string
	ClientSecret string
	WebhookSecret string
}

// TeamsConfig holds Microsoft Teams configuration
type TeamsConfig struct {
	TenantID     string
	ClientID     string
	ClientSecret string
	AccessToken  string
}

// WebexConfig holds Cisco Webex configuration
type WebexConfig struct {
	AccessToken string
	SiteName    string
}

// VideoMeeting represents a video meeting
type VideoMeeting struct {
	ID           string                 `json:"id"`
	Topic        string                 `json:"topic"`
	Description  string                 `json:"description,omitempty"`
	Agenda       string                 `json:"agenda,omitempty"`
	StartTime    time.Time              `json:"start_time"`
	Duration     int                    `json:"duration"` // minutes
	Timezone     string                 `json:"timezone,omitempty"`
	Password     string                 `json:"password,omitempty"`
	JoinURL      string                 `json:"join_url,omitempty"`
	StartURL     string                 `json:"start_url,omitempty"` // For host
	HostID       string                 `json:"host_id,omitempty"`
	HostEmail    string                 `json:"host_email,omitempty"`
	Status       string                 `json:"status,omitempty"` // waiting, started, finished
	Type         int                    `json:"type,omitempty"`   // 1=instant, 2=scheduled, 3=recurring
	Settings     VideoMeetingSettings   `json:"settings,omitempty"`
	Recurrence   *VideoRecurrence       `json:"recurrence,omitempty"`
	Metadata     map[string]interface{} `json:"metadata,omitempty"`
	CreatedAt    time.Time              `json:"created_at,omitempty"`
	UpdatedAt    time.Time              `json:"updated_at,omitempty"`
}

// VideoMeetingSettings represents meeting settings
type VideoMeetingSettings struct {
	HostVideo        bool   `json:"host_video"`
	ParticipantVideo bool   `json:"participant_video"`
	JoinBeforeHost   bool   `json:"join_before_host"`
	MuteUponEntry    bool   `json:"mute_upon_entry"`
	WaitingRoom      bool   `json:"waiting_room"`
	AutoRecording    string `json:"auto_recording,omitempty"` // local, cloud, none
	ApprovalType     int    `json:"approval_type"`            // 0=automatic, 1=manual, 2=no_registration
	RegistrationType int    `json:"registration_type,omitempty"`
	Audio            string `json:"audio,omitempty"` // both, telephony, voip
	AlternativeHosts string `json:"alternative_hosts,omitempty"`
}

// VideoRecurrence represents meeting recurrence
type VideoRecurrence struct {
	Type            int    `json:"type"`             // 1=daily, 2=weekly, 3=monthly
	RepeatInterval  int    `json:"repeat_interval"`  // every N days/weeks/months
	WeeklyDays      string `json:"weekly_days,omitempty"` // 1=Sun, 2=Mon, etc.
	MonthlyDay      int    `json:"monthly_day,omitempty"`
	MonthlyWeek     int    `json:"monthly_week,omitempty"`
	MonthlyWeekDay  int    `json:"monthly_week_day,omitempty"`
	EndTimes        int    `json:"end_times,omitempty"` // occurances
	EndDateTime     *time.Time `json:"end_date_time,omitempty"`
}

// VideoParticipant represents a meeting participant
type VideoParticipant struct {
	ID           string    `json:"id"`
	MeetingID    string    `json:"meeting_id"`
	Name         string    `json:"name"`
	Email        string    `json:"email"`
	Status       string    `json:"status"` // approved, pending, denied
	JoinTime     time.Time `json:"join_time,omitempty"`
	LeaveTime    time.Time `json:"leave_time,omitempty"`
	Duration     int       `json:"duration,omitempty"` // seconds
	Attentiveness string   `json:"attentiveness,omitempty"`
}

// VideoRecording represents a meeting recording
type VideoRecording struct {
	ID            string    `json:"id"`
	MeetingID     string    `json:"meeting_id"`
	Topic         string    `json:"topic"`
	StartTime     time.Time `json:"start_time"`
	EndTime       time.Time `json:"end_time,omitempty"`
	FileType      string    `json:"file_type"` // MP4, M4A, TXT, etc.
	FileSize      int64     `json:"file_size"`
	PlayURL       string    `json:"play_url,omitempty"`
	DownloadURL   string    `json:"download_url,omitempty"`
	Status        string    `json:"status"`
	RecordingType string    `json:"recording_type,omitempty"`
}

// VideoMeetingReport represents meeting analytics
type VideoMeetingReport struct {
	MeetingID         string             `json:"meeting_id"`
	MeetingUUID       string             `json:"meeting_uuid"`
	StartTime         time.Time          `json:"start_time"`
	EndTime           time.Time          `json:"end_time"`
	Duration          int                `json:"duration"` // minutes
	ParticipantsCount int                `json:"participants_count"`
	Participants      []VideoParticipant `json:"participants,omitempty"`
}

// ZoomTokenResponse represents Zoom OAuth response
type ZoomTokenResponse struct {
	AccessToken string `json:"access_token"`
	TokenType   string `json:"token_type"`
	ExpiresIn   int    `json:"expires_in"`
	Scope       string `json:"scope"`
}

// ZoomClient handles Zoom API operations
type ZoomClient struct {
	config      *ZoomConfig
	httpClient  *http.Client
	accessToken string
	tokenExpiry time.Time
	baseURL     string
}

// NewZoomClient creates a new Zoom client
func NewZoomClient(config *ZoomConfig) *ZoomClient {
	return &ZoomClient{
		config:     config,
		httpClient: &http.Client{Timeout: 30 * time.Second},
		baseURL:    "https://api.zoom.us/v2",
	}
}

// getAccessToken gets or refreshes the access token
func (c *ZoomClient) getAccessToken(ctx context.Context) (string, error) {
	if c.accessToken != "" && time.Now().Before(c.tokenExpiry) {
		return c.accessToken, nil
	}

	// Get new token using Server-to-Server OAuth
	auth := base64.StdEncoding.EncodeToString([]byte(c.config.ClientID + ":" + c.config.ClientSecret))
	
	data := "grant_type=account_credentials&account_id=" + c.config.AccountID
	req, err := http.NewRequestWithContext(ctx, "POST",
		"https://zoom.us/oauth/token",
		bytes.NewBufferString(data))
	if err != nil {
		return "", err
	}

	req.Header.Set("Authorization", "Basic "+auth)
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return "", fmt.Errorf("failed to get access token: %d", resp.StatusCode)
	}

	var tokenResp ZoomTokenResponse
	if err := json.NewDecoder(resp.Body).Decode(&tokenResp); err != nil {
		return "", err
	}

	c.accessToken = tokenResp.AccessToken
	c.tokenExpiry = time.Now().Add(time.Duration(tokenResp.ExpiresIn-60) * time.Second)

	return c.accessToken, nil
}

// CreateMeeting creates a new Zoom meeting
func (c *ZoomClient) CreateMeeting(ctx context.Context, meeting *VideoMeeting) (*VideoMeeting, error) {
	token, err := c.getAccessToken(ctx)
	if err != nil {
		return nil, err
	}

	payload := map[string]interface{}{
		"topic":     meeting.Topic,
		"agenda":    meeting.Agenda,
		"type":      2, // Scheduled meeting
		"start_time": meeting.StartTime.Format("2006-01-02T15:04:05"),
		"duration":  meeting.Duration,
		"timezone":  meeting.Timezone,
		"password":  meeting.Password,
		"settings": map[string]interface{}{
			"host_video":        meeting.Settings.HostVideo,
			"participant_video": meeting.Settings.ParticipantVideo,
			"join_before_host":  meeting.Settings.JoinBeforeHost,
			"mute_upon_entry":   meeting.Settings.MuteUponEntry,
			"waiting_room":      meeting.Settings.WaitingRoom,
			"auto_recording":    meeting.Settings.AutoRecording,
			"approval_type":     meeting.Settings.ApprovalType,
			"audio":             meeting.Settings.Audio,
			"alternative_hosts": meeting.Settings.AlternativeHosts,
		},
	}

	jsonPayload, _ := json.Marshal(payload)
	req, err := http.NewRequestWithContext(ctx, "POST",
		fmt.Sprintf("%s/users/me/meetings", c.baseURL),
		bytes.NewBuffer(jsonPayload))
	if err != nil {
		return nil, err
	}

	req.Header.Set("Authorization", "Bearer "+token)
	req.Header.Set("Content-Type", "application/json")

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusCreated {
		return nil, fmt.Errorf("failed to create meeting: %d", resp.StatusCode)
	}

	var result struct {
		ID        string `json:"id"`
		JoinURL   string `json:"join_url"`
		StartURL  string `json:"start_url"`
		HostID    string `json:"host_id"`
		HostEmail string `json:"host_email"`
		Password  string `json:"password"`
		CreatedAt string `json:"created_at"`
	}

	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return nil, err
	}

	meeting.ID = result.ID
	meeting.JoinURL = result.JoinURL
	meeting.StartURL = result.StartURL
	meeting.HostID = result.HostID
	meeting.HostEmail = result.HostEmail
	meeting.CreatedAt, _ = time.Parse(time.RFC3339, result.CreatedAt)

	return meeting, nil
}

// UpdateMeeting updates a Zoom meeting
func (c *ZoomClient) UpdateMeeting(ctx context.Context, meetingID string, meeting *VideoMeeting) (*VideoMeeting, error) {
	token, err := c.getAccessToken(ctx)
	if err != nil {
		return nil, err
	}

	payload := map[string]interface{}{}
	if meeting.Topic != "" {
		payload["topic"] = meeting.Topic
	}
	if meeting.Agenda != "" {
		payload["agenda"] = meeting.Agenda
	}
	if !meeting.StartTime.IsZero() {
		payload["start_time"] = meeting.StartTime.Format("2006-01-02T15:04:05")
	}
	if meeting.Duration > 0 {
		payload["duration"] = meeting.Duration
	}

	jsonPayload, _ := json.Marshal(payload)
	req, err := http.NewRequestWithContext(ctx, "PATCH",
		fmt.Sprintf("%s/meetings/%s", c.baseURL, meetingID),
		bytes.NewBuffer(jsonPayload))
	if err != nil {
		return nil, err
	}

	req.Header.Set("Authorization", "Bearer "+token)
	req.Header.Set("Content-Type", "application/json")

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusNoContent {
		return nil, fmt.Errorf("failed to update meeting: %d", resp.StatusCode)
	}

	return meeting, nil
}

// DeleteMeeting deletes a Zoom meeting
func (c *ZoomClient) DeleteMeeting(ctx context.Context, meetingID string) error {
	token, err := c.getAccessToken(ctx)
	if err != nil {
		return err
	}

	req, err := http.NewRequestWithContext(ctx, "DELETE",
		fmt.Sprintf("%s/meetings/%s", c.baseURL, meetingID), nil)
	if err != nil {
		return err
	}

	req.Header.Set("Authorization", "Bearer "+token)

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusNoContent {
		return fmt.Errorf("failed to delete meeting: %d", resp.StatusCode)
	}

	return nil
}

// GetMeeting gets meeting details
func (c *ZoomClient) GetMeeting(ctx context.Context, meetingID string) (*VideoMeeting, error) {
	token, err := c.getAccessToken(ctx)
	if err != nil {
		return nil, err
	}

	req, err := http.NewRequestWithContext(ctx, "GET",
		fmt.Sprintf("%s/meetings/%s", c.baseURL, meetingID), nil)
	if err != nil {
		return nil, err
	}

	req.Header.Set("Authorization", "Bearer "+token)

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("failed to get meeting: %d", resp.StatusCode)
	}

	var result struct {
		ID        string `json:"id"`
		Topic     string `json:"topic"`
		Agenda    string `json:"agenda"`
		StartTime string `json:"start_time"`
		Duration  int    `json:"duration"`
		JoinURL   string `json:"join_url"`
		StartURL  string `json:"start_url"`
		Status    string `json:"status"`
		Password  string `json:"password"`
	}

	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return nil, err
	}

	startTime, _ := time.Parse(time.RFC3339, result.StartTime)

	return &VideoMeeting{
		ID:        result.ID,
		Topic:     result.Topic,
		Agenda:    result.Agenda,
		StartTime: startTime,
		Duration:  result.Duration,
		JoinURL:   result.JoinURL,
		StartURL:  result.StartURL,
		Status:    result.Status,
		Password:  result.Password,
	}, nil
}

// StartMeeting starts a Zoom meeting (returns start URL)
func (c *ZoomClient) StartMeeting(ctx context.Context, meetingID string) (*VideoMeeting, error) {
	return c.GetMeeting(ctx, meetingID)
}

// EndMeeting ends a Zoom meeting
func (c *ZoomClient) EndMeeting(ctx context.Context, meetingID string) error {
	token, err := c.getAccessToken(ctx)
	if err != nil {
		return err
	}

	payload := map[string]interface{}{
		"action": "end",
	}

	jsonPayload, _ := json.Marshal(payload)
	req, err := http.NewRequestWithContext(ctx, "PUT",
		fmt.Sprintf("%s/meetings/%s/status", c.baseURL, meetingID),
		bytes.NewBuffer(jsonPayload))
	if err != nil {
		return err
	}

	req.Header.Set("Authorization", "Bearer "+token)
	req.Header.Set("Content-Type", "application/json")

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	return nil
}

// GetParticipants gets meeting participants
func (c *ZoomClient) GetParticipants(ctx context.Context, meetingID string) ([]VideoParticipant, error) {
	token, err := c.getAccessToken(ctx)
	if err != nil {
		return nil, err
	}

	req, err := http.NewRequestWithContext(ctx, "GET",
		fmt.Sprintf("%s/past_meetings/%s/participants", c.baseURL, meetingID), nil)
	if err != nil {
		return nil, err
	}

	req.Header.Set("Authorization", "Bearer "+token)

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	var result struct {
		Participants []struct {
			ID        string `json:"id"`
			Name      string `json:"name"`
			UserEmail string `json:"user_email"`
			JoinTime  string `json:"join_time"`
			LeaveTime string `json:"leave_time"`
			Duration  int    `json:"duration"`
		} `json:"participants"`
	}

	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return nil, err
	}

	participants := make([]VideoParticipant, len(result.Participants))
	for i, p := range result.Participants {
		joinTime, _ := time.Parse(time.RFC3339, p.JoinTime)
		leaveTime, _ := time.Parse(time.RFC3339, p.LeaveTime)
		
		participants[i] = VideoParticipant{
			ID:        p.ID,
			Name:      p.Name,
			Email:     p.UserEmail,
			JoinTime:  joinTime,
			LeaveTime: leaveTime,
			Duration:  p.Duration,
		}
	}

	return participants, nil
}

// InviteParticipant invites a participant to a meeting
func (c *ZoomClient) InviteParticipant(ctx context.Context, meetingID string, participant *VideoParticipant) error {
	token, err := c.getAccessToken(ctx)
	if err != nil {
		return err
	}

	payload := map[string]interface{}{
		"email":  participant.Email,
		"first_name": strings.Split(participant.Name, " ")[0],
	}

	jsonPayload, _ := json.Marshal(payload)
	req, err := http.NewRequestWithContext(ctx, "POST",
		fmt.Sprintf("%s/meetings/%s/registrants", c.baseURL, meetingID),
		bytes.NewBuffer(jsonPayload))
	if err != nil {
		return err
	}

	req.Header.Set("Authorization", "Bearer "+token)
	req.Header.Set("Content-Type", "application/json")

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	return nil
}

// RemoveParticipant removes a participant from a meeting
func (c *ZoomClient) RemoveParticipant(ctx context.Context, meetingID string, participantID string) error {
	// Zoom doesn't support removing participants directly, must be done during meeting
	return nil
}

// GetRecordings gets meeting recordings
func (c *ZoomClient) GetRecordings(ctx context.Context, meetingID string) ([]VideoRecording, error) {
	token, err := c.getAccessToken(ctx)
	if err != nil {
		return nil, err
	}

	req, err := http.NewRequestWithContext(ctx, "GET",
		fmt.Sprintf("%s/meetings/%s/recordings", c.baseURL, meetingID), nil)
	if err != nil {
		return nil, err
	}

	req.Header.Set("Authorization", "Bearer "+token)

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	var result struct {
		RecordingFiles []struct {
			ID            string `json:"id"`
			MeetingID     string `json:"meeting_id"`
			RecordingType string `json:"recording_type"`
			FileType      string `json:"file_type"`
			FileSize      int64  `json:"file_size"`
			PlayURL       string `json:"play_url"`
			DownloadURL   string `json:"download_url"`
			Status        string `json:"status"`
			RecordingStart string `json:"recording_start"`
			RecordingEnd  string `json:"recording_end"`
		} `json:"recording_files"`
	}

	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return nil, err
	}

	recordings := make([]VideoRecording, len(result.RecordingFiles))
	for i, r := range result.RecordingFiles {
		startTime, _ := time.Parse(time.RFC3339, r.RecordingStart)
		endTime, _ := time.Parse(time.RFC3339, r.RecordingEnd)
		
		recordings[i] = VideoRecording{
			ID:            r.ID,
			MeetingID:     r.MeetingID,
			FileType:      r.FileType,
			FileSize:      r.FileSize,
			PlayURL:       r.PlayURL,
			DownloadURL:   r.DownloadURL,
			Status:        r.Status,
			RecordingType: r.RecordingType,
			StartTime:     startTime,
			EndTime:       endTime,
		}
	}

	return recordings, nil
}

// GetRecording gets a specific recording
func (c *ZoomClient) GetRecording(ctx context.Context, recordingID string) (*VideoRecording, error) {
	recordings, err := c.GetRecordings(ctx, recordingID)
	if err != nil {
		return nil, err
	}

	for _, r := range recordings {
		if r.ID == recordingID {
			return &r, nil
		}
	}

	return nil, fmt.Errorf("recording not found")
}

// DeleteRecording deletes a recording
func (c *ZoomClient) DeleteRecording(ctx context.Context, recordingID string) error {
	token, err := c.getAccessToken(ctx)
	if err != nil {
		return err
	}

	req, err := http.NewRequestWithContext(ctx, "DELETE",
		fmt.Sprintf("%s/meetings/%s/recordings/%s", c.baseURL, "", recordingID), nil)
	if err != nil {
		return err
	}

	req.Header.Set("Authorization", "Bearer "+token)

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	return nil
}

// GetMeetingReports gets meeting reports
func (c *ZoomClient) GetMeetingReports(ctx context.Context, meetingID string) (*VideoMeetingReport, error) {
	// Get meeting details
	meeting, err := c.GetMeeting(ctx, meetingID)
	if err != nil {
		return nil, err
	}

	// Get participants
	participants, err := c.GetParticipants(ctx, meetingID)
	if err != nil {
		return nil, err
	}

	return &VideoMeetingReport{
		MeetingID:         meetingID,
		StartTime:         meeting.StartTime,
		Duration:          meeting.Duration,
		ParticipantsCount: len(participants),
		Participants:      participants,
	}, nil
}

// Ensure ZoomClient implements VideoClientInterface
var _ VideoClientInterface = (*ZoomClient)(nil)

// VideoManager manages multiple video providers
type VideoManager struct {
	providers map[VideoProvider]VideoClientInterface
}

// NewVideoManager creates a new video manager
func NewVideoManager() *VideoManager {
	return &VideoManager{
		providers: make(map[VideoProvider]VideoClientInterface),
	}
}

// RegisterProvider registers a video provider
func (m *VideoManager) RegisterProvider(provider VideoProvider, client VideoClientInterface) {
	m.providers[provider] = client
}

// GetProvider returns a provider client
func (m *VideoManager) GetProvider(provider VideoProvider) (VideoClientInterface, error) {
	client, ok := m.providers[provider]
	if !ok {
		return nil, fmt.Errorf("provider %s not found", provider)
	}
	return client, nil
}

// ScheduleVirtualClass schedules a virtual class session
func (m *VideoManager) ScheduleVirtualClass(ctx context.Context, provider VideoProvider, className string, teacherEmail string, startTime time.Time, duration int) (*VideoMeeting, error) {
	client, err := m.GetProvider(provider)
	if err != nil {
		return nil, err
	}

	meeting := &VideoMeeting{
		ID:          uuid.New().String(),
		Topic:       className,
		Agenda:      "Virtual Class Session",
		StartTime:   startTime,
		Duration:    duration,
		Timezone:    "UTC",
		HostEmail:   teacherEmail,
		Settings: VideoMeetingSettings{
			HostVideo:        true,
			ParticipantVideo: false,
			JoinBeforeHost:   false,
			MuteUponEntry:    true,
			WaitingRoom:      true,
			AutoRecording:    "cloud",
			ApprovalType:     2, // No registration required
			Audio:            "both",
		},
	}

	return client.CreateMeeting(ctx, meeting)
}

// GetMeetingJoinURL returns the join URL for a meeting
func (m *VideoManager) GetMeetingJoinURL(ctx context.Context, provider VideoProvider, meetingID string) (string, error) {
	client, err := m.GetProvider(provider)
	if err != nil {
		return "", err
	}

	meeting, err := client.GetMeeting(ctx, meetingID)
	if err != nil {
		return "", err
	}

	return meeting.JoinURL, nil
}

// ParseMeetingID extracts meeting ID from various formats
func ParseMeetingID(input string) string {
	// Handle URLs like https://zoom.us/j/1234567890
	if strings.Contains(input, "/j/") {
		parts := strings.Split(input, "/j/")
		if len(parts) > 1 {
			return strings.Split(parts[1], "?")[0]
		}
	}
	return input
}

// ValidateMeetingID validates a meeting ID format
func ValidateMeetingID(meetingID string) bool {
	// Zoom meeting IDs are 9-11 digits
	if len(meetingID) >= 9 && len(meetingID) <= 11 {
		_, err := strconv.ParseInt(meetingID, 10, 64)
		return err == nil
	}
	return false
}
