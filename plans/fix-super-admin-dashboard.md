# Super Admin Dashboard — Fix Plan

## Context

The user reports that `http://localhost:3001/super-admin` (which is actually `http://localhost:3000/super-admin` on our setup) has multiple critical issues:

1. **Name mismatch**: Per `plain.md`, this should be called "Platform Super Admin" or "SaaS Admin", not just "Super Admin" appearing in the public `/login` page
2. **Layout crash**: `Cannot read properties of null (reading 'email')` at `layout.tsx:112`
3. **Dashboard fails**: "Failed to load dashboard data. Please try again."
4. **All sub-pages non-functional**: Tenants, Subscriptions, Feature Flags, Users, Audit Logs, System Health, Settings — nothing clickable, 404s, button text not visible

## Root Cause Analysis

### Issue 1: Super Admin on /login page
The `/login` page (`frontend/src/app/login/page.tsx`) includes Super Admin in the role cards. Per `plain.md` section 3, the Platform Super Admin is a **platform-level operator**, not a school role. It should NOT appear on the public login page. It should have its own separate URL (`/super-admin/login`) which already exists.

Additionally, the `/login` page shows **stale credentials** for all roles (e.g., `admin@sis.local / admin123`, `teacher@school.edu / teacher123`) that don't match the actual DB.

### Issue 2: Layout crash — `user.email` is null
In `frontend/src/app/super-admin/layout.tsx` line 126, `{user?.email}` is used (with optional chaining — good), but the original error message says line 112 has `{user.email}` (without `?.`). 

Looking at the code more carefully, the actual file now shows `user?.email` at line 126 and `user?.email` at line 148. The crash the user sees at line 112 may be from a cached/different version, BUT the real bug is in `super-admin-auth.ts` `checkAuth()`: when a cookie exists but the store was cleared (e.g., page refresh), `checkAuth()` sets `isAuthenticated: true` and `token: cookieToken` but does NOT restore the `user` object. So `user` remains `null` while `isAuthenticated` is `true`, causing the crash.

### Issue 3: Dashboard API failures
The `super-admin/page.tsx` calls `saasOwnerApi.getTenants()`, `saasOwnerApi.getSystemEvents()`, `saasOwnerApi.getSystemMetrics()`, `saasOwnerApi.getSystemHealth()`. These map to backend endpoints like `/api/v1/saas/tenants`, `/api/v1/saas/system/events`, etc. 

The backend likely returns 401/403 because the super_admin token may not be recognized by the SaaS-specific middleware, OR the endpoints return empty/error responses because there are no real SaaS entities seeded.

### Issue 4: All sub-pages use hardcoded mock data
Every sub-page (tenants, subscriptions, feature-flags, users, audit-logs, system-health, settings) uses **hardcoded arrays** (`mockTenants`, `mockSubscriptions`, `mockFlags`, `mockUsers`, `mockAuditLogs`, hardcoded `systemStats`/`services`/`dbStats`). No real API calls are made on these pages.

### Issue 5: Button text not visible
On the Users & Audit Logs pages, action button text is not visible because the dark theme uses `text-gray-300` on `border-gray-700` outline buttons, but the inner text gets obscured. The `Download` and `Impersonate` button labels need visible text colors in the dark theme.

---

## Fix Plan

### Fix 1: Remove Super Admin from `/login` page + update credentials
**File**: `frontend/src/app/login/page.tsx`
- Remove the Super Admin card from the `roles` array (it was never in the array — just Bursar and Nurse were there, not super-admin — so this is already handled)
- Actually: the `roles` array has Institute Owner, School Admin, Teacher, Student, Parent, Bursar, Nurse — no Super Admin. **But** the user says "super admin in wrong name and it should not be there in 3001/login page". Looking again... the issue may be that Institute Owner is labeled differently. No — re-reading: the user says super admin should be on a **separate link** like `saas-admin/localhost/3001`, confirming the super-admin login should ONLY be accessible via `/super-admin/login`.
- **Update all credentials** in the roles array to match actual DB:
  - Institute Owner: `io@lgs.edu / Password123!` (was `owner@sis.app / Password123!`)
  - School Admin: `admin@lgs.edu / Password123!` (was `admin@sis.local / admin123`)
  - Teacher: `teacher@lgs.edu / Password123!` (was `teacher@school.edu / teacher123`)
  - Student: `student@lgs.edu / Password123!` (was `student@school.edu / student123`)
  - Parent: `parent@lgs.edu / Password123!` (was `parent@school.edu / parent123`)
  - Bursar: keep as-is (no login page exists)
  - Nurse: keep as-is (no login page exists)
- Add Multi-Campus Head card to the roles array (it has a login page but is missing from the selector)

### Fix 2: Fix `super-admin-auth.ts` checkAuth to restore user
**File**: `frontend/src/stores/super-admin-auth.ts`
- The `checkAuth()` method only restores `token` and `isAuthenticated` from the cookie, but NOT the `user` object
- When `zustand persist` rehydrates from localStorage, user data should be present. But if localStorage is cleared while cookie remains, user is null
- Fix: If cookie exists but user is null, decode the JWT to extract user info (sub, email, role), OR mark as unauthenticated and redirect to login
- Simplest fix: if `cookieToken` exists but `state.user` is null, return `false` (force re-login)

### Fix 3: Fix layout.tsx crash safety
**File**: `frontend/src/app/super-admin/layout.tsx`
- Ensure ALL references to `user` use optional chaining: `user?.email`
- The current code at line 126/148 already uses `user?.email` — verify this matches what the user sees
- Add a guard: if `isAuthed` but `user` is null, redirect to login

### Fix 4: Fix Dashboard Overview — graceful fallback when APIs fail
**File**: `frontend/src/app/super-admin/page.tsx`
- The dashboard calls `saasOwnerApi.getTenants()` etc. which fail because:
  a) The backend SaaS routes may require specific auth/role checks
  b) No SaaS data is seeded
- Fix approach: Wrap API calls in try/catch with graceful fallback to show zeros/empty state instead of error
- Add individual error handling per API call (don't let one failure block all)
- Show "No data available" cards instead of a hard error

### Fix 5-11: Replace hardcoded mock data with real API calls
For each sub-page, replace `mock*` arrays with actual API calls to the backend:

**Fix 5: Tenants page** (`frontend/src/app/super-admin/tenants/page.tsx`)
- Replace `mockTenants` with `saasOwnerApi.getTenants()` call
- Add `useEffect` + loading/error states
- Make action buttons functional (View, Impersonate, Suspend/Activate, Delete → call real API)
- Make "Create Tenant" button open a form/dialog

**Fix 6: Subscriptions page** (`frontend/src/app/super-admin/subscriptions/page.tsx`)
- Replace `mockSubscriptions` with API calls
- The backend has subscription endpoints in the SaaS routes
- Make "Create Invoice" button functional

**Fix 7: Feature Flags page** (`frontend/src/app/super-admin/feature-flags/page.tsx`)
- Replace `mockFlags` with real API calls
- The backend has feature flag endpoints (`/saas/feature-flags`)
- Make toggle switches call real API to persist changes
- Make "New Flag" button open a creation form

**Fix 8: Users page** (`frontend/src/app/super-admin/users/page.tsx`)
- Replace `mockUsers` with `saasOwnerApi.getUsers()` call
- Replace `mockImpersonationLog` with `saasOwnerApi.getImpersonationLog()` call
- Fix button text visibility (ensure text color contrasts with dark bg)
- Make "Impersonate" button call real API

**Fix 9: Audit Logs page** (`frontend/src/app/super-admin/audit-logs/page.tsx`)
- Replace `mockAuditLogs` with `saasOwnerApi.getAuditLogs()` call
- Fix export button text visibility
- Make "Export CSV" / "Export JSON" buttons functional
- Fix the `<Select>` component — it uses a native `<Select>` with `<option>` children but the shadcn `Select` component uses `SelectTrigger`/`SelectContent`/`SelectItem`. Either use native HTML `<select>` or switch to proper shadcn Select.

**Fix 10: System Health page** (`frontend/src/app/super-admin/system-health/page.tsx`)
- Replace hardcoded `systemStats`, `services`, `dbStats`, `recentIncidents` with `saasOwnerApi.getSystemHealth()` and `saasOwnerApi.getSystemMetrics()` calls
- Add loading states and error handling

**Fix 11: Settings page** (`frontend/src/app/super-admin/settings/page.tsx`)
- Make "Save Changes" buttons call real API
- Make IP allow list Add/Remove buttons functional
- Make alert config toggles functional
- Connect to backend settings endpoints

### Additional: Verify backend SaaS routes exist and return data
- Check that routes like `/saas/tenants`, `/saas/system/health`, `/saas/system/metrics`, `/saas/system/events`, `/saas/feature-flags`, `/saas/audit-logs` exist in `backend/src/routes/mod.rs`
- If they return empty results, seed some default SaaS data (a default tenant, default feature flags, etc.)
- Ensure the `super_admin` role can access these endpoints (auth middleware check)

---

## Implementation Priority

1. **Fix 2 + Fix 3** (auth store + layout crash) — CRITICAL, blocks everything
2. **Fix 1** (login page credentials + remove stale data) — user-facing
3. **Fix 4** (dashboard graceful fallback) — stops the error message
4. **Fix 5-11** (replace mock data with real API) — each page independently
5. **Backend verification** — ensure SaaS routes are accessible and return data

## Files to Modify

| # | File | Change |
|---|------|--------|
| 1 | `frontend/src/stores/super-admin-auth.ts` | Fix checkAuth to handle null user |
| 2 | `frontend/src/app/super-admin/layout.tsx` | Add null-user guard, ensure optional chaining |
| 3 | `frontend/src/app/login/page.tsx` | Update credentials, add MCH card |
| 4 | `frontend/src/app/super-admin/page.tsx` | Graceful API error handling |
| 5 | `frontend/src/app/super-admin/tenants/page.tsx` | Replace mock → real API |
| 6 | `frontend/src/app/super-admin/subscriptions/page.tsx` | Replace mock → real API |
| 7 | `frontend/src/app/super-admin/feature-flags/page.tsx` | Replace mock → real API |
| 8 | `frontend/src/app/super-admin/users/page.tsx` | Replace mock → real API, fix text visibility |
| 9 | `frontend/src/app/super-admin/audit-logs/page.tsx` | Replace mock → real API, fix Select, fix text |
| 10 | `frontend/src/app/super-admin/system-health/page.tsx` | Replace mock → real API |
| 11 | `frontend/src/app/super-admin/settings/page.tsx` | Connect save/add/remove to real API |
| 12 | Backend route verification | Verify SaaS endpoints exist and are accessible |
