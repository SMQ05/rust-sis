# SIS Architecture

## System Overview

The School Information System (SIS) is a multi-tenant SaaS platform built with:

- **Backend**: Rust (Axum framework) with PostgreSQL and Redis
- **Frontend**: Next.js 15 (App Router) with React 19, Tailwind CSS 4, shadcn/ui
- **Desktop**: Tauri 2 with offline SQLite sync
- **Deployment**: Netlify (frontend) + serverless Rust functions

## Architecture Diagram

```
┌─────────────────┐     ┌──────────────────────┐
│   Next.js 15    │────▶│    Axum REST API      │
│   (Frontend)    │     │  (Rust Backend)       │
│   Tailwind +    │     │                       │
│   shadcn/ui     │     │  ┌─────────────────┐  │
└────────┬────────┘     │  │  JWT Auth        │  │
         │              │  │  RBAC (Casbin)   │  │
         │ WebSocket    │  │  Tenant Isolation│  │
         ▼              │  └─────────────────┘  │
┌─────────────────┐     │          │            │
│  Tauri 2        │     └──────────┼────────────┘
│  Desktop App    │                │
│  (Offline)      │     ┌──────────▼────────────┐
│  SQLite Cache   │     │   PostgreSQL + RLS     │
└─────────────────┘     │   (Multi-tenant)       │
                        └──────────┬─────────────┘
                                   │
                        ┌──────────▼─────────────┐
                        │   Upstash Redis         │
                        │   (Cache + Pub/Sub)     │
                        └────────────────────────┘
```

## Multi-Tenancy

All tables include a `tenant_id` column. PostgreSQL Row-Level Security (RLS)
policies enforce tenant isolation at the database level. The `app.tenant_id`
setting is set per-connection from the JWT claims.

## Authentication Flow

1. User submits email/password to `POST /api/v1/auth/login`
2. Backend verifies password with Argon2 (constant-time comparison)
3. JWT token issued with `user_id`, `tenant_id`, `role` claims
4. Frontend stores token in Zustand (persisted to localStorage)
5. All subsequent requests include `Authorization: Bearer <token>`
6. Auth middleware validates JWT and injects `AuthUser` extension

## RBAC

Role-Based Access Control uses Casbin policies with a custom Tower middleware.
13+ roles are supported: admin, teacher, student, parent, registrar, bursar,
nurse, counselor, transport_manager, hr_manager, attendance_clerk, librarian,
cafeteria_manager.

## Real-time Notifications

Notifications use a multi-channel fallback pipeline:
1. **WebSocket** (primary) — via Axum native WebSocket + Redis pub/sub
2. **WhatsApp** — via Twilio WhatsApp API
3. **SMS** — via Twilio SMS
4. **Email** — via Resend
5. **Push** — via web push notifications
