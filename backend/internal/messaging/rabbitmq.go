package messaging

import (
	"encoding/json"
	"fmt"
	"log"
	"sync"
	"time"

	"github.com/google/uuid"
	"github.com/rabbitmq/amqp091-go"
)

const (
	// Exchange names
	NotificationsExchange     = "notifications"
	DelayedExchange           = "notifications.delayed"
	DeadLetterExchange        = "notifications.dlx"

	// Queue names
	NotificationsQueue        = "notifications.queue"
	DelayedQueue              = "notifications.delayed.queue"
	DeadLetterQueue           = "notifications.dlq"

	// Routing keys
	RoutingKeyNotification    = "notification"
	RoutingKeyDelayed         = "notification.delayed"
	RoutingKeyDeadLetter      = "notification.dead"
)

// RabbitMQConfig holds configuration for RabbitMQ connection
type RabbitMQConfig struct {
	URL           string
	ReconnectDelay time.Duration
	MaxRetries    int
}

// RabbitMQ manages the connection to RabbitMQ
type RabbitMQ struct {
	config     *RabbitMQConfig
	conn       *amqp091.Connection
	channel    *amqp091.Channel
	mu         sync.RWMutex
	isClosed   bool
	notifyClose chan *amqp091.Error
}

// NewRabbitMQ creates a new RabbitMQ connection manager
func NewRabbitMQ(config *RabbitMQConfig) *RabbitMQ {
	if config.ReconnectDelay == 0 {
		config.ReconnectDelay = 5 * time.Second
	}
	if config.MaxRetries == 0 {
		config.MaxRetries = 10
	}
	return &RabbitMQ{
		config:     config,
		isClosed:   false,
		notifyClose: make(chan *amqp091.Error, 1),
	}
}

// Connect establishes a connection to RabbitMQ and sets up exchanges and queues
func (r *RabbitMQ) Connect() error {
	r.mu.Lock()
	defer r.mu.Unlock()

	if r.isClosed {
		return fmt.Errorf("rabbitmq connection is closed")
	}

	conn, err := amqp091.Dial(r.config.URL)
	if err != nil {
		return fmt.Errorf("failed to connect to RabbitMQ: %w", err)
	}

	channel, err := conn.Channel()
	if err != nil {
		conn.Close()
		return fmt.Errorf("failed to open channel: %w", err)
	}

	// Set up exchanges and queues
	if err := r.setupTopology(channel); err != nil {
		channel.Close()
		conn.Close()
		return fmt.Errorf("failed to setup topology: %w", err)
	}

	r.conn = conn
	r.channel = channel
	r.notifyClose = make(chan *amqp091.Error, 1)
	r.conn.NotifyClose(r.notifyClose)

	log.Println("✅ RabbitMQ connected successfully")
	return nil
}

// setupTopology declares exchanges, queues, and bindings
func (r *RabbitMQ) setupTopology(ch *amqp091.Channel) error {
	// Declare main exchange (direct)
	err := ch.ExchangeDeclare(
		NotificationsExchange,
		"direct",
		true,  // durable
		false, // auto-delete
		false, // internal
		false, // no-wait
		nil,
	)
	if err != nil {
		return fmt.Errorf("failed to declare notifications exchange: %w", err)
	}

	// Declare dead letter exchange
	err = ch.ExchangeDeclare(
		DeadLetterExchange,
		"direct",
		true,  // durable
		false, // auto-delete
		false, // internal
		false, // no-wait
		nil,
	)
	if err != nil {
		return fmt.Errorf("failed to declare dead letter exchange: %w", err)
	}

	// Declare main queue with dead letter configuration
	_, err = ch.QueueDeclare(
		NotificationsQueue,
		true,  // durable
		false, // auto-delete
		false, // exclusive
		false, // no-wait
		amqp091.Table{
			"x-dead-letter-exchange":    DeadLetterExchange,
			"x-dead-letter-routing-key": RoutingKeyDeadLetter,
		},
	)
	if err != nil {
		return fmt.Errorf("failed to declare notifications queue: %w", err)
	}

	// Declare dead letter queue
	_, err = ch.QueueDeclare(
		DeadLetterQueue,
		true,  // durable
		false, // auto-delete
		false, // exclusive
		false, // no-wait
		nil,
	)
	if err != nil {
		return fmt.Errorf("failed to declare dead letter queue: %w", err)
	}

	// Declare delayed queue with TTL and dead letter configuration
	// Messages in this queue will expire and be routed to the main exchange
	_, err = ch.QueueDeclare(
		DelayedQueue,
		true,  // durable
		false, // auto-delete
		false, // exclusive
		false, // no-wait
		amqp091.Table{
			"x-dead-letter-exchange":    NotificationsExchange,
			"x-dead-letter-routing-key": RoutingKeyNotification,
			"x-message-ttl":             int32(24 * 60 * 60 * 1000), // Max 24 hours TTL
		},
	)
	if err != nil {
		return fmt.Errorf("failed to declare delayed queue: %w", err)
	}

	// Bind main queue to main exchange
	err = ch.QueueBind(
		NotificationsQueue,
		RoutingKeyNotification,
		NotificationsExchange,
		false,
		nil,
	)
	if err != nil {
		return fmt.Errorf("failed to bind notifications queue: %w", err)
	}

	// Bind dead letter queue to dead letter exchange
	err = ch.QueueBind(
		DeadLetterQueue,
		RoutingKeyDeadLetter,
		DeadLetterExchange,
		false,
		nil,
	)
	if err != nil {
		return fmt.Errorf("failed to bind dead letter queue: %w", err)
	}

	// Bind delayed queue to main exchange for direct delayed message routing
	// This allows messages to be published directly to delayed queue

	return nil
}

// Close closes the RabbitMQ connection
func (r *RabbitMQ) Close() error {
	r.mu.Lock()
	defer r.mu.Unlock()

	r.isClosed = true

	var errs []error

	if r.channel != nil && !r.channel.IsClosed() {
		if err := r.channel.Close(); err != nil {
			errs = append(errs, err)
		}
	}

	if r.conn != nil && !r.conn.IsClosed() {
		if err := r.conn.Close(); err != nil {
			errs = append(errs, err)
		}
	}

	if len(errs) > 0 {
		return fmt.Errorf("errors closing rabbitmq: %v", errs)
	}

	log.Println("🔌 RabbitMQ connection closed")
	return nil
}

// IsConnected returns true if connected to RabbitMQ
func (r *RabbitMQ) IsConnected() bool {
	r.mu.RLock()
	defer r.mu.RUnlock()
	return r.conn != nil && !r.conn.IsClosed() && r.channel != nil && !r.channel.IsClosed()
}

// Reconnect attempts to reconnect to RabbitMQ with retries
func (r *RabbitMQ) Reconnect() error {
	for i := 0; i < r.config.MaxRetries; i++ {
		if r.IsConnected() {
			return nil
		}

		log.Printf("🔄 Attempting to reconnect to RabbitMQ (attempt %d/%d)...", i+1, r.config.MaxRetries)
		
		// Close existing connection if any
		r.Close()
		
		// Reset closed flag for reconnection
		r.mu.Lock()
		r.isClosed = false
		r.mu.Unlock()

		if err := r.Connect(); err != nil {
			log.Printf("❌ Reconnection failed: %v", err)
			time.Sleep(r.config.ReconnectDelay)
			continue
		}

		log.Println("✅ RabbitMQ reconnected successfully")
		return nil
	}

	return fmt.Errorf("failed to reconnect after %d attempts", r.config.MaxRetries)
}

// StartReconnectListener starts a goroutine that listens for connection close events and reconnects
func (r *RabbitMQ) StartReconnectListener() {
	go func() {
		for err := range r.notifyClose {
			if err != nil {
				log.Printf("⚠️ RabbitMQ connection closed: %v", err)
				if !r.isClosed {
					if reconnectErr := r.Reconnect(); reconnectErr != nil {
						log.Printf("💥 Failed to reconnect: %v", reconnectErr)
					}
				}
			}
		}
	}()
}

// Publish publishes a message to the specified exchange with routing key
func (r *RabbitMQ) Publish(exchange, routingKey string, body []byte, headers amqp091.Table) error {
	r.mu.RLock()
	defer r.mu.RUnlock()

	if !r.IsConnected() {
		return fmt.Errorf("rabbitmq not connected")
	}

	msg := amqp091.Publishing{
		ContentType:  "application/json",
		Body:         body,
		Headers:      headers,
		DeliveryMode: amqp091.Persistent,
		Timestamp:    time.Now(),
	}

	return r.channel.Publish(
		exchange,
		routingKey,
		false, // mandatory
		false, // immediate
		msg,
	)
}

// PublishNotification publishes a notification message
func (r *RabbitMQ) PublishNotification(message *NotificationMessage) error {
	body, err := json.Marshal(message)
	if err != nil {
		return fmt.Errorf("failed to marshal notification: %w", err)
	}

	headers := amqp091.Table{
		"notification_type": string(message.Type),
		"lead_id":          message.LeadID.String(),
		"school_id":        message.SchoolID.String(),
	}

	return r.Publish(NotificationsExchange, RoutingKeyNotification, body, headers)
}

// PublishDelayedNotification publishes a notification with a delay using per-message TTL
func (r *RabbitMQ) PublishDelayedNotification(message *NotificationMessage, delay time.Duration) error {
	body, err := json.Marshal(message)
	if err != nil {
		return fmt.Errorf("failed to marshal notification: %w", err)
	}

	headers := amqp091.Table{
		"notification_type": string(message.Type),
		"lead_id":          message.LeadID.String(),
		"school_id":        message.SchoolID.String(),
		"x-delay":          int64(delay.Milliseconds()),
	}

	// Use the delayed queue - message will expire after TTL and be routed to main queue
	msg := amqp091.Publishing{
		ContentType:   "application/json",
		Body:          body,
		Headers:       headers,
		DeliveryMode:  amqp091.Persistent,
		Timestamp:     time.Now(),
		Expiration:    fmt.Sprintf("%d", int64(delay.Milliseconds())),
	}

	r.mu.RLock()
	defer r.mu.RUnlock()

	if !r.IsConnected() {
		return fmt.Errorf("rabbitmq not connected")
	}

	// Publish directly to the delayed queue
	return r.channel.Publish(
		"",           // default exchange
		DelayedQueue, // queue name as routing key
		false,        // mandatory
		false,        // immediate
		msg,
	)
}

// Consume starts consuming messages from the specified queue
func (r *RabbitMQ) Consume(queueName, consumerTag string) (<-chan amqp091.Delivery, error) {
	r.mu.RLock()
	defer r.mu.RUnlock()

	if !r.IsConnected() {
		return nil, fmt.Errorf("rabbitmq not connected")
	}

	return r.channel.Consume(
		queueName,
		consumerTag,
		false, // auto-ack (false for manual ack)
		false, // exclusive
		false, // no-local
		false, // no-wait
		nil,
	)
}

// ConsumeNotifications starts consuming from the notifications queue
func (r *RabbitMQ) ConsumeNotifications() (<-chan amqp091.Delivery, error) {
	return r.Consume(NotificationsQueue, "")
}

// Ack acknowledges a message
func (r *RabbitMQ) Ack(deliveryTag uint64) error {
	r.mu.RLock()
	defer r.mu.RUnlock()

	if !r.IsConnected() {
		return fmt.Errorf("rabbitmq not connected")
	}

	return r.channel.Ack(deliveryTag, false)
}

// Nack negatively acknowledges a message
func (r *RabbitMQ) Nack(deliveryTag uint64, requeue bool) error {
	r.mu.RLock()
	defer r.mu.RUnlock()

	if !r.IsConnected() {
		return fmt.Errorf("rabbitmq not connected")
	}

	return r.channel.Nack(deliveryTag, false, requeue)
}

// GetMessageCount returns the number of messages in a queue
func (r *RabbitMQ) GetMessageCount(queueName string) (int, error) {
	r.mu.RLock()
	defer r.mu.RUnlock()

	if !r.IsConnected() {
		return 0, fmt.Errorf("rabbitmq not connected")
	}

	queue, err := r.channel.QueueInspect(queueName)
	if err != nil {
		return 0, err
	}

	return queue.Messages, nil
}

// PurgeQueue removes all messages from a queue
func (r *RabbitMQ) PurgeQueue(queueName string) error {
	r.mu.RLock()
	defer r.mu.RUnlock()

	if !r.IsConnected() {
		return fmt.Errorf("rabbitmq not connected")
	}

	_, err := r.channel.QueuePurge(queueName, false)
	return err
}

// GetDelayedMessageCount returns the number of delayed messages
func (r *RabbitMQ) GetDelayedMessageCount() (int, error) {
	return r.GetMessageCount(DelayedQueue)
}

// NotificationMessage represents a notification to be sent
type NotificationMessage struct {
	ID          uuid.UUID          `json:"id"`
	LeadID      uuid.UUID          `json:"lead_id"`
	SchoolID    uuid.UUID          `json:"school_id"`
	Type        NotificationType   `json:"type"`
	Payload     NotificationPayload `json:"payload"`
	ScheduledAt *time.Time         `json:"scheduled_at,omitempty"`
	CreatedAt   time.Time          `json:"created_at"`
}

// NotificationPayload contains the actual notification content
type NotificationPayload struct {
	Subject     string            `json:"subject"`
	Body        string            `json:"body"`
	Channels    []string          `json:"channels"` // email, sms, whatsapp
	TemplateID  *string           `json:"template_id,omitempty"`
	Variables   map[string]string `json:"variables,omitempty"`
}

// NotificationType represents the type of notification
type NotificationType string

const (
	NotificationTypeFollowUpReminder   NotificationType = "follow_up_reminder"
	NotificationTypeApplicationDeadline NotificationType = "application_deadline"
	NotificationTypePaymentReminder    NotificationType = "payment_reminder"
	NotificationTypeDocumentReminder   NotificationType = "document_reminder"
	NotificationTypeStatusUpdate       NotificationType = "status_update"
	NotificationTypeWelcomeMessage     NotificationType = "welcome_message"
	NotificationTypeApprovalRequest    NotificationType = "approval_request"
)

// String returns the string representation of NotificationType
func (nt NotificationType) String() string {
	return string(nt)
}

// IsValid checks if the notification type is valid
func (nt NotificationType) IsValid() bool {
	switch nt {
	case NotificationTypeFollowUpReminder,
		NotificationTypeApplicationDeadline,
		NotificationTypePaymentReminder,
		NotificationTypeDocumentReminder,
		NotificationTypeStatusUpdate,
		NotificationTypeWelcomeMessage,
		NotificationTypeApprovalRequest:
		return true
	}
	return false
}
