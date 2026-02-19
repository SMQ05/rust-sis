package middleware

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/sis/backend/internal/models"
	"gorm.io/gorm"
)

// TenantIsolation ensures users can only access their own tenant's data
func TenantIsolation(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantID, exists := c.Get("tenant_id")
		if !exists {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Tenant context required"})
			c.Abort()
			return
		}

		// Add tenant scoping to database context
		tenantDB := db.Where("tenant_id = ?", tenantID)
		c.Set("db", tenantDB)
		c.Set("tenant_db", tenantDB)

		c.Next()
	}
}

// RequireRole checks if user has one of the required roles
func RequireRole(allowedRoles ...string) gin.HandlerFunc {
	return func(c *gin.Context) {
		userRole, exists := c.Get("role")
		if !exists {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Role not found in context"})
			c.Abort()
			return
		}

		role := userRole.(string)
		for _, allowed := range allowedRoles {
			if role == allowed {
				c.Next()
				return
			}
		}

		c.JSON(http.StatusForbidden, gin.H{
			"error":          "Insufficient permissions",
			"required_roles": allowedRoles,
			"your_role":      role,
		})
		c.Abort()
	}
}

// RequirePermission checks granular RBAC permissions
func RequirePermission(db *gorm.DB, resource, action string) gin.HandlerFunc {
	return func(c *gin.Context) {
		userRole, _ := c.Get("role")
		role := userRole.(string)

		var permission models.Permission
		err := db.Where("role = ? AND resource = ? AND action = ?", role, resource, action).
			First(&permission).Error

		if err != nil {
			// No explicit permission found - check for default deny
			c.JSON(http.StatusForbidden, gin.H{
				"error":    "Permission denied",
				"resource": resource,
				"action":   action,
			})
			c.Abort()
			return
		}

		if !permission.IsAllowed {
			c.JSON(http.StatusForbidden, gin.H{
				"error":    "Action explicitly denied for your role",
				"resource": resource,
				"action":   action,
			})
			c.Abort()
			return
		}

		// Store permission conditions for handler to use
		c.Set("permission_conditions", permission.Conditions)
		c.Next()
	}
}

// RequireOwnClass ensures teacher/student can only access their enrolled classes
func RequireOwnClass(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		userID, _ := c.Get("user_id")
		classID := c.Param("class_id")

		if classID == "" {
			c.Next()
			return
		}

		classUUID, err := uuid.Parse(classID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid class ID"})
			c.Abort()
			return
		}

		// Check if user is enrolled in this class
		var enrollment models.ClassEnrollment
		err = db.Where("class_id = ? AND user_id = ? AND is_active = true", classUUID, userID).
			First(&enrollment).Error

		if err != nil {
			c.JSON(http.StatusForbidden, gin.H{
				"error":    "You are not enrolled in this class",
				"class_id": classID,
			})
			c.Abort()
			return
		}

		c.Set("class_enrollment", enrollment)
		c.Next()
	}
}

// RequireHardwareToken validates NFC/biometric device for attendance
func RequireHardwareToken(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		deviceToken := c.GetHeader("X-Device-Token")
		deviceSignature := c.GetHeader("X-Device-Signature")

		if deviceToken == "" {
			c.JSON(http.StatusForbidden, gin.H{
				"error":   "Hardware device token required for attendance recording",
				"hint":    "Use authorized NFC reader or biometric device",
			})
			c.Abort()
			return
		}

		// Hash the token for comparison
		tokenHash := hashToken(deviceToken)

		var device models.DeviceToken
		err := db.Where("token_hash = ? AND is_active = true", tokenHash).First(&device).Error
		if err != nil {
			c.JSON(http.StatusForbidden, gin.H{
				"error": "Unrecognized or disabled device",
			})
			c.Abort()
			return
		}

		// Verify signature if public key is set
		if device.PublicKey != "" && deviceSignature != "" {
			if !verifyDeviceSignature(device.PublicKey, c.Request.URL.Path, deviceSignature) {
				c.JSON(http.StatusForbidden, gin.H{
					"error": "Invalid device signature",
				})
				c.Abort()
				return
			}
		}

		// Update last seen
		go func() {
			db.Model(&device).Update("last_seen_at", "NOW()")
		}()

		c.Set("device_token_id", device.ID)
		c.Set("hardware_verified", true)
		c.Next()
	}
}

// RequireAdminPermission checks delegated permissions for admins
func RequireAdminPermission(db *gorm.DB, permissionKey string) gin.HandlerFunc {
	return func(c *gin.Context) {
		userRole, _ := c.Get("role")
		role := userRole.(string)

		// Non-admins skip this check (they use regular RBAC)
		if role != "admin" {
			c.Next()
			return
		}

		userID, _ := c.Get("user_id")

		var adminPerm models.AdminPermission
		err := db.Where("admin_user_id = ? AND permission_key = ? AND is_enabled = true AND revoked_at IS NULL",
			userID, permissionKey).First(&adminPerm).Error

		if err != nil {
			c.JSON(http.StatusForbidden, gin.H{
				"error":      "Admin permission not granted",
				"permission": permissionKey,
				"hint":       "Request this permission from your Institute Owner",
			})
			c.Abort()
			return
		}

		c.Next()
	}
}

// EnforceAcademicReadOnly blocks write operations on academic data for non-teachers
func EnforceAcademicReadOnly(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		userRole, _ := c.Get("role")
		role := userRole.(string)
		method := c.Request.Method

		// Teachers are allowed to write academic data
		if role == "teacher" {
			c.Next()
			return
		}

		// Students can submit assignments but not grade
		if role == "student" && method == "POST" || method == "PUT" {
			// Check if this is a submission endpoint (allowed)
			if c.FullPath() == "/api/v1/submissions" || c.FullPath() == "/api/v1/submissions/:id" {
				c.Next()
				return
			}
		}

		// Block write operations for all other roles on academic resources
		academicResources := []string{"grades", "assignments", "mcqs", "homework", "attendance"}
		for _, resource := range academicResources {
			if containsPath(c.FullPath(), resource) && (method == "POST" || method == "PUT" || method == "DELETE") {
				c.JSON(http.StatusForbidden, gin.H{
					"error":    "Academic data is read-only for your role",
					"resource": resource,
					"role":     role,
					"hint":     "Only teachers can modify academic records",
				})
				c.Abort()
				return
			}
		}

		c.Next()
	}
}

// RequireOwnChildren ensures parents can only access their own children's data
func RequireOwnChildren(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		userRole, _ := c.Get("role")
		if userRole.(string) != "parent" {
			c.Next()
			return
		}

		userID, _ := c.Get("user_id")
		studentID := c.Param("student_id")

		if studentID == "" {
			c.Next()
			return
		}

		studentUUID, err := uuid.Parse(studentID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid student ID"})
			c.Abort()
			return
		}

		var link models.ParentChildLink
		err = db.Where("parent_id = ? AND child_id = ?", userID, studentUUID).First(&link).Error
		if err != nil {
			c.JSON(http.StatusForbidden, gin.H{
				"error": "You can only access your own children's data",
			})
			c.Abort()
			return
		}

		c.Next()
	}
}

// CheckFeatureEnabled verifies subscription tier allows the feature
func CheckFeatureEnabled(db *gorm.DB, featureName string) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantID, _ := c.Get("tenant_id")

		var tenant models.Tenant
		err := db.Preload("SubscriptionPlan").Where("id = ?", tenantID).First(&tenant).Error
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to load tenant"})
			c.Abort()
			return
		}

		// Check feature overrides first
		if enabled, ok := tenant.FeatureOverrides[featureName]; ok {
			if enabled.(bool) {
				c.Next()
				return
			}
			c.JSON(http.StatusForbidden, gin.H{
				"error":   "Feature disabled for this tenant",
				"feature": featureName,
			})
			c.Abort()
			return
		}

		// Check subscription plan features
		if tenant.SubscriptionPlan != nil {
			if enabled, ok := tenant.SubscriptionPlan.Features[featureName]; ok && enabled.(bool) {
				c.Next()
				return
			}
		}

		c.JSON(http.StatusForbidden, gin.H{
			"error":   "Feature not available in your subscription tier",
			"feature": featureName,
			"upgrade": "Please upgrade to access this feature",
		})
		c.Abort()
	}
}

// AuditLog creates an audit log entry for the request
func AuditLog(db *gorm.DB, resource string) gin.HandlerFunc {
	return func(c *gin.Context) {
		// Process request first
		c.Next()

		// Create audit log entry after request completes
		tenantID, _ := c.Get("tenant_id")
		userID, _ := c.Get("user_id")

		action := mapMethodToAction(c.Request.Method)

		log := models.AuditLog{
			TenantID:  tenantID.(uuid.UUID),
			UserID:    ptrUUID(userID),
			Action:    action,
			Resource:  resource,
			IPAddress: c.ClientIP(),
			UserAgent: c.Request.UserAgent(),
		}

		// Save asynchronously to not block response
		go func() {
			db.Create(&log)
		}()
	}
}

func mapMethodToAction(method string) string {
	switch method {
	case "POST":
		return "create"
	case "GET":
		return "read"
	case "PUT", "PATCH":
		return "update"
	case "DELETE":
		return "delete"
	default:
		return method
	}
}

func ptrUUID(v interface{}) *uuid.UUID {
	if v == nil {
		return nil
	}
	if u, ok := v.(uuid.UUID); ok {
		return &u
	}
	return nil
}

func hashToken(token string) string {
	h := sha256.New()
	h.Write([]byte(token))
	return hex.EncodeToString(h.Sum(nil))
}

func verifyDeviceSignature(publicKey, message, signature string) bool {
	// Simplified HMAC verification
	mac := hmac.New(sha256.New, []byte(publicKey))
	mac.Write([]byte(message))
	expectedMAC := hex.EncodeToString(mac.Sum(nil))
	return hmac.Equal([]byte(expectedMAC), []byte(signature))
}

func containsPath(fullPath, resource string) bool {
	return len(fullPath) > 0 && (fullPath == "/api/v1/"+resource ||
		len(fullPath) > len("/api/v1/"+resource) &&
			fullPath[:len("/api/v1/"+resource)+1] == "/api/v1/"+resource+"/")
}

