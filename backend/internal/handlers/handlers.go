package handlers

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/sis/backend/internal/middleware"
	"github.com/sis/backend/internal/models"
	"gorm.io/gorm"
)

// GetTenants returns all tenants (business owner only)
func GetTenants(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var tenants []models.Tenant
		if err := db.Preload("SubscriptionPlan").Where("deleted_at IS NULL").Find(&tenants).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch tenants"})
			return
		}
		c.JSON(http.StatusOK, tenants)
	}
}

// GetSchools returns schools within tenant scope
func GetSchools(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)

		var schools []models.School
		if err := tenantDB.Preload("Campuses").Where("deleted_at IS NULL").Find(&schools).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch schools"})
			return
		}
		c.JSON(http.StatusOK, schools)
	}
}

// CreateSchool creates a new school
func CreateSchool(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantID := c.MustGet("tenant_id").(uuid.UUID)

		var school models.School
		if err := c.ShouldBindJSON(&school); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		school.TenantID = tenantID
		school.IsActive = true

		if err := db.Create(&school).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create school"})
			return
		}

		c.JSON(http.StatusCreated, school)
	}
}

// GetUsers returns users within scope
func GetUsers(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		role := c.MustGet("role").(string)
		schoolID, hasSchool := c.Get("school_id")

		query := tenantDB.Where("deleted_at IS NULL")

		// Scope by school for non-business-owner roles
		if role != string(models.RoleBusinessOwner) && hasSchool && schoolID != nil {
			query = query.Where("school_id = ?", schoolID)
		}

		var users []models.User
		if err := query.Find(&users).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch users"})
			return
		}

		c.JSON(http.StatusOK, users)
	}
}

// CreateUser creates a new user
func CreateUser(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantID := c.MustGet("tenant_id").(uuid.UUID)
		creatorRole := c.MustGet("role").(string)

		var user models.User
		if err := c.ShouldBindJSON(&user); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// Validate role hierarchy
		if !canCreateRole(creatorRole, string(user.Role)) {
			c.JSON(http.StatusForbidden, gin.H{"error": "Cannot create user with higher or equal role"})
			return
		}

		user.TenantID = tenantID
		user.IsActive = true

		if err := db.Create(&user).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create user"})
			return
		}

		c.JSON(http.StatusCreated, user)
	}
}

// UpdateUser updates a user
func UpdateUser(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		userID := c.Param("id")

		var user models.User
		if err := tenantDB.Where("id = ? AND deleted_at IS NULL", userID).First(&user).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
			return
		}

		if err := c.ShouldBindJSON(&user); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		if err := db.Save(&user).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update user"})
			return
		}

		c.JSON(http.StatusOK, user)
	}
}

// RequestUserRemoval creates an approval workflow for user removal
func RequestUserRemoval(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		requestorID := c.MustGet("user_id").(uuid.UUID)
		userIDStr := c.Param("id")
		userID, _ := uuid.Parse(userIDStr)

		var user models.User
		if err := tenantDB.Where("id = ? AND deleted_at IS NULL", userID).First(&user).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
			return
		}

		// Create approval workflow
		workflow := models.ApprovalWorkflow{
			SchoolID:        *user.SchoolID,
			RequestorUserID: requestorID,
			EntityType:      "user",
			EntityID:        userID,
			Action:          "remove",
			Status:          models.StatusPending,
		}

		if err := db.Create(&workflow).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create approval request"})
			return
		}

		// TODO: Send notification to Institute Owner via RabbitMQ

		c.JSON(http.StatusAccepted, gin.H{
			"message":     "Removal request submitted for approval",
			"workflow_id": workflow.ID,
		})
	}
}

// GetApprovals returns pending approval workflows
func GetApprovals(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantDB := c.MustGet("tenant_db").(*gorm.DB)
		schoolID, hasSchool := c.Get("school_id")

		query := tenantDB.Preload("Requestor").Where("status = ?", models.StatusPending)
		if hasSchool && schoolID != nil {
			query = query.Where("school_id = ?", schoolID)
		}

		var workflows []models.ApprovalWorkflow
		if err := query.Find(&workflows).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch approvals"})
			return
		}

		c.JSON(http.StatusOK, workflows)
	}
}

// ProcessApproval approves or denies a workflow
func ProcessApproval(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		approverID := c.MustGet("user_id").(uuid.UUID)
		workflowID := c.Param("id")

		var req struct {
			Action string `json:"action" binding:"required,oneof=approve deny"`
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		var workflow models.ApprovalWorkflow
		if err := db.Where("id = ?", workflowID).First(&workflow).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Workflow not found"})
			return
		}

		workflow.ApproverUserID = &approverID
		if req.Action == "approve" {
			workflow.Status = models.StatusApproved
			// Perform soft delete on the entity
			if workflow.EntityType == "user" {
				db.Model(&models.User{}).Where("id = ?", workflow.EntityID).Updates(map[string]interface{}{
					"deleted_at": gorm.Expr("NOW()"),
					"deleted_by": approverID,
				})
			}
		} else {
			workflow.Status = models.StatusDenied
		}

		if err := db.Save(&workflow).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to process approval"})
			return
		}

		c.JSON(http.StatusOK, workflow)
	}
}

// GetNotificationConfigs returns notification configs for a school
func GetNotificationConfigs(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, hasSchool := c.Get("school_id")
		if !hasSchool || schoolID == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School context required"})
			return
		}

		var configs []models.NotificationConfig
		if err := db.Where("school_id = ?", schoolID).Order("priority").Find(&configs).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch configs"})
			return
		}

		c.JSON(http.StatusOK, configs)
	}
}

// UpdateNotificationConfig updates a notification config
func UpdateNotificationConfig(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID, _ := c.Get("school_id")
		channel := c.Param("channel")

		var config models.NotificationConfig
		if err := c.ShouldBindJSON(&config); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// Upsert notification config
		result := db.Where("school_id = ? AND channel = ?", schoolID, channel).
			Assign(config).
			FirstOrCreate(&config)

		if result.Error != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update config"})
			return
		}

		c.JSON(http.StatusOK, config)
	}
}

// GetSubscription returns current subscription details
func GetSubscription(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantID := c.MustGet("tenant_id").(uuid.UUID)

		var tenant models.Tenant
		if err := db.Preload("SubscriptionPlan").Where("id = ?", tenantID).First(&tenant).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Tenant not found"})
			return
		}

		c.JSON(http.StatusOK, gin.H{
			"tenant":            tenant.Name,
			"subscription_plan": tenant.SubscriptionPlan,
			"feature_overrides": tenant.FeatureOverrides,
			"quota_monthly":     tenant.NotificationQuotaMonthly,
			"quota_used":        tenant.NotificationQuotaUsed,
		})
	}
}

// GetFeatures returns enabled features for current subscription
func GetFeatures(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenantID := c.MustGet("tenant_id").(uuid.UUID)

		var tenant models.Tenant
		if err := db.Preload("SubscriptionPlan").Where("id = ?", tenantID).First(&tenant).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Tenant not found"})
			return
		}

		// Merge plan features with overrides
		features := make(map[string]interface{})
		if tenant.SubscriptionPlan != nil {
			for k, v := range tenant.SubscriptionPlan.Features {
				features[k] = v
			}
		}
		for k, v := range tenant.FeatureOverrides {
			features[k] = v
		}

		c.JSON(http.StatusOK, features)
	}
}

// canCreateRole checks if creator role can create target role
func canCreateRole(creatorRole, targetRole string) bool {
	hierarchy := map[string]int{
		string(models.RoleBusinessOwner):  6,
		string(models.RoleCampusHead):     5,
		string(models.RoleInstituteOwner): 4,
		string(models.RoleAdmin):          3,
		string(models.RoleTeacher):        2,
		string(models.RoleParent):         1,
		string(models.RoleStudent):        0,
	}

	return hierarchy[creatorRole] > hierarchy[targetRole]
}

// SetupFinanceRoutes registers all finance-related routes
func SetupFinanceRoutes(router *gin.RouterGroup, db *gorm.DB) {
	// Family Management
	families := router.Group("/finance/families")
	{
		families.GET("", ListFamilies(db))
		families.POST("", middleware.RequireRole("admin", "institute_owner", "business_owner"), CreateFamily(db))
		families.GET("/:id", GetFamily(db))
		families.PUT("/:id", UpdateFamily(db))
		families.DELETE("/:id", middleware.RequireRole("admin", "institute_owner"), DeleteFamily(db))
		families.GET("/:id/ledger", GetFamilyLedger(db))
	}

	// Ledger
	ledger := router.Group("/finance/ledger")
	{
		ledger.GET("/:family_id", GetFamilyLedger(db))
	}

	// Invoice Management
	invoices := router.Group("/finance/invoices")
	{
		invoices.GET("", ListInvoices(db))
		invoices.POST("", middleware.RequireRole("admin", "institute_owner"), CreateInvoice(db))
		invoices.GET("/:id", GetInvoice(db))
		invoices.POST("/:id/send", middleware.RequireRole("admin", "institute_owner"), SendInvoice(db))
		invoices.POST("/:id/cancel", middleware.RequireRole("admin", "institute_owner"), CancelInvoice(db))
		invoices.GET("/:id/pdf", GetInvoicePDF(db))
	}

	// Payment Processing
	payments := router.Group("/finance/payments")
	{
		payments.GET("", ListPayments(db))
		payments.POST("", middleware.RequireRole("admin", "institute_owner"), CreatePayment(db))
		payments.GET("/:id", GetPayment(db))
		payments.POST("/:id/refund", middleware.RequireRole("admin", "institute_owner", "business_owner"), ProcessPaymentRefund(db))
		payments.GET("/:id/receipt", GetFinancePaymentReceipt(db))
	}

	// Financial Aid
	financialAid := router.Group("/finance/financial-aid")
	{
		financialAid.GET("", ListFinancialAid(db))
		financialAid.POST("", CreateFinancialAid(db))
		financialAid.GET("/:id", GetFinancialAid(db))
		financialAid.POST("/:id/submit", SubmitFinancialAid(db))
		financialAid.PUT("/:id/review", middleware.RequireRole("admin", "institute_owner"), ReviewFinancialAid(db))
		financialAid.POST("/:id/disburse", middleware.RequireRole("admin", "institute_owner"), DisburseFinancialAid(db))
	}

	// Delinquency Management
	delinquency := router.Group("/finance/delinquency")
	{
		delinquency.GET("/report", middleware.RequireRole("admin", "institute_owner", "business_owner"), GetDelinquencyReport(db))
		delinquency.POST("/families/:family_id/fee", middleware.RequireRole("admin", "institute_owner"), ApplyDelinquencyFee(db))
		delinquency.PUT("/families/:family_id/status", middleware.RequireRole("admin", "institute_owner"), UpdateDelinquencyStatus(db))
	}

	// Donor CRM
	donors := router.Group("/finance/donors")
	{
		donors.GET("", ListDonors(db))
		donors.POST("", middleware.RequireRole("admin", "institute_owner"), CreateDonor(db))
		donors.GET("/:id", GetDonor(db))
		donors.PUT("/:id", middleware.RequireRole("admin", "institute_owner"), UpdateDonor(db))
		donors.DELETE("/:id", middleware.RequireRole("admin", "institute_owner"), DeleteDonor(db))
	}

	// Donations
	donations := router.Group("/finance/donations")
	{
		donations.GET("", ListDonations(db))
		donations.POST("", middleware.RequireRole("admin", "institute_owner"), CreateDonation(db))
		donations.GET("/:id", GetDonation(db))
		donations.POST("/:id/receipt", middleware.RequireRole("admin", "institute_owner"), SendDonationReceipt(db))
	}

	// Campaigns
	campaigns := router.Group("/finance/campaigns")
	{
		campaigns.GET("", ListCampaigns(db))
		campaigns.POST("", middleware.RequireRole("admin", "institute_owner"), CreateFundraisingCampaign(db))
		campaigns.GET("/:id", GetCampaign(db))
		campaigns.PUT("/:id", middleware.RequireRole("admin", "institute_owner"), UpdateCampaign(db))
		campaigns.PUT("/:id/status", middleware.RequireRole("admin", "institute_owner"), UpdateCampaignStatus(db))
		campaigns.DELETE("/:id", middleware.RequireRole("admin", "institute_owner"), DeleteCampaign(db))
	}

	// Financial Reports
	reports := router.Group("/finance/reports")
	{
		reports.GET("", middleware.RequireRole("admin", "institute_owner", "business_owner"), GetFinancialReports(db))
	}
}

// SetupAcademicRoutes registers all academic module routes
func SetupAcademicRoutes(protected *gin.RouterGroup, db *gorm.DB) {
	// Apply academic read-only middleware to all academic routes
	academic := protected.Group("/")
	academic.Use(middleware.EnforceAcademicReadOnly(db))
	{
		// Courses
		academic.GET("/courses", GetCourses(db))
		academic.GET("/courses/:id", GetCourse(db))
		academic.POST("/courses", middleware.RequireRole("teacher", "admin", "institute_owner"), CreateCourse(db))
		academic.PUT("/courses/:id", middleware.RequireRole("teacher", "admin", "institute_owner"), UpdateCourse(db))
		academic.DELETE("/courses/:id", middleware.RequireRole("admin", "institute_owner"), DeleteCourse(db))

		// Gradebook
		academic.GET("/gradebook", GetGradebookEntries(db))
		academic.GET("/gradebook/:id", GetGradebookEntry(db))
		academic.POST("/gradebook", middleware.RequireRole("teacher", "admin"), CreateGradebookEntry(db))
		academic.PUT("/gradebook/:id", middleware.RequireRole("teacher", "admin"), UpdateGradebookEntry(db))
		academic.DELETE("/gradebook/:id", middleware.RequireRole("teacher", "admin"), DeleteGradebookEntry(db))

		// Student Grades
		academic.GET("/students/:student_id/grades", GetStudentGrades(db))
		academic.GET("/students/:student_id/grade-summary", GetStudentGradeSummary(db))

		// GPA & Class Rankings
		academic.POST("/gpa/calculate", middleware.RequireRole("teacher", "admin", "institute_owner"), CalculateGPA(db))
		academic.GET("/class-rankings", GetClassRankings(db))
		academic.POST("/class-rankings/calculate", middleware.RequireRole("admin", "institute_owner"), CalculateClassRankings(db))

		// Transcripts
		protected.GET("/transcripts/:student_id", GetTranscript(db))
		protected.POST("/transcripts/generate", middleware.RequireRole("admin", "institute_owner"), GenerateTranscript(db))

		// Report Cards
		academic.GET("/report-cards", GetReportCards(db))
		academic.GET("/report-cards/:id", GetReportCard(db))
		academic.POST("/report-cards", middleware.RequireRole("teacher", "admin"), CreateReportCard(db))
		academic.POST("/report-cards/:id/publish", middleware.RequireRole("admin", "institute_owner"), PublishReportCard(db))
		academic.POST("/report-cards/:id/entries", middleware.RequireRole("teacher", "admin"), AddReportCardEntry(db))

		// Standards
		academic.GET("/standards", GetStandards(db))
		academic.GET("/standards/:id", GetStandard(db))
		academic.POST("/standards", middleware.RequireRole("teacher", "admin", "institute_owner"), CreateStandard(db))

		// Standards-Based Grading
		academic.GET("/students/:student_id/standards-grades", GetStandardsBasedGrades(db))
		academic.POST("/standards-grades", middleware.RequireRole("teacher", "admin"), CreateStandardsBasedGrade(db))

		// Grade Scales
		academic.GET("/grade-scales", GetGradeScales(db))
		academic.GET("/grade-scales/:id", GetGradeScale(db))
		academic.POST("/grade-scales", middleware.RequireRole("admin", "institute_owner"), CreateGradeScale(db))

		// Academic Terms
		academic.GET("/academic-terms", GetAcademicTerms(db))
		academic.POST("/academic-terms", middleware.RequireRole("admin", "institute_owner"), CreateAcademicTerm(db))

		// Schedules
		academic.GET("/schedules", GetSchedules(db))
		academic.GET("/schedules/:id", GetSchedule(db))
		academic.GET("/students/:student_id/schedule", GetStudentSchedule(db))

		// IEPs (Individualized Education Programs)
		academic.GET("/ieps", GetIEPs(db))
		academic.GET("/ieps/:id", GetIEP(db))
		academic.POST("/ieps", middleware.RequireRole("teacher", "admin", "institute_owner"), CreateIEP(db))

		// Student Notes
		academic.GET("/students/:student_id/notes", GetStudentNotes(db))
		academic.POST("/student-notes", middleware.RequireRole("teacher", "admin"), CreateStudentNote(db))

		// Grade Analytics
		academic.GET("/analytics/grades", middleware.RequireRole("teacher", "admin", "institute_owner"), GetGradeAnalytics(db))
	}
}
