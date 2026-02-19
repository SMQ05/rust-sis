package main

import (
	"log"
	"os"

	"github.com/joho/godotenv"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func main() {
	// Load .env
	if err := godotenv.Load("../../.env"); err != nil {
		log.Println("No .env file found (checking current dir too)")
		if err := godotenv.Load(".env"); err != nil {
			log.Println("No .env file found")
		}
	}

	dsn := os.Getenv("DATABASE_URL")
	if dsn == "" {
		dsn = "host=localhost user=postgres password=postgres dbname=sis_dev port=5432 sslmode=disable"
	}

	db, err := gorm.Open(postgres.Open(dsn), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Info),
	})
	if err != nil {
		log.Fatalf("Failed to connect: %v", err)
	}

	// 1. Check users.role type
	var result []struct {
		ColumnName string
		DataType   string
		UdtName    string
	}
	db.Raw(`
		SELECT column_name, data_type, udt_name 
		FROM information_schema.columns 
		WHERE table_name = 'users' AND column_name = 'role'
	`).Scan(&result)

	log.Printf("Current users.role type: %+v", result)

	// 2. Check for dependent views
	var views []string
	// simple query for view dependencies (might need more complex query for strict deps)
	// identifying views that use the users table
	db.Raw(`
		SELECT view_name 
		FROM information_schema.view_table_usage 
		WHERE table_name = 'users'
	`).Scan(&views)

	log.Printf("Views using users table: %+v", views)

	// 3. For each view, get definition
	for _, v := range views {
		var def string
		db.Raw("SELECT definition FROM pg_views WHERE viewname = ?", v).Scan(&def)
		log.Printf("View %s definition: %s", v, def)
	}
}
