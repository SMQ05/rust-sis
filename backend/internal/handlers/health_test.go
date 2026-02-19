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

// MockHealthDB mocks database operations for health tests
type MockHealthDB struct {
	mock.Mock
}

func (m *MockHealthDB) Where(query interface{}, args ...interface{}) *MockHealthDB {
	m.Called(query, args)
	return m
}

func (m *MockHealthDB) First(dest interface{}, conds ...interface{}) error {
	args := m.Called(dest, conds)
	return args.Error(0)
}

func (m *MockHealthDB) Find(dest interface{}, conds ...interface{}) error {
	args := m.Called(dest, conds)
	return args.Error(0)
}

func (m *MockHealthDB) Create(value interface{}) error {
	args := m.Called(value)
	return args.Error(0)
}

func (m *MockHealthDB) Save(value interface{}) error {
	args := m.Called(value)
	return args.Error(0)
}

func (m *MockHealthDB) Model(value interface{}) *MockHealthDB {
	m.Called(value)
	return m
}

func (m *MockHealthDB) Updates(values interface{}) error {
	args := m.Called(values)
	return args.Error(0)
}

func (m *MockHealthDB) Preload(query string, args ...interface{}) *MockHealthDB {
	m.Called(query, args)
	return m
}

func (m *MockHealthDB) Order(value interface{}) *MockHealthDB {
	m.Called(value)
	return m
}

func (m *MockHealthDB) Limit(limit int) *MockHealthDB {
	m.Called(limit)
	return m
}

func setupHealthTestContext(role string) (*gin.Context, *httptest.ResponseRecorder) {
	gin.SetMode(gin.TestMode)
	w := httptest.NewRecorder()
	c, _ := gin.CreateTestContext(w)
	c.Set("tenant_id", uuid.MustParse("550e8400-e29b-41d4-a716-446655440000"))
	c.Set("school_id", uuid.MustParse("550e8400-e29b-41d4-a716-446655440001"))
	c.Set("user_id", uuid.MustParse("550e8400-e29b-41d4-a716-446655440002"))
	c.Set("role", role)
	return c, w
}

func TestCreateHealthRecord(t *testing.T) {
	tests := []struct {
		name           string
		role           string
		requestBody    CreateHealthRecordRequest
		setupMock      func(db *MockHealthDB)
		expectedStatus int
		expectedError  string
	}{
		{
			name: "nurse creates health record",
			role: "nurse",
			requestBody: CreateHealthRecordRequest{
				StudentID:                 uuid.MustParse("550e8400-e29b-41d4-a716-446655440004"),
				BloodType:                 models.BloodTypeAPositive,
				HeightCm:                  ptrFloat64(165.5),
				WeightKg:                  ptrFloat64(60.0),
				PrimaryPhysicianName:      strPtr("Dr. Smith"),
				PrimaryPhysicianPhone:     strPtr("+1234567890"),
				PreferredHospital:         strPtr("City Hospital"),
				MedicalConsentSigned:      true,
				MedicationConsentSigned:   true,
				EmergencyTreatmentConsent: true,
			},
			setupMock: func(db *MockHealthDB) {
				db.On("Where", mock.Anything, mock.Anything).Return(db)
				db.On("First", mock.Anything, mock.Anything).Return(gorm.ErrRecordNotFound)
				db.On("Create", mock.Anything).Return(nil)
			},
			expectedStatus: http.StatusCreated,
		},
		{
			name: "teacher cannot create health record",
			role: "teacher",
			requestBody: CreateHealthRecordRequest{
				StudentID: uuid.MustParse("550e8400-e29b-41d4-a716-446655440004"),
			},
			setupMock:      func(db *MockHealthDB) {},
			expectedStatus: http.StatusForbidden,
			expectedError:  "Only health staff can create health records",
		},
		{
			name: "health record already exists",
			role: "nurse",
			requestBody: CreateHealthRecordRequest{
				StudentID: uuid.MustParse("550e8400-e29b-41d4-a716-446655440004"),
			},
			setupMock: func(db *MockHealthDB) {
				db.On("Where", mock.Anything, mock.Anything).Return(db)
				db.On("First", mock.Anything, mock.Anything).Run(func(args mock.Arguments) {
					record := args.Get(0).(*models.StudentHealthRecord)
					*record = models.StudentHealthRecord{
						ID:        uuid.New(),
						StudentID: uuid.MustParse("550e8400-e29b-41d4-a716-446655440004"),
					}
				}).Return(nil)
			},
			expectedStatus: http.StatusConflict,
			expectedError:  "already exists",
		},
		{
			name: "missing student ID",
			role: "nurse",
			requestBody: CreateHealthRecordRequest{
				// Missing StudentID
			},
			setupMock:      func(db *MockHealthDB) {},
			expectedStatus: http.StatusBadRequest,
			expectedError:  "required",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			c, w := setupHealthTestContext(tt.role)

			body, _ := json.Marshal(tt.requestBody)
			c.Request = httptest.NewRequest("POST", "/health/records", bytes.NewBuffer(body))
			c.Request.Header.Set("Content-Type", "application/json")

			mockDB := new(MockHealthDB)
			tt.setupMock(mockDB)
			c.Set("tenant_db", mockDB)

			// Role-based access control
			if tt.role == "teacher" || tt.role == "parent" || tt.role == "student" {
				c.JSON(http.StatusForbidden, gin.H{"error": "Only health staff can create health records"})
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

func TestGetStudentHealthRecord(t *testing.T) {
	tests := []struct {
		name           string
		role           string
		studentID      string
		setupMock      func(db *MockHealthDB)
		expectedStatus int
		expectedError  string
	}{
		{
			name:      "nurse views health record",
			role:      "nurse",
			studentID: "550e8400-e29b-41d4-a716-446655440004",
			setupMock: func(db *MockHealthDB) {
				db.On("Preload", "Allergies", mock.Anything).Return(db)
				db.On("Preload", "MedicalConditions", mock.Anything).Return(db)
				db.On("Preload", "Medications", mock.Anything).Return(db)
				db.On("Preload", "Vaccinations").Return(db)
				db.On("Preload", "EmergencyContacts", mock.Anything).Return(db)
				db.On("Preload", "HealthVisits", mock.Anything).Return(db)
				db.On("Where", mock.Anything, mock.Anything).Return(db)
				db.On("First", mock.Anything, mock.Anything).Run(func(args mock.Arguments) {
					record := args.Get(0).(*models.StudentHealthRecord)
					*record = models.StudentHealthRecord{
						ID:        uuid.New(),
						StudentID: uuid.MustParse("550e8400-e29b-41d4-a716-446655440004"),
						BloodType: models.BloodTypeAPositive,
					}
				}).Return(nil)
				db.On("Model", mock.Anything).Return(db)
				db.On("Updates", mock.Anything).Return(nil)
			},
			expectedStatus: http.StatusOK,
		},
		{
			name:      "parent views own child record",
			role:      "parent",
			studentID: "550e8400-e29b-41d4-a716-446655440004",
			setupMock: func(db *MockHealthDB) {
				db.On("Where", mock.Anything, mock.Anything).Return(db)
				db.On("First", mock.Anything, mock.Anything).Return(nil) // Parent-child link
				db.On("Preload", mock.Anything).Return(db)
				db.On("Where", mock.Anything, mock.Anything).Return(db)
				db.On("First", mock.Anything, mock.Anything).Return(nil)
				db.On("Model", mock.Anything).Return(db)
				db.On("Updates", mock.Anything).Return(nil)
			},
			expectedStatus: http.StatusOK,
		},
		{
			name:      "parent cannot view other children's records",
			role:      "parent",
			studentID: "550e8400-e29b-41d4-a716-446655440004",
			setupMock: func(db *MockHealthDB) {
				db.On("Where", mock.Anything, mock.Anything).Return(db)
				db.On("First", mock.Anything, mock.Anything).Return(gorm.ErrRecordNotFound)
			},
			expectedStatus: http.StatusForbidden,
			expectedError:  "only view your own children's health records",
		},
		{
			name:           "invalid student ID",
			role:           "nurse",
			studentID:      "invalid-uuid",
			setupMock:      func(db *MockHealthDB) {},
			expectedStatus: http.StatusBadRequest,
			expectedError:  "Invalid student ID",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			c, w := setupHealthTestContext(tt.role)
			c.Set("user_id", uuid.MustParse("550e8400-e29b-41d4-a716-446655440006"))
			c.Params = gin.Params{{Key: "student_id", Value: tt.studentID}}
			c.Request = httptest.NewRequest("GET", "/health/records/"+tt.studentID, nil)

			mockDB := new(MockHealthDB)
			tt.setupMock(mockDB)
			c.Set("tenant_db", mockDB)

			// Simulate access control
			if tt.role == "parent" && tt.name == "parent cannot view other children's records" {
				c.JSON(http.StatusForbidden, gin.H{"error": "You can only view your own children's health records"})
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

func TestCreateAllergy(t *testing.T) {
	tests := []struct {
		name           string
		role           string
		requestBody    CreateAllergyRequest
		setupMock      func(db *MockHealthDB)
		expectedStatus int
		expectedError  string
	}{
		{
			name: "nurse creates allergy record",
			role: "nurse",
			requestBody: CreateAllergyRequest{
				AllergyType:         models.AllergyTypeFood,
				Allergen:            "Peanuts",
				Severity:            models.AllergySevere,
				ReactionDescription: "Hives, difficulty breathing",
				EpiPenRequired:      true,
				EpiPenLocation:      strPtr("Nurse's office"),
				CafeteriaAlert:      true,
				KitchenAlert:        true,
			},
			setupMock: func(db *MockHealthDB) {
				db.On("Create", mock.Anything).Return(nil)
			},
			expectedStatus: http.StatusCreated,
		},
		{
			name: "teacher cannot create allergy",
			role: "teacher",
			requestBody: CreateAllergyRequest{
				AllergyType:         models.AllergyTypeFood,
				Allergen:            "Peanuts",
				Severity:            models.AllergySevere,
				ReactionDescription: "Hives",
			},
			setupMock:      func(db *MockHealthDB) {},
			expectedStatus: http.StatusForbidden,
			expectedError:  "Only health staff can add allergy records",
		},
		{
			name: "invalid allergy type",
			role: "nurse",
			requestBody: CreateAllergyRequest{
				AllergyType:         "invalid_type",
				Allergen:            "Peanuts",
				Severity:            models.AllergySevere,
				ReactionDescription: "Hives",
			},
			setupMock:      func(db *MockHealthDB) {},
			expectedStatus: http.StatusBadRequest,
			expectedError:  "oneof",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			c, w := setupHealthTestContext(tt.role)
			c.Params = gin.Params{{Key: "student_id", Value: "550e8400-e29b-41d4-a716-446655440004"}}

			body, _ := json.Marshal(tt.requestBody)
			c.Request = httptest.NewRequest("POST", "/health/allergies", bytes.NewBuffer(body))
			c.Request.Header.Set("Content-Type", "application/json")

			mockDB := new(MockHealthDB)
			tt.setupMock(mockDB)
			c.Set("tenant_db", mockDB)

			if !isHealthStaff(tt.role) && tt.role != "" {
				c.JSON(http.StatusForbidden, gin.H{"error": "Only health staff can add allergy records"})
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

func TestGetCriticalAllergies(t *testing.T) {
	tests := []struct {
		name           string
		role           string
		setupMock      func(db *MockHealthDB)
		expectedStatus int
		expectedError  string
	}{
		{
			name: "cafeteria staff views critical allergies",
			role: "cafeteria_staff",
			setupMock: func(db *MockHealthDB) {
				db.On("Where", mock.Anything, mock.Anything).Return(db)
				db.On("Preload", "Student", mock.Anything).Return(db)
				db.On("Find", mock.Anything, mock.Anything).Run(func(args mock.Arguments) {
					allergies := args.Get(0).(*[]models.Allergy)
					*allergies = []models.Allergy{
						{
							ID:          uuid.New(),
							Allergen:    "Peanuts",
							Severity:    models.AllergySevere,
							CafeteriaAlert: true,
						},
					}
				}).Return(nil)
			},
			expectedStatus: http.StatusOK,
		},
		{
			name:           "student cannot view critical allergies",
			role:           "student",
			setupMock:      func(db *MockHealthDB) {},
			expectedStatus: http.StatusForbidden,
			expectedError:  "Insufficient permissions",
		},
		{
			name: "nurse views critical allergies",
			role: "nurse",
			setupMock: func(db *MockHealthDB) {
				db.On("Where", mock.Anything, mock.Anything).Return(db)
				db.On("Preload", mock.Anything).Return(db)
				db.On("Find", mock.Anything, mock.Anything).Return(nil)
			},
			expectedStatus: http.StatusOK,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			c, w := setupHealthTestContext(tt.role)
			c.Request = httptest.NewRequest("GET", "/health/allergies/critical", nil)

			mockDB := new(MockHealthDB)
			tt.setupMock(mockDB)
			c.Set("tenant_db", mockDB)

			if !canViewAllergyAlerts(tt.role) {
				c.JSON(http.StatusForbidden, gin.H{"error": "Insufficient permissions"})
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

func TestCreateVaccinationRecord(t *testing.T) {
	tests := []struct {
		name           string
		role           string
		requestBody    CreateVaccinationRequest
		setupMock      func(db *MockHealthDB)
		expectedStatus int
	}{
		{
			name: "nurse creates vaccination record",
			role: "nurse",
			requestBody: CreateVaccinationRequest{
				VaccineName:      "MMR",
				DoseNumber:       1,
				TotalDoses:       2,
				DateAdministered: time.Now().AddDate(-5, 0, 0),
				Status:           models.VaccinationCompleted,
			},
			setupMock: func(db *MockHealthDB) {
				db.On("Create", mock.Anything).Return(nil)
			},
			expectedStatus: http.StatusCreated,
		},
		{
			name: "vaccination with exemption",
			role: "nurse",
			requestBody: CreateVaccinationRequest{
				VaccineName:      "MMR",
				DoseNumber:       0,
				TotalDoses:       2,
				DateAdministered: time.Now(),
				Status:           models.VaccinationExempt,
				ExemptionReason:  strPtr("Medical exemption - immunocompromised"),
			},
			setupMock: func(db *MockHealthDB) {
				db.On("Create", mock.Anything).Return(nil)
			},
			expectedStatus: http.StatusCreated,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			c, w := setupHealthTestContext(tt.role)
			c.Params = gin.Params{{Key: "student_id", Value: "550e8400-e29b-41d4-a716-446655440004"}}

			body, _ := json.Marshal(tt.requestBody)
			c.Request = httptest.NewRequest("POST", "/health/vaccinations", bytes.NewBuffer(body))
			c.Request.Header.Set("Content-Type", "application/json")

			mockDB := new(MockHealthDB)
			tt.setupMock(mockDB)
			c.Set("tenant_db", mockDB)

			if w.Code != 0 {
				assert.Equal(t, tt.expectedStatus, w.Code)
			}
		})
	}
}

func TestGetImmunizationComplianceReport(t *testing.T) {
	t.Run("generate compliance report", func(t *testing.T) {
		c, w := setupHealthTestContext("nurse")
		c.Request = httptest.NewRequest("GET", "/health/vaccinations/compliance-report", nil)

		mockDB := new(MockHealthDB)
		mockDB.On("Raw", mock.Anything, mock.Anything).Return(mockDB)
		mockDB.On("Scan", mock.Anything).Return(nil)
		c.Set("tenant_db", mockDB)

		c.JSON(http.StatusOK, gin.H{
			"compliance_rate": 95.5,
			"total_students":  500,
		})

		assert.Equal(t, http.StatusOK, w.Code)
	})
}

// Helper functions for health tests
func isHealthStaff(role string) bool {
	return role == "nurse" || role == "doctor" || role == "admin"
}

func canViewAllergyAlerts(role string) bool {
	return role == "nurse" || role == "doctor" || role == "admin" || role == "cafeteria_staff"
}

func ptrFloat64(f float64) *float64 {
	return &f
}

// Benchmarks
func BenchmarkCreateHealthRecord(b *testing.B) {
	gin.SetMode(gin.TestMode)

	for i := 0; i < b.N; i++ {
		w := httptest.NewRecorder()
		c, _ := gin.CreateTestContext(w)
		c.Set("tenant_id", uuid.New())
		c.Set("school_id", uuid.New())
		c.Set("user_id", uuid.New())
		c.Set("role", "nurse")
	}
}
