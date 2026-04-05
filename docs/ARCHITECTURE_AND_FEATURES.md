# KYNEX SIS - Comprehensive End-to-End Architecture & Features

This document provides an exhaustive, granular breakdown of **every feature, module, integration, and architectural pattern** present in the Kynex School Information System (SIS) codebase. It is generated via a direct deep-dive into the 100+ backend handlers, modular database schemas, and frontend routing maps.

---

## 1. System Architecture

The Kynex SIS employs a monolithic, multi-layered, vertically-integrated architecture designed specifically for multi-tenant educational SaaS environments.

### 1.1 Backend Architecture (Rust)
* **Framework:** Axum (High-performance web framework).
* **Database:** PostgreSQL 16 managed via `SQLx` for compile-time verified queries.
* **Middleware Chain (Tower):** 
  * Strict JWT Authentication.
  * Role-Based Access Control (RBAC) via Casbin.
  * Row-Level Security (RLS) enforcement bound to tenant sessions.
* **Real-time Pipeline:** Axum WebSockets tied to an Upstash Redis pub/sub mechanism for real-time `realtime_workflows`.
* **Security & Compliance:** Argon2id password hashing, native Two-Factor Authentication (`two_factor_auth.rs`), and a dedicated GDPR compliance module (`compliance_gdpr.rs`).
* **Audit & Logging:** Granular, immutable system audit trails (`audit.rs`) tracking every mutation.

### 1.2 Frontend Architecture (Next.js)
* **Framework:** Next.js 14/15 utilizing the App Router. Provides Server-Side Rendering (SSR) to 13+ distinct role dashboards.
* **UI/UX Stack:** Tailwind CSS V4 combined with `shadcn/ui` for strict design system adherence. Client themes are dynamic (`themes.rs`).
* **State Management:** Zustand to manage localized states alongside React Query for dynamic data caching.

### 1.3 Desktop App Architecture
* **Framework:** Tauri V2 packaging Next.js & Rust for offline use.
* **Offline Engine:** Local SQLite mirror that intercepts reads/writes and synchronizes via background threads automatically when internet is restored.

---

## 2. Exhaustive Feature Matrix

The system spans over 70 major functional areas. The following details *every* supported business domain.

### 2.1 Core Multi-tenant SaaS & Super Admin
These features power the commercial SaaS operation of Kynex SIS, allowing Kynex to host thousands of distinct schools securely.
* **SaaS Billing & Subscriptions (`saas/billing.rs`, `saas/plans.rs`):** Tiered subscription models, automated invoicing to schools, and plan feature-gating.
* **Payment Gateways (`saas/payment_gateways.rs`):** Core API integrations for B2B subscription payments.
* **Tenant Provisioning (`tenants.rs`, `saas/schools.rs`):** One-click school onboarding with automated database schema replication.
* **Global Analytics & Dashboard (`saas/dashboard.rs`, `saas/analytics.rs`):** Cross-tenant financial and usage analytics for Kynex owners.
* **Feature Flags (`saas/feature_flags.rs`):** Granular ability to toggle modules (e.g., enable Library module for School A, disable for School B).
* **Front CMS & Website Engine (`front_cms.rs`, `school_website.rs`, `website_addon.rs`):** Allows tenants to instantiate and edit their public-facing school website dynamically through a built-in CMS.

### 2.2 Institute Owner & Multi-Campus Features
A tier beneath the super-admin, designed for school network/trustee owners running multiple branches.
* **Multi-Campus Management (`multi_campus.rs`):** Aggregate reporting across branch locations.
* **Owner Analytics (`institute_owner/analytics.rs`):** High-level view of finances and admission rates across branches.
* **Global Approvals (`institute_owner/approvals.rs`):** Trustee sign-offs for large expenditures or structural changes.
* **Cross-Campus Emergency Broadcasts (`institute_owner/emergency.rs`).**
* **Institution Policies & Exports (`institute_owner/policies.rs`, `institute_owner/exports.rs`).**

### 2.3 Identity, Security & Base System
* **Authentication (`auth.rs`):** Complex login flows spanning 13+ distinct roles.
* **2FA & Biometrics (`two_factor_auth.rs`, `bot_biometrics.rs`):** Multi-factor hardware/software authentication setups.
* **GDPR Compliance Engine (`compliance_gdpr.rs`):** Data export requests, right-to-be-forgotten deletion workflows, and consent logging.
* **Roles & Permissions (`roles.rs`):** Fine-grained permission assignments beyond the default roles.
* **Data Import/Export Engine (`import_export.rs`):** Dynamic CSV/Excel parsing for onboarding bulk legacy records.
* **Cloud Storage & PDF Generation (`cloud_storage.rs`, `pdf_generation.rs`):** Connects to Cloudflare R2 and dynamically generates complex PDFs (transcripts, receipts, IDs).

### 2.4 User Portals
Each portal acts as an isolated micro-frontend tailored to the user.
* **Admin Portal (`admin_portal.rs`, `system_admin.rs`).**
* **Teacher Portal (`teacher_portal.rs`).**
* **Student Portal (`student_portal.rs`).**
* **Parent Portal (`parent_portal.rs` with its sub-modules).**

### 2.5 Admission & Student Lifecycle
* **Public Admissions (`admissions.rs`, `admission_queries.rs`):** Online application forms, inquiry tracking (CRM), entry test scheduling, and merit list processing (`merit_lists.rs`).
* **Student Records (`students.rs`, `student_records.rs`):** Deep profile tracking, demographic data, guardian mapping, and historical progression.
* **Alumni Network (`alumni.rs`):** Features for tracking graduated students, processing transcript requests, and managing alumni events.

### 2.6 Academic Engine
* **Syllabus & Lesson Planning (`syllabus_admin.rs`, `syllabus_teacher.rs`, `lesson_topics.rs`):** Deep curriculum mapping, tracking teacher pacing against standard curriculum timelines (`syllabus_monitoring.rs`).
* **Class & Course Tracking (`classes.rs`, `courses.rs`, `class_rooms.rs`):** Physical and logical mapping of students to subjects and rooms.
* **Scheduling (`scheduling.rs`, `base_setups.rs`):** Highly complex timetable conflict resolution matrices.
* **Online LMS Integration (`integrations/lms.rs`):** Connecting standard LMS interfaces.

### 2.7 Examination & Evaluation
* **Offline Examinations (`exams.rs`, `exam_planning.rs`, `exam_records.rs`):** Exam scheduling, duty rosters, seat mapping, and admit card generation.
* **Online Examinations (`online_exams.rs`):** Direct platform testing with timed responses.
* **Grading & Results (`grades.rs`, `exam_module.rs`, `public_results.rs`):** Configurable grading scales, complex GPA/Percentage calculations, and securely verifiable public result portals.
* **Certificates (`certificates.rs`):** Automated, digitally verifiable certificate generation (Leaving certificates, character certificates).

### 2.8 Financial, Accounting & Payroll
* **Fee Administration (`fees.rs`, `fee_installments.rs`, `fee_carry_forward.rs`):** Granular fee structuring, multi-installment payment plans, sibling discounts, and carrying over arrears to new terms.
* **Payment Processing (`payments.rs`, `bank_payments.rs`):** Tracking incoming cash/cheque, automated bank reconciliation imports.
* **Digital Wallets (`wallet.rs`):** Prepaid student/parent wallets for cafeteria purchases or small fines.
* **Full Double-Entry Accounting (`accounting.rs`, `finance.rs`, `finance_module.rs`):** Chart of accounts, general ledger, income/expense tracking spanning the school's operations.
* **Payroll & HR (`payroll.rs`, `hr.rs`, `staff.rs`, `teacher_evaluation.rs`):** Staff recruitment, contract logging, base/variable pay calculations, tax deductions, performance evaluations, and digital payslips.

### 2.9 Communication, Messaging Providers & Parent Engagement
* **Omnichannel Communications (`communication.rs`, `notifications.rs`):** Unified inbox, bulk SMS (dynamic providers like Twilio/Vonage), email blasts, and push notifications.
* **Dual WhatsApp Strategies:**
  * **Official WhatsApp Cloud API (`whatsapp_official`):** Direct integration with Meta's Graph API. Ideal for enterprise volume and reliability, utilizing bearer tokens and phone number IDs. (Costly: Meta per-conversation pricing applies).
  * **Unofficial WhatsApp Gateway (`evolution`):** A custom-built, heavily optimized Node.js microservice (`whatsapp-gateway`) powered by `@whiskeysockets/baileys`. Schools scan a QR code to link their physical phones, enabling them to send limitless automated attendance/fee notifications for **free** (Zero per-message fees), saving institutions potentially thousands of dollars per month on high-volume robotic traffic.
* **Deep Parent Connectivity:**
  * `parent_announcements.rs`: Target broadcasts.
  * `parent_assignments.rs`: Notifying parents of homework/lack thereof.
  * `parent_behavior.rs`: Direct access to discipline logs.
  * `parent_documents.rs`: Sharing circulars and transcripts securely.
  * `parent_fees.rs`: Live view of outstandings and gateway integration.
  * `parent_leave.rs`: Submitting digital leave applications.
  * `parent_messaging.rs`: Secure 1:1 chat with teachers or admin.

### 2.10 Front Office & Operational Management
* **Visitor Tracking (`front_office.rs`, `visitors.rs`):** Digital visitor logging, badge generation, and pass printing.
* **Hardware Attendance Integration (`attendance.rs`, `attendance_device.rs`, `zkteco_adms.rs`):** Direct server integration with ZKTeco Biometric/RFID gateway machines for instantaneous gate attendance logging.
* **Discipline & Behavior (`behavior.rs`, `counselor.rs`):** Point-based systems for merits/demerits, counseling session logs, and confidential interventions.
* **Health & Clinic (`health.rs`):** Logging student health conditions, medication dispensations, and BMI tracking.
* **Cafeteria Mgmt (`cafeteria.rs`):** POS integration for student lunches driven by the digital `wallet`.
* **Transport (`transport.rs`):** Vehicle fleet management, route assignment, stop-tracking, and fee allocation.
* **Hostel / Dormitories (`hostel.rs`):** Bed allocations, room capacity mapping, and boarding fee generation.
* **Assets & Inventory (`inventory.rs`):** Physical asset tracking, laboratory equipment checkout, and vendor PO generation.
* **Library (`library.rs`):** OPAC-like book searches, barcode tracking, auto-fine generation for late returns.

### 2.11 Cutting-Edge Modules & Integrations
* **Analytics Engine (`analytics.rs`, `report_builder.rs`):** High-level data warehousing generating pivot reports dynamically.
* **AI & Machine Learning (`ai_ml.rs`):** Analyzes historical grades to predict failing trajectories, flags "at-risk" students, and generates intelligent syllabus pacing recommendations.
* **Custom Third-Party Integrations:**
  * `integrations/video.rs`: For online classes / meeting link generations.
  * `integrations/ocr.rs`: Optical Character Recognition algorithms potentially used for grading scantrons or processing legacy documents.

---

## 3. The Technology Stack (Detailed)
* **Backend:** Rust 1.85+, Axum, Tokio, Tower, Tracing, Casbin, SQLx.
* **Security Layer:** Argon2id (Hashing), jsonwebtoken, PostgreSQL Row Level Security.
* **Database & Persistence:** PostgreSQL 16 (Primary), Upstash Redis (Cache/Message Broker).
* **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS V4, shadcn/ui.
* **Client State:** Zustand, React Query, NextAuth.js.
* **Desktop App:** Tauri V2, SQLite.
* **Cloud Infrastructure:** Docker Native, Cloudflare R2 object storage, GitHub Actions CI/CD to Netlify and self-managed Linux environments.
* **Hardware protocols:** ADMS (ZKTeco direct push protocols for biometric synced attendance).
