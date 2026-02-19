package integrations

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"time"
)

// LMSProvider represents supported LMS providers
type LMSProvider string

const (
	LMSGoogleClassroom LMSProvider = "google_classroom"
	LMSCanvas          LMSProvider = "canvas"
	LMSMoodle          LMSProvider = "moodle"
	LMSBlackboard      LMSProvider = "blackboard"
)

// LMSClientInterface defines the interface for LMS operations
type LMSClientInterface interface {
	GetCourses(ctx context.Context) ([]LMSCourse, error)
	GetCourse(ctx context.Context, courseID string) (*LMSCourse, error)
	CreateCourse(ctx context.Context, course *LMSCourse) (*LMSCourse, error)
	UpdateCourse(ctx context.Context, courseID string, course *LMSCourse) (*LMSCourse, error)
	DeleteCourse(ctx context.Context, courseID string) error
	
	GetEnrollments(ctx context.Context, courseID string) ([]LMSEnrollment, error)
	EnrollStudent(ctx context.Context, courseID string, enrollment *LMSEnrollment) (*LMSEnrollment, error)
	UnenrollStudent(ctx context.Context, courseID string, studentID string) error
	
	GetAssignments(ctx context.Context, courseID string) ([]LMSAssignment, error)
	CreateAssignment(ctx context.Context, courseID string, assignment *LMSAssignment) (*LMSAssignment, error)
	UpdateAssignment(ctx context.Context, courseID string, assignmentID string, assignment *LMSAssignment) (*LMSAssignment, error)
	SubmitAssignment(ctx context.Context, courseID string, assignmentID string, submission *LMSSubmission) (*LMSSubmission, error)
	GetSubmissions(ctx context.Context, courseID string, assignmentID string) ([]LMSSubmission, error)
	
	GetGrades(ctx context.Context, courseID string) ([]LMSGrade, error)
	UpdateGrade(ctx context.Context, courseID string, assignmentID string, studentID string, grade *LMSGrade) (*LMSGrade, error)
	
	SyncGrades(ctx context.Context, sisGrades []LMSGrade) (*LMSSyncResult, error)
}

// GoogleClassroomConfig holds Google Classroom configuration
type GoogleClassroomConfig struct {
	AccessToken  string
	RefreshToken string
	ClientID     string
	ClientSecret string
	ExpiresAt    time.Time
}

// CanvasConfig holds Canvas LMS configuration
type CanvasConfig struct {
	BaseURL   string
	APIKey    string
	AccountID string
}

// MoodleConfig holds Moodle configuration
type MoodleConfig struct {
	BaseURL    string
	Token      string
	WebService string
}

// LMSCourse represents a course in an LMS
type LMSCourse struct {
	ID          string                 `json:"id"`
	Name        string                 `json:"name"`
	Description string                 `json:"description,omitempty"`
	Code        string                 `json:"code,omitempty"`
	StartDate   *time.Time             `json:"start_date,omitempty"`
	EndDate     *time.Time             `json:"end_date,omitempty"`
	Status      string                 `json:"status,omitempty"`
	TeacherID   string                 `json:"teacher_id,omitempty"`
	Metadata    map[string]interface{} `json:"metadata,omitempty"`
}

// LMSEnrollment represents an enrollment in an LMS
type LMSEnrollment struct {
	ID        string    `json:"id"`
	StudentID string    `json:"student_id"`
	CourseID  string    `json:"course_id"`
	Role      string    `json:"role"`
	Status    string    `json:"status"`
	EnrolledAt time.Time `json:"enrolled_at"`
}

// LMSAssignment represents an assignment in an LMS
type LMSAssignment struct {
	ID           string     `json:"id"`
	CourseID     string     `json:"course_id"`
	Title        string     `json:"title"`
	Description  string     `json:"description,omitempty"`
	Type         string     `json:"type,omitempty"`
	Points       float64    `json:"points,omitempty"`
	DueDate      *time.Time `json:"due_date,omitempty"`
	Published    bool       `json:"published,omitempty"`
	CreatedAt    time.Time  `json:"created_at,omitempty"`
	UpdatedAt    time.Time  `json:"updated_at,omitempty"`
}

// LMSSubmission represents an assignment submission
type LMSSubmission struct {
	ID           string     `json:"id"`
	AssignmentID string     `json:"assignment_id"`
	StudentID    string     `json:"student_id"`
	Content      string     `json:"content,omitempty"`
	Attachments  []string   `json:"attachments,omitempty"`
	SubmittedAt  time.Time  `json:"submitted_at"`
	Late         bool       `json:"late,omitempty"`
	Score        *float64   `json:"score,omitempty"`
	GradedAt     *time.Time `json:"graded_at,omitempty"`
	Feedback     string     `json:"feedback,omitempty"`
}

// LMSGrade represents a grade in an LMS
type LMSGrade struct {
	ID           string    `json:"id"`
	StudentID    string    `json:"student_id"`
	CourseID     string    `json:"course_id"`
	AssignmentID string    `json:"assignment_id,omitempty"`
	Score        float64   `json:"score"`
	MaxScore     float64   `json:"max_score,omitempty"`
	Grade        string    `json:"grade,omitempty"`
	GradedAt     time.Time `json:"graded_at"`
}

// LMSSyncResult represents the result of a sync operation
type LMSSyncResult struct {
	SuccessCount int                      `json:"success_count"`
	ErrorCount   int                      `json:"error_count"`
	Errors       []LMSSyncError           `json:"errors,omitempty"`
	SyncedItems  []LMSSyncedItem          `json:"synced_items,omitempty"`
}

// LMSSyncError represents a sync error
type LMSSyncError struct {
	ItemID  string `json:"item_id"`
	Error   string `json:"error"`
}

// LMSSyncedItem represents a successfully synced item
type LMSSyncedItem struct {
	LocalID  string `json:"local_id"`
	RemoteID string `json:"remote_id"`
	Type     string `json:"type"`
}

// GoogleClassroomClient handles Google Classroom API operations
type GoogleClassroomClient struct {
	config     *GoogleClassroomConfig
	httpClient *http.Client
	baseURL    string
}

// NewGoogleClassroomClient creates a new Google Classroom client
func NewGoogleClassroomClient(config *GoogleClassroomConfig) *GoogleClassroomClient {
	return &GoogleClassroomClient{
		config:     config,
		httpClient: &http.Client{Timeout: 30 * time.Second},
		baseURL:    "https://classroom.googleapis.com/v1",
	}
}

// GetCourses returns all courses
func (c *GoogleClassroomClient) GetCourses(ctx context.Context) ([]LMSCourse, error) {
	req, err := http.NewRequestWithContext(ctx, "GET",
		fmt.Sprintf("%s/courses", c.baseURL), nil)
	if err != nil {
		return nil, err
	}

	req.Header.Set("Authorization", "Bearer "+c.config.AccessToken)

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("failed to get courses: %d", resp.StatusCode)
	}

	var result struct {
		Courses []struct {
			ID    string `json:"id"`
			Name  string `json:"name"`
			Description string `json:"descriptionHeading"`
			Section string `json:"section"`
		} `json:"courses"`
	}

	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return nil, err
	}

	courses := make([]LMSCourse, len(result.Courses))
	for i, c := range result.Courses {
		courses[i] = LMSCourse{
			ID:          c.ID,
			Name:        c.Name,
			Description: c.Description,
			Code:        c.Section,
		}
	}

	return courses, nil
}

// GetCourse returns a specific course
func (c *GoogleClassroomClient) GetCourse(ctx context.Context, courseID string) (*LMSCourse, error) {
	req, err := http.NewRequestWithContext(ctx, "GET",
		fmt.Sprintf("%s/courses/%s", c.baseURL, courseID), nil)
	if err != nil {
		return nil, err
	}

	req.Header.Set("Authorization", "Bearer "+c.config.AccessToken)

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("failed to get course: %d", resp.StatusCode)
	}

	var result struct {
		ID          string `json:"id"`
		Name        string `json:"name"`
		Description string `json:"descriptionHeading"`
		Section     string `json:"section"`
	}

	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return nil, err
	}

	return &LMSCourse{
		ID:          result.ID,
		Name:        result.Name,
		Description: result.Description,
		Code:        result.Section,
	}, nil
}

// CreateCourse creates a new course
func (c *GoogleClassroomClient) CreateCourse(ctx context.Context, course *LMSCourse) (*LMSCourse, error) {
	payload := map[string]interface{}{
		"name": course.Name,
		"descriptionHeading": course.Description,
		"section": course.Code,
	}

	jsonPayload, _ := json.Marshal(payload)
	req, err := http.NewRequestWithContext(ctx, "POST",
		fmt.Sprintf("%s/courses", c.baseURL),
		bytes.NewBuffer(jsonPayload))
	if err != nil {
		return nil, err
	}

	req.Header.Set("Authorization", "Bearer "+c.config.AccessToken)
	req.Header.Set("Content-Type", "application/json")

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK && resp.StatusCode != http.StatusCreated {
		return nil, fmt.Errorf("failed to create course: %d", resp.StatusCode)
	}

	return c.GetCourse(ctx, course.ID)
}

// UpdateCourse updates a course
func (c *GoogleClassroomClient) UpdateCourse(ctx context.Context, courseID string, course *LMSCourse) (*LMSCourse, error) {
	payload := map[string]interface{}{}
	if course.Name != "" {
		payload["name"] = course.Name
	}
	if course.Description != "" {
		payload["descriptionHeading"] = course.Description
	}

	jsonPayload, _ := json.Marshal(payload)
	req, err := http.NewRequestWithContext(ctx, "PATCH",
		fmt.Sprintf("%s/courses/%s", c.baseURL, courseID),
		bytes.NewBuffer(jsonPayload))
	if err != nil {
		return nil, err
	}

	req.Header.Set("Authorization", "Bearer "+c.config.AccessToken)
	req.Header.Set("Content-Type", "application/json")

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	return c.GetCourse(ctx, courseID)
}

// DeleteCourse deletes a course
func (c *GoogleClassroomClient) DeleteCourse(ctx context.Context, courseID string) error {
	req, err := http.NewRequestWithContext(ctx, "DELETE",
		fmt.Sprintf("%s/courses/%s", c.baseURL, courseID), nil)
	if err != nil {
		return err
	}

	req.Header.Set("Authorization", "Bearer "+c.config.AccessToken)

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK && resp.StatusCode != http.StatusNoContent {
		return fmt.Errorf("failed to delete course: %d", resp.StatusCode)
	}

	return nil
}

// GetEnrollments returns enrollments for a course
func (c *GoogleClassroomClient) GetEnrollments(ctx context.Context, courseID string) ([]LMSEnrollment, error) {
	req, err := http.NewRequestWithContext(ctx, "GET",
		fmt.Sprintf("%s/courses/%s/students", c.baseURL, courseID), nil)
	if err != nil {
		return nil, err
	}

	req.Header.Set("Authorization", "Bearer "+c.config.AccessToken)

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	var result struct {
		Students []struct {
			UserID string `json:"userId"`
		} `json:"students"`
	}

	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return nil, err
	}

	enrollments := make([]LMSEnrollment, len(result.Students))
	for i, s := range result.Students {
		enrollments[i] = LMSEnrollment{
			StudentID: s.UserID,
			CourseID:  courseID,
			Role:      "student",
		}
	}

	return enrollments, nil
}

// EnrollStudent enrolls a student
func (c *GoogleClassroomClient) EnrollStudent(ctx context.Context, courseID string, enrollment *LMSEnrollment) (*LMSEnrollment, error) {
	payload := map[string]interface{}{
		"userId": enrollment.StudentID,
	}

	jsonPayload, _ := json.Marshal(payload)
	req, err := http.NewRequestWithContext(ctx, "POST",
		fmt.Sprintf("%s/courses/%s/students", c.baseURL, courseID),
		bytes.NewBuffer(jsonPayload))
	if err != nil {
		return nil, err
	}

	req.Header.Set("Authorization", "Bearer "+c.config.AccessToken)
	req.Header.Set("Content-Type", "application/json")

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	return enrollment, nil
}

// UnenrollStudent unenrolls a student
func (c *GoogleClassroomClient) UnenrollStudent(ctx context.Context, courseID string, studentID string) error {
	req, err := http.NewRequestWithContext(ctx, "DELETE",
		fmt.Sprintf("%s/courses/%s/students/%s", c.baseURL, courseID, studentID), nil)
	if err != nil {
		return err
	}

	req.Header.Set("Authorization", "Bearer "+c.config.AccessToken)

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	return nil
}

// GetAssignments returns assignments for a course
func (c *GoogleClassroomClient) GetAssignments(ctx context.Context, courseID string) ([]LMSAssignment, error) {
	req, err := http.NewRequestWithContext(ctx, "GET",
		fmt.Sprintf("%s/courses/%s/courseWork", c.baseURL, courseID), nil)
	if err != nil {
		return nil, err
	}

	req.Header.Set("Authorization", "Bearer "+c.config.AccessToken)

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	var result struct {
		CourseWork []struct {
			ID          string `json:"id"`
			Title       string `json:"title"`
			Description string `json:"description"`
			MaxPoints   int    `json:"maxPoints"`
			DueDate     struct {
				Year  int `json:"year"`
				Month int `json:"month"`
				Day   int `json:"day"`
			} `json:"dueDate"`
		} `json:"courseWork"`
	}

	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return nil, err
	}

	assignments := make([]LMSAssignment, len(result.CourseWork))
	for i, cw := range result.CourseWork {
		assignments[i] = LMSAssignment{
			ID:          cw.ID,
			CourseID:    courseID,
			Title:       cw.Title,
			Description: cw.Description,
			Points:      float64(cw.MaxPoints),
		}
		if cw.DueDate.Year != 0 {
			dueDate := time.Date(cw.DueDate.Year, time.Month(cw.DueDate.Month), cw.DueDate.Day, 0, 0, 0, 0, time.UTC)
			assignments[i].DueDate = &dueDate
		}
	}

	return assignments, nil
}

// CreateAssignment creates an assignment
func (c *GoogleClassroomClient) CreateAssignment(ctx context.Context, courseID string, assignment *LMSAssignment) (*LMSAssignment, error) {
	payload := map[string]interface{}{
		"title":       assignment.Title,
		"description": assignment.Description,
		"maxPoints":   assignment.Points,
		"workType":    "ASSIGNMENT",
		"state":       "PUBLISHED",
	}

	if assignment.DueDate != nil {
		payload["dueDate"] = map[string]int{
			"year":  assignment.DueDate.Year(),
			"month": int(assignment.DueDate.Month()),
			"day":   assignment.DueDate.Day(),
		}
	}

	jsonPayload, _ := json.Marshal(payload)
	req, err := http.NewRequestWithContext(ctx, "POST",
		fmt.Sprintf("%s/courses/%s/courseWork", c.baseURL, courseID),
		bytes.NewBuffer(jsonPayload))
	if err != nil {
		return nil, err
	}

	req.Header.Set("Authorization", "Bearer "+c.config.AccessToken)
	req.Header.Set("Content-Type", "application/json")

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	return assignment, nil
}

// UpdateAssignment updates an assignment
func (c *GoogleClassroomClient) UpdateAssignment(ctx context.Context, courseID string, assignmentID string, assignment *LMSAssignment) (*LMSAssignment, error) {
	// Google Classroom doesn't support full updates, implement as needed
	return assignment, nil
}

// SubmitAssignment submits an assignment
func (c *GoogleClassroomClient) SubmitAssignment(ctx context.Context, courseID string, assignmentID string, submission *LMSSubmission) (*LMSSubmission, error) {
	payload := map[string]interface{}{
		"draftMode": false,
	}

	jsonPayload, _ := json.Marshal(payload)
	req, err := http.NewRequestWithContext(ctx, "POST",
		fmt.Sprintf("%s/courses/%s/courseWork/%s/studentSubmissions/%s:turnIn",
			c.baseURL, courseID, assignmentID, submission.ID),
		bytes.NewBuffer(jsonPayload))
	if err != nil {
		return nil, err
	}

	req.Header.Set("Authorization", "Bearer "+c.config.AccessToken)
	req.Header.Set("Content-Type", "application/json")

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	return submission, nil
}

// GetSubmissions returns submissions for an assignment
func (c *GoogleClassroomClient) GetSubmissions(ctx context.Context, courseID string, assignmentID string) ([]LMSSubmission, error) {
	req, err := http.NewRequestWithContext(ctx, "GET",
		fmt.Sprintf("%s/courses/%s/courseWork/%s/studentSubmissions",
			c.baseURL, courseID, assignmentID), nil)
	if err != nil {
		return nil, err
	}

	req.Header.Set("Authorization", "Bearer "+c.config.AccessToken)

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	var result struct {
		StudentSubmissions []struct {
			ID      string  `json:"id"`
			UserID  string  `json:"userId"`
			State   string  `json:"state"`
			Score   float64 `json:"assignedGrade"`
		} `json:"studentSubmissions"`
	}

	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return nil, err
	}

	submissions := make([]LMSSubmission, len(result.StudentSubmissions))
	for i, s := range result.StudentSubmissions {
		submissions[i] = LMSSubmission{
			ID:        s.ID,
			StudentID: s.UserID,
			Score:     &s.Score,
		}
	}

	return submissions, nil
}

// GetGrades returns grades for a course
func (c *GoogleClassroomClient) GetGrades(ctx context.Context, courseID string) ([]LMSGrade, error) {
	// Get all assignments first
	assignments, err := c.GetAssignments(ctx, courseID)
	if err != nil {
		return nil, err
	}

	var allGrades []LMSGrade
	for _, assignment := range assignments {
		submissions, err := c.GetSubmissions(ctx, courseID, assignment.ID)
		if err != nil {
			continue
		}

		for _, submission := range submissions {
			if submission.Score != nil {
				allGrades = append(allGrades, LMSGrade{
					StudentID:    submission.StudentID,
					CourseID:     courseID,
					AssignmentID: assignment.ID,
					Score:        *submission.Score,
					MaxScore:     assignment.Points,
				})
			}
		}
	}

	return allGrades, nil
}

// UpdateGrade updates a grade
func (c *GoogleClassroomClient) UpdateGrade(ctx context.Context, courseID string, assignmentID string, studentID string, grade *LMSGrade) (*LMSGrade, error) {
	payload := map[string]interface{}{
		"assignedGrade": grade.Score,
		"draftGrade":    grade.Score,
	}

	jsonPayload, _ := json.Marshal(payload)
	req, err := http.NewRequestWithContext(ctx, "PATCH",
		fmt.Sprintf("%s/courses/%s/courseWork/%s/studentSubmissions/%s",
			c.baseURL, courseID, assignmentID, studentID),
		bytes.NewBuffer(jsonPayload))
	if err != nil {
		return nil, err
	}

	req.Header.Set("Authorization", "Bearer "+c.config.AccessToken)
	req.Header.Set("Content-Type", "application/json")

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	return grade, nil
}

// SyncGrades syncs grades from SIS to Google Classroom
func (c *GoogleClassroomClient) SyncGrades(ctx context.Context, sisGrades []LMSGrade) (*LMSSyncResult, error) {
	result := &LMSSyncResult{}

	for _, grade := range sisGrades {
		_, err := c.UpdateGrade(ctx, grade.CourseID, grade.AssignmentID, grade.StudentID, &grade)
		if err != nil {
			result.ErrorCount++
			result.Errors = append(result.Errors, LMSSyncError{
				ItemID: grade.StudentID,
				Error:  err.Error(),
			})
		} else {
			result.SuccessCount++
			result.SyncedItems = append(result.SyncedItems, LMSSyncedItem{
				LocalID:  grade.ID,
				RemoteID: grade.ID,
				Type:     "grade",
			})
		}
	}

	return result, nil
}

// Ensure GoogleClassroomClient implements LMSClientInterface
var _ LMSClientInterface = (*GoogleClassroomClient)(nil)

// LMSManager manages multiple LMS providers
type LMSManager struct {
	providers map[LMSProvider]LMSClientInterface
}

// NewLMSManager creates a new LMS manager
func NewLMSManager() *LMSManager {
	return &LMSManager{
		providers: make(map[LMSProvider]LMSClientInterface),
	}
}

// RegisterProvider registers an LMS provider
func (m *LMSManager) RegisterProvider(provider LMSProvider, client LMSClientInterface) {
	m.providers[provider] = client
}

// GetProvider returns a provider client
func (m *LMSManager) GetProvider(provider LMSProvider) (LMSClientInterface, error) {
	client, ok := m.providers[provider]
	if !ok {
		return nil, fmt.Errorf("provider %s not found", provider)
	}
	return client, nil
}

// SyncCourse syncs a course between SIS and LMS
func (m *LMSManager) SyncCourse(ctx context.Context, provider LMSProvider, course *LMSCourse) (*LMSSyncResult, error) {
	client, err := m.GetProvider(provider)
	if err != nil {
		return nil, err
	}

	// Check if course exists
	existing, err := client.GetCourse(ctx, course.ID)
	if err != nil {
		// Create new course
		_, err = client.CreateCourse(ctx, course)
		if err != nil {
			return &LMSSyncResult{
				SuccessCount: 0,
				ErrorCount:   1,
				Errors:       []LMSSyncError{{ItemID: course.ID, Error: err.Error()}},
			}, nil
		}
		return &LMSSyncResult{
			SuccessCount: 1,
			SyncedItems:  []LMSSyncedItem{{LocalID: course.ID, RemoteID: course.ID, Type: "course"}},
		}, nil
	}

	// Update existing course
	_, err = client.UpdateCourse(ctx, existing.ID, course)
	if err != nil {
		return &LMSSyncResult{
			SuccessCount: 0,
			ErrorCount:   1,
			Errors:       []LMSSyncError{{ItemID: course.ID, Error: err.Error()}},
		}, nil
	}

	return &LMSSyncResult{
		SuccessCount: 1,
		SyncedItems:  []LMSSyncedItem{{LocalID: course.ID, RemoteID: existing.ID, Type: "course"}},
	}, nil
}
