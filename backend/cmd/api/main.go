package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/joho/godotenv"
	"github.com/sis/backend/internal/config"
	"github.com/sis/backend/internal/database"
	"github.com/sis/backend/internal/handlers"
	"github.com/sis/backend/internal/infrastructure"
	"github.com/sis/backend/internal/messaging"
	"github.com/sis/backend/internal/middleware"
	"github.com/sis/backend/internal/payments"
	"github.com/sis/backend/internal/rbac"
	"github.com/sis/backend/internal/websocket"
)

func main() {
	// Load environment variables
	if err := godotenv.Load("../../.env"); err != nil {
		log.Println("No .env file found, using system environment")
	}

	// Initialize configuration
	cfg := config.Load()

	// Initialize database
	db, err := database.Connect(cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("Failed to connect to database: %v", err)
	}

	// Initialize Multi-Tenancy Resolver
	resolver := infrastructure.NewTenantDBResolver(db)

	// Initialize Casbin RBAC
	if err := rbac.InitEnforcer(db); err != nil {
		log.Fatalf("Failed to initialize RBAC: %v", err)
	}
	rbac.SeedDefaultPolicies()

	// Initialize Payment Service
	providerConfig := &payments.ProviderConfig{
		StripeSecretKey:      cfg.Payments.StripeSecretKey,
		StripePublishableKey: cfg.Payments.StripePublishableKey,
		StripeWebhookSecret:  cfg.Payments.StripeWebhookSecret,
		PayPalClientID:       cfg.Payments.PayPalClientID,
		PayPalClientSecret:   cfg.Payments.PayPalClientSecret,
		PayPalWebhookID:      cfg.Payments.PayPalWebhookID,
		PayPalSandbox:        cfg.Payments.PayPalSandbox,
	}

	if err := handlers.InitializePaymentService(db, providerConfig, cfg.BaseURL); err != nil {
		log.Printf("⚠️ Failed to initialize payment service: %v. Payment features will be disabled.", err)
	} else {
		log.Println("✅ Payment service initialized")
	}

	// Initialize RabbitMQ
	rabbitConfig := &messaging.RabbitMQConfig{
		URL:            cfg.RabbitMQURL,
		ReconnectDelay: 5 * time.Second,
		MaxRetries:     10,
	}

	rabbitMQ := messaging.NewRabbitMQ(rabbitConfig)
	if err := rabbitMQ.Connect(); err != nil {
		log.Printf("⚠️ Failed to connect to RabbitMQ: %v. Notifications will be disabled.", err)
		// Continue without RabbitMQ - notifications will be disabled
	} else {
		// Start reconnection listener
		rabbitMQ.StartReconnectListener()
		defer rabbitMQ.Close()
	}

	// Initialize notification service
	var notificationService *messaging.NotificationService
	var followUpScheduler *messaging.FollowUpScheduler

	if rabbitMQ.IsConnected() {
		notificationService = messaging.NewNotificationService(rabbitMQ, db)

		// Start notification consumer
		if err := notificationService.StartConsumer(); err != nil {
			log.Printf("⚠️ Failed to start notification consumer: %v", err)
		} else {
			defer notificationService.Stop()
		}

		// Initialize and start follow-up scheduler
		followUpScheduler = messaging.NewFollowUpScheduler(db, notificationService)
		followUpScheduler.Start()
		defer followUpScheduler.Stop()

		// Start auto-scheduler for new leads
		ctx, cancel := context.WithCancel(context.Background())
		defer cancel()
		go followUpScheduler.AutoScheduleFollowUps(ctx)

		log.Println("✅ Notification service and scheduler started")
	}

	// Initialize WebSocket hub
	wsHub := websocket.NewHub()
	go wsHub.Run()
	log.Println("✅ WebSocket hub started")

	// Create WebSocket handler
	wsHandler := handlers.NewWebSocketHandler(wsHub, cfg.JWTSecret)

	// Initialize Gin router
	if cfg.GinMode == "release" {
		gin.SetMode(gin.ReleaseMode)
	}

	r := gin.Default()

	// Global middleware
	r.Use(middleware.CORS())
	r.Use(middleware.RequestID())
	r.Use(infrastructure.TenantMiddleware(resolver)) // New Multi-Tenancy Middleware

	// Health check
	r.GET("/health", func(c *gin.Context) {
		status := "ok"
		rabbitStatus := "disconnected"
		if rabbitMQ.IsConnected() {
			rabbitStatus = "connected"
		}

		c.JSON(200, gin.H{
			"status":    status,
			"version":   "1.0.0",
			"rabbitmq":  rabbitStatus,
			"websocket": "enabled",
			"isolation": "schema-per-tenant",
		})
	})

	// WebSocket endpoint
	r.GET("/ws", wsHandler.HandleWebSocket)

	// API v1 routes
	v1 := r.Group("/api/v1")
	{
		// Public routes
		auth := v1.Group("/auth")
		{
			auth.POST("/login", handlers.Login(db, cfg))
			auth.POST("/register", handlers.Register(db, cfg))
			auth.POST("/refresh", handlers.RefreshToken(cfg))
		}

		// Public widget routes (no auth required)
		widget := v1.Group("/widget")
		{
			widget.GET("/:slug/config", handlers.GetWidgetConfig(db))
			widget.POST("/inquire", handlers.SubmitPublicInquiry(db))
			// Widget embed routes
			widget.GET("/:slug/script.js", handlers.GenerateWidgetScript(db))
			widget.GET("/:slug/styles.css", handlers.GenerateWidgetStyles(db))
			widget.GET("/:slug/form", handlers.ServeWidgetForm(db))
			widget.GET("/:slug/embed-config", handlers.GetWidgetEmbedConfig(db))
		}

		// Public applicant portal routes (magic link auth)
		applicant := v1.Group("/applicant")
		{
			applicant.POST("/request-access", handlers.RequestMagicLink(db))
			applicant.GET("/verify/:token", handlers.VerifyMagicLink(db))
			applicant.GET("/status", handlers.GetApplicantStatus(db))
			applicant.POST("/documents", handlers.SubmitApplicantDocument(db))
			// Additional applicant endpoints (session-based auth with X-Applicant-Token header)
			applicant.GET("/application", handlers.GetApplicantApplication(db))
			applicant.PUT("/application", handlers.UpdateApplicantApplication(db))
			applicant.GET("/documents", handlers.GetDocuments(db))
			applicant.DELETE("/documents/:docId", handlers.DeleteDocument(db))
			applicant.GET("/status-timeline", handlers.GetStatusTimeline(db))
			applicant.GET("/messages", handlers.GetMessages(db))
			applicant.POST("/messages", handlers.SendMessage(db))
			applicant.GET("/payments", handlers.GetPayments(db))
			applicant.POST("/payments/intent", handlers.CreateApplicantPaymentIntent(db))
			applicant.GET("/schedule", handlers.GetSchedule(db))
			applicant.POST("/schedule/request", handlers.RequestScheduleChange(db))
			applicant.GET("/checklist", handlers.GetChecklist(db))
		}

		// Agent Portal routes (public registration/login)
		agent := v1.Group("/agent")
		{
			agent.POST("/register", handlers.RegisterAgent(db))
			agent.POST("/login", handlers.LoginAgent(db))
			agent.POST("/magic-link", handlers.RequestAgentMagicLink(db))
			agent.GET("/verify/:token", handlers.VerifyAgentMagicLink(db))
			agent.GET("/materials", handlers.GetMarketingMaterials(db))
			// Protected agent routes (require agent session)
			agent.GET("/dashboard", handlers.GetAgentDashboard(db))
			agent.GET("/referrals", handlers.GetReferrals(db))
			agent.GET("/referrals/:id", handlers.GetReferral(db))
			agent.POST("/referrals", handlers.SubmitReferral(db))
			agent.GET("/commissions", handlers.GetCommissions(db))
			agent.GET("/payouts", handlers.GetPayouts(db))
			agent.POST("/payouts/request", handlers.RequestPayout(db))
		}

		// PayPal Return/Cancel URLs (public)
		v1.GET("/payments/paypal/return", handlers.CapturePayPalOrder(db))
		v1.GET("/payments/paypal/cancel", handlers.PayPalCancel(db))

		// Webhooks (public)
		webhooks := v1.Group("/webhooks")
		{
			webhooks.POST("/stripe", handlers.StripeWebhook(db))
			webhooks.POST("/paypal", handlers.PayPalWebhook(db))
		}

		// Protected routes
		protected := v1.Group("/")
		protected.Use(middleware.Auth(cfg.JWTSecret))
		// Note: Tenant Isolation is now handled by Global Middleware (TenantMiddleware)
		// protected.Use(middleware.TenantIsolation(db)) -> REMOVED
		{
			// Tenant/School management
			protected.GET("/tenants", middleware.RequireRole("business_owner"), handlers.GetTenants(db))
			protected.GET("/schools", handlers.GetSchools(db))
			protected.POST("/schools", middleware.RequireRole("business_owner", "campus_head"), handlers.CreateSchool(db))

			// User management
			protected.GET("/users", handlers.GetUsers(db))
			protected.POST("/users", middleware.RequireRole("admin", "institute_owner"), handlers.CreateUser(db))
			protected.PUT("/users/:id", middleware.RequireRole("admin", "institute_owner"), handlers.UpdateUser(db))
			protected.DELETE("/users/:id", middleware.RequireRole("admin"), handlers.RequestUserRemoval(db))

			// Approval workflows
			protected.GET("/approvals", middleware.RequireRole("institute_owner"), handlers.GetApprovals(db))
			protected.PUT("/approvals/:id", middleware.RequireRole("institute_owner"), handlers.ProcessApproval(db))

			// Notification configs
			protected.GET("/notification-configs", middleware.RequireRole("admin", "institute_owner"), handlers.GetNotificationConfigs(db))
			protected.PUT("/notification-configs/:channel", middleware.RequireRole("institute_owner"), handlers.UpdateNotificationConfig(db))

			// Subscription management
			protected.GET("/subscription", handlers.GetSubscription(db))
			protected.GET("/subscription/features", handlers.GetFeatures(db))

			// Lead Management (Admissions Pipeline)
			protected.GET("/leads", middleware.RequireRole("admin", "institute_owner"), handlers.GetLeads(db))
			protected.GET("/leads/stats", middleware.RequireRole("admin", "institute_owner"), handlers.GetLeadStats(db))
			protected.GET("/leads/online-users", middleware.RequireRole("admin", "institute_owner"), handlers.GetOnlineUsers(wsHub))
			protected.GET("/leads/import-template", middleware.RequireRole("admin", "institute_owner"), handlers.GetImportTemplate(db))
			protected.POST("/leads/check-duplicate", middleware.RequireRole("admin", "institute_owner"), handlers.CheckDuplicate(db))
			protected.GET("/leads/:id/duplicates", middleware.RequireRole("admin", "institute_owner"), handlers.GetPotentialDuplicates(db))
			protected.POST("/leads/merge", middleware.RequireRole("admin", "institute_owner"), handlers.MergeLeads(db))
			protected.GET("/leads/:id", middleware.RequireRole("admin", "institute_owner"), handlers.GetLead(db))
			protected.POST("/leads", middleware.RequireRole("admin", "institute_owner"), handlers.CreateLead(db, wsHub))
			protected.POST("/leads/import", middleware.RequireRole("admin", "institute_owner"), handlers.ImportLeads(db))
			protected.POST("/leads/import-preview", middleware.RequireRole("admin", "institute_owner"), handlers.PreviewLeads())
			protected.PUT("/leads/:id", middleware.RequireRole("admin", "institute_owner"), handlers.UpdateLead(db, wsHub))
			protected.PUT("/leads/:id/status", middleware.RequireRole("admin", "institute_owner"), handlers.UpdateLeadStatus(db, wsHub))
			protected.DELETE("/leads/:id", middleware.RequireRole("admin", "institute_owner"), handlers.DeleteLead(db, wsHub))

			// Reminder Management (if notification service is available)
			if followUpScheduler != nil && notificationService != nil {
				handlers.SetupReminderHandlers(protected, db, followUpScheduler, notificationService)
			}

			// Admissions Analytics
			protected.GET("/analytics/funnel", middleware.RequireRole("admin", "institute_owner", "business_owner"), handlers.GetFunnelAnalytics(db))
			protected.GET("/analytics/leads/timeline", middleware.RequireRole("admin", "institute_owner", "business_owner"), handlers.GetLeadsTimeline(db))
			protected.GET("/analytics/applications/breakdown", middleware.RequireRole("admin", "institute_owner", "business_owner"), handlers.GetApplicationsBreakdown(db))
			protected.GET("/analytics/conversions", middleware.RequireRole("admin", "institute_owner", "business_owner"), handlers.GetConversionMetrics(db))

			// Predictive Analytics
			protected.GET("/analytics/forecast", middleware.RequireRole("admin", "institute_owner", "business_owner"), handlers.GetForecast(db))
			protected.GET("/analytics/forecast/revenue", middleware.RequireRole("admin", "institute_owner", "business_owner"), handlers.GetRevenueForecast(db))
			protected.GET("/analytics/leads/at-risk", middleware.RequireRole("admin", "institute_owner", "business_owner"), handlers.GetAtRiskLeads(db))
			protected.GET("/analytics/leads/:id/conversion-probability", middleware.RequireRole("admin", "institute_owner", "business_owner"), handlers.GetLeadConversionProbability(db))
			protected.GET("/analytics/trends", middleware.RequireRole("admin", "institute_owner", "business_owner"), handlers.GetTrends(db))
			protected.GET("/analytics/seasonality", middleware.RequireRole("admin", "institute_owner", "business_owner"), handlers.GetSeasonality(db))
			protected.GET("/analytics/predictive-overview", middleware.RequireRole("admin", "institute_owner", "business_owner"), handlers.GetPredictiveOverview(db))

			// Applications (Enrollment)
			protected.GET("/applications", middleware.RequireRole("admin", "institute_owner"), handlers.GetApplications(db))
			protected.GET("/applications/:id", middleware.RequireRole("admin", "institute_owner"), handlers.GetApplication(db))
			protected.POST("/applications", middleware.RequireRole("admin", "institute_owner"), handlers.CreateApplication(db))
			protected.PUT("/applications/:id", middleware.RequireRole("admin", "institute_owner"), handlers.UpdateApplication(db))
			protected.POST("/applications/:id/submit", middleware.RequireRole("admin", "institute_owner"), handlers.SubmitApplication(db))
			protected.POST("/applications/:id/review", middleware.RequireRole("admin", "institute_owner"), handlers.ReviewApplication(db))

			// Application Documents
			protected.GET("/document-requirements", middleware.RequireRole("admin", "institute_owner"), handlers.GetDocumentRequirements(db))
			protected.GET("/applications/:id/documents", middleware.RequireRole("admin", "institute_owner"), handlers.GetApplicationDocuments(db))
			protected.POST("/applications/:id/documents", middleware.RequireRole("admin", "institute_owner"), handlers.UploadApplicationDocument(db))
			protected.DELETE("/applications/:id/documents/:docId", middleware.RequireRole("admin", "institute_owner"), handlers.DeleteApplicationDocument(db))

			// Form Templates
			protected.GET("/form-templates", middleware.RequireRole("admin", "institute_owner"), handlers.GetFormTemplates(db))
			protected.GET("/form-templates/:id", middleware.RequireRole("admin", "institute_owner"), handlers.GetFormTemplate(db))
			protected.POST("/form-templates", middleware.RequireRole("admin", "institute_owner"), handlers.CreateFormTemplate(db))
			protected.PUT("/form-templates/:id", middleware.RequireRole("admin", "institute_owner"), handlers.UpdateFormTemplate(db))

			// Provider Configuration (Payment & Communication)
			protected.GET("/providers/available", handlers.GetAvailableProviders(db))
			protected.GET("/providers/test/:id", middleware.RequireRole("business_owner", "institute_owner"), handlers.TestProviderConnection(db))

			// Payment Providers
			protected.GET("/payment-providers", middleware.RequireRole("business_owner", "institute_owner"), handlers.GetPaymentProviders(db))
			protected.POST("/payment-providers", middleware.RequireRole("business_owner"), handlers.CreatePaymentProvider(db))
			protected.PUT("/payment-providers/:id", middleware.RequireRole("business_owner"), handlers.UpdatePaymentProvider(db))
			protected.PUT("/payment-providers/:id/toggle", middleware.RequireRole("business_owner"), handlers.TogglePaymentProvider(db))
			protected.PUT("/payment-providers/:id/activate", middleware.RequireRole("institute_owner"), handlers.ActivatePaymentProviderForSchool(db))

			// Payment Processing
			protected.POST("/payments/intent", handlers.CreatePaymentIntent(db))
			protected.POST("/payments/confirm", handlers.ConfirmPayment(db))
			protected.GET("/payments/:id/status", handlers.GetPaymentStatus(db))
			protected.GET("/payments/:id/receipt", handlers.GetPaymentReceipt(db))
			protected.POST("/payments/:id/refund", middleware.RequireRole("business_owner", "institute_owner"), handlers.ProcessRefund(db))
			protected.GET("/payments/:id/refunds", middleware.RequireRole("admin", "institute_owner"), handlers.GetRefundHistory(db))
			protected.GET("/payments/history", handlers.GetPaymentHistory(db))
			protected.GET("/payments/methods", handlers.GetAvailablePaymentMethods(db))
			protected.POST("/payments/estimate", handlers.EstimateFees(db))
			protected.GET("/payments/application-fee/:id", handlers.GetApplicationFee(db))
			protected.GET("/applications/:id/payments", middleware.RequireRole("admin", "institute_owner"), handlers.GetApplicationPayments(db))

			// Communication Providers
			protected.GET("/communication-providers", middleware.RequireRole("business_owner", "institute_owner"), handlers.GetCommunicationProviders(db))
			protected.POST("/communication-providers", middleware.RequireRole("business_owner"), handlers.CreateCommunicationProvider(db))
			protected.PUT("/communication-providers/:id/toggle", middleware.RequireRole("business_owner"), handlers.ToggleCommunicationProvider(db))

			// Financial Management Module Routes
			handlers.SetupFinanceRoutes(protected, db)

			// Academic Module Routes
			handlers.SetupAcademicRoutes(protected, db)

			// Attendance Module Routes
			attendance := protected.Group("/attendance")
			handlers.SetupAttendanceHandlers(attendance, db)

			// Behavior Module Routes
			behavior := protected.Group("/behavior")
			handlers.SetupBehaviorHandlers(behavior, db)

			// Transport Module Routes
			transport := protected.Group("/transport")
			handlers.SetupTransportHandlers(transport, db)

			// Health Module Routes
			handlers.SetupHealthRoutes(protected, db)
		}
	}

	// Start server with graceful shutdown
	port := cfg.Port
	if port == "" {
		port = "8080"
	}

	// Create HTTP server
	srv := &http.Server{
		Addr:    ":" + port,
		Handler: r,
	}

	// Start server in goroutine
	go func() {
		log.Printf("🚀 SIS API Server starting on port %s", port)
		if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatalf("Failed to start server: %v", err)
		}
	}()

	// Wait for interrupt signal
	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)
	<-quit

	log.Println("🛑 Shutting down server...")

	// Graceful shutdown with timeout
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	if err := srv.Shutdown(ctx); err != nil {
		log.Fatalf("Server forced to shutdown: %v", err)
	}

	log.Println("✅ Server exited")
}
