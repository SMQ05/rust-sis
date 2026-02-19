# SIS API Documentation

## Base URL

```
Production: https://api.sis.edu/api/v1
Staging:    https://api-staging.sis.edu/api/v1
Local:      http://localhost:8080/api/v1
```

## Authentication

All API requests require authentication via Bearer token.

```http
Authorization: Bearer <jwt_token>
```

### Login

```http
POST /auth/login
Content-Type: application/json

{
  "email": "user@school.edu",
  "password": "securepassword"
}
```

**Response:**
```json
{
  "token": "eyJhbGciOiJSUzI1NiIs...",
  "refresh_token": "eyJhbGciOiJSUzI1NiIs...",
  "expires_in": 3600,
  "user": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "email": "user@school.edu",
    "first_name": "John",
    "last_name": "Doe",
    "role": "teacher",
    "tenant_id": "550e8400-e29b-41d4-a716-446655440001",
    "school_id": "550e8400-e29b-41d4-a716-446655440002",
    "permissions": ["students.read", "grades.write", "attendance.write"]
  }
}
```

### Refresh Token

```http
POST /auth/refresh
Content-Type: application/json

{
  "refresh_token": "eyJhbGciOiJSUzI1NiIs..."
}
```

## Headers

Required headers for all requests:

```http
Authorization: Bearer <token>
Content-Type: application/json
X-Tenant-ID: <tenant_id>
X-Request-ID: <uuid>
```

## Pagination

List endpoints support pagination:

```http
GET /students?page=1&limit=20&sort=name&order=asc
```

**Response:**
```json
{
  "data": [...],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 150,
    "total_pages": 8,
    "has_next": true,
    "has_prev": false
  }
}
```

## Filtering

```http
GET /students?grade=10&status=active&enrolled_after=2024-01-01
```

Supported operators:
- `field=value` - Equal
- `field__ne=value` - Not equal
- `field__gt=value` - Greater than
- `field__gte=value` - Greater than or equal
- `field__lt=value` - Less than
- `field__lte=value` - Less than or equal
- `field__in=v1,v2` - In array
- `field__like=value` - Contains

## Endpoints

### Students

#### List Students

```http
GET /students
```

**Query Parameters:**
| Parameter | Type | Description |
|-----------|------|-------------|
| page | integer | Page number (default: 1) |
| limit | integer | Items per page (default: 20, max: 100) |
| grade | string | Filter by grade level |
| status | string | Filter by status (active, inactive) |
| search | string | Search by name or ID |

**Response:**
```json
{
  "data": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "student_id": "STU001",
      "first_name": "Alice",
      "last_name": "Smith",
      "email": "alice@student.school.edu",
      "grade": "10",
      "section": "A",
      "date_of_birth": "2008-05-15",
      "gender": "female",
      "status": "active",
      "enrollment_date": "2023-09-01",
      "guardians": [
        {
          "id": "...",
          "name": "John Smith",
          "relationship": "father",
          "phone": "+1234567890",
          "email": "john@example.com"
        }
      ],
      "created_at": "2023-09-01T00:00:00Z",
      "updated_at": "2023-09-01T00:00:00Z"
    }
  ],
  "pagination": {...}
}
```

#### Get Student

```http
GET /students/{id}
```

#### Create Student

```http
POST /students
Content-Type: application/json

{
  "first_name": "Alice",
  "last_name": "Smith",
  "email": "alice@student.school.edu",
  "grade": "10",
  "section": "A",
  "date_of_birth": "2008-05-15",
  "gender": "female",
  "address": {
    "street": "123 Main St",
    "city": "New York",
    "state": "NY",
    "zip": "10001"
  },
  "guardians": [
    {
      "name": "John Smith",
      "relationship": "father",
      "phone": "+1234567890",
      "email": "john@example.com"
    }
  ]
}
```

#### Update Student

```http
PUT /students/{id}
Content-Type: application/json

{
  "grade": "11",
  "section": "B"
}
```

#### Delete Student

```http
DELETE /students/{id}
```

### Academic

#### Courses

```http
GET /courses
GET /courses/{id}
POST /courses
PUT /courses/{id}
DELETE /courses/{id}
```

**Course Object:**
```json
{
  "id": "...",
  "code": "MATH101",
  "name": "Algebra I",
  "description": "Introduction to algebra",
  "credits": 1.0,
  "grade_level": "9",
  "department": "Mathematics",
  "prerequisites": ["MATH090"],
  "is_active": true
}
```

#### Classes

```http
GET /classes
GET /classes/{id}
POST /classes
PUT /classes/{id}
DELETE /classes/{id}

# Class enrollment
GET /classes/{id}/students
POST /classes/{id}/students
DELETE /classes/{id}/students/{student_id}

# Class schedule
GET /classes/{id}/schedule
```

#### Gradebook

```http
GET /gradebook
GET /gradebook/{id}
POST /gradebook
PUT /gradebook/{id}
DELETE /gradebook/{id}

# Student grades
GET /students/{student_id}/grades
GET /students/{student_id}/grade-summary
```

**Grade Entry:**
```json
{
  "student_id": "...",
  "course_id": "...",
  "assignment_id": "...",
  "score": 85.5,
  "max_score": 100,
  "grade": "B",
  "grading_period": "Q1",
  "comments": "Good work!",
  "graded_by": "...",
  "graded_at": "2024-01-15T10:00:00Z"
}
```

#### Attendance

```http
GET /attendance
GET /attendance/{id}
POST /attendance
PUT /attendance/{id}

# Bulk attendance
POST /attendance/bulk

# Student attendance
GET /students/{student_id}/attendance
GET /students/{student_id}/attendance-summary
```

**Attendance Record:**
```json
{
  "id": "...",
  "student_id": "...",
  "class_id": "...",
  "date": "2024-01-15",
  "status": "present",
  "notes": "Late by 10 minutes",
  "recorded_by": "...",
  "recorded_at": "2024-01-15T08:30:00Z"
}
```

Statuses: `present`, `absent`, `late`, `excused`, `medical`

#### Assignments

```http
GET /courses/{course_id}/assignments
GET /assignments/{id}
POST /courses/{course_id}/assignments
PUT /assignments/{id}
DELETE /assignments/{id}

# Submissions
GET /assignments/{id}/submissions
POST /assignments/{id}/submissions
PUT /assignments/{id}/submissions/{submission_id}/grade
```

**Assignment:**
```json
{
  "id": "...",
  "course_id": "...",
  "title": "Homework 1",
  "description": "Complete problems 1-10",
  "type": "homework",
  "max_score": 100,
  "due_date": "2024-01-20T23:59:59Z",
  "is_published": true,
  "allow_late_submission": true
}
```

### Finance

#### Families

```http
GET /finance/families
GET /finance/families/{id}
POST /finance/families
PUT /finance/families/{id}
DELETE /finance/families/{id}

# Ledger
GET /finance/families/{id}/ledger
```

#### Invoices

```http
GET /finance/invoices
GET /finance/invoices/{id}
POST /finance/invoices
POST /finance/invoices/{id}/send
POST /finance/invoices/{id}/cancel
GET /finance/invoices/{id}/pdf
```

**Invoice:**
```json
{
  "id": "...",
  "family_id": "...",
  "invoice_number": "INV-2024-001",
  "amount": 5000.00,
  "currency": "USD",
  "due_date": "2024-02-01",
  "status": "pending",
  "line_items": [
    {
      "description": "Tuition - January 2024",
      "quantity": 1,
      "unit_price": 5000.00,
      "amount": 5000.00
    }
  ]
}
```

#### Payments

```http
GET /finance/payments
GET /finance/payments/{id}
POST /finance/payments
POST /finance/payments/{id}/refund
GET /finance/payments/{id}/receipt
```

**Payment:**
```json
{
  "id": "...",
  "invoice_id": "...",
  "amount": 5000.00,
  "currency": "USD",
  "method": "credit_card",
  "provider": "stripe",
  "provider_transaction_id": "pi_...",
  "status": "completed",
  "paid_at": "2024-01-15T10:00:00Z"
}
```

### Notifications

```http
GET /notifications
GET /notifications/{id}
POST /notifications/{id}/read
POST /notifications/send
POST /notifications/broadcast
GET /notifications/quota
```

**Send Notification:**
```json
{
  "recipient_id": "...",
  "type": "assignment_due",
  "channels": ["email", "push"],
  "priority": "normal",
  "data": {
    "assignment_title": "Math Homework",
    "due_date": "2024-01-20"
  }
}
```

### Reports

```http
GET /reports/attendance
GET /reports/grades
GET /reports/financial
GET /reports/custom/{report_id}
POST /reports/custom
GET /reports/{id}/download
```

**Report Parameters:**
```json
{
  "report_type": "attendance",
  "format": "pdf",
  "date_range": {
    "start": "2024-01-01",
    "end": "2024-01-31"
  },
  "filters": {
    "grade": "10",
    "section": "A"
  }
}
```

### Analytics

```http
GET /analytics/dashboard
GET /analytics/students
GET /analytics/attendance
GET /analytics/grades
GET /analytics/finance
```

**Dashboard Analytics:**
```json
{
  "total_students": 1200,
  "total_teachers": 85,
  "attendance_today": {
    "present": 1150,
    "absent": 50,
    "rate": 0.958
  },
  "pending_invoices": 45,
  "overdue_invoices": 12,
  "recent_activities": [...]
}
```

### Users & Administration

#### Users

```http
GET /users
GET /users/{id}
POST /users
PUT /users/{id}
DELETE /users/{id}
PUT /users/{id}/activate
PUT /users/{id}/deactivate
```

#### Approvals

```http
GET /approvals
GET /approvals/{id}
PUT /approvals/{id}/approve
PUT /approvals/{id}/deny
```

#### Settings

```http
GET /settings
PUT /settings
GET /settings/notification-configs
PUT /settings/notification-configs/{channel}
```

## WebSocket API

Connect to real-time updates:

```javascript
const ws = new WebSocket('wss://api.sis.edu/ws');

ws.onopen = () => {
  ws.send(JSON.stringify({
    type: 'auth',
    token: 'Bearer eyJhbGciOiJSUzI1NiIs...'
  }));
};

ws.onmessage = (event) => {
  const data = JSON.parse(event.data);
  console.log('Received:', data);
};
```

### Message Types

**Client to Server:**
- `auth` - Authenticate connection
- `subscribe` - Subscribe to channel
- `unsubscribe` - Unsubscribe from channel
- `ping` - Keep connection alive

**Server to Client:**
- `notification` - Real-time notification
- `attendance_update` - Attendance change
- `grade_update` - Grade posted
- `announcement` - New announcement

## Error Handling

### Error Response Format

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid input data",
    "details": [
      {
        "field": "email",
        "message": "Invalid email format"
      }
    ],
    "request_id": "550e8400-e29b-41d4-a716-446655440000"
  }
}
```

### HTTP Status Codes

| Code | Meaning |
|------|---------|
| 200 | Success |
| 201 | Created |
| 204 | No Content |
| 400 | Bad Request |
| 401 | Unauthorized |
| 403 | Forbidden |
| 404 | Not Found |
| 409 | Conflict |
| 422 | Unprocessable Entity |
| 429 | Too Many Requests |
| 500 | Internal Server Error |
| 503 | Service Unavailable |

### Error Codes

| Code | Description |
|------|-------------|
| `UNAUTHORIZED` | Authentication required |
| `FORBIDDEN` | Insufficient permissions |
| `NOT_FOUND` | Resource not found |
| `VALIDATION_ERROR` | Input validation failed |
| `CONFLICT` | Resource already exists |
| `RATE_LIMITED` | Too many requests |
| `SERVICE_ERROR` | Internal server error |

## Rate Limiting

API requests are rate-limited by IP and user:

- **Authenticated**: 1000 requests/hour
- **Unauthenticated**: 100 requests/hour
- **Webhook endpoints**: 10 requests/second

Headers included in responses:

```http
X-RateLimit-Limit: 1000
X-RateLimit-Remaining: 999
X-RateLimit-Reset: 1640995200
```

## Webhooks

Configure webhooks to receive event notifications:

```http
POST /webhooks
Content-Type: application/json

{
  "url": "https://your-server.com/webhook",
  "events": ["student.created", "grade.updated", "payment.received"],
  "secret": "your-webhook-secret"
}
```

### Webhook Events

| Event | Description |
|-------|-------------|
| `student.created` | New student enrolled |
| `student.updated` | Student information updated |
| `grade.updated` | Grade posted or updated |
| `attendance.recorded` | Attendance taken |
| `payment.received` | Payment processed |
| `invoice.generated` | New invoice created |

### Webhook Payload

```json
{
  "id": "evt_...",
  "type": "student.created",
  "created_at": "2024-01-15T10:00:00Z",
  "data": {
    "student": {
      "id": "...",
      "first_name": "Alice",
      "last_name": "Smith",
      "email": "alice@student.school.edu"
    }
  }
}
```

## SDKs and Libraries

### Official SDKs

- [JavaScript/TypeScript](https://github.com/sis/js-sdk)
- [Python](https://github.com/sis/python-sdk)
- [Go](https://github.com/sis/go-sdk)
- [PHP](https://github.com/sis/php-sdk)

### Example: JavaScript

```javascript
import { SISClient } from '@sis/sdk';

const client = new SISClient({
  baseURL: 'https://api.sis.edu',
  token: 'your-jwt-token'
});

// List students
const students = await client.students.list({
  grade: '10',
  limit: 20
});

// Create grade
await client.grades.create({
  student_id: '...',
  course_id: '...',
  score: 95,
  max_score: 100
});
```

## Changelog

See [CHANGELOG.md](CHANGELOG.md) for API version history.

## Support

- Documentation: https://docs.sis.edu/api
- Support: api-support@sis.edu
- Status: https://status.sis.edu
