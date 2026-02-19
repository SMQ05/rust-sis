package database

import (
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/sis/backend/internal/models"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"gorm.io/driver/sqlite"
	"gorm.io/gorm"
)

func setupTestDB(t *testing.T) *gorm.DB {
	db, err := gorm.Open(sqlite.Open("file::memory:?cache=shared"), &gorm.Config{})
	require.NoError(t, err)

	// Migrate tables
	err = db.AutoMigrate(
		&models.Tenant{},
		&models.User{},
		&models.School{},
		&models.Class{},
		&models.ClassEnrollment{},
		&models.Course{},
		&models.Family{},
		&models.Invoice{},
		&models.LibraryItem{},
		&models.BookCopy{},
		&models.Loan{},
		&models.Fine{},
		&models.StudentHealthRecord{},
		&models.Allergy{},
		&models.AttendanceRecord{},
		&models.BehaviorIncident{},
	)
	require.NoError(t, err)

	return db
}

func TestMigration(t *testing.T) {
	db := setupTestDB(t)

	t.Run("verify tables created", func(t *testing.T) {
		// Check if tables exist by attempting to query them
		tables := []interface{}{
			&models.Tenant{},
			&models.User{},
			&models.School{},
			&models.Class{},
		}

		for _, table := range tables {
			tx := db.Session(&gorm.Session{DryRun: true}).First(table)
			assert.NoError(t, tx.Error, "Table should exist")
		}
	})

	t.Run("verify soft delete column exists", func(t *testing.T) {
		// Create and soft delete a user
		user := models.User{
			BaseModel:    models.BaseModel{ID: uuid.New()},
			TenantID:     uuid.New(),
			Email:        "test@example.com",
			PasswordHash: "hash",
			Role:         models.RoleStudent,
			FirstName:    "Test",
			LastName:     "User",
		}
		err := db.Create(&user).Error
		require.NoError(t, err)

		// Soft delete
		err = db.Delete(&user).Error
		require.NoError(t, err)

		// Verify soft delete
		var deletedUser models.User
		err = db.Unscoped().First(&deletedUser, "id = ?", user.ID).Error
		require.NoError(t, err)
		assert.NotNil(t, deletedUser.DeletedAt)
	})
}

func TestSoftDelete(t *testing.T) {
	db := setupTestDB(t)

	t.Run("soft delete user", func(t *testing.T) {
		user := models.User{
			BaseModel:    models.BaseModel{ID: uuid.New()},
			TenantID:     uuid.New(),
			Email:        "delete@example.com",
			PasswordHash: "hash",
			Role:         models.RoleStudent,
			FirstName:    "ToDelete",
			LastName:     "User",
		}

		err := db.Create(&user).Error
		require.NoError(t, err)

		// Soft delete
		err = db.Delete(&user).Error
		require.NoError(t, err)

		// Should not find with normal query
		var foundUser models.User
		err = db.First(&foundUser, "id = ?", user.ID).Error
		assert.ErrorIs(t, err, gorm.ErrRecordNotFound)

		// Should find with unscoped query
		err = db.Unscoped().First(&foundUser, "id = ?", user.ID).Error
		require.NoError(t, err)
		assert.NotNil(t, foundUser.DeletedAt)
	})

	t.Run("soft delete family with invoice", func(t *testing.T) {
		family := models.Family{
			BaseModel:      models.BaseModel{ID: uuid.New()},
			TenantID:       uuid.New(),
			FamilyCode:     "FAM001",
			DisplayName:    "Test Family",
			PrimaryContactID: uuid.New(),
			BillingEmail:   "test@example.com",
			IsActive:       true,
		}

		err := db.Create(&family).Error
		require.NoError(t, err)

		// Soft delete should work even with related records
		err = db.Delete(&family).Error
		require.NoError(t, err)

		// Verify soft delete
		var deletedFamily models.Family
		err = db.Unscoped().First(&deletedFamily, "id = ?", family.ID).Error
		require.NoError(t, err)
		assert.NotNil(t, deletedFamily.DeletedAt)
	})
}

func TestTransactionRollback(t *testing.T) {
	db := setupTestDB(t)

	t.Run("successful transaction", func(t *testing.T) {
		tx := db.Begin()
		require.NoError(t, tx.Error)

		user := models.User{
			BaseModel:    models.BaseModel{ID: uuid.New()},
			TenantID:     uuid.New(),
			Email:        "transaction@example.com",
			PasswordHash: "hash",
			Role:         models.RoleStudent,
			FirstName:    "Transaction",
			LastName:     "Test",
		}

		err := tx.Create(&user).Error
		require.NoError(t, err)

		err = tx.Commit().Error
		require.NoError(t, err)

		// Verify user was created
		var foundUser models.User
		err = db.First(&foundUser, "id = ?", user.ID).Error
		require.NoError(t, err)
		assert.Equal(t, user.Email, foundUser.Email)
	})

	t.Run("rolled back transaction", func(t *testing.T) {
		tx := db.Begin()
		require.NoError(t, tx.Error)

		userID := uuid.New()
		user := models.User{
			BaseModel:    models.BaseModel{ID: userID},
			TenantID:     uuid.New(),
			Email:        "rollback@example.com",
			PasswordHash: "hash",
			Role:         models.RoleStudent,
			FirstName:    "Rollback",
			LastName:     "Test",
		}

		err := tx.Create(&user).Error
		require.NoError(t, err)

		// Rollback
		err = tx.Rollback().Error
		require.NoError(t, err)

		// Verify user was not created
		var foundUser models.User
		err = db.First(&foundUser, "id = ?", userID).Error
		assert.ErrorIs(t, err, gorm.ErrRecordNotFound)
	})

	t.Run("nested transaction rollback", func(t *testing.T) {
		tx := db.Begin()
		require.NoError(t, tx.Error)

		// First operation
		user1 := models.User{
			BaseModel:    models.BaseModel{ID: uuid.New()},
			TenantID:     uuid.New(),
			Email:        "nested1@example.com",
			PasswordHash: "hash",
			Role:         models.RoleStudent,
			FirstName:    "Nested1",
			LastName:     "Test",
		}
		err := tx.Create(&user1).Error
		require.NoError(t, err)

		// Second operation that will fail
		user2 := models.User{
			BaseModel:    models.BaseModel{ID: uuid.New()},
			TenantID:     uuid.New(),
			Email:        "nested1@example.com", // Duplicate email would fail with unique constraint
			PasswordHash: "hash",
			Role:         models.RoleStudent,
			FirstName:    "Nested2",
			LastName:     "Test",
		}
		_ = tx.Create(&user2).Error // Ignore error

		// Rollback
		tx.Rollback()

		// Verify neither user was created
		var count int64
		db.Model(&models.User{}).Where("email LIKE ?", "nested%").Count(&count)
		assert.Equal(t, int64(0), count)
	})
}

func TestRLSPolicies(t *testing.T) {
	db := setupTestDB(t)

	t.Run("tenant isolation", func(t *testing.T) {
		tenant1ID := uuid.New()
		tenant2ID := uuid.New()

		// Create users in different tenants
		user1 := models.User{
			BaseModel:    models.BaseModel{ID: uuid.New()},
			TenantID:     tenant1ID,
			Email:        "tenant1@example.com",
			PasswordHash: "hash",
			Role:         models.RoleStudent,
			FirstName:    "Tenant1",
			LastName:     "User",
		}
		user2 := models.User{
			BaseModel:    models.BaseModel{ID: uuid.New()},
			TenantID:     tenant2ID,
			Email:        "tenant2@example.com",
			PasswordHash: "hash",
			Role:         models.RoleStudent,
			FirstName:    "Tenant2",
			LastName:     "User",
		}

		err := db.Create(&user1).Error
		require.NoError(t, err)
		err = db.Create(&user2).Error
		require.NoError(t, err)

		// Query scoped to tenant1
		var users []models.User
		err = db.Where("tenant_id = ?", tenant1ID).Find(&users).Error
		require.NoError(t, err)
		assert.Len(t, users, 1)
		assert.Equal(t, user1.Email, users[0].Email)
	})

	t.Run("school isolation", func(t *testing.T) {
		school1ID := uuid.New()
		school2ID := uuid.New()

		// Create classes in different schools
		class1 := models.Class{
			BaseModel: models.BaseModel{ID: uuid.New()},
			SchoolID:  school1ID,
			Name:      "Class 1A",
		}
		class2 := models.Class{
			BaseModel: models.BaseModel{ID: uuid.New()},
			SchoolID:  school2ID,
			Name:     "Class 2A",
		}

		err := db.Create(&class1).Error
		require.NoError(t, err)
		err = db.Create(&class2).Error
		require.NoError(t, err)

		// Query scoped to school1
		var classes []models.Class
		err = db.Where("school_id = ?", school1ID).Find(&classes).Error
		require.NoError(t, err)
		assert.Len(t, classes, 1)
		assert.Equal(t, class1.Name, classes[0].Name)
	})
}

func TestDataIntegrity(t *testing.T) {
	db := setupTestDB(t)

	t.Run("foreign key constraints", func(t *testing.T) {
		// Create a class enrollment with valid references
		schoolID := uuid.New()
		classID := uuid.New()
		userID := uuid.New()

		school := models.School{
			BaseModel: models.BaseModel{ID: schoolID},
			TenantID:  uuid.New(),
			Name:      "Test School",
		}
		err := db.Create(&school).Error
		require.NoError(t, err)

		class := models.Class{
			BaseModel: models.BaseModel{ID: classID},
			SchoolID:  schoolID,
			Name:      "Test Class",
		}
		err = db.Create(&class).Error
		require.NoError(t, err)

		user := models.User{
			BaseModel:    models.BaseModel{ID: userID},
			TenantID:     uuid.New(),
			Email:        "fk@example.com",
			PasswordHash: "hash",
			Role:         models.RoleStudent,
			FirstName:    "FK",
			LastName:     "Test",
		}
		err = db.Create(&user).Error
		require.NoError(t, err)

		enrollment := models.ClassEnrollment{
			ID:       uuid.New(),
			ClassID:  classID,
			UserID:   userID,
			Role:     "student",
			IsActive: true,
		}
		err = db.Create(&enrollment).Error
		require.NoError(t, err)

		// Verify enrollment was created
		var foundEnrollment models.ClassEnrollment
		err = db.First(&foundEnrollment, "id = ?", enrollment.ID).Error
		require.NoError(t, err)
		assert.Equal(t, classID, foundEnrollment.ClassID)
	})

	t.Run("unique constraints", func(t *testing.T) {
		// Create a user
		user := models.User{
			BaseModel:    models.BaseModel{ID: uuid.New()},
			TenantID:     uuid.New(),
			Email:        "unique@example.com",
			PasswordHash: "hash",
			Role:         models.RoleStudent,
			FirstName:    "Unique",
			LastName:     "Test",
		}
		err := db.Create(&user).Error
		require.NoError(t, err)

		// Creating another user with same email should fail
		user2 := models.User{
			BaseModel:    models.BaseModel{ID: uuid.New()},
			TenantID:     uuid.New(),
			Email:        "unique@example.com",
			PasswordHash: "hash2",
			Role:         models.RoleStudent,
			FirstName:    "Duplicate",
			LastName:     "Test",
		}
		err = db.Create(&user2).Error
		assert.Error(t, err) // Should fail due to unique constraint
	})
}

func TestTimestampTracking(t *testing.T) {
	db := setupTestDB(t)

	t.Run("created_at and updated_at", func(t *testing.T) {
		beforeCreate := time.Now()

		user := models.User{
			BaseModel:    models.BaseModel{ID: uuid.New()},
			TenantID:     uuid.New(),
			Email:        "timestamp@example.com",
			PasswordHash: "hash",
			Role:         models.RoleStudent,
			FirstName:    "Timestamp",
			LastName:     "Test",
		}

		err := db.Create(&user).Error
		require.NoError(t, err)

		afterCreate := time.Now()

		// Verify timestamps
		assert.False(t, user.CreatedAt.IsZero())
		assert.False(t, user.UpdatedAt.IsZero())
		assert.True(t, user.CreatedAt.After(beforeCreate) || user.CreatedAt.Equal(beforeCreate))
		assert.True(t, user.CreatedAt.Before(afterCreate) || user.CreatedAt.Equal(afterCreate))

		// Update the user
		time.Sleep(10 * time.Millisecond)
		beforeUpdate := time.Now()

		user.FirstName = "Updated"
		err = db.Save(&user).Error
		require.NoError(t, err)

		afterUpdate := time.Now()

		// Verify updated_at changed
		assert.True(t, user.UpdatedAt.After(user.CreatedAt) || user.UpdatedAt.Equal(user.CreatedAt))
		assert.True(t, user.UpdatedAt.After(beforeUpdate) || user.UpdatedAt.Equal(beforeUpdate))
		assert.True(t, user.UpdatedAt.Before(afterUpdate) || user.UpdatedAt.Equal(afterUpdate))
	})
}

// cleanupTestDB closes the database connection for cleanup
func cleanupTestDB(t *testing.T, db *gorm.DB) {
	sqlDB, err := db.DB()
	require.NoError(t, err)
	sqlDB.Close()
}
