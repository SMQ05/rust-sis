# SaaS Admin (Super Admin) Dashboard — Fix Plan

## Summary of Issues Found

The user reported that the **Super Admin dashboard** (at `http://localhost:3000/super-admin`) has multiple critical issues. After investigation, here is a complete diagnosis and fix plan.

---

## Issue Analysis

### 1. CRITICAL: Layout Crash — `Cannot read properties of null (reading 'email')`

**File:** `frontend/src/app/super-admin/layout.tsx:112`

**Root Cause:** The `user` object from `useSuperAdminAuth()` is `null` when the page renders on the server (SSR). Line 112 does `{user.email}` without null-checking.

The `checkAuth()` function at line 48 calls `router.replace()` which causes a `ReferenceError: location is not defined` on the server side, because Next.js SSR doesn't have browser APIs.

**Fix:**
- Add `"use client"` guard with proper hydration handling
- Add null-safe access: `{user?.email}` on lines 112 and 134
- Wrap auth check in `useEffect` instead of running it synchronously during render
- Return a loading state while auth check is pending

### 2. Naming: "Super Admin" should be "SaaS Admin"

**Per `plain.md`:** The role is called "Platform Super Admin" which manages the SaaS platform. The user wants it renamed to **SaaS Admin** and kept **separate from the main login page**.

**Files affected:**
- `frontend/src/app/super-admin/` → rename to `frontend/src/app/saas-admin/`
- `frontend/src/app/super-admin/layout.tsx` — title says "SIS Super Admin"
- `frontend/src/app/super-admin/login/page.tsx` — title says "Super Admin Login"
- `frontend/src/app/login/page.tsx` — includes "Super Admin" in role selection (lines 37-47)
- `frontend/src/stores/super-admin-auth.ts` — cookie name and store name
- `frontend/src/middleware.ts` — route matcher and cookie mapping

**Fix:**
- Rename the route from `/super-admin` to `/saas-admin`
- Update all labels from "Super Admin" to "SaaS Admin"
- Remove the SaaS Admin entry from the main `/login` page role selection
- Update middleware cookie mapping and route matchers
- Update the auth store

### 3. SaaS Admin Should NOT Appear on Main Login Page

**File:** `frontend/src/app/login/page.tsx:37-47`

The SaaS Admin role is listed alongside other roles (Institute Owner, School Admin, Teacher, etc.) on the main login page. Per the spec, this is a **platform-level** role and should be accessible only via a **separate, dedicated URL** (`/saas-admin/login`), not exposed to end users.

**Fix:** Remove the "Super Admin" entry from the `roles` array in the login page.

### 4. Dashboard Overview — "Failed to load dashboard data"

**File:** `frontend/src/app/super-admin/page.tsx`

**Root Cause:** The overview page calls `saasOwnerApi.getTenants()`, `saasOwnerApi.getSystemEvents()`, `saasOwnerApi.getSystemMetrics()`, `saasOwnerApi.getSystemHealth()` — these hit backend endpoints that return 500 errors (visible in Terminal 1 output). The backend SaaS routes likely require database tables that don't exist or return errors.

**Fix:**
- Investigate and fix backend SaaS API endpoints (likely missing tables or query errors)
- Add proper error handling with graceful degradation in the frontend
- Show partial data if some endpoints fail

### 5. ALL Sub-Pages Use Hardcoded Mock Data — Nothing Is Functional

Every sub-page uses hardcoded `mockTenants`, `mockSubscriptions`, `mockFlags`, `mockUsers`, `mockAuditLogs`, etc. No buttons trigger real actions.

| Page | File | Issue |
|------|------|-------|
| Tenants | `tenants/page.tsx` | `mockTenants` hardcoded array; "Create Tenant" button does nothing |
| Subscriptions | `subscriptions/page.tsx` | `mockSubscriptions` hardcoded; "Create Invoice" & "Manage" buttons are dead |
| Feature Flags | `feature-flags/page.tsx` | `mockFlags` hardcoded; toggle only changes local state, not backend |
| Users | `users/page.tsx` | `mockUsers` hardcoded; "Impersonate" button does nothing; action text invisible |
| Audit Logs | `audit-logs/page.tsx` | `mockAuditLogs` hardcoded; "Export CSV/JSON" buttons dead; export text invisible |
| System Health | `system-health/page.tsx` | All stats hardcoded; no real health checks |
| Settings | `settings/page.tsx` | "Save Changes", "Add", "Remove" buttons do nothing |

**Fix for each page:** Replace mock data with real API calls using the existing `saasOwnerApi` client, and wire up all buttons to call backend endpoints.

### 6. Button Text Visibility Issues

**Users page:** Action buttons' text is not visible (likely dark text on dark background).
**Audit Logs page:** Export button text is not visible.

**Root Cause:** The `Button` component with `variant="outline"` and `className="border-gray-700 text-gray-300"` may be getting overridden by component defaults, making text invisible.

**Fix:** Ensure proper text color classes are applied and not overridden.

---

## Implementation Order

### Phase 1: Critical Fixes (Stop crashes)
1. Fix `layout.tsx` null access crash — add null safety and proper SSR handling
2. Fix `checkAuth()` SSR error — use `useEffect` for auth guard

### Phase 2: Rename & Restructure
3. Rename `/super-admin` → `/saas-admin` throughout
4. Remove SaaS Admin from main login page
5. Update middleware, auth store, cookie names

### Phase 3: Connect to Real Backend
6. Fix backend SaaS API routes returning 500
7. Wire dashboard overview to real API with error handling
8. Wire Tenants page to real API
9. Wire Subscriptions page to real API
10. Wire Feature Flags page to real API + backend toggle
11. Wire Users page to real API
12. Wire Audit Logs page to real API + real export
13. Wire System Health page to real health endpoint
14. Wire Settings page to real config API

### Phase 4: UI Fixes
15. Fix button text visibility on all pages
16. Ensure all action buttons are functional
17. Add loading states and error handling to all pages

---

## Files To Modify

### Frontend
- `frontend/src/app/super-admin/layout.tsx` → rewrite with SSR safety + rename
- `frontend/src/app/super-admin/page.tsx` → fix API calls, error handling
- `frontend/src/app/super-admin/tenants/page.tsx` → replace mock with real API
- `frontend/src/app/super-admin/subscriptions/page.tsx` → replace mock with real API
- `frontend/src/app/super-admin/feature-flags/page.tsx` → replace mock with real API
- `frontend/src/app/super-admin/users/page.tsx` → replace mock with real API
- `frontend/src/app/super-admin/audit-logs/page.tsx` → replace mock with real API
- `frontend/src/app/super-admin/system-health/page.tsx` → replace mock with real API
- `frontend/src/app/super-admin/settings/page.tsx` → wire up forms
- `frontend/src/app/super-admin/login/page.tsx` → rename labels
- `frontend/src/app/login/page.tsx` → remove SaaS Admin entry
- `frontend/src/stores/super-admin-auth.ts` → update store/cookie names
- `frontend/src/middleware.ts` → update route mapping
- `frontend/src/lib/api/client.ts` → ensure SaaS API endpoints are correct

### Backend (if needed)
- `backend/src/handlers/saas/` → fix 500 errors on dashboard, analytics endpoints
- `backend/src/routes/` → verify SaaS routes are correctly registered

---

## Architecture Diagram

```mermaid
graph TB
    subgraph Frontend
        LP[Main Login Page /login]
        SAL[SaaS Admin Login /saas-admin/login]
        SAD[SaaS Admin Dashboard /saas-admin]
        SAT[Tenants Page]
        SAS[Subscriptions Page]
        SAF[Feature Flags Page]
        SAU[Users Page]
        SAAL[Audit Logs Page]
        SASH[System Health Page]
        SASET[Settings Page]
    end

    subgraph Auth
        MW[Middleware - Auth Guard]
        AS[Auth Store - Zustand + Cookie]
    end

    subgraph Backend API
        AUTH[POST /auth/login]
        TENANTS[GET /saas/tenants]
        SUBS[GET /saas/subscriptions]
        FLAGS[GET /saas/feature-flags]
        USERS[GET /saas/users]
        AUDIT[GET /saas/audit-logs]
        HEALTH[GET /system/health]
        METRICS[GET /system/metrics]
        SETTINGS[GET/PUT /saas/settings]
    end

    LP -.->|Remove SaaS Admin link| SAL
    SAL -->|POST /auth/login| AUTH
    AUTH -->|JWT Token| AS
    AS -->|Cookie| MW
    MW -->|Protect /saas-admin/*| SAD

    SAD -->|API calls| TENANTS
    SAD -->|API calls| METRICS
    SAT --> TENANTS
    SAS --> SUBS
    SAF --> FLAGS
    SAU --> USERS
    SAAL --> AUDIT
    SASH --> HEALTH
    SASET --> SETTINGS
```
