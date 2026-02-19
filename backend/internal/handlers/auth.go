package handlers

import (
	"log"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
	"github.com/sis/backend/internal/config"
	"github.com/sis/backend/internal/middleware"
	"github.com/sis/backend/internal/models"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

// LoginRequest for authentication
type LoginRequest struct {
	Email    string `json:"email" binding:"required,email"`
	Password string `json:"password" binding:"required,min=8"`
}

// RegisterRequest for new user registration
type RegisterRequest struct {
	Email      string `json:"email" binding:"required,email"`
	Password   string `json:"password" binding:"required,min=8"`
	FirstName  string `json:"first_name" binding:"required"`
	LastName   string `json:"last_name" binding:"required"`
	TenantName string `json:"tenant_name" binding:"required"`
}

// TokenResponse for auth endpoints
type TokenResponse struct {
	AccessToken  string    `json:"access_token"`
	RefreshToken string    `json:"refresh_token"`
	ExpiresAt    time.Time `json:"expires_at"`
	User         UserDTO   `json:"user"`
}

// UserDTO for API responses
type UserDTO struct {
	ID        uuid.UUID `json:"id"`
	Email     string    `json:"email"`
	FirstName string    `json:"first_name"`
	LastName  string    `json:"last_name"`
	Role      string    `json:"role"`
	TenantID  uuid.UUID `json:"tenant_id"`
}

// Login authenticates a user and returns JWT tokens
func Login(db *gorm.DB, cfg *config.Config) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req LoginRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		var user models.User
		if err := db.Where("email = ? AND deleted_at IS NULL", req.Email).First(&user).Error; err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid credentials"})
			return
		}

		if err := bcrypt.CompareHashAndPassword([]byte(user.PasswordHash), []byte(req.Password)); err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid credentials"})
			return
		}

		// Update last login
		now := time.Now()
		user.LastLoginAt = &now
		if err := db.Save(&user).Error; err != nil {
			log.Printf("Failed to update last login for user %s: %v", user.Email, err)
		}

		// Generate tokens
		token, expiresAt, err := generateToken(user, cfg)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to generate token"})
			return
		}

		c.JSON(http.StatusOK, TokenResponse{
			AccessToken: token,
			ExpiresAt:   expiresAt,
			User: UserDTO{
				ID:        user.ID,
				Email:     user.Email,
				FirstName: user.FirstName,
				LastName:  user.LastName,
				Role:      string(user.Role),
				TenantID:  user.TenantID,
			},
		})
	}
}

// Register creates a new tenant and business owner user
func Register(db *gorm.DB, cfg *config.Config) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req RegisterRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// Check if email already exists
		var existingUser models.User
		if err := db.Where("email = ?", req.Email).First(&existingUser).Error; err == nil {
			c.JSON(http.StatusConflict, gin.H{"error": "Email already registered"})
			return
		}

		// Hash password
		hashedPassword, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to process password"})
			return
		}

		// Get free subscription plan
		var freePlan models.SubscriptionPlan
		db.Where("tier = ?", models.TierFree).First(&freePlan)

		// Create tenant
		tenant := models.Tenant{
			Name:               req.TenantName,
			SubscriptionPlanID: &freePlan.ID,
			SubscriptionTier:   models.TierFree,
			DBSchema:           "schema_" + uuid.New().String(), // Generate unique schema name
			IsActive:           true,
		}

		if err := db.Create(&tenant).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create tenant"})
			return
		}

		// Create business owner user
		user := models.User{
			TenantID:     tenant.ID,
			Email:        req.Email,
			PasswordHash: string(hashedPassword),
			Role:         models.RoleBusinessOwner,
			FirstName:    req.FirstName,
			LastName:     req.LastName,
			IsActive:     true,
		}

		if err := db.Create(&user).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create user"})
			return
		}

		// Generate tokens
		token, expiresAt, err := generateToken(user, cfg)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to generate token"})
			return
		}

		c.JSON(http.StatusCreated, TokenResponse{
			AccessToken: token,
			ExpiresAt:   expiresAt,
			User: UserDTO{
				ID:        user.ID,
				Email:     user.Email,
				FirstName: user.FirstName,
				LastName:  user.LastName,
				Role:      string(user.Role),
				TenantID:  user.TenantID,
			},
		})
	}
}

// RefreshToken generates a new access token
func RefreshToken(cfg *config.Config) gin.HandlerFunc {
	return func(c *gin.Context) {
		// Implementation for refresh token
		c.JSON(http.StatusNotImplemented, gin.H{"error": "Not implemented yet"})
	}
}

func generateToken(user models.User, cfg *config.Config) (string, time.Time, error) {
	expiresAt := time.Now().Add(time.Duration(cfg.JWTExpiryHours) * time.Hour)

	claims := middleware.Claims{
		UserID:   user.ID,
		TenantID: user.TenantID,
		SchoolID: user.SchoolID,
		Email:    user.Email,
		Role:     string(user.Role),
		RegisteredClaims: jwt.RegisteredClaims{
			ExpiresAt: jwt.NewNumericDate(expiresAt),
			IssuedAt:  jwt.NewNumericDate(time.Now()),
			Subject:   user.ID.String(),
		},
	}

	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	tokenString, err := token.SignedString([]byte(cfg.JWTSecret))

	return tokenString, expiresAt, err
}
