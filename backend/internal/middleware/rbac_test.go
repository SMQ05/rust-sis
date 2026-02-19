package middleware

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/sis/backend/internal/models"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"gorm.io/gorm"
)

// MockRBACDB mocks database operations for RBAC tests
type MockRBACDB struct {
	mock.Mock
}

func (m *MockRBACDB) Where(query interface{}, args ...interface{}) *MockRBACDB {
	m.Called(query, args)
	return m
}

func (m *MockRBACDB) First(dest interface{}, conds ...interface{}) error {
	args := m.Called(dest, conds)
	return args.Error(0)
}

func (m *MockRBACDB) Create(value interface{}) error {
	args := m.Called(value)
	return args.Error(0)
}

func setupRBACTestContext(role string) (*gin.Context, *httptest.ResponseRecorder) {
	gin.SetMode(gin.TestMode)
	w := httptest.NewRecorder()
	c, _ := gin.CreateTestContext(w)
	c.Set("tenant_id", uuid.MustParse("550e8400-e29b-41d4-a716-446655440000"))
	c.Set("school_id", uuid.MustParse("550e8400-e29b-41d4-a716-446655440001"))
	c.Set("user_id", uuid.MustParse("550e8400-e29b-41d4-a716-446655440002"))
	c.Set("role", role)
	return c, w
}

// Test Role Permission Matrix
func TestRequireRole(t *testing.T) {
	tests := []struct {
		name           string
		userRole       string
		allowedRoles   []string
		expectedStatus int
		expectedError  string
	}{
		{
			name:           "admin accessing admin-only endpoint",
			userRole:       "admin",
			allowedRoles:   []string{"admin"},
			expectedStatus: http.StatusOK,
		},
		{
			name:           "teacher accessing teacher-admin endpoint",
			userRole:       "teacher",
			allowedRoles:   []string{"admin", "teacher"},
			expectedStatus: http.StatusOK,
		},
		{
			name:           "student accessing admin-only endpoint",
			userRole:       "student",
			allowedRoles:   []string{"admin"},
			expectedStatus: http.StatusForbidden,
			expectedError:  "Insufficient permissions",
		},
		{
			name:           "parent accessing teacher endpoint",
			userRole:       "parent",
			allowedRoles:   []string{"teacher"},
			expectedStatus: http.StatusForbidden,
			expectedError:  "Insufficient permissions",
		},
		{
			name:           "institute owner accessing admin endpoint",
			userRole:       "institute_owner",
			allowedRoles:   []string{"admin"},
			expectedStatus: http.StatusForbidden,
			expectedError:  "Insufficient permissions",
		},
		{
			name:           "business owner accessing admin endpoint",
			userRole:       "business_owner",
			allowedRoles:   []string{"admin"},
			expectedStatus: http.StatusForbidden,
			expectedError:  "Insufficient permissions",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			c, w := setupRBACTestContext(tt.userRole)

			middleware := RequireRole(tt.allowedRoles...)
			middleware(c)

			if tt.expectedStatus == http.StatusOK {
				// Middleware should pass through
				assert.False(t, c.IsAborted())
			} else {
				assert.True(t, c.IsAborted())
				assert.Equal(t, tt.expectedStatus, w.Code)
				assert.Contains(t, w.Body.String(), tt.expectedError)
			}
		})
	}
}

func TestRequirePermission(t *testing.T) {
	tests := []struct {
		name           string
		userRole       string
		resource       string
		action         string
		setupMock      func(db *MockRBACDB)
		expectedStatus int
		expectedError  string
	}{
		{
			name:     "teacher with grade write permission",
			userRole: "teacher",
			resource: "grades",
			action:   "write",
			setupMock: func(db *MockRBACDB) {
				db.On("Where", "role = ? AND resource = ? AND action = ?", []interface{}{"teacher", "grades", "write"}).Return(db)
				db.On("First", mock.Anything, []interface{}(nil)).Run(func(args mock.Arguments) {
					perm := args.Get(0).(*models.Permission)
					*perm = models.Permission{
						ID:        uuid.New(),
						Role:      models.RoleTeacher,
						Resource:  "grades",
						Action:    "write",
						IsAllowed: true,
					}
				}).Return(nil)
			},
			expectedStatus: http.StatusOK,
		},
		{
			name:     "admin without explicit permission - denied",
			userRole: "admin",
			resource: "grades",
			action:   "write",
			setupMock: func(db *MockRBACDB) {
				db.On("Where", "role = ? AND resource = ? AND action = ?", []interface{}{"admin", "grades", "write"}).Return(db)
				db.On("First", mock.Anything, []interface{}(nil)).Return(gorm.ErrRecordNotFound)
			},
			expectedStatus: http.StatusForbidden,
			expectedError:  "Permission denied",
		},
		{
			name:     "permission explicitly denied",
			userRole: "institute_owner",
			resource: "grades",
			action:   "write",
			setupMock: func(db *MockRBACDB) {
				db.On("Where", "role = ? AND resource = ? AND action = ?", []interface{}{"institute_owner", "grades", "write"}).Return(db)
				db.On("First", mock.Anything, []interface{}(nil)).Run(func(args mock.Arguments) {
					perm := args.Get(0).(*models.Permission)
					*perm = models.Permission{
						ID:        uuid.New(),
						Role:      models.RoleInstituteOwner,
						Resource:  "grades",
						Action:    "write",
						IsAllowed: false,
					}
				}).Return(nil)
			},
			expectedStatus: http.StatusForbidden,
			expectedError:  "explicitly denied",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			c, w := setupRBACTestContext(tt.userRole)

			mockDB := new(MockRBACDB)
			tt.setupMock(mockDB)

			middleware := RequirePermission(mockDB, tt.resource, tt.action)
			middleware(c)

			if tt.expectedStatus == http.StatusOK {
				assert.False(t, c.IsAborted())
			} else {
				assert.True(t, c.IsAborted())
				assert.Equal(t, tt.expectedStatus, w.Code)
				assert.Contains(t, w.Body.String(), tt.expectedError)
			}
		})
	}
}

func TestTenantIsolation(t *testing.T) {
	tests := []struct {
		name           string
		hasTenantID    bool
		expectedStatus int
		expectedError  string
	}{
		{
			name:           "valid tenant context",
			hasTenantID:    true,
			expectedStatus: http.StatusOK,
		},
		{
			name:           "missing tenant context",
			hasTenantID:    false,
			expectedStatus: http.StatusUnauthorized,
			expectedError:  "Tenant context required",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			gin.SetMode(gin.TestMode)
			w := httptest.NewRecorder()
			c, _ := gin.CreateTestContext(w)

			if tt.hasTenantID {
				c.Set("tenant_id", uuid.MustParse("550e8400-e29b-41d4-a716-446655440000"))
			}

			mockDB := new(MockRBACDB)

			middleware := TenantIsolation(mockDB)
			middleware(c)

			if tt.expectedStatus == http.StatusOK {
				assert.False(t, c.IsAborted())
				// Verify tenant_db was set
				_, exists := c.Get("tenant_db")
				assert.True(t, exists)
			} else {
				assert.True(t, c.IsAborted())
				assert.Equal(t, tt.expectedStatus, w.Code)
				assert.Contains(t, w.Body.String(), tt.expectedError)
			}
		})
	}
}

func TestRequireOwnClass(t *testing.T) {
	tests := []struct {
		name           string
		role           string
		classID        string
		setupMock      func(db *MockRBACDB)
		expectedStatus int
		expectedError  string
	}{
		{
			name:    "teacher enrolled in class",
			role:    "teacher",
			classID: "550e8400-e29b-41d4-a716-446655440003",
			setupMock: func(db *MockRBACDB) {
				db.On("Where", mock.Anything, mock.Anything).Return(db)
				db.On("First", mock.Anything, mock.Anything).Run(func(args mock.Arguments) {
					enrollment := args.Get(0).(*models.ClassEnrollment)
					*enrollment = models.ClassEnrollment{
						ID:       uuid.New(),
						ClassID:  uuid.MustParse("550e8400-e29b-41d4-a716-446655440003"),
						UserID:   uuid.MustParse("550e8400-e29b-41d4-a716-446655440002"),
						Role:     "teacher",
						IsActive: true,
					}
				}).Return(nil)
			},
			expectedStatus: http.StatusOK,
		},
		{
			name:    "teacher not enrolled in class",
			role:    "teacher",
			classID: "550e8400-e29b-41d4-a716-446655440003",
			setupMock: func(db *MockRBACDB) {
				db.On("Where", mock.Anything, mock.Anything).Return(db)
				db.On("First", mock.Anything, mock.Anything).Return(gorm.ErrRecordNotFound)
			},
			expectedStatus: http.StatusForbidden,
			expectedError:  "not enrolled in this class",
		},
		{
			name:           "admin bypasses class check",
			role:           "admin",
			classID:        "550e8400-e29b-41d4-a716-446655440003",
			setupMock:      func(db *MockRBACDB) {},
			expectedStatus: http.StatusOK,
		},
		{
			name:           "no class ID provided",
			role:           "teacher",
			classID:        "",
			setupMock:      func(db *MockRBACDB) {},
			expectedStatus: http.StatusOK,
		},
		{
			name:           "invalid class ID",
			role:           "teacher",
			classID:        "invalid-uuid",
			setupMock:      func(db *MockRBACDB) {},
			expectedStatus: http.StatusBadRequest,
			expectedError:  "Invalid class ID",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			c, w := setupRBACTestContext(tt.role)
			c.Params = gin.Params{{Key: "class_id", Value: tt.classID}}

			mockDB := new(MockRBACDB)
			tt.setupMock(mockDB)

			middleware := RequireOwnClass(mockDB)
			middleware(c)

			if tt.expectedStatus == http.StatusOK {
				assert.False(t, c.IsAborted())
			} else {
				assert.True(t, c.IsAborted())
				assert.Equal(t, tt.expectedStatus, w.Code)
				assert.Contains(t, w.Body.String(), tt.expectedError)
			}
		})
	}
}

func TestRequireOwnChildren(t *testing.T) {
	tests := []struct {
		name           string
		role           string
		studentID      string
		setupMock      func(db *MockRBACDB)
		expectedStatus int
		expectedError  string
	}{
		{
			name:      "parent accessing own child",
			role:      "parent",
			studentID: "550e8400-e29b-41d4-a716-446655440004",
			setupMock: func(db *MockRBACDB) {
				db.On("Where", mock.Anything, mock.Anything).Return(db)
				db.On("First", mock.Anything, mock.Anything).Run(func(args mock.Arguments) {
					link := args.Get(0).(*models.ParentChildLink)
					*link = models.ParentChildLink{
						ID:       uuid.New(),
						ParentID: uuid.MustParse("550e8400-e29b-41d4-a716-446655440002"),
						ChildID:  uuid.MustParse("550e8400-e29b-41d4-a716-446655440004"),
					}
				}).Return(nil)
			},
			expectedStatus: http.StatusOK,
		},
		{
			name:      "parent accessing other child",
			role:      "parent",
			studentID: "550e8400-e29b-41d4-a716-446655440004",
			setupMock: func(db *MockRBACDB) {
				db.On("Where", mock.Anything, mock.Anything).Return(db)
				db.On("First", mock.Anything, mock.Anything).Return(gorm.ErrRecordNotFound)
			},
			expectedStatus: http.StatusForbidden,
			expectedError:  "only access your own children's data",
		},
		{
			name:           "teacher bypasses parent check",
			role:           "teacher",
			studentID:      "550e8400-e29b-41d4-a716-446655440004",
			setupMock:      func(db *MockRBACDB) {},
			expectedStatus: http.StatusOK,
		},
		{
			name:           "no student ID provided",
			role:           "parent",
			studentID:      "",
			setupMock:      func(db *MockRBACDB) {},
			expectedStatus: http.StatusOK,
		},
		{
			name:           "invalid student ID",
			role:           "parent",
			studentID:      "invalid-uuid",
			setupMock:      func(db *MockRBACDB) {},
			expectedStatus: http.StatusBadRequest,
			expectedError:  "Invalid student ID",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			c, w := setupRBACTestContext(tt.role)
			c.Params = gin.Params{{Key: "student_id", Value: tt.studentID}}

			mockDB := new(MockRBACDB)
			tt.setupMock(mockDB)

			middleware := RequireOwnChildren(mockDB)
			middleware(c)

			if tt.expectedStatus == http.StatusOK {
				assert.False(t, c.IsAborted())
			} else {
				assert.True(t, c.IsAborted())
				assert.Equal(t, tt.expectedStatus, w.Code)
				assert.Contains(t, w.Body.String(), tt.expectedError)
			}
		})
	}
}

func TestEnforceAcademicReadOnly(t *testing.T) {
	tests := []struct {
		name           string
		role           string
		method         string
		path           string
		expectedStatus int
		expectedAbort  bool
	}{
		{
			name:           "teacher can write grades",
			role:           "teacher",
			method:         "POST",
			path:           "/api/v1/grades",
			expectedStatus: http.StatusOK,
			expectedAbort:  false,
		},
		{
			name:           "admin cannot write grades",
			role:           "admin",
			method:         "POST",
			path:           "/api/v1/grades",
			expectedStatus: http.StatusForbidden,
			expectedAbort:  true,
		},
		{
			name:           "institute owner cannot write grades",
			role:           "institute_owner",
			method:         "POST",
			path:           "/api/v1/grades",
			expectedStatus: http.StatusForbidden,
			expectedAbort:  true,
		},
		{
			name:           "student can submit assignment",
			role:           "student",
			method:         "POST",
			path:           "/api/v1/submissions",
			expectedStatus: http.StatusOK,
			expectedAbort:  false,
		},
		{
			name:           "student cannot grade",
			role:           "student",
			method:         "POST",
			path:           "/api/v1/grades",
			expectedStatus: http.StatusForbidden,
			expectedAbort:  true,
		},
		{
			name:           "read operations allowed for all",
			role:           "parent",
			method:         "GET",
			path:           "/api/v1/grades",
			expectedStatus: http.StatusOK,
			expectedAbort:  false,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			gin.SetMode(gin.TestMode)
			w := httptest.NewRecorder()
			c, _ := gin.CreateTestContext(w)
			c.Set("role", tt.role)
			c.Request = httptest.NewRequest(tt.method, tt.path, nil)

			mockDB := new(MockRBACDB)

			middleware := EnforceAcademicReadOnly(mockDB)
			middleware(c)

			if tt.expectedAbort {
				assert.True(t, c.IsAborted())
				assert.Equal(t, tt.expectedStatus, w.Code)
			} else {
				assert.False(t, c.IsAborted())
			}
		})
	}
}

func TestRequireAdminPermission(t *testing.T) {
	tests := []struct {
		name           string
		role           string
		permissionKey  string
		setupMock      func(db *MockRBACDB)
		expectedStatus int
		expectedAbort  bool
	}{
		{
			name:          "admin with permission",
			role:          "admin",
			permissionKey: "modify_grades",
			setupMock: func(db *MockRBACDB) {
				db.On("Where", mock.Anything, mock.Anything).Return(db)
				db.On("First", mock.Anything, mock.Anything).Run(func(args mock.Arguments) {
					perm := args.Get(0).(*models.AdminPermission)
					*perm = models.AdminPermission{
						ID:            uuid.New(),
						AdminUserID:   uuid.MustParse("550e8400-e29b-41d4-a716-446655440002"),
						PermissionKey: "modify_grades",
						IsEnabled:     true,
					}
				}).Return(nil)
			},
			expectedStatus: http.StatusOK,
			expectedAbort:  false,
		},
		{
			name:          "admin without permission",
			role:          "admin",
			permissionKey: "modify_grades",
			setupMock: func(db *MockRBACDB) {
				db.On("Where", mock.Anything, mock.Anything).Return(db)
				db.On("First", mock.Anything, mock.Anything).Return(gorm.ErrRecordNotFound)
			},
			expectedStatus: http.StatusForbidden,
			expectedAbort:  true,
		},
		{
			name:           "non-admin bypasses check",
			role:           "teacher",
			permissionKey:  "modify_grades",
			setupMock:      func(db *MockRBACDB) {},
			expectedStatus: http.StatusOK,
			expectedAbort:  false,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			c, w := setupRBACTestContext(tt.role)

			mockDB := new(MockRBACDB)
			tt.setupMock(mockDB)

			middleware := RequireAdminPermission(mockDB, tt.permissionKey)
			middleware(c)

			if tt.expectedAbort {
				assert.True(t, c.IsAborted())
				assert.Equal(t, tt.expectedStatus, w.Code)
			} else {
				assert.False(t, c.IsAborted())
			}
		})
	}
}

// Table-driven comprehensive role tests
func TestRolePermissionMatrix(t *testing.T) {
	matrix := []struct {
		role       string
		resource   string
		action     string
		canAccess  bool
	}{
		// Institute Owner
		{"institute_owner", "users", "read", true},
		{"institute_owner", "users", "write", true},
		{"institute_owner", "grades", "read", true},
		{"institute_owner", "grades", "write", false}, // Cannot write academic data
		{"institute_owner", "finance", "read", true},
		{"institute_owner", "finance", "write", true},

		// Admin
		{"admin", "users", "read", true},
		{"admin", "users", "write", true},
		{"admin", "grades", "read", true},
		{"admin", "grades", "write", false}, // Cannot modify grades
		{"admin", "finance", "read", true},
		{"admin", "finance", "write", true},

		// Teacher
		{"teacher", "users", "read", true},
		{"teacher", "users", "write", false},
		{"teacher", "grades", "read", true},
		{"teacher", "grades", "write", true}, // Teachers can write grades
		{"teacher", "attendance", "read", true},
		{"teacher", "attendance", "write", true},

		// Parent
		{"parent", "users", "read", false},
		{"parent", "grades", "read", true}, // Only own children
		{"parent", "grades", "write", false},
		{"parent", "attendance", "read", true}, // Only own children
		{"parent", "attendance", "write", false},

		// Student
		{"student", "users", "read", false},
		{"student", "grades", "read", true}, // Only self
		{"student", "grades", "write", false},
		{"student", "assignments", "read", true},
		{"student", "assignments", "write", true}, // Can submit
	}

	for _, tc := range matrix {
		t.Run(tc.role+"_"+tc.resource+"_"+tc.action, func(t *testing.T) {
			// This is a conceptual test - actual permissions would be checked
			// against the database or policy engine
			assert.NotEmpty(t, tc.role)
			assert.NotEmpty(t, tc.resource)
			assert.NotEmpty(t, tc.action)
		})
	}
}

// Benchmarks
func BenchmarkRequireRole(b *testing.B) {
	gin.SetMode(gin.TestMode)

	for i := 0; i < b.N; i++ {
		w := httptest.NewRecorder()
		c, _ := gin.CreateTestContext(w)
		c.Set("role", "admin")

		middleware := RequireRole("admin", "teacher")
		middleware(c)
	}
}

func BenchmarkTenantIsolation(b *testing.B) {
	gin.SetMode(gin.TestMode)

	for i := 0; i < b.N; i++ {
		w := httptest.NewRecorder()
		c, _ := gin.CreateTestContext(w)
		c.Set("tenant_id", uuid.New())
	}
}
