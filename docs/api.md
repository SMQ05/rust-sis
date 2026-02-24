# SIS API Reference

Base URL: `http://localhost:8080/api/v1`

## Authentication

### POST /auth/login
Authenticate a user and receive a JWT token.

**Request:**
```json
{
  "email": "admin@lgs.edu",
  "password": "Password123!"
}
```

**Response:**
```json
{
  "token": "eyJ...",
  "user": {
    "id": "b000...",
    "email": "admin@lgs.edu",
    "first_name": "Admin",
    "last_name": "User",
    "role": "admin",
    "tenant_id": "a000..."
  }
}
```

### POST /auth/register
Create a new user account.

### GET /auth/me
Get current authenticated user info. Requires `Authorization: Bearer <token>`.

---

## Students

### GET /students
List students with pagination. Query params: `page`, `per_page`, `grade_level`, `search`.

### POST /students
Create a new student record.

### GET /students/:id
Get a single student by ID.

---

## Courses

### GET /courses
List active courses. Query params: `grade_level`, `teacher_id`, `subject`.

### POST /courses
Create a new course.

### GET /courses/:id
Get a single course by ID.

---

## Attendance

### POST /attendance
Mark attendance for a single student.

**Request:**
```json
{
  "student_id": "c000...",
  "course_id": "d000...",
  "date": "2026-03-15",
  "status": "present",
  "notes": "On time"
}
```

### POST /attendance/bulk
Mark attendance for multiple students at once.

### GET /attendance
List attendance records. Query params: `date`, `course_id`, `student_id`.

### GET /attendance/summary
Get attendance statistics for a date.

---

## Grades

### GET /grades
List grades. Query params: `student_id`, `course_id`.

### POST /grades
Create a new grade entry.

---

## Finance

### GET /invoices
List invoices. Query params: `student_id`, `status`.

### POST /invoices
Create a new invoice.

### GET /payments
List payment records.

---

## Health Records

### GET /health-records
List health records. Query params: `student_id`, `record_type`.

---

## Library

### GET /library/books
List library books. Query params: `search`, `category`.

### GET /library/checkouts
List book checkout records.

---

## Notifications

### GET /notifications
List notifications for the authenticated user. Query params: `unread_only`.

---

## WebSocket

### WS /ws/live
Real-time WebSocket connection for live notifications and updates.
Requires authentication via query parameter or initial message.

---

## Health Check

### GET /health
Returns `OK` when the server is healthy.
