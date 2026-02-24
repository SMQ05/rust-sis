# SIS Backend (C++)

A high-performance REST API backend for the School Information System, built entirely in C++17.

## Features

- **RESTful API** with JSON request/response (52+ endpoints)
- **JWT Authentication** with HMAC-SHA256 signatures
- **Role-Based Access Control (RBAC)** for 7 user roles
- **SQLite Database** with parameterized queries (SQL injection safe)
- **CORS Support** for cross-origin requests
- **Password Security** using PBKDF2-SHA256 with random salts

## Tech Stack

| Component | Technology |
|-----------|-----------|
| Language | C++17 |
| HTTP Server | [cpp-httplib](https://github.com/yhirose/cpp-httplib) (header-only) |
| JSON | [nlohmann/json](https://github.com/nlohmann/json) (header-only) |
| Database | SQLite3 |
| Crypto | OpenSSL (PBKDF2, HMAC-SHA256) |
| Build | CMake 3.16+ |

## Prerequisites

- C++17 compatible compiler (GCC 9+, Clang 10+)
- CMake 3.16+
- OpenSSL development libraries
- SQLite3 development libraries

### Ubuntu/Debian

```bash
sudo apt-get install build-essential cmake libssl-dev libsqlite3-dev
```

### macOS

```bash
brew install cmake openssl sqlite3
```

## Build

```bash
cd backend_cpp
mkdir build && cd build
cmake ..
make -j$(nproc)
```

## Run

```bash
./sis_server
```

### Configuration

| Environment Variable | CLI Flag | Default | Description |
|---------------------|----------|---------|-------------|
| `SIS_PORT` | `--port` | 8080 | Server port |
| `SIS_HOST` | `--host` | 0.0.0.0 | Server host |
| `SIS_DB_PATH` | `--db` | sis.db | SQLite database path |
| `SIS_JWT_SECRET` | `--secret` | (dev default) | JWT signing secret |

```bash
# Example with custom config
SIS_PORT=3000 SIS_JWT_SECRET=my-secret ./sis_server

# Or with CLI flags
./sis_server --port 3000 --secret my-secret --db /data/sis.db
```

## API Endpoints

### Authentication (Public)

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/v1/auth/register` | Register new user |
| POST | `/api/v1/auth/login` | Login and get JWT token |
| POST | `/api/v1/auth/refresh` | Refresh JWT token |
| GET | `/api/v1/auth/profile` | Get current user profile |

### Students (Authenticated)

| Method | Endpoint | Description | Roles |
|--------|----------|-------------|-------|
| GET | `/api/v1/students` | List students | All |
| GET | `/api/v1/students/:id` | Get student | All |
| POST | `/api/v1/students` | Create student | Admin+ |
| PUT | `/api/v1/students/:id` | Update student | Admin+ |
| DELETE | `/api/v1/students/:id` | Soft-delete student | Admin+ |

### Courses (Authenticated)

| Method | Endpoint | Description | Roles |
|--------|----------|-------------|-------|
| GET | `/api/v1/courses` | List courses | All |
| GET | `/api/v1/courses/:id` | Get course | All |
| POST | `/api/v1/courses` | Create course | Admin+, Teacher |
| PUT | `/api/v1/courses/:id` | Update course | Admin+, Teacher |
| POST | `/api/v1/courses/:id/enroll` | Enroll student | Admin+, Teacher |
| POST | `/api/v1/courses/:id/unenroll` | Unenroll student | Admin+, Teacher |
| GET | `/api/v1/courses/:id/students` | List enrolled students | All |

### Gradebook (Authenticated)

| Method | Endpoint | Description | Roles |
|--------|----------|-------------|-------|
| GET | `/api/v1/grades` | List grades | All (scoped) |
| GET | `/api/v1/grades/:id` | Get grade entry | All |
| POST | `/api/v1/grades` | Create grade | **Teacher only** |
| PUT | `/api/v1/grades/:id` | Update grade | **Teacher only** |
| DELETE | `/api/v1/grades/:id` | Delete grade | **Teacher only** |
| GET | `/api/v1/grades/average` | Get weighted average | All |

### Attendance (Authenticated)

| Method | Endpoint | Description | Roles |
|--------|----------|-------------|-------|
| GET | `/api/v1/attendance` | List records | All (scoped) |
| POST | `/api/v1/attendance` | Record attendance | **Teacher only** |
| PUT | `/api/v1/attendance/:id` | Update record | **Teacher only** |

### Schools (Authenticated)

| Method | Endpoint | Description | Roles |
|--------|----------|-------------|-------|
| GET | `/api/v1/schools` | List schools | All |
| POST | `/api/v1/schools` | Create school | Business Owner |

### Finance (Authenticated)

| Method | Endpoint | Description | Roles |
|--------|----------|-------------|-------|
| GET | `/api/v1/invoices` | List invoices | All (scoped) |
| GET | `/api/v1/invoices/:id` | Get invoice | All |
| POST | `/api/v1/invoices` | Create invoice | Admin+ |
| PUT | `/api/v1/invoices/:id` | Update invoice | Admin+ |
| GET | `/api/v1/payments` | List payments | All |
| POST | `/api/v1/payments` | Create payment | All |

### Health Records (Authenticated)

| Method | Endpoint | Description | Roles |
|--------|----------|-------------|-------|
| GET | `/api/v1/health-records` | List health records | All (scoped) |
| GET | `/api/v1/health-records/:id` | Get health record | All |
| POST | `/api/v1/health-records` | Create health record | Admin+, Teacher |
| PUT | `/api/v1/health-records/:id` | Update health record | Admin+, Teacher |

### Library (Authenticated)

| Method | Endpoint | Description | Roles |
|--------|----------|-------------|-------|
| GET | `/api/v1/library/books` | List books | All |
| GET | `/api/v1/library/books/:id` | Get book | All |
| POST | `/api/v1/library/books` | Add book | Admin+ |
| PUT | `/api/v1/library/books/:id` | Update book | Admin+ |
| POST | `/api/v1/library/checkouts` | Checkout book | Admin+, Teacher |
| POST | `/api/v1/library/checkouts/:id/return` | Return book | Admin+, Teacher |
| GET | `/api/v1/library/checkouts` | List checkouts | All |

### Notifications (Authenticated)

| Method | Endpoint | Description | Roles |
|--------|----------|-------------|-------|
| GET | `/api/v1/notifications` | List notifications | All (user-scoped) |
| POST | `/api/v1/notifications` | Send notification | Admin+ |
| PUT | `/api/v1/notifications/:id/read` | Mark as read | All |

### Leads/Admissions (Authenticated)

| Method | Endpoint | Description | Roles |
|--------|----------|-------------|-------|
| GET | `/api/v1/leads` | List leads | Admin+ |
| GET | `/api/v1/leads/:id` | Get lead | Admin+ |
| POST | `/api/v1/leads` | Create lead | Admin+ |
| PUT | `/api/v1/leads/:id` | Update lead | Admin+ |

### Health Check

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/health` | Server health check |

## RBAC Roles

| Role | Description |
|------|-------------|
| `business_owner` | Full system access |
| `campus_head` | Campus-level read access |
| `institute_owner` | Institute management (read-only academic) |
| `admin` | School administration |
| `teacher` | Academic data write access |
| `parent` | Child-scoped read access |
| `student` | Self-scoped read access |

**Key RBAC Rules:**
- Only **teachers** can create/update grades, assignments, and attendance records
- Institute owners, admins, and business owners have **read-only** access to academic data
- Students can only see their own records
- Parents can only see their children's records

## Testing

```bash
cd build
./sis_tests
```

### Test Coverage

- **Database Tests**: CRUD operations, foreign key integrity, soft deletes, weighted averages
- **Auth Tests**: Password hashing/verification, JWT generation/validation, token expiry
- **Model Tests**: JSON serialization, role conversion
- **API Integration Tests**: Full workflow (register → create school → enroll → grade → attendance)

## Example Usage

```bash
# Register a user
curl -X POST http://localhost:8080/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@school.edu","password":"password123","first_name":"Admin","last_name":"User","role":"admin"}'

# Login
TOKEN=$(curl -s -X POST http://localhost:8080/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@school.edu","password":"password123"}' | jq -r '.token')

# Create a student
curl -X POST http://localhost:8080/api/v1/students \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"user_id":1,"school_id":1,"student_number":"STU001","grade_level":"10"}'

# List students
curl http://localhost:8080/api/v1/students \
  -H "Authorization: Bearer $TOKEN"
```

## Project Structure

```
backend/
├── CMakeLists.txt              # Build configuration
├── README.md                   # This file
├── include/
│   ├── httplib.h               # HTTP server library
│   └── json.hpp                # JSON library
├── src/
│   ├── main.cpp                # Entry point
│   ├── server.h / server.cpp   # HTTP server & routing
│   ├── database.h / database.cpp # SQLite database layer
│   ├── auth.h / auth.cpp       # Authentication (JWT, passwords)
│   ├── models.h                # Data models
│   ├── handlers/
│   │   ├── auth_handler.*      # Auth endpoints
│   │   ├── student_handler.*   # Student CRUD
│   │   ├── course_handler.*    # Course management
│   │   ├── grade_handler.*     # Gradebook
│   │   ├── attendance_handler.* # Attendance tracking
│   │   ├── finance_handler.*   # Invoices & payments
│   │   ├── health_handler.*    # Student health records
│   │   ├── library_handler.*   # Library catalog & checkouts
│   │   ├── notification_handler.* # Notifications
│   │   └── lead_handler.*      # Admission leads
│   └── middleware/
│       └── auth_middleware.*    # JWT auth & RBAC middleware
└── tests/
    ├── test_main.cpp           # Test runner
    ├── test_database.cpp       # Database tests
    ├── test_auth.cpp           # Auth tests
    ├── test_models.cpp         # Model tests
    └── test_api.cpp            # Integration tests
```
