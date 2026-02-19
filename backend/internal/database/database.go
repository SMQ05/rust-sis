package database

import (
	"log"

	"github.com/sis/backend/internal/messaging"
	"github.com/sis/backend/internal/models"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

// Connect establishes a connection to PostgreSQL database
func Connect(databaseURL string) (*gorm.DB, error) {
	db, err := gorm.Open(postgres.Open(databaseURL), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Info),
	})
	if err != nil {
		return nil, err
	}

	// Get underlying SQL DB for connection pool settings
	sqlDB, err := db.DB()
	if err != nil {
		return nil, err
	}

	// Connection pool settings
	sqlDB.SetMaxIdleConns(10)
	sqlDB.SetMaxOpenConns(100)

	log.Println("✅ Database connected successfully")

	// Auto-migrate schema (Phase 1.5 + Phase 2 tables + Refactor tables)
	if err := db.AutoMigrate(
		// Tenancy & Security
		&models.Tenant{},
		// Phase 1.5 tables
		&models.Class{},
		&models.ClassEnrollment{},
		&models.AdminPermission{},
		&models.DeviceToken{},
		&models.LectureVideo{},
		&models.Assignment{},
		&models.AssignmentSubmission{},
		&models.AttendanceRecord{},
		&models.LoginSession{},
		&models.ParentChildLink{},
		// Phase 2 tables (Admissions)
		&models.Lead{},
		&models.Application{},
		&models.ApplicationDocument{},
		&models.FormTemplate{},
		&models.PaymentTransaction{},
		&models.RefundRequest{},
		// Provider configuration tables
		&models.PaymentProvider{},
		&models.CommunicationProvider{},
		&models.ProviderAuditLog{},
		// Phase 2 - Notification system
		&messaging.ScheduledNotification{},
	); err != nil {
		return nil, err
	}

	return db, nil
}
