# SIS Development Guide

## Getting Started

### Prerequisites
- Rust 1.85+ (`rustup install stable`)
- Node.js 20+ and npm
- PostgreSQL 16+
- Redis

### Backend Setup
```bash
cd backend

# Set environment variables
cp ../.env.example ../.env
# Edit .env with your database credentials

# Run migrations
cargo sqlx migrate run

# Start the server
cargo run
```

### Frontend Setup
```bash
cd frontend

# Install dependencies
npm install

# Start dev server
npm run dev
```

### Desktop App Setup
```bash
cd desktop

# Install Tauri CLI
cargo install tauri-cli

# Run in development
cargo tauri dev
```

## Project Structure

```
SIS/
├── Cargo.toml              # Rust workspace root
├── netlify.toml             # Netlify deployment config
├── .env.example             # Environment variables template
│
├── backend/                 # Rust API server
│   ├── Cargo.toml
│   ├── src/
│   │   ├── main.rs          # Server entry point
│   │   ├── lib.rs           # App state, router builder
│   │   ├── config/          # JWT claims, constants
│   │   ├── handlers/        # API handlers (auth, students, etc.)
│   │   ├── middleware/       # Auth, RBAC, tenant middleware
│   │   ├── models/          # Database models
│   │   ├── routes/          # Route definitions
│   │   ├── ws/              # WebSocket handlers
│   │   └── notifications/   # Multi-channel notification pipeline
│   ├── migrations/          # PostgreSQL migrations with RLS
│   └── tests/               # Integration tests
│
├── frontend/                # Next.js 15 web app
│   ├── src/
│   │   ├── app/             # App Router pages
│   │   │   ├── login/       # Login page
│   │   │   └── dashboard/   # Role-based dashboards
│   │   │       ├── admin/
│   │   │       ├── teacher/
│   │   │       ├── student/
│   │   │       └── parent/
│   │   ├── components/      # React components
│   │   │   ├── ui/          # shadcn/ui primitives
│   │   │   ├── dashboard/   # Dashboard widgets
│   │   │   └── layout/      # Sidebar, TopBar
│   │   ├── lib/             # Utilities, API client
│   │   ├── hooks/           # Custom React hooks
│   │   ├── stores/          # Zustand stores
│   │   └── types/           # TypeScript types
│   └── next.config.ts
│
├── desktop/                 # Tauri 2 desktop app
│   └── src-tauri/
│       ├── Cargo.toml
│       ├── tauri.conf.json
│       └── src/
│           ├── main.rs
│           ├── lib.rs       # Tauri commands
│           └── offline.rs   # Offline sync
│
├── scripts/                 # Database scripts
│   └── seed_demo.sql        # Demo data
│
└── docs/                    # Documentation
    ├── architecture.md
    ├── deployment.md
    ├── api.md
    └── development.md
```

## Coding Standards

### Rust
- Use `clippy` for linting: `cargo clippy`
- Format with `rustfmt`: `cargo fmt`
- No `unsafe` code unless absolutely necessary
- All database queries use SQLx compile-time checking
- Error handling with `thiserror` for custom errors, `anyhow` for general

### TypeScript/Next.js
- ESLint for linting: `npm run lint`
- Use server components where possible
- Client components marked with `"use client"`
- Zod schemas for form validation
- TanStack Query for data fetching

## Migration from Old C++ Stack

### What was replaced:
| Old Stack | New Stack |
|-----------|-----------|
| C++17 / cpp-httplib | Rust / Axum |
| SQLite | PostgreSQL + RLS |
| React 19 / MUI / Vite | Next.js 15 / shadcn/ui |
| Electron | Tauri 2 |
| Kubernetes / Docker | Netlify serverless |
| RabbitMQ | Redis pub/sub |
| AWS S3 | Cloudflare R2 |

### Migration steps:
1. Set up PostgreSQL and run migrations
2. Seed demo data from `scripts/seed_demo.sql`
3. Build and start the Rust backend
4. Build and start the Next.js frontend
5. (Optional) Build the Tauri desktop app
6. Test all API endpoints against `docs/api.md`
7. Configure Netlify for production deployment
