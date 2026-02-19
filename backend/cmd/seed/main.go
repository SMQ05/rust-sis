package main

import (
	"log"

	"github.com/google/uuid"
	"github.com/sis/backend/internal/database"
	"github.com/sis/backend/internal/models"
	"golang.org/x/crypto/bcrypt"
)

func main() {
	db, err := database.Connect("postgres://sisadmin:sispass123@localhost:5432/sis_dev?sslmode=disable")
	if err != nil {
		log.Fatal("Database connection failed:", err)
	}

	// Hash password
	passwordHash, err := bcrypt.GenerateFromPassword([]byte("Demo123!"), bcrypt.DefaultCost)
	if err != nil {
		log.Fatal("Failed to hash password:", err)
	}

	// Create demo tenant
	tenant := models.Tenant{
		ID:               uuid.New(),
		Name:             "Demo School",
		Subdomain:        "demo",
		DBSchema:         "public",
		SubscriptionTier: models.TierEnterprise,
		IsActive:         true,
	}

	if err := db.Create(&tenant).Error; err != nil {
		log.Println("Tenant may already exist, fetching existing...")
		result := db.Where("subdomain = ?", "demo").First(&tenant)
		if result.Error != nil {
			log.Fatal("Failed to find or create tenant:", result.Error)
		}
	}

	log.Println("Demo tenant ID:", tenant.ID)

	// Create demo users
	users := []models.User{
		{TenantID: tenant.ID, Email: "admin@demo.school", PasswordHash: string(passwordHash), Role: models.RoleAdmin, FirstName: "Admin", LastName: "User", IsActive: true},
		{TenantID: tenant.ID, Email: "teacher@demo.school", PasswordHash: string(passwordHash), Role: models.RoleTeacher, FirstName: "John", LastName: "Smith", IsActive: true},
		{TenantID: tenant.ID, Email: "parent@demo.school", PasswordHash: string(passwordHash), Role: models.RoleParent, FirstName: "Jane", LastName: "Doe", IsActive: true},
		{TenantID: tenant.ID, Email: "student@demo.school", PasswordHash: string(passwordHash), Role: models.RoleStudent, FirstName: "Alice", LastName: "Johnson", IsActive: true},
		{TenantID: tenant.ID, Email: "owner@demo.school", PasswordHash: string(passwordHash), Role: models.RoleInstituteOwner, FirstName: "Michael", LastName: "Brown", IsActive: true},
	}

	for _, user := range users {
		if err := db.Create(&user).Error; err != nil {
			log.Println("User may already exist:", user.Email)
		} else {
			log.Println("Created user:", user.Email)
		}
	}

	log.Println("")
	log.Println("========================================")
	log.Println("Demo accounts created successfully!")
	log.Println("========================================")
	log.Println("Login with any of these emails and password: Demo123!")
	log.Println("")
	log.Println("- admin@demo.school (Admin)")
	log.Println("- teacher@demo.school (Teacher)")
	log.Println("- parent@demo.school (Parent)")
	log.Println("- student@demo.school (Student)")
	log.Println("- owner@demo.school (Institute Owner)")
	log.Println("========================================")
}
