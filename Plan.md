# Ultra-Detailed Implementation Plan for an International Standard Integrated School Management and Student Information System (SIS)
**Updated: February 09, 2026**

This plan ensures role-specific dashboards, strict RBAC enforcement, per-school notification configs, and subscription-based feature toggling. No role gets identical dashboards with full access—each is tailored and restricted.

## Executive Summary and Global Principles

- **Objective**: Multi-tenant SaaS SIS ("Single Source of Truth") with real-time sync, 100–10,000+ students.
- **Team**: 15-person (4 FD, 5 BD, 2 DevOps, 2 QA, 1 Security, 1 PM). Agile 2-week sprints.
- **Timeline**: February 7, 2026 - November 7, 2026 (9 months)
- **Budget**: $850K (includes tools/cloud)

### Key Updates
- **Dashboards**: Role-specific (similar layout: sidebar nav, widgets, real-time via WebSockets) but restricted by RBAC/subscription.
- **RBAC Hierarchy**:
  - **Business Owner** → **Campus Head** (read-only aggregate views; add/remove institutes only) → **Institute Owner** (full delegate; no academic edits) → **Admin** (delegated; soft-remove teachers) → **Teacher/Parent/Student**
  - Institute Owner cannot edit/add/remove grades/marks/assignments/MCQs/homework/stats
  - Teacher/student removal: Admin request → Institute Owner approval workflow
  - Soft deletes: All major entities have `deleted_at` and `deleted_by_user_id`
- **Notifications**: Per-school API configs (WhatsApp Business API key, local SMS provider). Fallback: WhatsApp → SMS → Email → Push. Configurable quotas.
- **Subscription Tiers**:
  - **Free/Trial**: 1 campus, <100 students, core only
  - **Starter**: Core SIS + Parent Portal + Email/SMS
  - **Professional**: Full Academic (LMS, SBG), Behavior, Health, WhatsApp/Local SMS
  - **Enterprise**: AI, Blockchain, Multi-campus, Dedicated Support
- **Feature Toggling**: LaunchDarkly + DB flags per tenant/subscription tier

### System Architecture
```
+---------------------+     +---------------------+     +---------------------+
|   Presentation Layer|     |   Application Layer |     |     Data Layer      |
| - React Web Portal  |<--> | - Go Microservices  |<--> | - PostgreSQL (Main) |
| - React Native Apps |     |   (Admissions, Acad,|     |   (Sharded/Timescale|
| - Electron Desktop  |     |    Finance, etc.)   |     |    for Time-Series) |
+---------------------+     | - API Gateway (Gin) |     | - Redis (Caching)   |
                            | - WebSockets (Live) |     | - S3 (Docs/Backups) |
                            +---------------------+     +---------------------+
                                  | Async Queues (RabbitMQ) for Notifications/Alerts
                                  | Event-Driven: Goroutines for Concurrency
                                  v
+---------------------+     +---------------------+
|   Integration Layer |     |   Infrastructure    |
| - APIs (Stripe,     |     | - Kubernetes (Scale)|
|   Zoom, Ed-Fi, etc.)|     | - AWS Multi-AZ      |
+---------------------+     | - Monitoring (Prom/ |
                            |   Grafana/Sentry)   |
                            +---------------------+
```

### Database ER (Core Entities)
```
[Tenant] --1:N-- [School] --1:N-- [Campus] --1:N-- [Class] --M:N-- [Student] --1:N-- [Attendance]
  |                 |                  |                |             |             |
  |                 |                  |                |             |             +--1:N-- [BehaviorIncident]
  |                 |                  |                |             +--M:N-- [Course] --1:N-- [Grade]
  |                 |                  |                +--1:N-- [Teacher] --1:N-- [Assignment]
  |                 |                  +--M:N-- [Resource] --1:N-- [Booking]
  |                 +--1:N-- [User] --1:1-- [Parent] --1:N-- [Student] --1:N-- [IEPGoal]
  +--1:N-- [FinancialLedger] --1:N-- [PaymentTransaction]
All ops --Trigger-- [AuditLog]
```

**New Entities**:
- **NotificationConfig** (PK: config_id; channel, api_key_encrypted, enabled_events_jsonb; FK: tenant_id/school_id)
- **ApprovalWorkflow** (requestor_user_id, approver_user_id, entity_type, status)
- **Tenant** additions: subscription_tier_enum, feature_flags_jsonb

---

## Phase 0: Preparation and Planning
**Feb 7-21, 2026 | 2 Weeks | PM/All**

- [ ] Requirements gathering: Map spec to ERD, add ISTE paths
- [ ] **Finalize RBAC matrix** (roles, permissions, restrictions e.g., "Institute Owner: deny write on Grade/Assignment")
- [ ] Architecture design: Draw text diagrams, define microservices
- [ ] Pipeline setup: Configure Jenkins, RabbitMQ clusters
- [ ] Risk/compliance: ISO assessment, encrypt PII

**Milestone**: Approved ERD and pipelines
**Checks**: Simulate data flow; benchmark empty DB queries (<50ms)

---

## Phase 1: Core Architecture and Multi-Tenancy
**Feb 22-Mar 21, 2026 | 4 Weeks | Sprints 1-2 | BD/DO Lead**

- [x] **Tenant Isolation**: Create Tenant/School/SubscriptionPlan tables with feature_flags jsonb
- [x] **Soft Deletes**: Add `deleted_at`, `deleted_by` to Student, User, Class, Grade, etc.
- [x] **Owner Dashboard**: React UI for multi-institute management, subscription tier assignment, feature toggling
- [x] **RBAC**:
  - User table: add role_enum + delegated_from_user_id
  - Permission table: granular denies (Institute Owner: read-only on Grade/Assignment/AttendanceLog write)
  - Middleware: JWT → role check + subscription feature gate
  - Approval workflows: RabbitMQ queue → Owner notification → approve/deny
- [x] **Notification Configs**: Encrypted api_key per tenant/channel; UI in Owner/Institute Owner dashboards
- [x] API/Pipelines: Gin routes with tenant/role middleware

### RBAC Permission Matrix (Final)

| Resource / Action | Business Owner | Campus Head | Institute Owner | Admin | Teacher | Parent | Student |
|-------------------|----------------|-------------|-----------------|-------|---------|--------|---------|
| **Tenants / Subscriptions** | CRUD ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **Schools / Institutes** | CRUD ✅ | Create/Delete | ❌ | ❌ | ❌ | ❌ | ❌ |
| **Users (all roles)** | CRUD ✅ | ❌ | CRUD (delegate) | CRUD (delegated) | ❌ | ❌ | ❌ |
| **Soft Delete / Archive Users** | ✅ | ❌ | Approve only | Request only | ❌ | ❌ | ❌ |
| **Students – Create/Update (non-academic)** | ❌ | ❌ | ✅ | ✅ | ❌ | ❌ | ❌ |
| **Students – Read** | ✅ | ✅ (aggregate) | ✅ | ✅ | ✅ (enrolled) | ✅ (children) | ✅ (self) |
| **Grades/Assignments/MCQs/Homework – Write** | ❌ | ❌ | ❌ (read-only) | ❌ | ✅ (own class) | ❌ | ❌ |
| **Grades/Assignments/MCQs/Homework – Read** | ✅ | ✅ (aggregate) | ✅ (read-only) | ✅ | ✅ (own class) | ✅ (child) | ✅ (self) |
| **Attendance – Record/Create/Update** | ❌ | ❌ | ❌ | ❌ | ✅ (own class + NFC/biometric) | ❌ | ❌ |
| **Attendance – Read** | ✅ | ✅ | ✅ | ✅ | ✅ (own class) | ✅ (child) | ✅ (self) |
| **Lecture Videos – Upload/Manage** | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ | ❌ |
| **Lecture Videos – Watch/View** | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ | ✅ |
| **Assignment Submission – Submit** | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ (own) |
| **Assignment Submission – Grade** | ❌ | ❌ | ❌ | ❌ | ✅ (own class) | ❌ | ❌ |
| **Payments – Make Payment** | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ (family) | ✅ (self) |
| **Payments – Read** | ✅ | ✅ (aggregate) | ✅ | ✅ | ❌ | ✅ (own) | ✅ (self) |
| **Notifications – Create/Send** | ✅ | ❌ | ✅ (if allowed) | ✅ (if delegated) | ✅ | ❌ | ❌ |
| **Notification Config / API Keys** | CRUD ✅ | ❌ | CRUD ✅ | ❌ | ❌ | ❌ | ❌ |
| **Login Monitoring** | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **Approvals / Workflows** | Read/Process ✅ | ❌ | Read/Process ✅ | Read/Request | ❌ | ❌ | ❌ |
| **Reports (all)** | ✅ | ✅ (aggregate) | ✅ | ✅ | ✅ (scoped) | ✅ (scoped) | ✅ (self) |

### Key Implementation Rules

**Academic Data Protection (Critical)**:
- Institute Owner, Campus Head, Admin, Business Owner: **No write access** to grades, assignments, MCQs, homework
- Enforced via DB row-level security + API middleware (`EnforceAcademicReadOnly`)
- Only **Teacher** can create/update academic records for their own classes

**Attendance Hardware Requirement**:
- Write access: Teacher role + NFC/biometric device token required
- API validates `X-Device-Token` header + `X-Device-Signature` for writes
- `RequireHardwareToken` middleware enforces this

**Admin Permission Delegation**:
- Institute Owner can create multiple admins with different permissions
- `admin_permissions` table tracks per-admin toggles
- `RequireAdminPermission` middleware checks delegation

**Milestone**: Tenant prototype; load test (10k reqs/sec)
**Checks**: Test denials (Institute Owner API call to update grade → 403); subscription toggle hides features

---

## Phase 2: Admissions and Enrollment Lifecycle
**Mar 22-Apr 18, 2026 | 4 Weeks | Sprints 3-4 | FD/BD Lead**

### Sprint 3 (Mar 22-Apr 4)
- [ ] Embeddable Prospective Form widget (React + JS embed)
- [ ] Kanban dashboard with drag-and-drop (React Beautiful DnD + WebSockets)
- [ ] Automated follow-up reminders (RabbitMQ delayed messages)
- [ ] Lead import (CSV/Excel parser + fuzzy duplicate detection)

### Sprint 4 (Apr 5-18)
- [ ] EnrollMe wizard (React stepper, progress save, multilingual i18n)
- [ ] Drag-and-drop form builder for admins
- [ ] Document upload pipeline (Go → virus scan → OCR → S3)
- [ ] Stripe + PayPal integration (fees, receipts, refunds)
- [ ] Funnel analytics dashboard + predictive forecasting
- [ ] Applicant & Agent Portals

**Milestone**: End-to-end admissions flow
**Checks**: Form submission <150ms, 500 concurrent submissions test

---

## Phase 3: Academic Core (Implicit)
**Apr 19-May 31, 2026 | 6 Weeks | BD/FD Lead**

- [ ] Student Information System (demographics, contacts, IEP/504)
- [ ] Class/Course management with scheduling
- [ ] Gradebook (Traditional, Mastery-Based, Custom scales)
- [ ] Standards-Based Grading alignment
- [ ] Report cards and transcripts
- [ ] LMS integration (assignments, submissions)

---

## Phase 4: Attendance, Behavior, Financial Management
**Jun 1-Jul 12, 2026 | 6 Weeks | Sprints 8-10 | BD Lead**

### Sprint 8 (Jun 1-14)
- [ ] Real-time attendance UI (seating chart, barcode/PIN, WebUSB)
- [ ] Custom codes/holiday scheduling
- [ ] Preschool kiosk mode with auto-billing

### Sprint 9 (Jun 15-28)
- [ ] Behavior logging/incident forms/merits tracking
- [ ] Conference notes sharing
- [ ] Alert configuration UI (per-school/per-event toggles)
- [ ] GPS transport alerts stub

### Sprint 10 (Jun 29-Jul 12)
- [ ] Tuition/family ledger (plans, contracts, e-sign)
- [ ] Incidental/batch billing, digital wallets
- [ ] Delinquency automation (cron worker)
- [ ] Aid/IRS integration
- [ ] Donor CRM/campaigns/recurring/text-to-give

**Milestone**: Morning attendance peak simulation; tuition payment flow
**Checks**: Alert latency <5s; transaction rollback test; HIPAA encryption

---

## Phase 5: Operations, Reporting, Portals & Communication
**Jul 13-Aug 23, 2026 | 6 Weeks | Sprints 11-13 | FD/BD Lead**

### Sprint 11-12 (Jul 13-Aug 9)
- [ ] Health module (vaccinations, conditions, allergies, medication)
- [ ] Cafeteria POS (menu, deductions, nutritional tracking)
- [ ] Library circulation (checkout, overdues, digital resources)
- [ ] Resource booking with billing

### Sprint 13 (Aug 10-23) - **Role-Specific Dashboards**

**My School Overview (Owner/Admin)**:
- Attendance %, Pending Approvals, Fee collection vs target
- At-risk students, Quick links (Add assignment, Send announcement)

**Teacher Dashboard**:
- Widgets: Due assignments, add assignment/quiz/test/video lecture
- Mark submissions, take attendance (seating chart/roster)
- Chat (parent/student via integrated messaging)
- Push notifications (due items/complaints)
- One-click "Take Today's Attendance", Bulk mark assignments

**Student Dashboard**:
- Progress card (GPA/charts via Chart.js)
- Due/upcoming assignments/exams/projects
- MCQ/test/exam results, events/trips calendar

**Parent Dashboard**:
- Child-specific: progress card, results, dues, upcoming items
- Events/trips, payments, alerts (push/SMS/WhatsApp configurable)
- One-tap "Pay Now"

**Common Features**:
- Similar structure (sidebar: Home/Assignments/Attendance/Reports/Chat/Events)
- Real-time widgets (WebSockets/Redis)
- Dark Mode toggle
- Per-role data fetching (API endpoints filter by JWT role/permissions)
- Notification config UI + backend (encrypted key storage)

**Notification Pipeline**:
- Fallback logic: WhatsApp → SMS → Email → Push
- Quota/Cost guardrails (Stop sending if >80% quota)

**Offline Mode**:
- Mobile/Desktop conflict resolution (Last-write-wins + audit log)

**Milestone**: Full stakeholder portal demo; report export; emergency broadcast
**Checks**: WCAG 2.1 AA; E2E: Teacher sees/marks assignments but not finances; Parent cannot edit grades; removal workflow test

---

## Phase 6: Integrations, Desktop Client, Testing & Compliance
**Aug 24-Sep 27, 2026 | 5 Weeks | Sprints 14-16 | DO/QA/SS Lead**

### Sprint 14 (Aug 24-Sep 6)
- [ ] API integrations (Google Classroom, Microsoft 365, Canvas, Moodle)
- [ ] Video conferencing (Zoom, Teams, Webex)
- [ ] Ed-Fi state reporting
- [ ] IRS transcript integration

### Sprint 15 (Sep 7-20)
- [ ] Electron desktop build (offline attendance/grade entry)
- [ ] SQLite local cache, auto-sync on reconnect
- [ ] Conflict UI/logs

### Sprint 16 (Sep 21-27)
- [ ] Comprehensive testing (unit 100%, integration, E2E Cypress)
- [ ] **RBAC scenario tests** (Institute Owner grade edit → denied)
- [ ] **Dashboard rendering per role/subscription**
- [ ] **Notification with custom per-school API**

**Milestone**: Integration certification; desktop beta; clean security report
**Checks**: 99.99% uptime simulation; full data migration ETL test

---

## Phase 6.5: Beta Testing
**Sep 28-Oct 11, 2026 | 2 Weeks | PM/QA**

- [ ] Deploy to production-like Beta environment
- [ ] Onboard 2-3 pilot schools (free "Professional" tier)
- [ ] Collect feedback (Forms/Interviews)
- [ ] Fix high-priority UX issues/bugs

---

## Phase 7: Deployment, Training, Support
**Oct 12-Nov 22, 2026 | 6 Weeks | Sprints 17-19 | PM Lead**

### Sprint 17-18 (Oct 12-Nov 1)
- [ ] Phased deployment (MVP tenants first)
- [ ] Data migration pipelines (ETL)
- [ ] **Role-specific training videos**:
  - "Teacher Dashboard: How to Add Assignments and Take Attendance"
  - "Parent Portal: Viewing Progress and Making Payments"
  - "Admin: Managing Users and Approvals"

### Sprint 19 (Nov 2-22)
- [ ] 24/7 support setup (Zendesk-like)
- [ ] Monitoring dashboards (Prometheus/Grafana)
- [ ] First live tenant go-live
- [ ] Quarterly pen-tests/key rotation schedule

**Milestone**: Production launch; 99.99% SLA; satisfaction survey >90%
**Checks**: Disaster recovery test; performance KPIs dashboard live

---

## Risk Mitigation
- **Scope Creep**: Daily standups, strict sprint scope
- **Integration Failures**: Mock APIs for all external services
- **Compliance Issues**: Embedded audits, FERPA/GDPR checkpoints

## Tech Stack Summary
- **Frontend**: React 18, React Native, Electron
- **Backend**: Go (Gin), GraphQL, WebSockets
- **Database**: PostgreSQL (sharded), Redis, TimescaleDB
- **Infrastructure**: Kubernetes, AWS Multi-AZ, RabbitMQ
- **Monitoring**: Prometheus, Grafana, Sentry
- **Payments**: Stripe, PayPal
- **Auth**: JWT, MFA, OAuth 2.0
