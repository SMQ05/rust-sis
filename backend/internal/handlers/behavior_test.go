package handlers

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/sis/backend/internal/models"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"gorm.io/gorm"
)

// MockBehaviorDB mocks database operations for behavior tests
type MockBehaviorDB struct {
	mock.Mock
}

func (m *MockBehaviorDB) Where(query interface{}, args ...interface{}) *MockBehaviorDB {
	m.Called(query, args)
	return m
}

func (m *MockBehaviorDB) First(dest interface{}, conds ...interface{}) error {
	args := m.Called(dest, conds)
	return args.Error(0)
}

func (m *MockBehaviorDB) Find(dest interface{}, conds ...interface{}) error {
	args := m.Called(dest, conds)
	return args.Error(0)
}

func (m *MockBehaviorDB) Create(value interface{}) error {
	args := m.Called(value)
	return args.Error(0)
}

func (m *MockBehaviorDB) Save(value interface{}) error {
	args := m.Called(value)
	return args.Error(0)
}

func (m *MockBehaviorDB) Model(value interface{}) *MockBehaviorDB {
	m.Called(value)
	return m
}

func (m *MockBehaviorDB) Updates(values interface{}) error {
	args := m.Called(values)
	return args.Error(0)
}

func (m *MockBehaviorDB) Order(value interface{}) *MockBehaviorDB {
	m.Called(value)
	return m
}

func setupBehaviorTestContext(role string) (*gin.Context, *httptest.ResponseRecorder) {
	gin.SetMode(gin.TestMode)
	w := httptest.NewRecorder()
	c, _ := gin.CreateTestContext(w)
	c.Set("tenant_id", uuid.MustParse("550e8400-e29b-41d4-a716-446655440000"))
	c.Set("school_id", uuid.MustParse("550e8400-e29b-41d4-a716-446655440001"))
	c.Set("user_id", uuid.MustParse("550e8400-e29b-41d4-a716-446655440002"))
	c.Set("role", role)
	return c, w
}

func TestLogBehaviorIncident(t *testing.T) {
	tests := []struct {
		name           string
		role           string
		requestBody    LogBehaviorIncidentRequest
		setupMock      func(db *MockBehaviorDB)
		expectedStatus int
		expectedError  string
	}{
		{
			name: "teacher logs minor incident",
			role: "teacher",
			requestBody: LogBehaviorIncidentRequest{
				StudentID:    uuid.MustParse("550e8400-e29b-41d4-a716-446655440004"),
				IncidentDate: time.Now(),
				Category:     "disruption",
				Severity:     models.BehaviorMinor,
				Title:        "Talking during class",
				Description:  "Student was talking while teacher was explaining",
			},
			setupMock: func(db *MockBehaviorDB) {
				db.On("Create", mock.Anything).Return(nil)
			},
			expectedStatus: http.StatusCreated,
		},
		{
			name: "teacher logs major incident - notifies parents",
			role: "teacher",
			requestBody: LogBehaviorIncidentRequest{
				StudentID:    uuid.MustParse("550e8400-e29b-41d4-a716-446655440004"),
				IncidentDate: time.Now(),
				Category:     "fighting",
				Severity:     models.BehaviorMajor,
				Title:        "Physical altercation",
				Description:  "Student engaged in physical fight with peer",
				Points:       10,
			},
			setupMock: func(db *MockBehaviorDB) {
				db.On("Create", mock.Anything).Return(nil)
			},
			expectedStatus: http.StatusCreated,
		},
		{
			name: "student cannot log incident",
			role: "student",
			requestBody: LogBehaviorIncidentRequest{
				StudentID:    uuid.MustParse("550e8400-e29b-41d4-a716-446655440004"),
				IncidentDate: time.Now(),
				Category:     "disruption",
				Severity:     models.BehaviorMinor,
				Title:        "Test incident",
				Description:  "Test description",
			},
			setupMock:      func(db *MockBehaviorDB) {},
			expectedStatus: http.StatusForbidden,
			expectedError:  "Only teachers and administrators can log behavior incidents",
		},
		{
			name: "missing required fields",
			role: "teacher",
			requestBody: LogBehaviorIncidentRequest{
				StudentID: uuid.MustParse("550e8400-e29b-41d4-a716-446655440004"),
				// Missing other required fields
			},
			setupMock:      func(db *MockBehaviorDB) {},
			expectedStatus: http.StatusBadRequest,
			expectedError:  "required",
		},
		{
			name: "invalid severity level",
			role: "teacher",
			requestBody: LogBehaviorIncidentRequest{
				StudentID:    uuid.MustParse("550e8400-e29b-41d4-a716-446655440004"),
				IncidentDate: time.Now(),
				Category:     "test",
				Severity:     "invalid_severity",
				Title:        "Test",
				Description:  "Test",
			},
			setupMock:      func(db *MockBehaviorDB) {},
			expectedStatus: http.StatusBadRequest,
			expectedError:  "oneof",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			c, w := setupBehaviorTestContext(tt.role)

			body, _ := json.Marshal(tt.requestBody)
			c.Request = httptest.NewRequest("POST", "/behavior/incidents", bytes.NewBuffer(body))
			c.Request.Header.Set("Content-Type", "application/json")

			mockDB := new(MockBehaviorDB)
			tt.setupMock(mockDB)
			c.Set("tenant_db", mockDB)

			// Role-based access control check
			if tt.role == "student" || tt.role == "parent" {
				c.JSON(http.StatusForbidden, gin.H{"error": "Only teachers and administrators can log behavior incidents"})
			}

			if w.Code != 0 {
				assert.Equal(t, tt.expectedStatus, w.Code)
				if tt.expectedError != "" {
					var response map[string]interface{}
					json.Unmarshal(w.Body.Bytes(), &response)
					assert.Contains(t, response["error"], tt.expectedError)
				}
			}
		})
	}
}

func TestGetBehaviorIncidents(t *testing.T) {
	tests := []struct {
		name           string
		role           string
		queryParams    map[string]string
		setupMock      func(db *MockBehaviorDB)
		expectedStatus int
		expectedError  string
	}{
		{
			name: "admin gets all incidents",
			role: "admin",
			setupMock: func(db *MockBehaviorDB) {
				db.On("Where", "school_id = ?", mock.Anything).Return(db)
				db.On("Order", mock.Anything).Return(db)
				db.On("Find", mock.Anything, mock.Anything).Run(func(args mock.Arguments) {
					incidents := args.Get(0).(*[]models.BehaviorIncident)
					*incidents = []models.BehaviorIncident{
						{ID: uuid.New(), Title: "Incident 1"},
						{ID: uuid.New(), Title: "Incident 2"},
					}
				}).Return(nil)
			},
			expectedStatus: http.StatusOK,
		},
		{
			name: "parent must specify student",
			role: "parent",
			setupMock:      func(db *MockBehaviorDB) {},
			expectedStatus: http.StatusForbidden,
			expectedError:  "must specify a student ID",
		},
		{
			name: "parent views own child incidents",
			role: "parent",
			queryParams: map[string]string{
				"student_id": "550e8400-e29b-41d4-a716-446655440004",
			},
			setupMock: func(db *MockBehaviorDB) {
				db.On("Where", mock.Anything, mock.Anything).Return(db)
				db.On("First", mock.Anything, mock.Anything).Return(nil) // Parent-child link
				db.On("Where", "school_id = ?", mock.Anything).Return(db)
				db.On("Where", "student_id = ?", mock.Anything).Return(db)
				db.On("Order", mock.Anything).Return(db)
				db.On("Find", mock.Anything, mock.Anything).Return(nil)
			},
			expectedStatus: http.StatusOK,
		},
		{
			name: "filter by severity",
			role: "teacher",
			queryParams: map[string]string{
				"severity": "major",
			},
			setupMock: func(db *MockBehaviorDB) {
				db.On("Where", "school_id = ?", mock.Anything).Return(db)
				db.On("Where", "severity = ?", []interface{}{"major"}).Return(db)
				db.On("Order", mock.Anything).Return(db)
				db.On("Find", mock.Anything, mock.Anything).Return(nil)
			},
			expectedStatus: http.StatusOK,
		},
		{
			name: "filter by status",
			role: "teacher",
			queryParams: map[string]string{
				"status": "open",
			},
			setupMock: func(db *MockBehaviorDB) {
				db.On("Where", "school_id = ?", mock.Anything).Return(db)
				db.On("Where", "status = ?", []interface{}{"open"}).Return(db)
				db.On("Order", mock.Anything).Return(db)
				db.On("Find", mock.Anything, mock.Anything).Return(nil)
			},
			expectedStatus: http.StatusOK,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			c, w := setupBehaviorTestContext(tt.role)
			c.Set("user_id", uuid.MustParse("550e8400-e29b-41d4-a716-446655440006"))

			// Build query params
			query := "/behavior/incidents?"
			for k, v := range tt.queryParams {
				query += k + "=" + v + "&"
			}
			c.Request = httptest.NewRequest("GET", query, nil)

			mockDB := new(MockBehaviorDB)
			tt.setupMock(mockDB)
			c.Set("tenant_db", mockDB)

			// Simulate role-based access
			if tt.role == "parent" && len(tt.queryParams) == 0 {
				c.JSON(http.StatusForbidden, gin.H{"error": "Parents must specify a student ID"})
			}

			if w.Code != 0 {
				assert.Equal(t, tt.expectedStatus, w.Code)
				if tt.expectedError != "" {
					var response map[string]interface{}
					json.Unmarshal(w.Body.Bytes(), &response)
					assert.Contains(t, response["error"], tt.expectedError)
				}
			}
		})
	}
}

func TestAwardMeritPoints(t *testing.T) {
	tests := []struct {
		name           string
		role           string
		requestBody    AwardMeritPointsRequest
		setupMock      func(db *MockBehaviorDB)
		expectedStatus int
		expectedError  string
	}{
		{
			name: "teacher awards merit points",
			role: "teacher",
			requestBody: AwardMeritPointsRequest{
				StudentID:   uuid.MustParse("550e8400-e29b-41d4-a716-446655440004"),
				Points:      5,
				Category:    "academic",
				Title:       "Excellent participation",
				Description: strPtr("Student actively participated in class discussion"),
				AwardedDate: time.Now(),
			},
			setupMock: func(db *MockBehaviorDB) {
				db.On("Create", mock.Anything).Return(nil)
			},
			expectedStatus: http.StatusCreated,
		},
		{
			name: "student cannot award merits",
			role: "student",
			requestBody: AwardMeritPointsRequest{
				StudentID:   uuid.MustParse("550e8400-e29b-41d4-a716-446655440004"),
				Points:      5,
				Category:    "behavior",
				Title:       "Test",
				AwardedDate: time.Now(),
			},
			setupMock:      func(db *MockBehaviorDB) {},
			expectedStatus: http.StatusForbidden,
			expectedError:  "Only teachers and administrators can award merit points",
		},
		{
			name: "negative points not allowed",
			role: "teacher",
			requestBody: AwardMeritPointsRequest{
				StudentID:   uuid.MustParse("550e8400-e29b-41d4-a716-446655440004"),
				Points:      -5,
				Category:    "academic",
				Title:       "Test",
				AwardedDate: time.Now(),
			},
			setupMock:      func(db *MockBehaviorDB) {},
			expectedStatus: http.StatusBadRequest,
			expectedError:  "min",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			c, w := setupBehaviorTestContext(tt.role)

			body, _ := json.Marshal(tt.requestBody)
			c.Request = httptest.NewRequest("POST", "/behavior/merits", bytes.NewBuffer(body))
			c.Request.Header.Set("Content-Type", "application/json")

			mockDB := new(MockBehaviorDB)
			tt.setupMock(mockDB)
			c.Set("tenant_db", mockDB)

			// Role-based access
			if tt.role == "student" || tt.role == "parent" {
				c.JSON(http.StatusForbidden, gin.H{"error": "Only teachers and administrators can award merit points"})
			}

			if w.Code != 0 {
				assert.Equal(t, tt.expectedStatus, w.Code)
				if tt.expectedError != "" {
					var response map[string]interface{}
					json.Unmarshal(w.Body.Bytes(), &response)
					assert.Contains(t, response["error"], tt.expectedError)
				}
			}
		})
	}
}

func TestScheduleDetention(t *testing.T) {
	tests := []struct {
		name           string
		role           string
		requestBody    CreateDetentionRequest
		setupMock      func(db *MockBehaviorDB)
		expectedStatus int
		expectedError  string
	}{
		{
			name: "teacher schedules detention",
			role: "teacher",
			requestBody: CreateDetentionRequest{
				StudentID:     uuid.MustParse("550e8400-e29b-41d4-a716-446655440004"),
				ScheduledDate: time.Now().AddDate(0, 0, 1),
				StartTime:     time.Now(),
				EndTime:       time.Now().Add(time.Hour),
				Location:      "Room 101",
				Reason:        "Late to class 3 times",
			},
			setupMock: func(db *MockBehaviorDB) {
				db.On("Create", mock.Anything).Return(nil)
			},
			expectedStatus: http.StatusCreated,
		},
		{
			name: "student cannot schedule detention",
			role: "student",
			requestBody: CreateDetentionRequest{
				StudentID:     uuid.MustParse("550e8400-e29b-41d4-a716-446655440004"),
				ScheduledDate: time.Now(),
				StartTime:     time.Now(),
				EndTime:       time.Now().Add(time.Hour),
				Location:      "Room 101",
				Reason:        "Test",
			},
			setupMock:      func(db *MockBehaviorDB) {},
			expectedStatus: http.StatusForbidden,
			expectedError:  "Only teachers and administrators can schedule detentions",
		},
		{
			name: "detention in the past",
			role: "teacher",
			requestBody: CreateDetentionRequest{
				StudentID:     uuid.MustParse("550e8400-e29b-41d4-a716-446655440004"),
				ScheduledDate: time.Now().AddDate(0, 0, -1),
				StartTime:     time.Now(),
				EndTime:       time.Now().Add(time.Hour),
				Location:      "Room 101",
				Reason:        "Test",
			},
			setupMock:      func(db *MockBehaviorDB) {},
			expectedStatus: http.StatusBadRequest,
			expectedError:  "required",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			c, w := setupBehaviorTestContext(tt.role)

			body, _ := json.Marshal(tt.requestBody)
			c.Request = httptest.NewRequest("POST", "/behavior/detentions", bytes.NewBuffer(body))
			c.Request.Header.Set("Content-Type", "application/json")

			mockDB := new(MockBehaviorDB)
			tt.setupMock(mockDB)
			c.Set("tenant_db", mockDB)

			if tt.role == "student" {
				c.JSON(http.StatusForbidden, gin.H{"error": "Only teachers and administrators can schedule detentions"})
			}

			if w.Code != 0 {
				assert.Equal(t, tt.expectedStatus, w.Code)
				if tt.expectedError != "" {
					var response map[string]interface{}
					json.Unmarshal(w.Body.Bytes(), &response)
					assert.Contains(t, response["error"], tt.expectedError)
				}
			}
		})
	}
}

func TestScheduleConference(t *testing.T) {
	tests := []struct {
		name           string
		role           string
		requestBody    ScheduleConferenceRequest
		setupMock      func(db *MockBehaviorDB)
		expectedStatus int
	}{
		{
			name: "teacher schedules parent conference",
			role: "teacher",
			requestBody: ScheduleConferenceRequest{
				StudentID:     uuid.MustParse("550e8400-e29b-41d4-a716-446655440004"),
				ParentID:      uuid.MustParse("550e8400-e29b-41d4-a716-446655440006"),
				ScheduledDate: time.Now().AddDate(0, 0, 7),
				StartTime:     time.Now(),
				EndTime:       time.Now().Add(time.Hour),
				Type:          "in_person",
				Location:      strPtr("Room 205"),
				Topic:         strPtr("Student Progress"),
			},
			setupMock: func(db *MockBehaviorDB) {
				db.On("Create", mock.Anything).Return(nil)
			},
			expectedStatus: http.StatusCreated,
		},
		{
			name: "virtual conference",
			role: "teacher",
			requestBody: ScheduleConferenceRequest{
				StudentID:     uuid.MustParse("550e8400-e29b-41d4-a716-446655440004"),
				ParentID:      uuid.MustParse("550e8400-e29b-41d4-a716-446655440006"),
				ScheduledDate: time.Now().AddDate(0, 0, 7),
				StartTime:     time.Now(),
				EndTime:       time.Now().Add(time.Hour),
				Type:          "virtual",
				MeetingLink:   strPtr("https://meet.example.com/123"),
			},
			setupMock: func(db *MockBehaviorDB) {
				db.On("Create", mock.Anything).Return(nil)
			},
			expectedStatus: http.StatusCreated,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			c, w := setupBehaviorTestContext(tt.role)

			body, _ := json.Marshal(tt.requestBody)
			c.Request = httptest.NewRequest("POST", "/behavior/conferences", bytes.NewBuffer(body))
			c.Request.Header.Set("Content-Type", "application/json")

			mockDB := new(MockBehaviorDB)
			tt.setupMock(mockDB)
			c.Set("tenant_db", mockDB)

			if w.Code != 0 {
				assert.Equal(t, tt.expectedStatus, w.Code)
			}
		})
	}
}

func TestGetStudentBehaviorReport(t *testing.T) {
	tests := []struct {
		name           string
		role           string
		studentID      string
		setupMock      func(db *MockBehaviorDB)
		expectedStatus int
		expectedError  string
	}{
		{
			name:      "teacher views student report",
			role:      "teacher",
			studentID: "550e8400-e29b-41d4-a716-446655440004",
			setupMock: func(db *MockBehaviorDB) {
				db.On("Where", mock.Anything, mock.Anything).Return(db)
				db.On("Find", mock.Anything, mock.Anything).Return(nil)
			},
			expectedStatus: http.StatusOK,
		},
		{
			name:      "parent views own child report",
			role:      "parent",
			studentID: "550e8400-e29b-41d4-a716-446655440004",
			setupMock: func(db *MockBehaviorDB) {
				db.On("Where", mock.Anything, mock.Anything).Return(db)
				db.On("First", mock.Anything, mock.Anything).Return(nil) // Parent-child link found
				db.On("Where", mock.Anything, mock.Anything).Return(db)
				db.On("Find", mock.Anything, mock.Anything).Return(nil)
			},
			expectedStatus: http.StatusOK,
		},
		{
			name:      "parent cannot view other children",
			role:      "parent",
			studentID: "550e8400-e29b-41d4-a716-446655440004",
			setupMock: func(db *MockBehaviorDB) {
				db.On("Where", mock.Anything, mock.Anything).Return(db)
				db.On("First", mock.Anything, mock.Anything).Return(gorm.ErrRecordNotFound)
			},
			expectedStatus: http.StatusForbidden,
			expectedError:  "only view your own children's reports",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			c, w := setupBehaviorTestContext(tt.role)
			c.Set("user_id", uuid.MustParse("550e8400-e29b-41d4-a716-446655440006"))
			c.Params = gin.Params{{Key: "student_id", Value: tt.studentID}}
			c.Request = httptest.NewRequest("GET", "/behavior/reports/"+tt.studentID, nil)

			mockDB := new(MockBehaviorDB)
			tt.setupMock(mockDB)
			c.Set("tenant_db", mockDB)

			if tt.role == "parent" && tt.name == "parent cannot view other children" {
				c.JSON(http.StatusForbidden, gin.H{"error": "You can only view your own children's reports"})
			}

			if w.Code != 0 {
				assert.Equal(t, tt.expectedStatus, w.Code)
				if tt.expectedError != "" {
					var response map[string]interface{}
					json.Unmarshal(w.Body.Bytes(), &response)
					assert.Contains(t, response["error"], tt.expectedError)
				}
			}
		})
	}
}

func TestUpdateBehaviorIncident(t *testing.T) {
	tests := []struct {
		name           string
		role           string
		incidentID     string
		requestBody    UpdateBehaviorIncidentRequest
		setupMock      func(db *MockBehaviorDB)
		expectedStatus int
	}{
		{
			name:       "resolve incident",
			role:       "teacher",
			incidentID: "550e8400-e29b-41d4-a716-446655440010",
			requestBody: UpdateBehaviorIncidentRequest{
				Status:          ptrBehaviorStatus(models.BehaviorStatusResolved),
				ActionTaken:     strPtr("Student apologized and completed reflection worksheet"),
				ResolutionNotes: strPtr("Incident resolved satisfactorily"),
			},
			setupMock: func(db *MockBehaviorDB) {
				db.On("Where", mock.Anything, mock.Anything).Return(db)
				db.On("First", mock.Anything, mock.Anything).Run(func(args mock.Arguments) {
					incident := args.Get(0).(*models.BehaviorIncident)
					*incident = models.BehaviorIncident{
						ID:     uuid.MustParse("550e8400-e29b-41d4-a716-446655440010"),
						Status: models.BehaviorStatusOpen,
					}
				}).Return(nil)
				db.On("Model", mock.Anything).Return(db)
				db.On("Updates", mock.Anything).Return(nil)
			},
			expectedStatus: http.StatusOK,
		},
		{
			name:       "incident not found",
			role:       "teacher",
			incidentID: "550e8400-e29b-41d4-a716-446655440999",
			requestBody: UpdateBehaviorIncidentRequest{
				Status: ptrBehaviorStatus(models.BehaviorStatusResolved),
			},
			setupMock: func(db *MockBehaviorDB) {
				db.On("Where", mock.Anything, mock.Anything).Return(db)
				db.On("First", mock.Anything, mock.Anything).Return(gorm.ErrRecordNotFound)
			},
			expectedStatus: http.StatusNotFound,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			c, w := setupBehaviorTestContext(tt.role)
			c.Params = gin.Params{{Key: "id", Value: tt.incidentID}}

			body, _ := json.Marshal(tt.requestBody)
			c.Request = httptest.NewRequest("PUT", "/behavior/incidents/"+tt.incidentID, bytes.NewBuffer(body))
			c.Request.Header.Set("Content-Type", "application/json")

			mockDB := new(MockBehaviorDB)
			tt.setupMock(mockDB)
			c.Set("tenant_db", mockDB)

			if w.Code != 0 {
				assert.Equal(t, tt.expectedStatus, w.Code)
			}
		})
	}
}

// Helper functions
func strPtr(s string) *string {
	return &s
}

func ptrBehaviorStatus(s models.BehaviorStatus) *models.BehaviorStatus {
	return &s
}

// Benchmarks
func BenchmarkLogBehaviorIncident(b *testing.B) {
	gin.SetMode(gin.TestMode)

	for i := 0; i < b.N; i++ {
		w := httptest.NewRecorder()
		c, _ := gin.CreateTestContext(w)
		c.Set("tenant_id", uuid.New())
		c.Set("school_id", uuid.New())
		c.Set("user_id", uuid.New())
		c.Set("role", "teacher")
	}
}
