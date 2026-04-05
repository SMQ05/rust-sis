# SaaS 3-Tier Plan System Architecture

> **Version:** 1.0  
> **Date:** 2026-03-19  
> **Status:** Draft — Pending Review  

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Current State Analysis](#2-current-state-analysis)
3. [3-Tier Feature Matrix](#3-3-tier-feature-matrix)
4. [Database Schema Changes](#4-database-schema-changes)
5. [Backend Enforcement Strategy](#5-backend-enforcement-strategy)
6. [Frontend Enforcement Strategy](#6-frontend-enforcement-strategy)
7. [Billing Flow](#7-billing-flow)
8. [SaaS Dashboard Consolidation](#8-saas-dashboard-consolidation)
9. [Custom Package Design](#9-custom-package-design)
10. [Migration Path](#10-migration-path)
11. [Implementation Order](#11-implementation-order)

---

## 1. Executive Summary

This document designs a complete SaaS subscription enforcement system for the Kynex SIS platform. The system has **three standard tiers** (Starter, Growth, Enterprise), a **Pay-Per-Student** option, and **Custom Packages**. The architecture unifies the currently fragmented feature flags, modules, and subscription systems into a single coherent enforcement pipeline that flows from the SaaS admin dashboard all the way to per-school UI rendering.

### Key Problems Solved

| Problem | Solution |
|---------|----------|
| `require_feature_flag` middleware exists but is NEVER applied to any route | Route-group-based middleware application strategy |
| `feature_flags::is_enabled()` is NEVER called by any handler | Handler-level guard macros and extractors |
| IO Settings page has hardcoded toggles not connected to backend | Replace with API-driven feature status from `school_modules` |
| SaaS dashboard has overlapping Subscriptions/Feature Flags/Tenants pages | Consolidate into unified Tenant Management with tabbed sub-views |
| No MCH/IO billing distinction | New `billing_target` system supporting MCH-level and IO-level invoicing |

---

## 2. Current State Analysis

### 2.1 Existing Database Tables

| Table | Purpose | Status |
|-------|---------|--------|
| [`saas_plans`](backend/migrations/20240309000001_saas_plans.sql) | Plan definitions with billing_type, prices, limits | ✅ Good schema, needs `tier` column |
| [`saas_schools`](backend/migrations/20240309000002_saas_schools.sql) | School/tenant records with plan_id | ✅ Good, needs `account_type` + `parent_organization_id` |
| [`saas_subscriptions`](backend/migrations/20240309000003_saas_subscriptions.sql) | Links schools to plans with billing periods | ✅ Good |
| [`saas_invoices`](backend/migrations/20240309000004_saas_invoices.sql) | Invoice records | ⚠️ Needs `billing_target_type` + `billing_target_id` |
| [`saas_payments`](backend/migrations/20240309000005_saas_payments.sql) | Payment records | ✅ Good |
| [`saas_modules`](backend/migrations/20240309000024_saas_modules.sql) | 30 module definitions with categories/pricing | ✅ Good, needs `tier_level` |
| [`school_modules`](backend/migrations/20240309000024_saas_modules.sql:37) | Per-school module enablement | ✅ Good |
| [`plan_modules`](backend/migrations/20240309000024_saas_modules.sql:61) | Which modules included per plan | ✅ Good |
| `feature_flags` | Global feature flag definitions | ✅ Good |
| `school_feature_flags` | Per-school feature flag overrides | ✅ Good |
| [`billing_schedules`](backend/migrations/20240309000027_billing_workflows.sql:37) | Recurring billing jobs | ✅ Good |
| [`usage_metrics`](backend/migrations/20240309000027_billing_workflows.sql:77) | Per-school usage tracking | ✅ Good |
| [`subscription_events`](backend/migrations/20240309000027_billing_workflows.sql:4) | Subscription lifecycle log | ✅ Good |

### 2.2 Existing Backend Code

| Component | File | Status |
|-----------|------|--------|
| Feature flag middleware | [`backend/src/middleware/feature_flags.rs`](backend/src/middleware/feature_flags.rs) | ⚠️ Written but NEVER applied to routes |
| Feature flag runtime check | [`backend/src/feature_flags.rs`](backend/src/feature_flags.rs) | ⚠️ Written but NEVER called |
| SaaS feature flag handlers | [`backend/src/handlers/saas/feature_flags.rs`](backend/src/handlers/saas/feature_flags.rs) | ✅ CRUD + per-school + per-plan management |
| SaaS module handlers | [`backend/src/handlers/saas/modules.rs`](backend/src/handlers/saas/modules.rs) | ✅ Module CRUD + school enablement |
| SaaS billing handlers | [`backend/src/handlers/saas/billing.rs`](backend/src/handlers/saas/billing.rs) | ⚠️ Invoice CRUD only, no auto-generation |
| SaaS routes | [`backend/src/handlers/saas/mod.rs`](backend/src/handlers/saas/mod.rs) | ✅ Comprehensive SaaS API |
| Main routes | [`backend/src/routes/mod.rs`](backend/src/routes/mod.rs) | ⚠️ No feature flag layers on any route group |

### 2.3 Existing Frontend Pages (Super Admin)

| Page | File | Issue |
|------|------|-------|
| Subscriptions | [`frontend/src/app/super-admin/subscriptions/page.tsx`](frontend/src/app/super-admin/subscriptions/page.tsx) | Plan CRUD + feature flag assignment — overlaps with Feature Flags page |
| Feature Flags | [`frontend/src/app/super-admin/feature-flags/page.tsx`](frontend/src/app/super-admin/feature-flags/page.tsx) | Global flag management + per-school toggles — overlaps with Tenants |
| Tenants | [`frontend/src/app/super-admin/tenants/page.tsx`](frontend/src/app/super-admin/tenants/page.tsx) | School CRUD + module/integration config — overlaps with both above |
| IO Settings | [`frontend/src/app/institute-owner/settings/page.tsx`](frontend/src/app/institute-owner/settings/page.tsx) | **HARDCODED** toggles for AI Reports, SMS, Biometric etc. — not connected to backend |
| MCH Settings | [`frontend/src/app/multi-campus-head/settings/page.tsx`](frontend/src/app/multi-campus-head/settings/page.tsx) | Basic org settings — no feature flag awareness |

---

## 3. 3-Tier Feature Matrix

### 3.1 Plan Definitions

| Property | Starter | Growth | Enterprise | Pay-Per-Student |
|----------|---------|--------|------------|-----------------|
| **Slug** | `starter` | `growth` | `enterprise` | `pay_per_student` |
| **Tier Level** | 1 | 2 | 3 | 3 |
| **Base Price** | $49/mo | $149/mo | $349/mo | $0/mo |
| **Per-Student Price** | — | — | — | $1.50/student/mo |
| **Max Students** | 200 | 1,000 | Unlimited | Unlimited |
| **Max Staff** | 20 | 100 | Unlimited | Unlimited |
| **Max Campuses** | 1 | 5 | Unlimited | 1 |
| **Storage** | 10 GB | 100 GB | 1 TB | 100 GB |
| **Trial Days** | 14 | 14 | 14 | 14 |
| **SMS** | ❌ | ✅ Generic number | ✅ Branded number | ✅ Generic number |
| **WhatsApp** | ❌ | ✅ Generic number | ✅ Blue tick + branded | ✅ Generic number |
| **Support** | Email | Email + Chat | Priority + Phone + Dedicated AM | Email + Chat |

### 3.2 Complete Module-to-Tier Matrix

Legend: ✅ = Included, 💰 = Add-on available, ❌ = Not available

#### Core Modules (Always included in all plans)

| Module | Code | Starter | Growth | Enterprise |
|--------|------|---------|--------|------------|
| School Administration | `school_admin` | ✅ | ✅ | ✅ |
| Student Information | `student_info` | ✅ | ✅ | ✅ |
| Academic Management (Classes, Sections, Subjects) | `academic` | ✅ | ✅ | ✅ |
| Academic Years | `academic` | ✅ | ✅ | ✅ |
| Basic Attendance | `attendance` | ✅ | ✅ | ✅ |
| Basic Gradebook | `grades` | ✅ | ✅ | ✅ |
| Notice Board | `notices` | ✅ | ✅ | ✅ |

#### Academic Modules

| Module | Code | Starter | Growth | Enterprise |
|--------|------|---------|--------|------------|
| Examination Management | `examination` | ✅ | ✅ | ✅ |
| Report Cards | `report_cards` | ❌ | ✅ | ✅ |
| Homework Management | `homework` | ❌ | ✅ | ✅ |
| Online Exams | `online_exams` | ❌ | 💰 $99/mo | ✅ |
| Library System | `library` | ❌ | ✅ | ✅ |
| Lesson Planning / Curriculum | `lesson_plan` | ❌ | 💰 $39/mo | ✅ |
| Syllabus Management | `syllabus` | ❌ | ✅ | ✅ |

#### Communication Modules

| Module | Code | Starter | Growth | Enterprise |
|--------|------|---------|--------|------------|
| Email Notifications | `email_notifications` | ✅ | ✅ | ✅ |
| SMS Alerts (Generic Number) | `sms_generic` | ❌ | ✅ | ✅ |
| SMS Alerts (Branded Number) | `sms_branded` | ❌ | ❌ | ✅ |
| WhatsApp (Generic Number) | `whatsapp_generic` | ❌ | ✅ | ✅ |
| WhatsApp (Blue Tick + Branded) | `whatsapp_branded` | ❌ | ❌ | ✅ |
| Parent Portal Messaging | `messaging` | ❌ | ✅ | ✅ |
| Front CMS (Website) | `front_cms` | ❌ | ✅ | ✅ |

#### Finance Modules

| Module | Code | Starter | Growth | Enterprise |
|--------|------|---------|--------|------------|
| Fee Collection | `fees` | ✅ (basic) | ✅ | ✅ |
| Online Payment Gateway | `online_payments` | ❌ | ✅ | ✅ |
| Payroll | `payroll` | ❌ | 💰 $49/mo | ✅ |
| Financial Accounting | `accounts` | ❌ | ✅ | ✅ |
| Wallet System | `wallet` | ❌ | 💰 $49/mo | ✅ |

#### HR/Staff Modules

| Module | Code | Starter | Growth | Enterprise |
|--------|------|---------|--------|------------|
| Staff Management | `hr` | ✅ (basic) | ✅ | ✅ |
| Leave Management | `leave` | ❌ | ✅ | ✅ |
| Teacher Evaluation | `teacher_eval` | ❌ | ❌ | ✅ |

#### Advanced Modules

| Module | Code | Starter | Growth | Enterprise |
|--------|------|---------|--------|------------|
| AI-Powered Reports | `ai_reports` | ❌ | ❌ | ✅ |
| Predictive Analytics | `predictive_analytics` | ❌ | ❌ | ✅ |
| Biometric Attendance | `biometric` | ❌ | 💰 $99/mo | ✅ |
| IoT Integration | `iot` | ❌ | ❌ | ✅ |
| Transport Management | `transport` | ❌ | ✅ | ✅ |

#### Operations Modules

| Module | Code | Starter | Growth | Enterprise |
|--------|------|---------|--------|------------|
| Hostel Management | `hostel` | ❌ | 💰 $29/mo | ✅ |
| Cafeteria | `cafeteria` | ❌ | ❌ | ✅ |
| Inventory | `inventory` | ❌ | ✅ | ✅ |
| Front Office | `front_office` | ❌ | ✅ | ✅ |
| Visitor Management | `visitor_management` | ❌ | ❌ | ✅ |

#### Analytics Modules

| Module | Code | Starter | Growth | Enterprise |
|--------|------|---------|--------|------------|
| Dashboard Analytics | `dashboard_analytics` | ✅ (basic) | ✅ | ✅ |
| Custom Report Builder | `advanced_reports` | ❌ | 💰 $99/mo | ✅ |
| Performance Analytics | `performance_analytics` | ❌ | ✅ | ✅ |

#### Platform Features

| Module | Code | Starter | Growth | Enterprise |
|--------|------|---------|--------|------------|
| Multi-Campus | `multi_campus` | ❌ | ✅ (up to 5) | ✅ (unlimited) |
| Mobile App | `mobile_app` | ❌ | 💰 $149/mo | ✅ |
| Parent App | `parent_app` | ❌ | 💰 $79/mo | ✅ |
| API Access | `api_access` | ❌ | ❌ | ✅ |
| White Label | `white_label` | ❌ | ❌ | ✅ |
| Video Conferencing (Zoom) | `zoom` | ❌ | 💰 $29/mo | ✅ |
| Bulk Print (ID Cards/Certs) | `bulk_print` | ❌ | ✅ | ✅ |
| Behaviour Records | `behaviour` | ❌ | 💰 $29/mo | ✅ |

### 3.3 Communication Tier Details

| Feature | Growth | Enterprise |
|---------|--------|------------|
| SMS Provider | Shared pool (Twilio generic) | Dedicated sender ID (branded) |
| SMS Monthly Quota | 1,000 messages | 10,000 messages |
| SMS Overage Rate | $0.02/msg | $0.01/msg |
| WhatsApp Provider | Shared BSP number | Dedicated WABA with blue tick |
| WhatsApp Monthly Quota | 500 conversations | 5,000 conversations |
| WhatsApp Overage Rate | $0.05/conversation | $0.03/conversation |

---

## 4. Database Schema Changes

### 4.1 Alter Existing Tables

#### `saas_plans` — Add tier level and communication config

```sql
ALTER TABLE saas_plans 
  ADD COLUMN IF NOT EXISTS tier_level INTEGER DEFAULT 1 
    CHECK (tier_level BETWEEN 1 AND 3),
  ADD COLUMN IF NOT EXISTS plan_type VARCHAR(20) DEFAULT 'standard'
    CHECK (plan_type IN ('standard', 'pay_per_student', 'custom')),
  ADD COLUMN IF NOT EXISTS sms_config JSONB DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS whatsapp_config JSONB DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS support_level VARCHAR(20) DEFAULT 'email'
    CHECK (support_level IN ('email', 'email_chat', 'priority', 'dedicated'));

-- Update existing plans with tier levels
UPDATE saas_plans SET tier_level = 1 WHERE slug = 'starter';
UPDATE saas_plans SET tier_level = 2 WHERE slug = 'growth';
UPDATE saas_plans SET tier_level = 3 WHERE slug = 'enterprise';
UPDATE saas_plans SET tier_level = 3, plan_type = 'pay_per_student' WHERE slug = 'pay_per_student';
```

#### `saas_modules` — Add minimum tier and availability type

```sql
ALTER TABLE saas_modules
  ADD COLUMN IF NOT EXISTS min_tier_level INTEGER DEFAULT 1
    CHECK (min_tier_level BETWEEN 1 AND 3),
  ADD COLUMN IF NOT EXISTS availability VARCHAR(20) DEFAULT 'included'
    CHECK (availability IN ('core', 'included', 'addon', 'enterprise_only'));
```

#### `saas_schools` — Add organization hierarchy support

```sql
ALTER TABLE saas_schools
  ADD COLUMN IF NOT EXISTS account_type VARCHAR(20) DEFAULT 'single_campus'
    CHECK (account_type IN ('single_campus', 'multi_campus')),
  ADD COLUMN IF NOT EXISTS parent_organization_id UUID REFERENCES saas_schools(id),
  ADD COLUMN IF NOT EXISTS is_organization_head BOOLEAN DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_saas_schools_parent_org ON saas_schools(parent_organization_id);
```

#### `saas_invoices` — Add billing target support for MCH vs IO

```sql
ALTER TABLE saas_invoices
  ADD COLUMN IF NOT EXISTS billing_target_type VARCHAR(20) DEFAULT 'school'
    CHECK (billing_target_type IN ('school', 'organization')),
  ADD COLUMN IF NOT EXISTS billing_target_id UUID,
  ADD COLUMN IF NOT EXISTS invoice_type VARCHAR(20) DEFAULT 'subscription'
    CHECK (invoice_type IN ('subscription', 'addon', 'usage', 'custom'));
```

### 4.2 New Tables

#### `plan_module_availability` — Replaces JSONB features/modules on plan

This table provides the definitive source of truth for what each plan includes, replacing the JSONB `features` and `modules` columns on `saas_plans`:

```sql
CREATE TABLE IF NOT EXISTS plan_module_availability (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    plan_id UUID NOT NULL REFERENCES saas_plans(id) ON DELETE CASCADE,
    module_id UUID NOT NULL REFERENCES saas_modules(id) ON DELETE CASCADE,
    
    -- How the module is available in this plan
    availability VARCHAR(20) NOT NULL DEFAULT 'included'
      CHECK (availability IN ('included', 'addon', 'not_available')),
    
    -- Add-on pricing (only when availability = 'addon')
    addon_price DECIMAL(10,2) DEFAULT 0.00,
    
    -- Limits for this module in this plan (NULL = unlimited)
    usage_limit INTEGER,
    usage_unit VARCHAR(50),  -- 'messages', 'conversations', 'students', etc.
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(plan_id, module_id)
);

CREATE INDEX idx_plan_module_avail_plan ON plan_module_availability(plan_id);
CREATE INDEX idx_plan_module_avail_module ON plan_module_availability(module_id);
```

#### `school_addons` — Tracks purchased add-ons per school

```sql
CREATE TABLE IF NOT EXISTS school_addons (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    module_id UUID NOT NULL REFERENCES saas_modules(id) ON DELETE CASCADE,
    
    -- Pricing snapshot at time of purchase
    price DECIMAL(10,2) NOT NULL,
    billing_cycle VARCHAR(20) NOT NULL,
    
    -- Status
    status VARCHAR(20) NOT NULL DEFAULT 'active'
      CHECK (status IN ('active', 'cancelled', 'expired')),
    
    -- Dates
    activated_at TIMESTAMPTZ DEFAULT NOW(),
    expires_at TIMESTAMPTZ,
    cancelled_at TIMESTAMPTZ,
    
    -- Who activated it
    activated_by UUID,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id, module_id)
);

CREATE INDEX idx_school_addons_school ON school_addons(school_id);
CREATE INDEX idx_school_addons_status ON school_addons(status);
```

#### `custom_plans` — SaaS admin custom plan overrides

```sql
CREATE TABLE IF NOT EXISTS custom_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- Base plan this customization extends (or NULL for fully custom)
    base_plan_id UUID REFERENCES saas_plans(id),
    
    -- Custom name
    name VARCHAR(100) NOT NULL,
    description TEXT,
    
    -- Custom pricing
    custom_base_price DECIMAL(10,2),
    custom_per_student_price DECIMAL(10,2),
    
    -- Custom limits
    custom_max_students INTEGER,
    custom_max_staff INTEGER,
    custom_max_campuses INTEGER,
    custom_storage_gb INTEGER,
    
    -- Communication overrides
    sms_config JSONB DEFAULT '{}',
    whatsapp_config JSONB DEFAULT '{}',
    
    -- Module overrides (JSON array of {module_code, enabled, custom_price})
    module_overrides JSONB DEFAULT '[]',
    
    -- Approval
    created_by UUID,
    approved_at TIMESTAMPTZ,
    
    -- Status
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id)
);
```

#### `communication_configs` — Per-school SMS/WhatsApp configuration

```sql
CREATE TABLE IF NOT EXISTS communication_configs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- SMS Configuration
    sms_enabled BOOLEAN DEFAULT false,
    sms_type VARCHAR(20) CHECK (sms_type IN ('generic', 'branded')),
    sms_provider VARCHAR(50),           -- 'twilio', 'jazzcash', etc.
    sms_sender_id VARCHAR(50),          -- Branded sender name
    sms_api_key_encrypted TEXT,
    sms_monthly_quota INTEGER DEFAULT 0,
    sms_used_this_month INTEGER DEFAULT 0,
    
    -- WhatsApp Configuration
    whatsapp_enabled BOOLEAN DEFAULT false,
    whatsapp_type VARCHAR(20) CHECK (whatsapp_type IN ('generic', 'branded')),
    whatsapp_business_number VARCHAR(20),
    whatsapp_waba_id VARCHAR(100),
    whatsapp_api_key_encrypted TEXT,
    whatsapp_monthly_quota INTEGER DEFAULT 0,
    whatsapp_used_this_month INTEGER DEFAULT 0,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(school_id)
);
```

### 4.3 Entity Relationship Overview

```mermaid
erDiagram
    saas_plans ||--o{ plan_module_availability : has
    saas_plans ||--o{ saas_subscriptions : subscribed_to
    saas_modules ||--o{ plan_module_availability : included_in
    saas_modules ||--o{ school_modules : enabled_for
    saas_modules ||--o{ school_addons : purchased_as
    saas_schools ||--o{ saas_subscriptions : has
    saas_schools ||--o{ school_modules : configures
    saas_schools ||--o{ school_addons : purchases
    saas_schools ||--o| custom_plans : may_have
    saas_schools ||--o| communication_configs : has
    saas_schools ||--o{ saas_invoices : receives
    saas_schools }o--o| saas_schools : parent_org
    saas_invoices ||--o{ saas_payments : paid_by
    feature_flags ||--o{ school_feature_flags : overrides
```

---

## 5. Backend Enforcement Strategy

The enforcement system operates at **three layers**: route middleware, handler guards, and query-time filters.

### 5.1 Architecture Overview

```mermaid
flowchart TD
    A[HTTP Request] --> B[Auth Middleware]
    B --> C[RBAC Role Check]
    C --> D{Route-Level Feature Guard}
    D -->|Flag Disabled| E[403 Forbidden]
    D -->|Flag Enabled| F[Handler]
    F --> G{Handler Module Check}
    G -->|Module Disabled| H[403 - Module Not Available]
    G -->|Module Enabled| I{Quota/Limit Check}
    I -->|Over Limit| J[402 - Upgrade Required]
    I -->|Within Limits| K[Execute Business Logic]
    K --> L[Response]
```

### 5.2 Layer 1: Route-Level Feature Flag Middleware

Apply `require_feature_flag` to route groups in [`backend/src/routes/mod.rs`](backend/src/routes/mod.rs). This provides the first line of defense.

**Strategy:** Group routes by module and wrap each group with feature flag middleware.

```rust
// In backend/src/routes/mod.rs

// Online Exams routes — gated by feature flag
let online_exam_routes = Router::new()
    .route("/online-exams", get(handlers::online_exams::list))
    .route("/online-exams/{id}", get(handlers::online_exams::get))
    .route_layer(middleware::from_fn_with_state(
        state.clone(),
        |state, req, next| require_feature_flag(state, req, next, "module:online_exams"),
    ))
    .layer(middleware::from_fn(require_role(&["admin", "teacher"])));

// AI/ML routes — gated by feature flag
let ai_routes = Router::new()
    .route("/ai-ml/deepseek/chat", post(handlers::ai_ml::deepseek_chat))
    .route_layer(middleware::from_fn_with_state(
        state.clone(),
        |state, req, next| require_feature_flag(state, req, next, "module:ai_reports"),
    ));

// Communication routes — gated by feature flag
let sms_routes = Router::new()
    .route("/notifications/sms/send", post(handlers::communication::send_sms))
    .route_layer(middleware::from_fn_with_state(
        state.clone(),
        |state, req, next| require_feature_flag(state, req, next, "module:sms_generic"),
    ));
```

**Module-to-Route Mapping Table:**

| Route Group | Feature Flag Key | Routes Affected |
|-------------|-----------------|-----------------|
| `/online-exams/*` | `module:online_exams` | Online exam CRUD |
| `/ai-ml/*` | `module:ai_reports` | DeepSeek chat, AI analytics |
| `/hostel/*` | `module:hostel` | Hostel management |
| `/transport/*` | `module:transport` | Transport routes |
| `/library/*` | `module:library` | Library books, checkouts |
| `/cafeteria/*` | `module:cafeteria` | Cafeteria menu, orders |
| `/hr/*`, `/payroll/*` | `module:hr` | HR management |
| `/finance/payroll/*` | `module:payroll` | Payroll processing |
| `/multi-campus/*` | `module:multi_campus` | MCH routes |
| `/integrations/video/*` | `module:zoom` | Video conferencing |
| `/notifications/sms/*` | `module:sms_generic` | SMS sending |
| `/notifications/whatsapp/*` | `module:whatsapp_generic` | WhatsApp messaging |
| `/wallet/*` | `module:wallet` | Wallet system |
| `/behaviour/*` | `module:behaviour` | Behaviour records |
| `/bulk-print/*` | `module:bulk_print` | Bulk printing |
| `/biometric/*` | `module:biometric` | Biometric integration |
| `/advanced-reports/*` | `module:advanced_reports` | Custom report builder |

### 5.3 Layer 2: Handler-Level Module Check

For cases where a single route serves multiple features, or where the route-level check is too coarse, add handler-level checks:

```rust
// New helper: backend/src/middleware/module_guard.rs

use crate::AppState;
use axum::http::StatusCode;
use std::sync::Arc;
use uuid::Uuid;

/// Check if a module is enabled for a specific school
pub async fn check_module_enabled(
    state: &Arc<AppState>,
    school_id: &Uuid,
    module_code: &str,
) -> Result<(), StatusCode> {
    // 1. Check school_modules table
    let enabled: Option<bool> = sqlx::query_scalar(
        r#"
        SELECT sm.is_enabled
        FROM school_modules sm
        JOIN saas_modules m ON m.id = sm.module_id
        WHERE sm.school_id = $1 AND m.code = $2
        "#
    )
    .bind(school_id)
    .bind(module_code)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    match enabled {
        Some(true) => Ok(()),
        _ => Err(StatusCode::FORBIDDEN),
    }
}

/// Check usage quota for a module (SMS, WhatsApp, students, etc.)
pub async fn check_quota(
    state: &Arc<AppState>,
    school_id: &Uuid,
    metric_type: &str,
    increment: i64,
) -> Result<(), StatusCode> {
    // Check current usage vs plan limit
    let usage: i64 = sqlx::query_scalar(
        "SELECT COALESCE(SUM(metric_value::bigint), 0) FROM usage_metrics 
         WHERE school_id = $1 AND metric_type = $2 
         AND period_start <= CURRENT_DATE AND period_end >= CURRENT_DATE"
    )
    .bind(school_id)
    .bind(metric_type)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Get limit from plan
    let limit: Option<i32> = sqlx::query_scalar(
        r#"
        SELECT pma.usage_limit
        FROM saas_schools s
        JOIN plan_module_availability pma ON pma.plan_id = s.plan_id
        JOIN saas_modules m ON m.id = pma.module_id
        WHERE s.id = $1 AND m.code = $2
        "#
    )
    .bind(school_id)
    .bind(metric_type)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .flatten();

    if let Some(max) = limit {
        if usage + increment > max as i64 {
            return Err(StatusCode::PAYMENT_REQUIRED); // 402
        }
    }

    Ok(())
}
```

**Usage in handlers:**

```rust
// In any handler that needs module check
pub async fn send_sms(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<SendSmsRequest>,
) -> Result<Json<SmsResponse>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    
    // Check module enabled
    check_module_enabled(&state, &school_id, "sms_generic").await?;
    
    // Check quota
    check_quota(&state, &school_id, "sms_sent", req.recipients.len() as i64).await?;
    
    // ... proceed with SMS sending
}
```

### 5.4 Layer 3: Redis Flag Sync

When the SaaS admin changes a school's plan or toggles a module, the change must propagate to Redis for fast middleware checks:

```rust
/// Sync a school's enabled modules to Redis feature flags
pub async fn sync_school_modules_to_redis(
    state: &Arc<AppState>,
    school_id: &Uuid,
) -> Result<(), anyhow::Error> {
    let mut redis = state.redis.clone();
    let tid = school_id.to_string();
    
    // Get all modules and their enabled status for this school
    let modules: Vec<(String, bool)> = sqlx::query_as(
        r#"
        SELECT m.code, COALESCE(sm.is_enabled, false)
        FROM saas_modules m
        LEFT JOIN school_modules sm ON sm.module_id = m.id AND sm.school_id = $1
        "#
    )
    .bind(school_id)
    .fetch_all(&state.db)
    .await?;
    
    for (code, enabled) in modules {
        let key = format!("module:{code}:{tid}");
        let _: () = redis.set(&key, if enabled { "true" } else { "false" }).await?;
    }
    
    Ok(())
}
```

### 5.5 Enforcement Flow Diagram

```mermaid
sequenceDiagram
    participant SA as SaaS Admin
    participant DB as PostgreSQL
    participant Redis as Redis
    participant MW as Middleware
    participant FE as Frontend

    SA->>DB: Toggle module for school
    DB-->>SA: Updated
    SA->>Redis: sync_school_modules_to_redis
    Redis-->>SA: Synced

    Note over FE: User navigates to gated feature
    FE->>MW: GET /api/v1/online-exams
    MW->>Redis: Check module:online_exams:{tenant_id}
    Redis-->>MW: true/false
    alt Disabled
        MW-->>FE: 403 Forbidden
    else Enabled
        MW->>DB: Handler executes query
        DB-->>MW: Data
        MW-->>FE: 200 OK + data
    end
```

---

## 6. Frontend Enforcement Strategy

### 6.1 Feature Status Provider

Create a React context that fetches the current school's enabled features on login and caches them:

```typescript
// frontend/src/contexts/FeatureContext.tsx

interface FeatureContextType {
  features: Record<string, boolean>;
  modules: Record<string, boolean>;
  plan: {
    name: string;
    tier: number;
    slug: string;
  } | null;
  loading: boolean;
  isFeatureEnabled: (key: string) => boolean;
  isModuleEnabled: (code: string) => boolean;
  refresh: () => Promise<void>;
}
```

**Data flow:**

1. On login → call `GET /api/v1/feature-flags/status` to get all feature flag statuses
2. Also call `GET /api/v1/school/modules` (new endpoint) to get enabled modules
3. Store in React context + `sessionStorage` for SSR hydration
4. Re-fetch on plan change notification (WebSocket event)

### 6.2 Feature Gate Components

```typescript
// frontend/src/components/feature-gate.tsx

interface FeatureGateProps {
  feature?: string;        // Feature flag key (e.g., "module:online_exams")
  module?: string;         // Module code (e.g., "online_exams")
  minTier?: number;        // Minimum plan tier (1, 2, or 3)
  fallback?: React.ReactNode;  // What to show when disabled
  children: React.ReactNode;
}

export function FeatureGate({ feature, module, minTier, fallback, children }: FeatureGateProps) {
  const { isFeatureEnabled, isModuleEnabled, plan } = useFeatures();
  
  let enabled = true;
  
  if (feature) enabled = enabled && isFeatureEnabled(feature);
  if (module) enabled = enabled && isModuleEnabled(module);
  if (minTier && plan) enabled = enabled && plan.tier >= minTier;
  
  if (!enabled) {
    return fallback ?? <UpgradePrompt module={module} minTier={minTier} />;
  }
  
  return <>{children}</>;
}
```

### 6.3 Usage Examples

#### Navigation Menu Filtering

```typescript
// In sidebar/layout components
const menuItems = [
  { label: "Students", href: "/admin/students", module: "student_info" },
  { label: "Online Exams", href: "/admin/online-exams", module: "online_exams" },
  { label: "AI Reports", href: "/admin/ai-reports", module: "ai_reports" },
  { label: "Transport", href: "/admin/transport", module: "transport" },
  // ...
];

// Filter menu items based on enabled modules
const visibleItems = menuItems.filter(item => 
  !item.module || isModuleEnabled(item.module)
);
```

#### IO Settings Page Fix

Replace the hardcoded toggles in [`frontend/src/app/institute-owner/settings/page.tsx`](frontend/src/app/institute-owner/settings/page.tsx) with API-driven data:

```typescript
// BEFORE (broken — hardcoded):
const initialToggles = [
  { id: "ai_reports", label: "AI-Powered Reports", enabled: true },
  { id: "sms_alerts", label: "SMS Alerts", enabled: true },
  // ...
];

// AFTER (connected to backend):
useEffect(() => {
  async function loadModules() {
    const modules = await api.get("/api/v1/school/modules");
    const plan = await api.get("/api/v1/school/plan");
    setToggles(modules.map(m => ({
      id: m.code,
      label: m.name,
      description: m.description,
      enabled: m.is_enabled,
      canToggle: m.is_included_in_plan,  // IO can only toggle what plan allows
      requiresUpgrade: !m.is_included_in_plan,
      addonPrice: m.addon_price,
    })));
  }
  loadModules();
}, []);
```

### 6.4 Upgrade Prompt Component

When a feature is gated, show an informative upgrade prompt:

```typescript
// frontend/src/components/upgrade-prompt.tsx
export function UpgradePrompt({ module, minTier }: { module?: string; minTier?: number }) {
  return (
    <Card className="border-dashed border-2 border-amber-300 bg-amber-50/50">
      <CardContent className="flex flex-col items-center py-8">
        <Lock className="w-12 h-12 text-amber-500 mb-4" />
        <h3 className="text-lg font-semibold text-amber-900">Feature Not Available</h3>
        <p className="text-sm text-amber-700 mt-2 text-center max-w-md">
          This feature requires the {tierName(minTier)} plan or higher. 
          Contact your administrator to upgrade.
        </p>
        <Button className="mt-4" variant="outline">
          View Plan Options
        </Button>
      </CardContent>
    </Card>
  );
}
```

### 6.5 MCH/IO Feature Awareness

**MCH pages** should only show features that are available across all campuses under them:

```typescript
// MCH sees the union of enabled features across all campuses
const mchFeatures = await api.get("/api/v1/multi-campus/feature-status");
// Returns: { module_code: { enabled_campuses: 3, total_campuses: 5, is_uniform: false } }
```

**IO pages** show features based on their specific school's plan:

```typescript
// IO sees features for their specific school
const ioFeatures = await api.get("/api/v1/institute-owner/modules");
// Returns: [{ code, name, is_enabled, is_included_in_plan, addon_price, can_toggle }]
```

---

## 7. Billing Flow

### 7.1 Billing Target Types

The SaaS system supports two billing targets:

| Target Type | Entity | Use Case |
|-------------|--------|----------|
| `school` | Individual school (IO) | Single-campus schools billed directly |
| `organization` | MCH organization | Multi-campus group billed at organization level |

### 7.2 Invoice Generation Flow

```mermaid
flowchart TD
    A[Billing Schedule Trigger - monthly/quarterly/yearly] --> B{Determine Billing Target}
    B -->|Single Campus School| C[Generate IO Invoice]
    B -->|Multi-Campus Organization| D[Generate MCH Invoice]
    
    C --> E[Calculate: Base Plan Price]
    E --> F[+ Add-on Module Prices]
    F --> G[+ Per-Student Overage if applicable]
    G --> H[+ SMS/WhatsApp Usage Overage]
    H --> I[- Discount if applicable]
    I --> J[+ Tax]
    J --> K[Create Invoice Record]
    
    D --> L[Aggregate All Campus Plans]
    L --> M[+ Shared Add-ons]
    M --> N[+ Per-Campus Student Counts]
    N --> O[+ Total Communication Usage]
    O --> P[- Volume Discount]
    P --> Q[+ Tax]
    Q --> K
    
    K --> R[Send Invoice Email]
    R --> S[Queue Payment Reminder]
```

### 7.3 Invoice Line Items Structure

For an **MCH invoice** covering 3 campuses:

```json
{
  "line_items": [
    {
      "type": "plan",
      "description": "Growth Plan - Campus A",
      "school_id": "uuid-a",
      "quantity": 1,
      "unit_price": 149.00,
      "amount": 149.00
    },
    {
      "type": "plan",
      "description": "Growth Plan - Campus B", 
      "school_id": "uuid-b",
      "quantity": 1,
      "unit_price": 149.00,
      "amount": 149.00
    },
    {
      "type": "addon",
      "description": "Online Exams Add-on - Campus A",
      "school_id": "uuid-a",
      "module_code": "online_exams",
      "quantity": 1,
      "unit_price": 99.00,
      "amount": 99.00
    },
    {
      "type": "usage",
      "description": "SMS Overage - 250 messages @ $0.02",
      "school_id": "uuid-a",
      "quantity": 250,
      "unit_price": 0.02,
      "amount": 5.00
    },
    {
      "type": "discount",
      "description": "Multi-campus volume discount (10%)",
      "quantity": 1,
      "unit_price": -40.20,
      "amount": -40.20
    }
  ],
  "subtotal": 361.80,
  "tax_rate": 0.00,
  "tax_amount": 0.00,
  "total_amount": 361.80
}
```

### 7.4 New Backend Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/saas/billing/generate-invoice` | Generate invoice for a school or organization |
| POST | `/saas/billing/generate-bulk-invoices` | Generate all pending invoices for billing cycle |
| GET | `/saas/billing/organization/{org_id}/invoices` | List invoices for MCH organization |
| GET | `/saas/billing/school/{school_id}/invoices` | List invoices for specific school |
| POST | `/saas/billing/send-reminders` | Send payment reminders for overdue invoices |
| GET | `/saas/billing/revenue-breakdown` | Revenue analytics by plan/addon/usage |

### 7.5 Automated Billing Schedule

The existing `billing_schedules` table handles recurring charges. A new background job (cron or Tokio task) runs daily:

1. Query `billing_schedules` WHERE `scheduled_date <= TODAY` AND `status = 'pending'`
2. For each schedule, generate an invoice using the line items calculation above
3. Send invoice email to billing contact
4. Update schedule status to `completed`
5. Create next billing schedule for next period

---

## 8. SaaS Dashboard Consolidation

### 8.1 Current Problem

Three overlapping pages in [`frontend/src/app/super-admin/`](frontend/src/app/super-admin/):

| Page | What it manages | Overlap |
|------|----------------|---------|
| `/subscriptions` | Plans CRUD + feature flags per plan | Feature assignment overlaps with Feature Flags page |
| `/feature-flags` | Global flags + per-school toggles | Per-school management overlaps with Tenants page |
| `/tenants` | School CRUD + modules + integrations | Module management overlaps with both above |

### 8.2 Proposed Consolidation

#### Remove standalone pages:
- ❌ Delete `/super-admin/subscriptions/page.tsx` (merge into Plans)
- ❌ Delete `/super-admin/feature-flags/page.tsx` (merge into Tenants)

#### New page structure:

| Page | Purpose | Tabs |
|------|---------|------|
| `/super-admin/plans` | Plan management | Plans List, Plan Editor with Module Matrix |
| `/super-admin/tenants` | Unified tenant management | Overview, Subscription, Modules, Communication, Billing |
| `/super-admin/billing` | Billing dashboard | Invoices, Payments, Revenue Analytics |

### 8.3 Tenant Management Redesign

The new `/super-admin/tenants` page becomes the single source of truth for managing individual schools:

```mermaid
flowchart TD
    A[Tenant List View] --> B{Click on Tenant}
    B --> C[Tenant Detail Page]
    
    C --> D[Tab: Overview]
    D --> D1[School info, status, plan, usage stats]
    
    C --> E[Tab: Subscription]
    E --> E1[Current plan, change plan, billing history]
    
    C --> F[Tab: Modules]
    F --> F1[All modules with enable/disable toggles]
    F --> F2[Shows which are included in plan vs add-on vs locked]
    
    C --> G[Tab: Communication]
    G --> G1[SMS config - provider, sender ID, quota]
    G --> G2[WhatsApp config - number, WABA, quota]
    G --> G3[AI integration config]
    
    C --> H[Tab: Billing]
    H --> H1[Invoice history for this school/org]
    H --> H2[Generate manual invoice]
    H --> H3[Payment records]
    
    C --> I[Tab: Custom Package]
    I --> I1[Override plan limits]
    I --> I2[Custom pricing]
    I --> I3[Special module access]
```

### 8.4 Plans Management Redesign

The new `/super-admin/plans` page consolidates plan CRUD with module assignment:

```
Plans Page
├── Plan Cards (Starter, Growth, Enterprise, Pay-Per-Student)
│   ├── Click to Edit
│   └── Module Assignment Matrix (checkboxes)
│       ├── Core (always checked, disabled)
│       ├── Included (checked)
│       ├── Add-on (checked + price field)
│       └── Not Available (unchecked)
├── Create New Plan button
└── Custom Plans list
```

---

## 9. Custom Package Design

### 9.1 How Custom Plans Work

```mermaid
flowchart LR
    A[SaaS Admin] --> B[Select School]
    B --> C[Create Custom Package]
    C --> D{Base Plan?}
    D -->|Yes| E[Start from existing plan]
    D -->|No| F[Start from scratch]
    E --> G[Override Modules]
    F --> G
    G --> H[Set Custom Limits]
    H --> I[Set Custom Pricing]
    I --> J[Save to custom_plans table]
    J --> K[Sync to school_modules + Redis]
```

### 9.2 Resolution Order

When determining what a school has access to, the system checks in this order:

1. **Custom Plan** (`custom_plans` table) — if exists, this overrides everything
2. **School Add-ons** (`school_addons` table) — modules purchased additionally
3. **Plan Modules** (`plan_module_availability` table) — what the plan includes
4. **School Modules** (`school_modules` table) — final enable/disable state

```rust
/// Resolve effective module status for a school
async fn resolve_module_access(
    state: &AppState,
    school_id: &Uuid,
    module_code: &str,
) -> ModuleAccess {
    // 1. Check custom plan override
    if let Some(custom) = get_custom_plan(state, school_id).await {
        if let Some(override_) = custom.module_overrides.find(module_code) {
            return override_.into();
        }
    }
    
    // 2. Check school addon
    if has_active_addon(state, school_id, module_code).await {
        return ModuleAccess::Enabled;
    }
    
    // 3. Check plan inclusion
    let plan_status = get_plan_module_status(state, school_id, module_code).await;
    
    // 4. Check school_modules for manual toggle
    let school_toggle = get_school_module_toggle(state, school_id, module_code).await;
    
    // Combine: plan must allow it AND school must have it enabled
    match (plan_status, school_toggle) {
        (PlanStatus::Included, Some(true)) => ModuleAccess::Enabled,
        (PlanStatus::Included, None) => ModuleAccess::Enabled, // Default on if plan includes
        (PlanStatus::Addon, _) => ModuleAccess::RequiresAddon,
        (PlanStatus::NotAvailable, _) => ModuleAccess::RequiresUpgrade,
        (_, Some(false)) => ModuleAccess::DisabledByAdmin,
        _ => ModuleAccess::Disabled,
    }
}
```

### 9.3 SaaS Admin UI for Custom Packages

The Custom Package editor in the Tenant Detail page (`/super-admin/tenants/{id}` → Custom Package tab):

- **Base Plan Selector** — optionally start from a standard plan
- **Module Checklist** — override each module's availability
  - For each module: Enabled / Disabled / Use Plan Default
  - Optional custom pricing per module
- **Limits Override** — custom max_students, max_staff, max_campuses, storage
- **Pricing Override** — custom base price, per-student price
- **Communication Override** — custom SMS/WhatsApp configuration
- **Notes** field for internal documentation

---

## 10. Migration Path

### 10.1 Database Migration Steps

Execute in this order to avoid FK violations:

| Step | Migration | Description |
|------|-----------|-------------|
| 1 | `ALTER saas_plans` | Add `tier_level`, `plan_type`, `sms_config`, `whatsapp_config`, `support_level` |
| 2 | `ALTER saas_modules` | Add `min_tier_level`, `availability` |
| 3 | `ALTER saas_schools` | Add `account_type`, `parent_organization_id`, `is_organization_head` |
| 4 | `ALTER saas_invoices` | Add `billing_target_type`, `billing_target_id`, `invoice_type` |
| 5 | `CREATE plan_module_availability` | New table for plan-module relationships |
| 6 | `CREATE school_addons` | New table for purchased add-ons |
| 7 | `CREATE custom_plans` | New table for custom plan overrides |
| 8 | `CREATE communication_configs` | New table for SMS/WhatsApp config |
| 9 | Data migration | Populate `plan_module_availability` from existing `plan_modules` + `saas_modules` seed data |
| 10 | Data migration | Set `tier_level` on existing plans |
| 11 | Data migration | Set `min_tier_level` and `availability` on all modules |
| 12 | Redis sync | Run full Redis sync for all active schools |

### 10.2 Data Migration Script

```sql
-- Step 9: Migrate plan_modules → plan_module_availability
INSERT INTO plan_module_availability (plan_id, module_id, availability, addon_price)
SELECT 
    pm.plan_id,
    pm.module_id,
    CASE 
        WHEN pm.is_included THEN 'included'
        WHEN m.is_premium THEN 'addon'
        ELSE 'not_available'
    END,
    CASE WHEN m.is_premium AND NOT pm.is_included THEN m.additional_price ELSE 0 END
FROM plan_modules pm
JOIN saas_modules m ON m.id = pm.module_id
ON CONFLICT (plan_id, module_id) DO NOTHING;

-- For modules NOT in plan_modules (missing entries = not available)
INSERT INTO plan_module_availability (plan_id, module_id, availability)
SELECT p.id, m.id, 'not_available'
FROM saas_plans p
CROSS JOIN saas_modules m
WHERE NOT EXISTS (
    SELECT 1 FROM plan_module_availability pma 
    WHERE pma.plan_id = p.id AND pma.module_id = m.id
)
ON CONFLICT (plan_id, module_id) DO NOTHING;
```

### 10.3 Backward Compatibility

- The existing `plan_modules` table is **not dropped** — it continues to work as a secondary reference
- The existing `features` JSONB on `saas_plans` is **not removed** — left as denormalized cache
- The existing `feature_flags` + `school_feature_flags` tables continue to work alongside the new `school_modules` enforcement
- Frontend pages that aren't updated yet continue to work — the backend enforcement is additive (403s for disabled features are better than silently allowing everything)

---

## 11. Implementation Order

### Phase 1: Database Schema & Data Migration
- [ ] Create new migration file with all ALTER and CREATE TABLE statements
- [ ] Write data migration script to populate new tables from existing data
- [ ] Update `saas_modules` seed data with `min_tier_level` and `availability` values
- [ ] Update `saas_plans` seed data with `tier_level` and `sms_config`/`whatsapp_config`
- [ ] Populate `plan_module_availability` for all 4 standard plans

### Phase 2: Backend Enforcement — Core
- [ ] Create `backend/src/middleware/module_guard.rs` with `check_module_enabled()` and `check_quota()`
- [ ] Create Redis sync function `sync_school_modules_to_redis()` in `backend/src/feature_flags.rs`
- [ ] Add `require_feature_flag` middleware to route groups in `backend/src/routes/mod.rs`
- [ ] Add new endpoint: `GET /api/v1/school/modules` — returns module status for current school
- [ ] Add new endpoint: `GET /api/v1/school/plan` — returns current plan details

### Phase 3: Backend Enforcement — Handlers
- [ ] Add `check_module_enabled()` calls to SMS sending handlers
- [ ] Add `check_module_enabled()` calls to WhatsApp handlers
- [ ] Add `check_module_enabled()` calls to AI/ML handlers
- [ ] Add `check_module_enabled()` calls to online exam handlers
- [ ] Add quota checks to SMS/WhatsApp/storage operations

### Phase 4: Backend — Billing System
- [ ] Implement invoice generation logic with line items calculation
- [ ] Add billing target support (MCH org vs IO school)
- [ ] Create `POST /saas/billing/generate-invoice` endpoint
- [ ] Create `POST /saas/billing/generate-bulk-invoices` endpoint
- [ ] Create `GET /saas/billing/organization/{org_id}/invoices` endpoint
- [ ] Implement automated billing schedule background job
- [ ] Add payment reminder queue processing

### Phase 5: Backend — Custom Plans
- [ ] Create custom plan CRUD endpoints
- [ ] Implement `resolve_module_access()` function with 4-level resolution
- [ ] Add custom plan override support to module resolution
- [ ] Create endpoint to sync custom plan to school_modules + Redis

### Phase 6: Frontend — Feature Gate System
- [ ] Create `FeatureContext` provider with module/feature status caching
- [ ] Create `FeatureGate` component for conditional rendering
- [ ] Create `UpgradePrompt` component for gated features
- [ ] Create `useFeatures()` hook

### Phase 7: Frontend — IO Settings Fix
- [ ] Replace hardcoded toggles in IO Settings page with API-driven data
- [ ] Connect WhatsApp/SMS config to `communication_configs` API
- [ ] Show upgrade prompts for modules not in current plan
- [ ] Add module toggle that calls `PUT /saas/schools/{id}/modules/{module_id}`

### Phase 8: Frontend — SaaS Dashboard Consolidation
- [ ] Create new `/super-admin/plans` page with module assignment matrix
- [ ] Redesign `/super-admin/tenants` with tabbed detail view (Overview, Subscription, Modules, Communication, Billing, Custom Package)
- [ ] Create `/super-admin/billing` page with invoice management and revenue analytics
- [ ] Remove or redirect old `/super-admin/subscriptions` page
- [ ] Remove or redirect old `/super-admin/feature-flags` page
- [ ] Add sidebar navigation updates

### Phase 9: Frontend — MCH/IO Feature Awareness
- [ ] Add `FeatureGate` wrapping to MCH sidebar menu items
- [ ] Add `FeatureGate` wrapping to IO sidebar menu items
- [ ] Add module status endpoint for MCH cross-campus view
- [ ] Update MCH settings page with feature awareness

### Phase 10: Testing & Polish
- [ ] Test plan upgrade/downgrade flow end-to-end
- [ ] Test module enable/disable propagation (DB → Redis → middleware → UI)
- [ ] Test billing generation for single campus and multi-campus organizations
- [ ] Test custom plan override resolution
- [ ] Test quota enforcement for SMS/WhatsApp
- [ ] Add error handling for 402/403 responses in frontend API client
- [ ] Add WebSocket event for plan/module changes to refresh frontend cache

---

## Appendix A: Redis Key Convention

| Key Pattern | Example | Description |
|-------------|---------|-------------|
| `module:{code}:{tenant_id}` | `module:online_exams:uuid-123` | Module enabled for specific school |
| `module:{code}` | `module:online_exams` | Global module default |
| `feature:{flag}:{tenant_id}` | `feature:ai_insights:uuid-123` | Feature flag for specific school |
| `feature:{flag}` | `feature:ai_insights` | Global feature flag |
| `plan:{school_id}` | `plan:uuid-123` | Cached plan slug for school |
| `quota:{metric}:{school_id}` | `quota:sms_sent:uuid-123` | Current period usage count |

## Appendix B: API Response Codes

| Code | Meaning | Use Case |
|------|---------|----------|
| 200 | OK | Feature enabled, request processed |
| 402 | Payment Required | Quota exceeded, need to upgrade or pay |
| 403 | Forbidden | Feature/module not available on current plan |
| 404 | Not Found | Resource doesn't exist |
| 409 | Conflict | Trying to disable a core module |

## Appendix C: Module Code Registry

All module codes used in the system, for reference:

| Code | Module | Category |
|------|--------|----------|
| `school_admin` | School Administration | core |
| `student_info` | Student Information | core |
| `academic` | Academic Management | core |
| `attendance` | Attendance | core |
| `grades` | Gradebook | core |
| `notices` | Notice Board | core |
| `email_notifications` | Email Notifications | core |
| `examination` | Examination | academic |
| `report_cards` | Report Cards | academic |
| `homework` | Homework | academic |
| `online_exams` | Online Exams | academic |
| `library` | Library | academic |
| `lesson_plan` | Lesson Planning | academic |
| `syllabus` | Syllabus Management | academic |
| `sms_generic` | SMS (Generic) | communication |
| `sms_branded` | SMS (Branded) | communication |
| `whatsapp_generic` | WhatsApp (Generic) | communication |
| `whatsapp_branded` | WhatsApp (Branded) | communication |
| `messaging` | Parent Messaging | communication |
| `front_cms` | Front CMS | communication |
| `fees` | Fee Collection | financial |
| `online_payments` | Online Payments | financial |
| `payroll` | Payroll | financial |
| `accounts` | Financial Accounting | financial |
| `wallet` | Wallet System | financial |
| `hr` | Staff Management | administrative |
| `leave` | Leave Management | administrative |
| `teacher_eval` | Teacher Evaluation | administrative |
| `ai_reports` | AI-Powered Reports | advanced |
| `predictive_analytics` | Predictive Analytics | advanced |
| `biometric` | Biometric Attendance | advanced |
| `iot` | IoT Integration | advanced |
| `transport` | Transport Management | administrative |
| `hostel` | Hostel Management | operations |
| `cafeteria` | Cafeteria | operations |
| `inventory` | Inventory | operations |
| `front_office` | Front Office | operations |
| `visitor_management` | Visitor Management | operations |
| `dashboard_analytics` | Dashboard Analytics | analytics |
| `advanced_reports` | Custom Report Builder | analytics |
| `performance_analytics` | Performance Analytics | analytics |
| `multi_campus` | Multi-Campus | platform |
| `mobile_app` | Mobile App | platform |
| `parent_app` | Parent App | platform |
| `api_access` | API Access | platform |
| `white_label` | White Label | platform |
| `zoom` | Video Conferencing | platform |
| `bulk_print` | Bulk Print | platform |
| `behaviour` | Behaviour Records | platform |
