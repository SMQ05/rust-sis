# Messaging Package

This package provides RabbitMQ-based notification services for the SIS (School Information System) backend.

## Overview

The messaging package consists of three main components:

1. **RabbitMQ Connection Manager** (`rabbitmq.go`)
   - Manages connection to RabbitMQ
   - Handles reconnection logic
   - Provides exchange/queue declaration
   - Supports delayed messages using TTL + dead letter exchange

2. **Notification Service** (`notifications.go`)
   - Processes notifications from the queue
   - Handles different notification types
   - Manages quota tracking
   - Provides immediate and scheduled notifications

3. **Follow-up Scheduler** (`scheduler.go`)
   - Schedules follow-up reminders for leads
   - Runs periodic checks for leads needing reminders
   - Manages scheduled notification records

## Architecture

```
┌─────────────────┐     ┌─────────────┐     ┌──────────────────┐
│   HTTP Handler  │────▶│  Scheduler  │────▶│  Delayed Queue   │
│  (reminders.go) │     │             │     │  (TTL + DLX)     │
└─────────────────┘     └─────────────┘     └────────┬─────────┘
                                                     │
                                                     ▼
┌─────────────────┐     ┌─────────────┐     ┌──────────────────┐
│   Email/SMS/    │◀────│   Consumer  │◀────│ Notifications    │
│   WhatsApp      │     │  (workers)  │     │ Queue            │
└─────────────────┘     └─────────────┘     └──────────────────┘
                               │
                               ▼
                        ┌─────────────┐
                        │  Dead Letter│
                        │    Queue    │
                        └─────────────┘
```

## Queues and Exchanges

| Name | Type | Purpose |
|------|------|---------|
| `notifications` | Exchange (direct) | Main exchange for routing notifications |
| `notifications.queue` | Queue | Main queue for processing notifications |
| `notifications.delayed.queue` | Queue | Holds messages with TTL before routing to main queue |
| `notifications.dlx` | Exchange (direct) | Dead letter exchange for failed messages |
| `notifications.dlq` | Queue | Dead letter queue for failed/rejected messages |

## Notification Types

- `follow_up_reminder` - Reminder to follow up with a lead
- `application_deadline` - Application deadline approaching
- `payment_reminder` - Payment is due
- `document_reminder` - Documents are required
- `status_update` - Application status changed
- `welcome_message` - New lead welcome message
- `approval_request` - Approval workflow notification

## Configuration

Environment variables:

```bash
RABBITMQ_URL=amqp://user:password@localhost:5672/
```

## Usage

### Schedule a Follow-up Reminder

```go
scheduler := messaging.NewFollowUpScheduler(db, notificationService)
scheduler.Start()

eerr := scheduler.ScheduleFollowUpReminder(leadID, schoolID, scheduledAt)
```

### Send Immediate Notification

```go
payload := messaging.NotificationPayload{
    Subject:  "Welcome!",
    Body:     "Thank you for your inquiry",
    Channels: []string{"email"},
}

err := service.SendImmediateNotification(leadID, schoolID, messaging.NotificationTypeWelcomeMessage, payload)
```

### Start Consumer

```go
service := messaging.NewNotificationService(rabbitmq, db)
err := service.StartConsumer()
```

## HTTP Endpoints

See `handlers/reminders_handler.go` for the following endpoints:

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/leads/:id/reminders` | Get scheduled reminders for a lead |
| POST | `/api/v1/leads/:id/reminders` | Schedule a new reminder |
| DELETE | `/api/v1/reminders/:id` | Cancel a reminder |
| POST | `/api/v1/leads/:id/reminders/send-now` | Trigger immediate reminder |
| GET | `/api/v1/reminders/stats` | Get reminder statistics |
| GET | `/api/v1/reminders/queue-stats` | Get RabbitMQ queue statistics |

## Delayed Messages

The system uses RabbitMQ's TTL (Time To Live) + Dead Letter Exchange pattern for delayed messages:

1. Messages are published to the `notifications.delayed.queue` with a TTL
2. When TTL expires, the message is automatically routed to the `notifications.exchange`
3. The exchange routes the message to `notifications.queue` for processing

This approach doesn't require the delayed message plugin and works with standard RabbitMQ.

## Error Handling

- Messages that fail processing are retried up to 3 times
- After max retries, messages are sent to the dead letter queue
- Connection failures trigger automatic reconnection with exponential backoff
