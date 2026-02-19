package workers

import (
	"context"
	"fmt"
	"log"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/google/uuid"
	"github.com/sis/backend/internal/models"
	"github.com/sis/backend/internal/messaging"
	"gorm.io/gorm"
)

// FinanceWorker handles automated finance operations
type FinanceWorker struct {
	db                *gorm.DB
	notificationSvc   *messaging.NotificationService
	interval          time.Duration
	invoiceGenTime    string // Time of day to run invoice generation (HH:MM)
	delinquencyTime   string // Time of day to run delinquency checks
	reminderTime      string // Time of day to send payment reminders
	ctx               context.Context
	cancel            context.CancelFunc
	shutdownChan      chan os.Signal
	isRunning         bool
	metrics           FinanceWorkerMetrics
}

// FinanceWorkerMetrics tracks worker performance
type FinanceWorkerMetrics struct {
	InvoicesGenerated   int64
	LateFeesApplied     int64
	RemindersSent       int64
	PaymentsRetried     int64
	PaymentsFailed      int64
	LastRunTime         time.Time
	LastInvoiceGenTime  time.Time
	LastDelinquencyTime time.Time
	LastReminderTime    time.Time
}

// FinanceWorkerConfig holds configuration for the finance worker
type FinanceWorkerConfig struct {
	PollInterval      time.Duration
	InvoiceGenTime    string // HH:MM format
	DelinquencyTime   string
	ReminderTime      string
	ShutdownTimeout   time.Duration
}

// DefaultFinanceWorkerConfig returns default configuration
func DefaultFinanceWorkerConfig() FinanceWorkerConfig {
	return FinanceWorkerConfig{
		PollInterval:    5 * time.Minute, // Check every 5 minutes
		InvoiceGenTime:  "01:00",         // 1:00 AM
		DelinquencyTime: "02:00",         // 2:00 AM
		ReminderTime:    "09:00",         // 9:00 AM
		ShutdownTimeout: 30 * time.Second,
	}
}

// FinanceWorkerFromEnv creates config from environment variables
func FinanceWorkerFromEnv() FinanceWorkerConfig {
	config := DefaultFinanceWorkerConfig()

	if val := os.Getenv("FINANCE_WORKER_INTERVAL"); val != "" {
		if d, err := time.ParseDuration(val); err == nil {
			config.PollInterval = d
		}
	}
	if val := os.Getenv("FINANCE_INVOICE_GEN_TIME"); val != "" {
		config.InvoiceGenTime = val
	}
	if val := os.Getenv("FINANCE_DELINQUENCY_TIME"); val != "" {
		config.DelinquencyTime = val
	}
	if val := os.Getenv("FINANCE_REMINDER_TIME"); val != "" {
		config.ReminderTime = val
	}

	return config
}

// NewFinanceWorker creates a new finance worker
func NewFinanceWorker(
	db *gorm.DB,
	notificationSvc *messaging.NotificationService,
	config FinanceWorkerConfig,
) *FinanceWorker {
	ctx, cancel := context.WithCancel(context.Background())

	return &FinanceWorker{
		db:              db,
		notificationSvc: notificationSvc,
		interval:        config.PollInterval,
		invoiceGenTime:  config.InvoiceGenTime,
		delinquencyTime: config.DelinquencyTime,
		reminderTime:    config.ReminderTime,
		ctx:             ctx,
		cancel:          cancel,
		shutdownChan:    make(chan os.Signal, 1),
		metrics:         FinanceWorkerMetrics{},
	}
}

// Start begins the finance worker loop
func (w *FinanceWorker) Start() {
	if w.isRunning {
		log.Println("Finance worker is already running")
		return
	}

	w.isRunning = true
	log.Printf("Finance worker started (interval: %v)", w.interval)
	log.Printf("  - Invoice generation at: %s", w.invoiceGenTime)
	log.Printf("  - Delinquency check at: %s", w.delinquencyTime)
	log.Printf("  - Payment reminders at: %s", w.reminderTime)

	// Setup signal handling for graceful shutdown
	signal.Notify(w.shutdownChan, syscall.SIGINT, syscall.SIGTERM)

	// Start the scheduling loop
	go w.run()

	// Wait for shutdown signal
	go w.handleShutdown()
}

// run contains the main scheduling loop
func (w *FinanceWorker) run() {
	ticker := time.NewTicker(w.interval)
	defer ticker.Stop()

	// Run immediately on start
	w.checkScheduledTasks()

	for {
		select {
		case <-ticker.C:
			w.checkScheduledTasks()

		case <-w.ctx.Done():
			log.Println("Finance worker: context cancelled, stopping poll loop")
			return
		}
	}
}

// handleShutdown handles graceful shutdown on signals
func (w *FinanceWorker) handleShutdown() {
	<-w.shutdownChan
	log.Println("Finance worker: shutdown signal received")
	w.Stop()
}

// Stop gracefully stops the worker
func (w *FinanceWorker) Stop() {
	if !w.isRunning {
		return
	}

	log.Println("Finance worker: stopping...")
	w.cancel()
	w.isRunning = false
	log.Println("Finance worker: stopped")
}

// checkScheduledTasks checks if any scheduled tasks should run
func (w *FinanceWorker) checkScheduledTasks() {
	now := time.Now()
	currentTime := now.Format("15:04")
	currentDate := now.Format("2006-01-02")

	// Check invoice generation
	if currentTime == w.invoiceGenTime {
		lastRun := w.metrics.LastInvoiceGenTime.Format("2006-01-02")
		if lastRun != currentDate {
			log.Println("Finance worker: running scheduled invoice generation")
			w.GenerateScheduledInvoices()
			w.metrics.LastInvoiceGenTime = now
		}
	}

	// Check delinquency processing
	if currentTime == w.delinquencyTime {
		lastRun := w.metrics.LastDelinquencyTime.Format("2006-01-02")
		if lastRun != currentDate {
			log.Println("Finance worker: running scheduled delinquency processing")
			w.ProcessDelinquencies()
			w.metrics.LastDelinquencyTime = now
		}
	}

	// Check payment reminders
	if currentTime == w.reminderTime {
		lastRun := w.metrics.LastReminderTime.Format("2006-01-02")
		if lastRun != currentDate {
			log.Println("Finance worker: running scheduled payment reminders")
			w.SendPaymentReminders()
			w.metrics.LastReminderTime = now
		}
	}

	// Always check for failed payment retries
	w.RetryFailedPayments()

	w.metrics.LastRunTime = now
}

// ============================================
// INVOICE GENERATION
// ============================================

// GenerateScheduledInvoices generates invoices based on fee schedules
func (w *FinanceWorker) GenerateScheduledInvoices() {
	log.Println("Finance worker: generating scheduled invoices...")

	// Find all fee schedule payments due today
	today := time.Now().Format("2006-01-02")

	var schedulePayments []models.FeeSchedulePayment
	if err := w.db.Where("due_date = ? AND status = ? AND invoice_id IS NULL", today, "pending").
		Preload("Schedule").Find(&schedulePayments).Error; err != nil {
		log.Printf("Finance worker: failed to fetch schedule payments: %v", err)
		return
	}

	log.Printf("Finance worker: found %d scheduled payments to invoice", len(schedulePayments))

	for _, payment := range schedulePayments {
		if err := w.generateInvoiceForSchedulePayment(&payment); err != nil {
			log.Printf("Finance worker: failed to generate invoice for payment %s: %v", payment.ID, err)
		} else {
			w.metrics.InvoicesGenerated++
		}
	}

	log.Printf("Finance worker: invoice generation complete. Generated %d invoices", w.metrics.InvoicesGenerated)
}

func (w *FinanceWorker) generateInvoiceForSchedulePayment(payment *models.FeeSchedulePayment) error {
	if payment.Schedule == nil {
		return fmt.Errorf("schedule not loaded for payment %s", payment.ID)
	}
	schedule := payment.Schedule

	// Get family details
	var family models.Family
	if err := w.db.Where("id = ?", schedule.FamilyID).First(&family).Error; err != nil {
		return fmt.Errorf("family not found: %w", err)
	}

	// Get school ID from family
	schoolID := family.SchoolID
	tenantID := family.TenantID

	// Generate invoice number
	invoiceNumber, err := w.generateInvoiceNumber()
	if err != nil {
		return fmt.Errorf("failed to generate invoice number: %w", err)
	}

	dueDate := time.Now().AddDate(0, 0, 30) // 30 days from now

	// Get fee structure details for line items
	var lineItems []models.InvoiceLineItem
	description := fmt.Sprintf("Scheduled Payment %d of %d - %s", 
		payment.PaymentNumber, schedule.NumberOfPayments, schedule.Name)

	// Create a single line item for the scheduled payment
	lineItem := models.InvoiceLineItem{
		LineNumber:  1,
		Description: description,
		Quantity:    1,
		UnitPrice:   payment.Amount,
		Subtotal:    payment.Amount,
		TotalAmount: payment.Amount,
	}
	lineItems = append(lineItems, lineItem)

	invoice := models.Invoice{
		TenantID:      tenantID,
		SchoolID:      schoolID,
		FamilyID:      schedule.FamilyID,
		InvoiceNumber: invoiceNumber,
		InvoiceDate:   time.Now(),
		DueDate:       dueDate,
		AcademicYear:  schedule.AcademicYear,
		Term:          schedule.Term,
		Subtotal:      payment.Amount,
		TotalAmount:   payment.Amount,
		BalanceDue:    payment.Amount,
		Currency:      payment.Currency,
		Status:        models.InvoiceStatusDraft,
		ScheduleID:    &schedule.ID,
		LineItems:     lineItems,
	}

	if err := w.db.Create(&invoice).Error; err != nil {
		return fmt.Errorf("failed to create invoice: %w", err)
	}

	// Update schedule payment with invoice ID
	payment.InvoiceID = &invoice.ID
	if err := w.db.Save(payment).Error; err != nil {
		log.Printf("Finance worker: failed to update schedule payment: %v", err)
	}

	// Create ledger entry
	var currentBalance float64
	w.db.Model(&models.Family{}).Where("id = ?", schedule.FamilyID).
		Select("current_balance").Row().Scan(&currentBalance)

	ledgerEntry := models.FamilyLedger{
		FamilyID:       schedule.FamilyID,
		EntryType:      models.LedgerEntryCharge,
		EntryDate:      time.Now(),
		Description:    fmt.Sprintf("Scheduled payment invoice %s", invoiceNumber),
		Amount:         payment.Amount,
		Debit:          payment.Amount,
		RunningBalance: currentBalance + payment.Amount,
		ReferenceType:  "scheduled_invoice",
		ReferenceID:    &invoice.ID,
		InvoiceNumber:  &invoiceNumber,
		AcademicYear:   schedule.AcademicYear,
		Term:           schedule.Term,
		CreatedBy:      uuid.Nil, // System generated
	}
	w.db.Create(&ledgerEntry)

	// Update family balance
	w.db.Model(&models.Family{}).Where("id = ?", schedule.FamilyID).
		Update("current_balance", currentBalance+payment.Amount)

	// Send notification if auto-pay is enabled
	if schedule.AutoPayEnabled && schedule.AutoPayMethodID != nil {
		// TODO: Process auto-payment
		log.Printf("Finance worker: auto-pay enabled for family %s", family.ID)
	} else {
		// Send invoice notification
		w.sendInvoiceNotification(&invoice, &family)
	}

	return nil
}

func (w *FinanceWorker) generateInvoiceNumber() (string, error) {
	var count int64
	w.db.Model(&models.Invoice{}).Count(&count)
	year := time.Now().Year()
	return fmt.Sprintf("INV-%d-%06d", year, count+1), nil
}

func (w *FinanceWorker) sendInvoiceNotification(invoice *models.Invoice, family *models.Family) {
	// TODO: Send notification via RabbitMQ
	log.Printf("Finance worker: would send invoice notification to %s for invoice %s", 
		family.BillingEmail, invoice.InvoiceNumber)
}

// ============================================
// DELINQUENCY PROCESSING
// ============================================

// ProcessDelinquencies checks for overdue invoices and applies late fees
func (w *FinanceWorker) ProcessDelinquencies() {
	log.Println("Finance worker: processing delinquencies...")

	// Find all overdue invoices
	today := time.Now()

	var overdueInvoices []models.Invoice
	if err := w.db.Where("status IN (?, ?) AND due_date < ?", 
		models.InvoiceStatusSent, models.InvoiceStatusPartial, today).
		Preload("Family").Find(&overdueInvoices).Error; err != nil {
		log.Printf("Finance worker: failed to fetch overdue invoices: %v", err)
		return
	}

	log.Printf("Finance worker: found %d overdue invoices", len(overdueInvoices))

	// Group by family and update delinquency status
	familyMap := make(map[uuid.UUID]*models.Family)
	for _, invoice := range overdueInvoices {
		if invoice.Family != nil {
			familyMap[invoice.FamilyID] = invoice.Family
		}

		// Calculate days past due
		daysPastDue := int(today.Sub(invoice.DueDate).Hours() / 24)

		// Update invoice viewed status if overdue
		if daysPastDue > 0 {
			w.db.Model(&models.Invoice{}).Where("id = ?", invoice.ID).
				Update("status", models.InvoiceStatusOverdue)
		}

		// Apply delinquency rules
		w.applyDelinquencyRules(&invoice, daysPastDue)
	}

	// Update family delinquency statuses
	for familyID, family := range familyMap {
		maxDaysPastDue := 0
		var totalOverdue float64

		var familyInvoices []models.Invoice
		w.db.Where("family_id = ? AND status IN (?)", familyID, 
			[]models.InvoiceStatus{models.InvoiceStatusSent, models.InvoiceStatusPartial, models.InvoiceStatusOverdue}).
			Find(&familyInvoices)

		for _, inv := range familyInvoices {
			daysPastDue := int(today.Sub(inv.DueDate).Hours() / 24)
			if daysPastDue > maxDaysPastDue {
				maxDaysPastDue = daysPastDue
			}
			if daysPastDue > 0 {
				totalOverdue += inv.BalanceDue
			}
		}

		// Update family delinquency status
		delinquencyStatus := "current"
		if maxDaysPastDue >= 90 {
			delinquencyStatus = "collections"
		} else if maxDaysPastDue >= 30 {
			delinquencyStatus = "delinquent"
		} else if maxDaysPastDue > 0 {
			delinquencyStatus = "warning"
		}

		updates := map[string]interface{}{
			"days_past_due":   maxDaysPastDue,
			"current_balance": totalOverdue,
		}

		if delinquencyStatus != family.DelinquencyStatus {
			updates["delinquency_status"] = delinquencyStatus
			if delinquencyStatus == "delinquent" {
				updates["delinquent_since"] = today
			}
		}

		w.db.Model(&models.Family{}).Where("id = ?", familyID).Updates(updates)
	}

	log.Printf("Finance worker: delinquency processing complete. Applied %d late fees", w.metrics.LateFeesApplied)
}

func (w *FinanceWorker) applyDelinquencyRules(invoice *models.Invoice, daysPastDue int) {
	// Get active delinquency rules for the school
	var rules []models.DelinquencyRule
	if err := w.db.Where("school_id = ? AND is_active = ? AND ? >= days_overdue", 
		invoice.SchoolID, true, daysPastDue).
		Order("priority DESC, days_overdue DESC").Find(&rules).Error; err != nil {
		log.Printf("Finance worker: failed to fetch delinquency rules: %v", err)
		return
	}

	for _, rule := range rules {
		// Check if rule has already been applied to this invoice
		var actionCount int64
		w.db.Model(&models.DelinquencyAction{}).Where("invoice_id = ? AND rule_id = ?", 
			invoice.ID, rule.ID).Count(&actionCount)

		if actionCount > 0 && rule.ApplyOnce {
			continue // Rule already applied and should only apply once
		}

		// Check recurring interval if applicable
		if rule.ApplyRecurring && actionCount > 0 {
			var lastAction models.DelinquencyAction
			w.db.Where("invoice_id = ? AND rule_id = ?", invoice.ID, rule.ID).
				Order("created_at DESC").First(&lastAction)

			daysSinceLastAction := int(time.Since(lastAction.CreatedAt).Hours() / 24)
			if daysSinceLastAction < rule.RecurringInterval {
				continue // Not enough time has passed for recurring fee
			}
		}

		// Calculate late fee amount
		var feeAmount float64
		switch rule.FeeType {
		case "flat":
			feeAmount = rule.FeeAmount
		case "percentage":
			feeAmount = invoice.BalanceDue * (rule.FeePercentage / 100)
			if rule.MaxFeeAmount != nil && feeAmount > *rule.MaxFeeAmount {
				feeAmount = *rule.MaxFeeAmount
			}
		}

		// Apply the late fee
		if feeAmount > 0 {
			w.applyLateFee(invoice, &rule, feeAmount)
		}

		// Send notification if configured
		if rule.SendNotification {
			w.sendDelinquencyNotification(invoice, &rule)
		}

		// Record the action
		action := models.DelinquencyAction{
			RuleID:     rule.ID,
			FamilyID:   invoice.FamilyID,
			InvoiceID:  invoice.ID,
			ActionType: "late_fee",
			Amount:     feeAmount,
			Status:     "completed",
		}
		w.db.Create(&action)

		w.metrics.LateFeesApplied++

		// Only apply the highest priority rule if it's a one-time fee
		if rule.ApplyOnce {
			break
		}
	}
}

func (w *FinanceWorker) applyLateFee(invoice *models.Invoice, rule *models.DelinquencyRule, amount float64) {
	log.Printf("Finance worker: applying late fee of %.2f to invoice %s", amount, invoice.InvoiceNumber)

	// Get or create late fee category
	var category models.ChargeCategory
	if err := w.db.Where("code = ? AND school_id = ?", "LATE_FEE", invoice.SchoolID).First(&category).Error; err != nil {
		log.Printf("Finance worker: late fee category not found for school %s", invoice.SchoolID)
		return
	}

	// Add line item to invoice
	lineItem := models.InvoiceLineItem{
		InvoiceID:   invoice.ID,
		LineNumber:  len(invoice.LineItems) + 1,
		Description: fmt.Sprintf("Late Fee - %s", rule.Name),
		CategoryID:  category.ID,
		Quantity:    1,
		UnitPrice:   amount,
		Subtotal:    amount,
		TotalAmount: amount,
	}

	if err := w.db.Create(&lineItem).Error; err != nil {
		log.Printf("Finance worker: failed to create late fee line item: %v", err)
		return
	}

	// Update invoice totals
	newTotal := invoice.TotalAmount + amount
	newBalance := invoice.BalanceDue + amount

	w.db.Model(&models.Invoice{}).Where("id = ?", invoice.ID).Updates(map[string]interface{}{
		"subtotal":         invoice.Subtotal + amount,
		"total_amount":     newTotal,
		"balance_due":      newBalance,
		"late_fee_applied": true,
		"late_fee_amount":  invoice.LateFeeAmount + amount,
	})
}

func (w *FinanceWorker) sendDelinquencyNotification(invoice *models.Invoice, rule *models.DelinquencyRule) {
	// TODO: Send notification via RabbitMQ
	log.Printf("Finance worker: would send delinquency notification for invoice %s (rule: %s)",
		invoice.InvoiceNumber, rule.Name)
}

// ============================================
// PAYMENT REMINDERS
// ============================================

// SendPaymentReminders sends reminders for upcoming and overdue payments
func (w *FinanceWorker) SendPaymentReminders() {
	log.Println("Finance worker: sending payment reminders...")

	today := time.Now()

	// Find upcoming payments (due in 3 days)
	upcomingDate := today.AddDate(0, 0, 3).Format("2006-01-02")
	var upcomingPayments []models.FeeSchedulePayment

	if err := w.db.Where("due_date = ? AND status = ? AND reminder_sent_at IS NULL", 
		upcomingDate, "pending").
		Preload("Schedule.Family").Find(&upcomingPayments).Error; err != nil {
		log.Printf("Finance worker: failed to fetch upcoming payments: %v", err)
	} else {
		for _, payment := range upcomingPayments {
			if payment.Schedule != nil && payment.Schedule.Family != nil {
				w.sendUpcomingPaymentReminder(&payment, payment.Schedule.Family)
				w.db.Model(&payment).Update("reminder_sent_at", today)
				w.metrics.RemindersSent++
			}
		}
	}

	// Find overdue invoices that haven't received notice
	overdueDate := today.AddDate(0, 0, -7).Format("2006-01-02")
	var overdueInvoices []models.Invoice

	if err := w.db.Where("due_date <= ? AND status = ? AND late_fee_applied = ?", 
		overdueDate, models.InvoiceStatusOverdue, false).
		Preload("Family").Find(&overdueInvoices).Error; err != nil {
		log.Printf("Finance worker: failed to fetch overdue invoices: %v", err)
	} else {
		for _, invoice := range overdueInvoices {
			if invoice.Family != nil {
				w.sendOverduePaymentNotice(&invoice, invoice.Family)
				w.db.Model(&models.Family{}).Where("id = ?", invoice.FamilyID).
					Update("delinquency_notices_sent", 
						invoice.Family.DelinquencyNoticesSent+1)
				w.metrics.RemindersSent++
			}
		}
	}

	log.Printf("Finance worker: sent %d payment reminders", w.metrics.RemindersSent)
}

func (w *FinanceWorker) sendUpcomingPaymentReminder(payment *models.FeeSchedulePayment, family *models.Family) {
	// TODO: Send notification via RabbitMQ
	log.Printf("Finance worker: would send upcoming payment reminder to %s for payment due %s",
		family.BillingEmail, payment.DueDate)
}

func (w *FinanceWorker) sendOverduePaymentNotice(invoice *models.Invoice, family *models.Family) {
	// TODO: Send notification via RabbitMQ
	log.Printf("Finance worker: would send overdue notice to %s for invoice %s",
		family.BillingEmail, invoice.InvoiceNumber)
}

// ============================================
// FAILED PAYMENT RETRY
// ============================================

// RetryFailedPayments attempts to retry failed payments
func (w *FinanceWorker) RetryFailedPayments() {
	// Find payments that failed and are eligible for retry
	var failedPayments []models.Payment

	if err := w.db.Where("status IN (?, ?) AND retry_count < max_retries AND (next_retry_at IS NULL OR next_retry_at <= ?)",
		"failed", "pending", time.Now()).
		Preload("Family").Find(&failedPayments).Error; err != nil {
		log.Printf("Finance worker: failed to fetch failed payments: %v", err)
		return
	}

	for _, payment := range failedPayments {
		if err := w.retryPayment(&payment); err != nil {
			log.Printf("Finance worker: failed to retry payment %s: %v", payment.ID, err)
			w.metrics.PaymentsFailed++
		} else {
			w.metrics.PaymentsRetried++
		}
	}
}

func (w *FinanceWorker) retryPayment(payment *models.Payment) error {
	log.Printf("Finance worker: retrying payment %s (attempt %d/%d)", 
		payment.PaymentNumber, payment.RetryCount+1, payment.MaxRetries)

	// Update retry count and next retry time
	payment.RetryCount++
	nextRetry := time.Now().Add(time.Duration(payment.RetryCount) * 24 * time.Hour)
	payment.NextRetryAt = &nextRetry

	if err := w.db.Save(payment).Error; err != nil {
		return fmt.Errorf("failed to update payment retry status: %w", err)
	}

	// TODO: Implement actual payment retry logic based on payment method
	// This would integrate with the payment service to retry the charge

	return nil
}

// ============================================
// WALLET AUTO-REPLENISH
// ============================================

// ProcessWalletAutoReplenish processes auto-replenish for digital wallets
func (w *FinanceWorker) ProcessWalletAutoReplenish() {
	var wallets []models.DigitalWallet

	if err := w.db.Where("is_active = ? AND is_frozen = ? AND auto_replenish_enabled = ? AND balance < auto_replenish_threshold",
		true, false, true).Preload("Family").Find(&wallets).Error; err != nil {
		log.Printf("Finance worker: failed to fetch wallets for auto-replenish: %v", err)
		return
	}

	for _, wallet := range wallets {
		log.Printf("Finance worker: auto-replenishing wallet for family %s", wallet.FamilyID)

		// TODO: Process auto-replenishment payment
		// This would create a payment using the stored payment method
	}
}

// ============================================
// METRICS AND STATUS
// ============================================

// GetMetrics returns current worker metrics
func (w *FinanceWorker) GetMetrics() FinanceWorkerMetrics {
	return w.metrics
}

// IsRunning returns whether the worker is running
func (w *FinanceWorker) IsRunning() bool {
	return w.isRunning
}

// ============================================
// STANDALONE MODE
// ============================================

// NewDefaultFinanceWorker creates a finance worker with default settings
func NewDefaultFinanceWorker(db *gorm.DB, notificationSvc *messaging.NotificationService) (*FinanceWorker, error) {
	config := FinanceWorkerFromEnv()
	return NewFinanceWorker(db, notificationSvc, config), nil
}

// RunStandalone runs the finance worker as a standalone process
func RunFinanceWorkerStandalone(db *gorm.DB, notificationSvc *messaging.NotificationService) {
	worker, err := NewDefaultFinanceWorker(db, notificationSvc)
	if err != nil {
		log.Fatalf("Failed to create finance worker: %v", err)
	}

	worker.Start()

	// Block forever
	select {}
}
