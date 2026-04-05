# Comprehensive Fix Plan: All Dashboard Errors

## Executive Summary

After thorough analysis of the entire SIS application (frontend, backend, database), I identified **15 critical issues** across 6 categories that cause login failures, broken pages, non-functional buttons, and missing features across all role dashboards.

---

## Issue Categories

### 🔴 CRITICAL: Login & Authentication Failures

#### Issue 1: Placeholder Password Hashes in Seed Data
- **File:** `scripts/seed_demo.sql` (lines 10-38)
- **Problem:** ALL 14 users have `$argon2id$v=19$m=19456,t=2,p=1$placeholder$placeholder` as their password hash. This is NOT a valid Argon2 hash and will always fail verification in `backend/src/handlers/auth.rs` (line 53-60).
- **Impact:** No user can log in — explains "incorrect credentials" for ALL roles.
- **Fix:** Replace all placeholder hashes with the real Argon2 hash from `argon2_gen/update_passwords.sql`: `$argon2id$v=19$m=19456,t=2,p=1$HI2yJ2ePQzGisDcefhFTGQ$UwycP+buFUKc3faCHadtjIF7zXqEe1GU4w0A7TQDufs` (password: "Password123!")

#### Issue 2: Missing Users for Key Roles
- **File:** `scripts/seed_demo.sql`
- **Problem:** No users exist for `institute_owner` or `multi_campus_head` roles. The seed only has: admin, teacher, student, parent, registrar, bursar, nurse, librarian, counselor, transport_manager, hr_manager, attendance_clerk, cafeteria_manager, super_admin.
- **Impact:** Institute Owner and Multi-Campus Head portals cannot be logged into even with correct hashes.
- **Fix:** Add two new users:
  - `institute_owner` role: `owner@lgs.edu` (tenant 1)
  - `multi_campus_head` role: `mch@lgs.edu` (tenant 1)

#### Issue 3: Email Mismatches Between Login Pages and Database
- **Files:**
  - `frontend/src/app/admin/login/page.tsx` line 20: defaults to `admin@sis.local` → DB has `admin@lgs.edu`
  - `frontend/src/app/institute-owner/login/page.tsx` line 19: defaults to `owner@sis.local` → No user exists
  - `frontend/src/app/multi-campus-head/login/page.tsx` line 19: defaults to `mch@sis.local` → No user exists
- **Impact:** Even if hashes are fixed, default credentials shown to users won't work.
- **Fix:** Update all login page defaults to match seed data emails and use "Password123!" as the default password.

#### Issue 4: MCH Login Password Fails Backend Validation
- **File:** `frontend/src/app/multi-campus-head/login/page.tsx` line 20
- **Problem:** Default password is `mch123` (6 characters), but `backend/src/handlers/auth.rs` line 17 requires `min = 8`. The backend returns `400 BAD_REQUEST` before even checking the database.
- **Fix:** Change default password to `Password123!` (consistent with all other portals).

---

### 🔴 CRITICAL: Middleware & Route Protection Failures

#### Issue 5: Missing Roles in Next.js Middleware
- **File:** `frontend/src/middleware.ts` (lines 4-20, 39-57)
- **Problem:** The ROLES array and matcher config do NOT include `admin` or `multi-campus-head`. This means:
  - `/admin/*` routes are NOT protected — anyone can access admin pages without a token
  - `/multi-campus-head/*` routes are NOT protected either
- **Fix:** Add `"admin"` and `"multi-campus-head"` to the ROLES array and add `"/admin/:path*"` and `"/multi-campus-head/:path*"` to the matcher.

#### Issue 6: Cookie Name Mismatch for Multi-Campus Head
- **Files:**
  - `frontend/src/lib/api/client.ts` line 147: `setPortalToken("multi_campus_head")` sets cookie `sis-multi-campus-token`
  - `frontend/src/middleware.ts` line 27: Middleware pattern `sis-${role}-token` for role `multi-campus-head` would look for `sis-multi-campus-head-token`
- **Problem:** The cookie name set by `setPortalToken` (`sis-multi-campus-token`) does NOT match what the middleware would look for (`sis-multi-campus-head-token`). Same issue exists for `institute-owner` — middleware would look for `sis-institute-owner-token` which IS correct in the cookieMap.
- **Fix:** Update `client.ts` cookieMap to use `sis-multi-campus-head-token` for `multi_campus_head`, OR keep `sis-multi-campus-token` and handle the name difference in middleware. Best approach: standardize cookie names in middleware to match `setPortalToken`.

---

### 🟡 HIGH: Simulated API Calls (Fake Functionality)

#### Issue 7: Admin Settings Page Uses setTimeout
- **File:** `frontend/src/app/admin/settings/page.tsx` (lines 18-31)
- **Problem:** `handleSave` uses `setTimeout(resolve, 1000)` to simulate saving. Settings are never persisted.
- **Fix:** Connect to a real backend settings endpoint or display as read-only.

#### Issue 8: Admin Roles/Create Page Uses setTimeout
- **File:** `frontend/src/app/admin/roles/create/page.tsx` (lines 53-56)
- **Problem:** Custom role creation uses `setTimeout` to simulate API call. Role is never actually created.
- **Fix:** Connect to `endpoints.admin.roles.custom` endpoint.

#### Issue 9: Institute Owner Notifications Page
- **File:** `frontend/src/app/institute-owner/notifications/page.tsx`
- **Problem:** Uses `setTimeout` after API call for success message dismissal (not a critical issue - the actual API call IS made). Less critical than Issues 7 and 8.

---

### 🟡 HIGH: Missing Pages (404 Errors)

#### Issue 10: Missing /parent/progress Page
- **File:** `frontend/src/app/parent/layout.tsx` line 19
- **Problem:** Navigation references `/parent/progress` but no `frontend/src/app/parent/progress/page.tsx` exists.
- **Fix:** Create the page or update the nav link to point to an existing page like `/parent/grades`.

#### Issue 11: Missing /parent/settings Page
- **File:** `frontend/src/app/parent/layout.tsx` line 22
- **Problem:** Navigation references `/parent/settings` but no `frontend/src/app/parent/settings/page.tsx` exists.
- **Fix:** Create a parent settings page.

#### Issue 12: Parent Placeholder Pages
- **Files:** `frontend/src/app/parent/teachers/page.tsx`, `messages/page.tsx`, `grades/page.tsx`, `attendance/page.tsx`, `calendar/page.tsx`
- **Problem:** These pages export `PlaceholderPage` — they just show "Coming Soon" or redirect, they are not functional.
- **Fix:** Implement these pages with real API integration using the parent API hooks already defined in `frontend/src/lib/api/hooks.ts`.

---

### 🟡 HIGH: Logout Cookie Cleanup

#### Issue 13: Student Logout Doesn't Clear Cookie
- **File:** `frontend/src/app/student/layout.tsx` line 59-62
- **Problem:** `handleLogout` calls `logout()` from zustand store which only clears in-memory state. The `sis-student-token` cookie persists.
- **Fix:** Add `document.cookie = 'sis-student-token=; path=/; max-age=0';` before calling `logout()`.

#### Issue 14: Teacher Logout Doesn't Clear Cookie
- **File:** `frontend/src/app/teacher/layout.tsx` line 88-91
- **Problem:** Same issue — cookie persists after logout.
- **Fix:** Add cookie clearing for `sis-teacher-token`.

#### Issue 15: Parent Logout Doesn't Clear Cookie
- **File:** `frontend/src/app/parent/layout.tsx` line 62-65
- **Problem:** Same issue — cookie persists after logout.
- **Fix:** Add cookie clearing for `sis-parent-token`.

---

## Implementation Order (By Priority)

### Phase 1: Fix Login (CRITICAL — Unlocks All Portals)
1. Fix `scripts/seed_demo.sql` — real password hashes + add institute_owner & multi_campus_head users
2. Fix all login page default credentials to match DB
3. Fix MCH login default password length

### Phase 2: Fix Middleware & Cookies (CRITICAL — Route Protection)
4. Update `frontend/src/middleware.ts` — add admin + multi-campus-head roles
5. Fix cookie name mismatch in `frontend/src/lib/api/client.ts`

### Phase 3: Fix Logout (HIGH — Session Security)
6. Fix student/teacher/parent logout to clear cookies

### Phase 4: Fix Missing Pages (HIGH — 404 Errors)
7. Create `/parent/progress` page
8. Create `/parent/settings` page

### Phase 5: Fix Simulated API Calls (HIGH — Fake Functionality)
9. Fix admin settings page to use real API
10. Fix admin roles/create page to use real API

### Phase 6: Fix Placeholder Pages (MEDIUM — Incomplete Features)
11. Implement parent placeholder pages with real API calls

---

## Architecture Diagram: Auth Flow Issues

```mermaid
flowchart TD
    A[User Opens Login Page] --> B{Default Credentials Shown}
    B -->|Admin: admin at sis.local| C[MISMATCH - DB has admin at lgs.edu]
    B -->|MCH: mch at sis.local| D[NO USER EXISTS in DB]
    B -->|Owner: owner at sis.local| E[NO USER EXISTS in DB]
    B -->|Teacher: teacher at lgs.edu| F[CORRECT email]
    B -->|Student: student at lgs.edu| G[CORRECT email]
    B -->|Parent: parent at lgs.edu| H[CORRECT email]
    
    F --> I{Backend validates password}
    G --> I
    H --> I
    
    I -->|Argon2 verify| J[PLACEHOLDER HASH - Always fails]
    J --> K[401 UNAUTHORIZED - Invalid credentials]
    
    C --> L[401 - User not found]
    D --> L
    E --> L

    style C fill:#ff6b6b,color:#fff
    style D fill:#ff6b6b,color:#fff
    style E fill:#ff6b6b,color:#fff
    style J fill:#ff6b6b,color:#fff
    style K fill:#ff6b6b,color:#fff
    style L fill:#ff6b6b,color:#fff
```

## Cookie & Middleware Flow Issues

```mermaid
flowchart TD
    A[Login Success] --> B[setPortalToken called]
    B -->|admin role| C[Sets: sis-admin-token]
    B -->|multi_campus_head role| D[Sets: sis-multi-campus-token]
    B -->|institute_owner role| E[Sets: sis-institute-owner-token]
    
    C --> F{Middleware Check}
    D --> G{Middleware Check}
    E --> H{Middleware Check}
    
    F -->|admin NOT in ROLES array| I[NO PROTECTION - anyone can access]
    G -->|multi-campus-head NOT in ROLES| J[NO PROTECTION]
    G -->|Even if added: looks for sis-multi-campus-head-token| K[Cookie name MISMATCH]
    H -->|institute-owner IS in ROLES| L[Looks for sis-institute-owner-token - MATCHES]
    
    style I fill:#ff6b6b,color:#fff
    style J fill:#ff6b6b,color:#fff
    style K fill:#ff9f43,color:#fff
    style L fill:#2ed573,color:#fff
```

## Files To Modify

| # | File | Change Type |
|---|------|-------------|
| 1 | `scripts/seed_demo.sql` | Replace placeholder hashes, add 2 users |
| 2 | `frontend/src/middleware.ts` | Add admin + multi-campus-head roles |
| 3 | `frontend/src/lib/api/client.ts` | Fix multi-campus cookie name |
| 4 | `frontend/src/app/admin/login/page.tsx` | Fix default email + password |
| 5 | `frontend/src/app/institute-owner/login/page.tsx` | Fix default email + password |
| 6 | `frontend/src/app/multi-campus-head/login/page.tsx` | Fix default email + password |
| 7 | `frontend/src/app/admin/settings/page.tsx` | Replace setTimeout with real API |
| 8 | `frontend/src/app/admin/roles/create/page.tsx` | Replace setTimeout with real API |
| 9 | `frontend/src/app/student/layout.tsx` | Add cookie clearing on logout |
| 10 | `frontend/src/app/teacher/layout.tsx` | Add cookie clearing on logout |
| 11 | `frontend/src/app/parent/layout.tsx` | Add cookie clearing on logout, fix nav |
| 12 | `frontend/src/app/parent/progress/page.tsx` | NEW FILE - create progress page |
| 13 | `frontend/src/app/parent/settings/page.tsx` | NEW FILE - create settings page |
| 14 | `frontend/src/app/parent/teachers/page.tsx` | Replace placeholder with real page |
| 15 | `frontend/src/app/parent/messages/page.tsx` | Replace placeholder with real page |
| 16 | `frontend/src/app/parent/grades/page.tsx` | Replace placeholder with real page |
| 17 | `frontend/src/app/parent/attendance/page.tsx` | Replace placeholder with real page |
