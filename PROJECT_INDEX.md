# KYNEX SIS - Project Index

## Project Overview
**Full Stack School Information System (SIS)** built with Rust (backend), Next.js (frontend), and PostgreSQL.

---

## File Statistics

| Category | Count |
|----------|-------|
| Rust files (.rs) | 152 |
| TypeScript/TSX (.ts, .tsx) | 248 |
| SQL migrations | 96 |
| Config files (toml/yaml) | 10 |
| Markdown docs | 53 |

---

## Directory Structure

```
SIS_Rust/
├── backend/           # Rust Axum API server
│   ├── src/
│   │   ├── handlers/  # API endpoint handlers (50+ modules)
│   │   ├── models/    # Database models (20+ modules)
│   │   ├── middleware/# Auth, RBAC, tenant middleware
│   │   ├── routes/    # Route definitions
│   │   ├── seeders/   # Database seeders
│   │   └── notifications/
│   ├── migrations/   # SQL migrations (96 files)
│   └── config/       # RBAC config files
├── frontend/         # Next.js 14 application
│   ├── src/
│   │   ├── app/      # Next.js app router pages
│   │   ├── components/  # Reusable UI components
│   │   ├── lib/      # Utilities and API clients
│   │   ├── stores/   # Zustand state stores
│   │   └── hooks/    # Custom React hooks
│   └── package.json
├── desktop/          # Tauri desktop app
├── docs/            # Documentation files
└── docker-compose.yml
```

---

## Backend Modules (Rust)

### Handlers (API Endpoints)
| Module | Purpose |
|--------|---------|
| `handlers/auth.rs` | Authentication, login, JWT |
| `handlers/tenants.rs` | Multi-tenant management |
| `handlers/users.rs` | User CRUD operations |
| `handlers/students.rs` | Student management |
| `handlers/staff.rs` | Staff/teachers management |
| `handlers/parents.rs` | Parent portal |
| `handlers/classes.rs` | Class management |
| `handlers/attendance.rs` | Attendance tracking |
| `handlers/exams.rs` | Exam management |
| `handlers/grades.rs` | Grade/marks |
| `handlers/fees.rs` | Fee management |
| `handlers/payments.rs` | Payment processing |
| `handlers/finance_module.rs` | Financial accounting |
| `handlers/payroll.rs` | Staff payroll |
| `handlers/library.rs` | Library system |
| `handlers/hostel.rs` | Hostel management |
| `handlers/transport.rs` | Transport/bus tracking |
| `handlers/notifications.rs` | Push notifications |
| `handlers/communications.rs` | Messaging system |
| `handlers/ai_ml.rs` | AI/ML features |
| `handlers/analytics.rs` | Reporting & analytics |
| `handlers/saas/` | SaaS multi-tenant features |
| `handlers/institute_owner/` | Institute owner portal |
| `handlers/parent_portal/` | Parent portal APIs |

### Database Models
| Model | Purpose |
|-------|---------|
| `models/user.rs` | User accounts, roles |
| `models/student.rs` | Student records |
| `models/staff.rs` | Staff information |
| `models/tenant.rs` | Tenant/school entities |
| `models/notification.rs` | Notifications |
| `models/academic.rs` | Academic years, terms |
| `models/exam.rs` | Exam definitions |
| `models/fees.rs` | Fee structures |
| `models/payroll.rs` | Payroll records |
| `models/library.rs` | Library books |
| `models/phase*.rs` | Legacy phase modules |

### Middleware
| Middleware | Purpose |
|------------|---------|
| `middleware/auth.rs` | JWT authentication |
| `middleware/rbac.rs` | Role-based access control |
| `middleware/tenant.rs` | Multi-tenant isolation |
| `middleware/feature_flags.rs` | Feature flag gating |

---

## Frontend Structure (Next.js)

### Dashboard Pages by Role
| Role | Path |
|------|------|
| Admin | `/dashboard/admin` |
| Teacher | `/dashboard/teacher` |
| Student | `/dashboard/student` |
| Parent | `/dashboard/parent` |
| Bursar | `/dashboard/bursar` |
| Nurse | `/dashboard/nurse` |
| Librarian | `/dashboard/librarian` |
| Registrar | `/dashboard/registrar` |
| Counselor | `/dashboard/counselor` |
| HR | `/dashboard/hr` |
| Transport | `/dashboard/transport` |
| Cafeteria | `/dashboard/cafeteria` |
| Attendance Clerk | `/dashboard/attendance-clerk` |
| Super Admin | `/super-admin/*` |
| Tenant Admin | `/tenant-admin/*` |
| Institute Owner | `/institute-owner/*` |

### Key Components
| Component | Location |
|-----------|----------|
| RoleGuard | `components/auth/role-guard.tsx` |
| Sidebar | `components/layout/sidebar.tsx` |
| Topbar | `components/layout/topbar.tsx` |
| NotificationBell | `components/notifications/notification-bell.tsx` |
| StatCard | `components/dashboard/stat-card.tsx` |
| DataTable | `components/data-table.tsx` |

### State Management
| Store | Purpose |
|-------|---------|
| `stores/auth.ts` | Authentication state |
| `stores/teacher-auth.ts` | Teacher session |
| `stores/student-auth.ts` | Student session |
| `stores/parent-auth.ts` | Parent session |

---

## Database Indexes (Existing)

### Tables with Indexes
| Table | Indexes |
|-------|---------|
| notifications | user_id, tenant_id, category, read_at |
| users | email, tenant_id, role |
| students | school_id, class_id, section_id |
| staff | school_id, department |
| attendance | student_id, date, class_id |
| exams | school_id, date, class_id |
| marks | student_id, exam_id, subject_id |
| payments | student_id, tenant_id, status |
| fees | student_id, school_id |
| library_books | isbn, school_id |
| notifications | user_id + created_at (desc), partial for unread |

---

## API Endpoints Summary

### Authentication
- `POST /api/auth/login` - Login
- `POST /api/auth/logout` - Logout
- `GET /api/auth/me` - Current user

### Students
- `GET /api/students` - List students
- `POST /api/students` - Create student
- `GET /api/students/:id` - Get student
- `PUT /api/students/:id` - Update student
- `DELETE /api/students/:id` - Delete student

### Attendance
- `GET /api/attendance` - List attendance
- `POST /api/attendance` - Mark attendance
- `GET /api/attendance/student/:id` - Student attendance

### Exams & Grades
- `GET /api/exams` - List exams
- `POST /api/exams` - Create exam
- `GET /api/grades` - List grades
- `POST /api/grades` - Submit grades

### Fees & Payments
- `GET /api/fees` - List fee structures
- `POST /api/fees` - Create fee
- `GET /api/payments` - List payments
- `POST /api/payments` - Record payment

### Multi-Tenant
- `GET /api/tenants` - List tenants
- `POST /api/tenants` - Create tenant
- `GET /api/schools` - List schools

---

## Technology Stack

### Backend
- **Runtime**: Rust
- **Framework**: Axum
- **Database**: PostgreSQL with sqlx
- **Auth**: JWT with bcrypt
- **RBAC**: Casbin

### Frontend
- **Framework**: Next.js 14 (App Router)
- **Language**: TypeScript
- **UI**: Custom components + Tailwind
- **State**: Zustand
- **Auth**: NextAuth.js

### Desktop
- **Framework**: Tauri 2.x
- **Language**: Rust + TypeScript

### DevOps
- **Container**: Docker
- **CI/CD**: GitHub Actions

---

## Code Module Dependencies

```
lib.rs (entry)
├── config/mod.rs
├── middleware/
│   ├── auth.rs
│   ├── rbac.rs
│   └── tenant.rs
├── models/
│   ├── user.rs
│   ├── student.rs
│   ├── staff.rs
│   └── ... (20+ models)
├── handlers/
│   ├── auth.rs
│   ├── students.rs
│   └── ... (50+ handlers)
├── routes/mod.rs
└── notifications/mod.rs
```

---

*Generated: 2026-03-16*
