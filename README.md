# School Information System (SIS)

A modern, multi-tenant School Information System built with **Rust** and **Next.js** for maximum performance and security.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Backend** | Rust 1.85+ / Axum / Tower middleware |
| **Database** | PostgreSQL 16 with Row-Level Security (RLS) |
| **ORM** | SQLx (compile-time safe queries) |
| **Auth** | JWT (jsonwebtoken) + Argon2 password hashing |
| **RBAC** | Casbin + custom Tower middleware |
| **Real-time** | Axum WebSockets + Upstash Redis pub/sub |
| **Frontend** | Next.js 15 (App Router) + React 19 + TypeScript |
| **UI** | Tailwind CSS 4 + shadcn/ui components |
| **Desktop** | Tauri 2 (offline SQLite cache) |
| **Storage** | Cloudflare R2 (S3 compatible) |
| **Deployment** | Netlify (serverless) |

## Features

### Core Modules
- **Multi-tenant Architecture** — PostgreSQL RLS for complete tenant isolation
- **13+ Role Dashboards** — Admin, Teacher, Student, Parent, Registrar, Bursar, Nurse, Counselor, Transport Manager, HR Manager, Attendance Clerk, Librarian, Cafeteria Manager
- **Student Information** — Enrollment, profiles, academic history
- **Academic Management** — Courses, schedules, grade books, transcripts
- **Attendance Tracking** — Real-time marking, bulk operations, analytics
- **Financial Management** — Invoices, payments, fee tracking
- **Health & Wellness** — Medical records, visit tracking
- **Library Management** — Book catalog, checkouts, returns
- **Notification Pipeline** — WebSocket → WhatsApp → SMS → Email → Push fallback

### Security
- JWT authentication with short-lived tokens
- Argon2id password hashing (constant-time comparison)
- PostgreSQL Row-Level Security on all tenant-scoped tables
- Role-Based Access Control via Casbin policies
- Security headers (CSP, X-Frame-Options, etc.)
- Input validation on all endpoints

### Desktop App (Tauri 2)
- Offline-capable with local SQLite cache
- Background sync when connection restored
- Cross-platform (Windows, macOS, Linux)
- Lightweight (~15MB vs ~200MB Electron)

## Quick Start

### Prerequisites
- Rust 1.85+ (`curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh`)
- Node.js 20+ and npm
- PostgreSQL 16+
- Redis (or [Upstash Redis](https://upstash.com) for free)

### 1. Setup Environment
```bash
cp .env.example .env
# Edit .env with your database credentials
```

### 2. Setup Database
```bash
cd backend
cargo sqlx migrate run
psql $DATABASE_URL < ../scripts/seed_demo.sql
```

### 3. Start Backend
```bash
cd backend
cargo run
# Server starts at http://localhost:8080
```

### 4. Start Frontend
```bash
cd frontend
npm install
npm run dev
# Frontend at http://localhost:3000
```

### 5. Demo Accounts
| Role | Email | Password |
|------|-------|----------|
| Admin | admin@lgs.edu | Password123! |
| Teacher | teacher@lgs.edu | Password123! |
| Student | student@lgs.edu | Password123! |
| Parent | parent@lgs.edu | Password123! |

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/v1/auth/login` | User authentication |
| POST | `/api/v1/auth/register` | User registration |
| GET | `/api/v1/auth/me` | Current user info |
| GET/POST | `/api/v1/students` | List / create students |
| GET | `/api/v1/students/:id` | Get student |
| GET/POST | `/api/v1/courses` | List / create courses |
| GET/POST | `/api/v1/attendance` | List / mark attendance |
| POST | `/api/v1/attendance/bulk` | Bulk mark attendance |
| GET | `/api/v1/attendance/summary` | Attendance statistics |
| GET/POST | `/api/v1/grades` | List / create grades |
| GET/POST | `/api/v1/invoices` | List / create invoices |
| GET | `/api/v1/payments` | List payments |
| GET | `/api/v1/health-records` | Health records |
| GET | `/api/v1/library/books` | Library catalog |
| GET | `/api/v1/library/checkouts` | Book checkouts |
| GET | `/api/v1/notifications` | User notifications |
| WS | `/ws/live` | Real-time updates |

## Documentation

- [Architecture](docs/architecture.md) — System design, data flow, security model
- [API Reference](docs/api.md) — REST API with examples
- [Deployment Guide](docs/deployment.md) — Production deployment steps
- [Development Guide](docs/development.md) — Local setup, project structure, coding standards

## License

MIT
