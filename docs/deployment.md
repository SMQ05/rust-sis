# SIS Deployment Guide

## Prerequisites

- Node.js 20+
- Rust 1.85+ (stable)
- PostgreSQL 16+
- Redis (or Upstash Redis)

## Frontend Deployment (Netlify)

1. Connect your GitHub repo to Netlify
2. Set build command: `cd frontend && npm run build`
3. Set publish directory: `frontend/.next`
4. Add environment variables in Netlify dashboard:
   - `NEXT_PUBLIC_API_URL` — Your backend API URL
   - `NEXT_PUBLIC_WS_URL` — Your WebSocket URL

## Backend Deployment

The Rust backend can be deployed as:

### Option A: Standalone Server (Recommended for production)
```bash
cd backend
cargo build --release
./target/release/sis-server
```

### Option B: Netlify Serverless Functions
For Netlify serverless deployment, compile Rust to WebAssembly or use
Netlify's edge functions with a Rust runtime.

## Database Setup

```bash
# Create database
createdb sis_db

# Run migrations
cd backend
sqlx migrate run

# Seed demo data
psql sis_db < ../scripts/seed_demo.sql
```

## Environment Variables

Copy `.env.example` to `.env` and fill in:
- `DATABASE_URL` — PostgreSQL connection string
- `REDIS_URL` — Redis connection string
- `JWT_SECRET` — Strong random secret (64+ characters)
- Payment gateway credentials
- Email/SMS provider credentials

## Security Checklist

- [ ] Change JWT_SECRET to a cryptographically random 64+ character string
- [ ] Enable PostgreSQL SSL mode in DATABASE_URL
- [ ] Set up CORS to allow only your frontend domain
- [ ] Enable rate limiting on auth endpoints
- [ ] Configure Sentry DSN for error tracking
- [ ] Review and customize RLS policies
- [ ] Set up database backups
- [ ] Enable HTTPS on all endpoints
- [ ] Rotate API keys regularly
- [ ] Audit log all admin actions

## Performance Optimization

- PostgreSQL connection pooling (max 20 connections via SQLx)
- Redis caching for frequently accessed data
- Static page generation where possible (Next.js SSG)
- Gzip compression via Tower middleware
- Index optimization on all foreign keys and query patterns
- Tailwind CSS purging for minimal CSS bundle
