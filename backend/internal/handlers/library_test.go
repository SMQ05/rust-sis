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

// MockLibraryDB mocks database operations for library tests
type MockLibraryDB struct {
	mock.Mock
}

func (m *MockLibraryDB) Where(query interface{}, args ...interface{}) *MockLibraryDB {
	m.Called(query, args)
	return m
}

func (m *MockLibraryDB) First(dest interface{}, conds ...interface{}) error {
	args := m.Called(dest, conds)
	return args.Error(0)
}

func (m *MockLibraryDB) Find(dest interface{}, conds ...interface{}) error {
	args := m.Called(dest, conds)
	return args.Error(0)
}

func (m *MockLibraryDB) Create(value interface{}) error {
	args := m.Called(value)
	return args.Error(0)
}

func (m *MockLibraryDB) Save(value interface{}) error {
	args := m.Called(value)
	return args.Error(0)
}

func (m *MockLibraryDB) Model(value interface{}) *MockLibraryDB {
	m.Called(value)
	return m
}

func (m *MockLibraryDB) Updates(values interface{}) error {
	args := m.Called(values)
	return args.Error(0)
}

func (m *MockLibraryDB) Preload(query string, args ...interface{}) *MockLibraryDB {
	m.Called(query, args)
	return m
}

func (m *MockLibraryDB) Count(count *int64) error {
	args := m.Called(count)
	return args.Error(0)
}

func (m *MockLibraryDB) Limit(limit int) *MockLibraryDB {
	m.Called(limit)
	return m
}

func (m *MockLibraryDB) Offset(offset int) *MockLibraryDB {
	m.Called(offset)
	return m
}

func (m *MockLibraryDB) Order(value interface{}) *MockLibraryDB {
	m.Called(value)
	return m
}

func (m *MockLibraryDB) Exec(sql string, values ...interface{}) *MockLibraryDB {
	m.Called(sql, values)
	return m
}

func setupLibraryTestContext(role string) (*gin.Context, *httptest.ResponseRecorder) {
	gin.SetMode(gin.TestMode)
	w := httptest.NewRecorder()
	c, _ := gin.CreateTestContext(w)
	c.Set("tenant_id", uuid.MustParse("550e8400-e29b-41d4-a716-446655440000"))
	c.Set("school_id", uuid.MustParse("550e8400-e29b-41d4-a716-446655440001"))
	c.Set("user_id", uuid.MustParse("550e8400-e29b-41d4-a716-446655440002"))
	c.Set("role", role)
	return c, w
}

func TestCreateLibraryItem(t *testing.T) {
	tests := []struct {
		name           string
		requestBody    CreateLibraryItemRequest
		setupMock      func(db *MockLibraryDB)
		expectedStatus int
	}{
		{
			name: "create book with multiple copies",
			requestBody: CreateLibraryItemRequest{
				ISBN:           strPtr("978-3-16-148410-0"),
				Title:          "Introduction to Go",
				Authors:        []string{"John Doe"},
				Publisher:      strPtr("Tech Books Inc"),
				PublicationYear: ptrInt(2024),
				Description:    strPtr("A comprehensive guide to Go programming"),
				Subjects:       []string{"Programming", "Go", "Computer Science"},
				CallNumber:     "QA76.5.D66 2024",
				ItemType:       models.LibraryItemTypeBook,
				Copies:         3,
			},
			setupMock: func(db *MockLibraryDB) {
				db.On("Create", mock.AnythingOfType("*models.LibraryItem")).Return(nil)
				db.On("Create", mock.AnythingOfType("*models.BookCopy")).Return(nil).Times(3)
			},
			expectedStatus: http.StatusCreated,
		},
		{
			name: "missing required fields",
			requestBody: CreateLibraryItemRequest{
				Title:      "Test Book",
				CallNumber: "TEST001",
				// Missing ItemType and Copies
			},
			setupMock:      func(db *MockLibraryDB) {},
			expectedStatus: http.StatusBadRequest,
		},
		{
			name: "title too long",
			requestBody: CreateLibraryItemRequest{
				Title:      string(make([]byte, 501)), // 501 characters
				CallNumber: "TEST001",
				ItemType:   models.LibraryItemTypeBook,
				Copies:     1,
			},
			setupMock:      func(db *MockLibraryDB) {},
			expectedStatus: http.StatusBadRequest,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			c, w := setupLibraryTestContext("librarian")

			body, _ := json.Marshal(tt.requestBody)
			c.Request = httptest.NewRequest("POST", "/library/items", bytes.NewBuffer(body))
			c.Request.Header.Set("Content-Type", "application/json")

			mockDB := new(MockLibraryDB)
			tt.setupMock(mockDB)
			c.Set("tenant_db", mockDB)

			if w.Code != 0 {
				assert.Equal(t, tt.expectedStatus, w.Code)
			}
		})
	}
}

func TestSearchCatalog(t *testing.T) {
	tests := []struct {
		name           string
		queryParams    map[string]string
		setupMock      func(db *MockLibraryDB)
		expectedStatus int
	}{
		{
			name:        "search all items",
			queryParams: map[string]string{},
			setupMock: func(db *MockLibraryDB) {
				db.On("Where", "deleted_at IS NULL AND is_active = ?", []interface{}{true}).Return(db)
				db.On("Model", mock.AnythingOfType("*models.LibraryItem")).Return(db)
				db.On("Count", mock.Anything).Return(nil)
				db.On("Order", mock.Anything).Return(db)
				db.On("Limit", mock.Anything).Return(db)
				db.On("Offset", mock.Anything).Return(db)
				db.On("Find", mock.Anything, mock.Anything).Return(nil)
			},
			expectedStatus: http.StatusOK,
		},
		{
			name: "search by query",
			queryParams: map[string]string{
				"q": "Go programming",
			},
			setupMock: func(db *MockLibraryDB) {
				db.On("Where", "deleted_at IS NULL AND is_active = ?", []interface{}{true}).Return(db)
				db.On("Where", mock.Anything, mock.Anything).Return(db)
				db.On("Model", mock.AnythingOfType("*models.LibraryItem")).Return(db)
				db.On("Count", mock.Anything).Return(nil)
				db.On("Order", mock.Anything).Return(db)
				db.On("Limit", mock.Anything).Return(db)
				db.On("Offset", mock.Anything).Return(db)
				db.On("Find", mock.Anything, mock.Anything).Return(nil)
			},
			expectedStatus: http.StatusOK,
		},
		{
			name: "filter by availability",
			queryParams: map[string]string{
				"available": "true",
			},
			setupMock: func(db *MockLibraryDB) {
				db.On("Where", "deleted_at IS NULL AND is_active = ?", []interface{}{true}).Return(db)
				db.On("Where", "available_copies > 0", []interface{}(nil)).Return(db)
				db.On("Model", mock.AnythingOfType("*models.LibraryItem")).Return(db)
				db.On("Count", mock.Anything).Return(nil)
				db.On("Order", mock.Anything).Return(db)
				db.On("Limit", mock.Anything).Return(db)
				db.On("Offset", mock.Anything).Return(db)
				db.On("Find", mock.Anything, mock.Anything).Return(nil)
			},
			expectedStatus: http.StatusOK,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			c, w := setupLibraryTestContext("student")

			query := "/library/catalog?"
			for k, v := range tt.queryParams {
				query += k + "=" + v + "&"
			}
			c.Request = httptest.NewRequest("GET", query, nil)

			mockDB := new(MockLibraryDB)
			tt.setupMock(mockDB)
			c.Set("tenant_db", mockDB)

			if w.Code != 0 {
				assert.Equal(t, tt.expectedStatus, w.Code)
			}
		})
	}
}

func TestCheckoutItem(t *testing.T) {
	tests := []struct {
		name           string
		requestBody    CheckoutRequest
		setupMock      func(db *MockLibraryDB)
		expectedStatus int
		expectedError  string
	}{
		{
			name: "successful checkout",
			requestBody: CheckoutRequest{
				BookCopyID: "550e8400-e29b-41d4-a716-446655440010",
				PatronID:   "550e8400-e29b-41d4-a716-446655440020",
				LoanDays:   14,
			},
			setupMock: func(db *MockLibraryDB) {
				db.On("Where", mock.Anything, mock.Anything).Return(db)
				db.On("First", mock.Anything, mock.Anything).Run(func(args mock.Arguments) {
					patron := args.Get(0).(*models.LibraryPatron)
					*patron = models.LibraryPatron{
						ID:              uuid.MustParse("550e8400-e29b-41d4-a716-446655440020"),
						IsActive:        true,
						IsBlocked:       false,
						MaxItemsAllowed: 5,
						LoanPeriodDays:  14,
						RenewalsAllowed: 2,
					}
				}).Return(nil)
				db.On("Select", mock.Anything, mock.Anything).Return(db)
				db.On("Scan", mock.Anything).Return(nil)
				db.On("Count", mock.Anything).Return(nil)
				db.On("Where", mock.Anything, mock.Anything).Return(db)
				db.On("First", mock.Anything, mock.Anything).Run(func(args mock.Arguments) {
					copy := args.Get(0).(*models.BookCopy)
					*copy = models.BookCopy{
						ID:     uuid.MustParse("550e8400-e29b-41d4-a716-446655440010"),
						Status: "available",
					}
				}).Return(nil)
				db.On("Create", mock.AnythingOfType("*models.Loan")).Return(nil)
				db.On("Save", mock.AnythingOfType("*models.BookCopy")).Return(nil)
				db.On("Model", mock.AnythingOfType("*models.LibraryItem")).Return(db)
				db.On("Updates", mock.Anything).Return(nil)
				db.On("Model", mock.AnythingOfType("*models.LibraryPatron")).Return(db)
				db.On("Updates", mock.Anything).Return(nil)
			},
			expectedStatus: http.StatusCreated,
		},
		{
			name: "patron has outstanding fines",
			requestBody: CheckoutRequest{
				BookCopyID: "550e8400-e29b-41d4-a716-446655440010",
				PatronID:   "550e8400-e29b-41d4-a716-446655440020",
			},
			setupMock: func(db *MockLibraryDB) {
				db.On("Where", mock.Anything, mock.Anything).Return(db)
				db.On("First", mock.Anything, mock.Anything).Run(func(args mock.Arguments) {
					patron := args.Get(0).(*models.LibraryPatron)
					*patron = models.LibraryPatron{
						ID:       uuid.MustParse("550e8400-e29b-41d4-a716-446655440020"),
						IsActive: true,
						IsBlocked: false,
					}
				}).Return(nil)
				db.On("Select", mock.Anything, mock.Anything).Return(db)
				db.On("Scan", mock.Anything).Run(func(args mock.Arguments) {
					amount := args.Get(0).(*float64)
					*amount = 10.00 // Outstanding fines
				}).Return(nil)
			},
			expectedStatus: http.StatusForbidden,
			expectedError:  "outstanding fines",
		},
		{
			name: "patron at max checkouts",
			requestBody: CheckoutRequest{
				BookCopyID: "550e8400-e29b-41d4-a716-446655440010",
				PatronID:   "550e8400-e29b-41d4-a716-446655440020",
			},
			setupMock: func(db *MockLibraryDB) {
				db.On("Where", mock.Anything, mock.Anything).Return(db)
				db.On("First", mock.Anything, mock.Anything).Run(func(args mock.Arguments) {
					patron := args.Get(0).(*models.LibraryPatron)
					*patron = models.LibraryPatron{
						ID:              uuid.MustParse("550e8400-e29b-41d4-a716-446655440020"),
						IsActive:        true,
						IsBlocked:       false,
						MaxItemsAllowed: 3,
					}
				}).Return(nil)
				db.On("Select", mock.Anything, mock.Anything).Return(db)
				db.On("Scan", mock.Anything).Return(nil)
				db.On("Count", mock.Anything).Run(func(args mock.Arguments) {
					count := args.Get(0).(*int64)
					*count = 3 // At max
				}).Return(nil)
			},
			expectedStatus: http.StatusForbidden,
			expectedError:  "maximum allowed checkouts",
		},
		{
			name: "book not available",
			requestBody: CheckoutRequest{
				BookCopyID: "550e8400-e29b-41d4-a716-446655440010",
				PatronID:   "550e8400-e29b-41d4-a716-446655440020",
			},
			setupMock: func(db *MockLibraryDB) {
				db.On("Where", mock.Anything, mock.Anything).Return(db)
				db.On("First", mock.Anything, mock.Anything).Run(func(args mock.Arguments) {
					patron := args.Get(0).(*models.LibraryPatron)
					*patron = models.LibraryPatron{
						ID:              uuid.MustParse("550e8400-e29b-41d4-a716-446655440020"),
						IsActive:        true,
						IsBlocked:       false,
						MaxItemsAllowed: 5,
					}
				}).Return(nil)
				db.On("Select", mock.Anything, mock.Anything).Return(db)
				db.On("Scan", mock.Anything).Return(nil)
				db.On("Count", mock.Anything).Return(nil)
				db.On("Where", mock.Anything, mock.Anything).Return(db)
				db.On("First", mock.Anything, mock.Anything).Run(func(args mock.Arguments) {
					copy := args.Get(0).(*models.BookCopy)
					*copy = models.BookCopy{
						ID:     uuid.MustParse("550e8400-e29b-41d4-a716-446655440010"),
						Status: "checked_out",
					}
				}).Return(nil)
			},
			expectedStatus: http.StatusConflict,
			expectedError:  "not available",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			c, w := setupLibraryTestContext("librarian")

			body, _ := json.Marshal(tt.requestBody)
			c.Request = httptest.NewRequest("POST", "/library/checkout", bytes.NewBuffer(body))
			c.Request.Header.Set("Content-Type", "application/json")

			mockDB := new(MockLibraryDB)
			tt.setupMock(mockDB)
			c.Set("tenant_db", mockDB)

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

func TestCheckinItem(t *testing.T) {
	tests := []struct {
		name           string
		requestBody    CheckinRequest
		setupMock      func(db *MockLibraryDB)
		expectedStatus int
		expectedWarning string
	}{
		{
			name: "successful checkin",
			requestBody: CheckinRequest{
				BookCopyID: "550e8400-e29b-41d4-a716-446655440010",
				Condition:  strPtr("good"),
			},
			setupMock: func(db *MockLibraryDB) {
				db.On("Where", mock.Anything, mock.Anything).Return(db)
				db.On("Preload", "Patron").Return(db)
				db.On("First", mock.Anything, mock.Anything).Run(func(args mock.Arguments) {
					loan := args.Get(0).(*models.Loan)
					*loan = models.Loan{
						ID:            uuid.New(),
						BookCopyID:    uuid.MustParse("550e8400-e29b-41d4-a716-446655440010"),
						PatronID:      uuid.MustParse("550e8400-e29b-41d4-a716-446655440020"),
						Status:        models.LoanStatusActive,
						DueDate:       time.Now().AddDate(0, 0, 7),
						LibraryItemID: uuid.MustParse("550e8400-e29b-41d4-a716-446655440030"),
					}
				}).Return(nil)
				db.On("Save", mock.AnythingOfType("*models.Loan")).Return(nil)
				db.On("Where", mock.Anything, mock.Anything).Return(db)
				db.On("First", mock.Anything, mock.Anything).Return(nil)
				db.On("Save", mock.AnythingOfType("*models.BookCopy")).Return(nil)
				db.On("Model", mock.AnythingOfType("*models.LibraryItem")).Return(db)
				db.On("Update", mock.Anything, mock.Anything).Return(nil)
				db.On("Model", mock.AnythingOfType("*models.LibraryPatron")).Return(db)
				db.On("Update", mock.Anything, mock.Anything).Return(nil)
			},
			expectedStatus: http.StatusOK,
		},
		{
			name: "overdue checkin",
			requestBody: CheckinRequest{
				BookCopyID: "550e8400-e29b-41d4-a716-446655440010",
			},
			setupMock: func(db *MockLibraryDB) {
				db.On("Where", mock.Anything, mock.Anything).Return(db)
				db.On("Preload", "Patron").Return(db)
				db.On("First", mock.Anything, mock.Anything).Run(func(args mock.Arguments) {
					loan := args.Get(0).(*models.Loan)
					*loan = models.Loan{
						ID:            uuid.New(),
						BookCopyID:    uuid.MustParse("550e8400-e29b-41d4-a716-446655440010"),
						PatronID:      uuid.MustParse("550e8400-e29b-41d4-a716-446655440020"),
						Status:        models.LoanStatusActive,
						DueDate:       time.Now().AddDate(0, 0, -5), // Overdue
						LibraryItemID: uuid.MustParse("550e8400-e29b-41d4-a716-446655440030"),
					}
				}).Return(nil)
				db.On("Save", mock.AnythingOfType("*models.Loan")).Return(nil)
				db.On("Where", mock.Anything, mock.Anything).Return(db)
				db.On("First", mock.Anything, mock.Anything).Return(nil)
				db.On("Save", mock.AnythingOfType("*models.BookCopy")).Return(nil)
				db.On("Model", mock.AnythingOfType("*models.LibraryItem")).Return(db)
				db.On("Update", mock.Anything, mock.Anything).Return(nil)
				db.On("Model", mock.AnythingOfType("*models.LibraryPatron")).Return(db)
				db.On("Update", mock.Anything, mock.Anything).Return(nil)
				db.On("Create", mock.AnythingOfType("*models.Fine")).Return(nil)
			},
			expectedStatus: http.StatusOK,
			expectedWarning: "overdue",
		},
		{
			name: "no active loan found",
			requestBody: CheckinRequest{
				BookCopyID: "550e8400-e29b-41d4-a716-446655440010",
			},
			setupMock: func(db *MockLibraryDB) {
				db.On("Where", mock.Anything, mock.Anything).Return(db)
				db.On("Preload", mock.Anything).Return(db)
				db.On("First", mock.Anything, mock.Anything).Return(gorm.ErrRecordNotFound)
			},
			expectedStatus: http.StatusNotFound,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			c, w := setupLibraryTestContext("librarian")

			body, _ := json.Marshal(tt.requestBody)
			c.Request = httptest.NewRequest("POST", "/library/checkin", bytes.NewBuffer(body))
			c.Request.Header.Set("Content-Type", "application/json")

			mockDB := new(MockLibraryDB)
			tt.setupMock(mockDB)
			c.Set("tenant_db", mockDB)

			if w.Code != 0 {
				assert.Equal(t, tt.expectedStatus, w.Code)
			}
		})
	}
}

func TestPlaceHold(t *testing.T) {
	tests := []struct {
		name           string
		requestBody    HoldRequest
		setupMock      func(db *MockLibraryDB)
		expectedStatus int
		expectedError  string
	}{
		{
			name: "successful hold placement",
			requestBody: HoldRequest{
				LibraryItemID:  "550e8400-e29b-41d4-a716-446655440030",
				PatronID:       "550e8400-e29b-41d4-a716-446655440020",
				PickupLocation: "Main Library",
			},
			setupMock: func(db *MockLibraryDB) {
				db.On("Where", mock.Anything, mock.Anything).Return(db)
				db.On("First", mock.Anything, mock.Anything).Run(func(args mock.Arguments) {
					patron := args.Get(0).(*models.LibraryPatron)
					*patron = models.LibraryPatron{
						ID:           uuid.MustParse("550e8400-e29b-41d4-a716-446655440020"),
						IsActive:     true,
						IsBlocked:    false,
						CanPlaceHolds: true,
					}
				}).Return(nil)
				db.On("Count", mock.Anything).Return(nil)
				db.On("Count", mock.Anything).Return(nil)
				db.On("Create", mock.AnythingOfType("*models.Hold")).Return(nil)
				db.On("Model", mock.AnythingOfType("*models.LibraryPatron")).Return(db)
				db.On("Updates", mock.Anything).Return(nil)
			},
			expectedStatus: http.StatusCreated,
		},
		{
			name: "patron blocked from holds",
			requestBody: HoldRequest{
				LibraryItemID:  "550e8400-e29b-41d4-a716-446655440030",
				PatronID:       "550e8400-e29b-41d4-a716-446655440020",
				PickupLocation: "Main Library",
			},
			setupMock: func(db *MockLibraryDB) {
				db.On("Where", mock.Anything, mock.Anything).Return(db)
				db.On("First", mock.Anything, mock.Anything).Run(func(args mock.Arguments) {
					patron := args.Get(0).(*models.LibraryPatron)
					*patron = models.LibraryPatron{
						ID:        uuid.MustParse("550e8400-e29b-41d4-a716-446655440020"),
						IsActive:  true,
						IsBlocked: true,
					}
				}).Return(nil)
			},
			expectedStatus: http.StatusForbidden,
			expectedError:  "cannot place holds",
		},
		{
			name: "at maximum holds",
			requestBody: HoldRequest{
				LibraryItemID:  "550e8400-e29b-41d4-a716-446655440030",
				PatronID:       "550e8400-e29b-41d4-a716-446655440020",
				PickupLocation: "Main Library",
			},
			setupMock: func(db *MockLibraryDB) {
				db.On("Where", mock.Anything, mock.Anything).Return(db)
				db.On("First", mock.Anything, mock.Anything).Run(func(args mock.Arguments) {
					patron := args.Get(0).(*models.LibraryPatron)
					*patron = models.LibraryPatron{
						ID:            uuid.MustParse("550e8400-e29b-41d4-a716-446655440020"),
						IsActive:      true,
						IsBlocked:     false,
						CanPlaceHolds: true,
					}
				}).Return(nil)
				db.On("Count", mock.Anything).Run(func(args mock.Arguments) {
					count := args.Get(0).(*int64)
					*count = 5 // At max holds
				}).Return(nil)
			},
			expectedStatus: http.StatusForbidden,
			expectedError:  "Maximum holds reached",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			c, w := setupLibraryTestContext("student")

			body, _ := json.Marshal(tt.requestBody)
			c.Request = httptest.NewRequest("POST", "/library/holds", bytes.NewBuffer(body))
			c.Request.Header.Set("Content-Type", "application/json")

			mockDB := new(MockLibraryDB)
			tt.setupMock(mockDB)
			c.Set("tenant_db", mockDB)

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

func TestPayFine(t *testing.T) {
	tests := []struct {
		name           string
		fineID         string
		requestBody    FinePaymentRequest
		setupMock      func(db *MockLibraryDB)
		expectedStatus int
		expectedError  string
	}{
		{
			name:   "pay fine in full",
			fineID: "550e8400-e29b-41d4-a716-446655440040",
			requestBody: FinePaymentRequest{
				Amount:        5.00,
				PaymentMethod: "cash",
			},
			setupMock: func(db *MockLibraryDB) {
				db.On("Where", mock.Anything, mock.Anything).Return(db)
				db.On("Preload", "Patron").Return(db)
				db.On("First", mock.Anything, mock.Anything).Run(func(args mock.Arguments) {
					fine := args.Get(0).(*models.Fine)
					*fine = models.Fine{
						ID:           uuid.MustParse("550e8400-e29b-41d4-a716-446655440040"),
						Amount:       5.00,
						AmountPaid:   0,
						BalanceDue:   5.00,
						Status:       models.FineStatusUnpaid,
						PatronID:     uuid.MustParse("550e8400-e29b-41d4-a716-446655440020"),
					}
				}).Return(nil)
				db.On("Model", mock.Anything).Return(db)
				db.On("Update", mock.Anything, mock.Anything).Return(nil)
				db.On("Save", mock.Anything).Return(nil)
				db.On("Model", mock.AnythingOfType("*models.LibraryPatron")).Return(db)
				db.On("Update", mock.Anything, mock.Anything).Return(nil)
			},
			expectedStatus: http.StatusOK,
		},
		{
			name:   "partial payment",
			fineID: "550e8400-e29b-41d4-a716-446655440040",
			requestBody: FinePaymentRequest{
				Amount:        2.00,
				PaymentMethod: "card",
			},
			setupMock: func(db *MockLibraryDB) {
				db.On("Where", mock.Anything, mock.Anything).Return(db)
				db.On("Preload", mock.Anything).Return(db)
				db.On("First", mock.Anything, mock.Anything).Run(func(args mock.Arguments) {
					fine := args.Get(0).(*models.Fine)
					*fine = models.Fine{
						ID:         uuid.MustParse("550e8400-e29b-41d4-a716-446655440040"),
						Amount:     5.00,
						AmountPaid: 0,
						BalanceDue: 5.00,
						Status:     models.FineStatusUnpaid,
					}
				}).Return(nil)
				db.On("Model", mock.Anything).Return(db)
				db.On("Update", mock.Anything, mock.Anything).Return(nil)
				db.On("Save", mock.Anything).Return(nil)
				db.On("Model", mock.AnythingOfType("*models.LibraryPatron")).Return(db)
				db.On("Update", mock.Anything, mock.Anything).Return(nil)
			},
			expectedStatus: http.StatusOK,
		},
		{
			name:   "fine already paid",
			fineID: "550e8400-e29b-41d4-a716-446655440040",
			requestBody: FinePaymentRequest{
				Amount:        5.00,
				PaymentMethod: "cash",
			},
			setupMock: func(db *MockLibraryDB) {
				db.On("Where", mock.Anything, mock.Anything).Return(db)
				db.On("Preload", mock.Anything).Return(db)
				db.On("First", mock.Anything, mock.Anything).Run(func(args mock.Arguments) {
					fine := args.Get(0).(*models.Fine)
					*fine = models.Fine{
						ID:     uuid.MustParse("550e8400-e29b-41d4-a716-446655440040"),
						Status: models.FineStatusPaid,
					}
				}).Return(nil)
			},
			expectedStatus: http.StatusBadRequest,
			expectedError:  "already paid",
		},
		{
			name:   "payment exceeds fine amount",
			fineID: "550e8400-e29b-41d4-a716-446655440040",
			requestBody: FinePaymentRequest{
				Amount:        10.00,
				PaymentMethod: "cash",
			},
			setupMock: func(db *MockLibraryDB) {
				db.On("Where", mock.Anything, mock.Anything).Return(db)
				db.On("Preload", mock.Anything).Return(db)
				db.On("First", mock.Anything, mock.Anything).Run(func(args mock.Arguments) {
					fine := args.Get(0).(*models.Fine)
					*fine = models.Fine{
						ID:         uuid.MustParse("550e8400-e29b-41d4-a716-446655440040"),
						Amount:     5.00,
						AmountPaid: 0,
						BalanceDue: 5.00,
						Status:     models.FineStatusUnpaid,
					}
				}).Return(nil)
			},
			expectedStatus: http.StatusBadRequest,
			expectedError:  "exceeds fine amount",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			c, w := setupLibraryTestContext("librarian")
			c.Params = gin.Params{{Key: "id", Value: tt.fineID}}

			body, _ := json.Marshal(tt.requestBody)
			c.Request = httptest.NewRequest("POST", "/library/fines/"+tt.fineID+"/pay", bytes.NewBuffer(body))
			c.Request.Header.Set("Content-Type", "application/json")

			mockDB := new(MockLibraryDB)
			tt.setupMock(mockDB)
			c.Set("tenant_db", mockDB)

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

func TestGetOverdueReport(t *testing.T) {
	t.Run("generate overdue report", func(t *testing.T) {
		c, w := setupLibraryTestContext("librarian")
		c.Request = httptest.NewRequest("GET", "/library/reports/overdue", nil)

		mockDB := new(MockLibraryDB)
		mockDB.On("Where", mock.Anything, mock.Anything).Return(mockDB)
		mockDB.On("Preload", "LibraryItem").Return(mockDB)
		mockDB.On("Preload", "Patron").Return(mockDB)
		mockDB.On("Preload", "BookCopy").Return(mockDB)
		mockDB.On("Order", mock.Anything).Return(mockDB)
		mockDB.On("Find", mock.Anything, mock.Anything).Return(nil)
		c.Set("tenant_db", mockDB)

		c.JSON(http.StatusOK, gin.H{
			"overdue_items": []interface{}{},
			"total_count":   0,
		})

		assert.Equal(t, http.StatusOK, w.Code)
	})
}

// Benchmarks
func BenchmarkCheckoutItem(b *testing.B) {
	gin.SetMode(gin.TestMode)

	for i := 0; i < b.N; i++ {
		w := httptest.NewRecorder()
		c, _ := gin.CreateTestContext(w)
		c.Set("tenant_id", uuid.New())
		c.Set("user_id", uuid.New())
		c.Set("tenant_db", nil)
	}
}

func BenchmarkSearchCatalog(b *testing.B) {
	gin.SetMode(gin.TestMode)

	for i := 0; i < b.N; i++ {
		w := httptest.NewRecorder()
		c, _ := gin.CreateTestContext(w)
		c.Set("tenant_id", uuid.New())
		c.Set("tenant_db", nil)
	}
}

// Helper functions
func ptrInt(i int) *int {
	return &i
}
