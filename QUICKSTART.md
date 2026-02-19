# SIS - Quick Start Guide

Complete guide to start all servers and access the School Information System.

## Prerequisites

- **Go 1.24+**
- **Node.js 20+**
- **Docker & Docker Compose**
- **Windows PowerShell** (for Windows users)

---

## Step 1: Start Infrastructure Services

Start PostgreSQL, Redis, and RabbitMQ using Docker:

```powershell
docker-compose up -d
```

Verify services are running:
```powershell
docker-compose ps
```

Expected output:
```
Container sis_postgres   Running
Container sis_redis      Running
Container sis_rabbitmq   Running
```

### Infrastructure URLs
| Service | URL/Port | Credentials |
|---------|----------|-------------|
| PostgreSQL | localhost:5432 | sisadmin / sispass123 |
| Redis | localhost:6379 | (no password) |
| RabbitMQ | localhost:5672 | sisqueue / queuepass123 |
| RabbitMQ Management | http://localhost:15672 | sisqueue / queuepass123 |

---

## Step 2: Start Backend API (Go)

### Option A: Run Pre-built Binary (Windows)

```powershell
cd backend
.\api.exe
```

### Option B: Build and Run (Any Platform)

```powershell
cd backend
go mod tidy
go build -o api.exe ./cmd/api
.\api.exe
```

### Verify Backend is Running

```powershell
curl http://localhost:8080/health
```

Expected response:
```json
{"status":"healthy","timestamp":"2026-02-18T..."}
```

### Backend Configuration

Create `backend/.env` file:
```env
PORT=8080
GIN_MODE=debug

# Database
DATABASE_URL=postgres://sisadmin:sispass123@localhost:5432/sis_dev?sslmode=disable

# Redis
REDIS_URL=redis://localhost:6379

# JWT
JWT_SECRET=your-secret-key-change-in-production

# RabbitMQ
RABBITMQ_URL=amqp://sisqueue:queuepass123@localhost:5672/
```

---

## Step 3: Start Frontend (React + Vite)

```powershell
cd sis-web
npm install        # Only first time
npm run dev
```

The frontend will start on **http://localhost:5173** (or next available port).

### Frontend Configuration

Create `sis-web/.env.local` file:
```env
VITE_API_URL=http://localhost:8080/api/v1
```

---

## Step 4: Create Demo Data (First Time Setup)

Seed the database with demo accounts:

```powershell
Get-Content scripts/seed_demo.sql | docker exec -i sis_postgres psql -U sisadmin -d sis_dev
```

Or manually via SQL:
```sql
docker exec -it sis_postgres psql -U sisadmin -d sis_dev

-- Create demo tenant and users (password: Demo123!)
INSERT INTO tenants (id, name, subdomain, subscription_tier, db_schema, is_active)
VALUES ('d2a34458-6750-4da6-9cc0-bbb37a1d80b2', 'Demo School', 'demo', 'enterprise', 'public', true);

INSERT INTO users (tenant_id, email, password_hash, role, first_name, last_name, is_active)
VALUES 
    ('d2a34458-6750-4da6-9cc0-bbb37a1d80b2', 'admin@demo.school', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'admin', 'Admin', 'User', true),
    ('d2a34458-6750-4da6-9cc0-bbb37a1d80b2', 'teacher@demo.school', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'teacher', 'John', 'Smith', true);
```

---

## Demo Account Credentials

### Default Demo Accounts (after seeding)

| Role | Email | Password | Dashboard |
|------|-------|----------|-----------|
| **Admin** | admin@demo.school | Demo123! | Admin Dashboard |
| **Teacher** | teacher@demo.school | Demo123! | Teacher Portal |
| **Parent** | parent@demo.school | Demo123! | Parent Portal |
| **Student** | student@demo.school | Demo123! | Student Portal |
| **Institute Owner** | owner@demo.school | Demo123! | Owner Dashboard |

### Multi-Tenant Access

Access different tenants via subdomain:
- **Demo School**: http://demo.localhost:5173
- **Default**: http://localhost:5173 (falls back to 'demo' tenant)

---

## All Running Services Summary

| Service | URL | Status Check |
|---------|-----|--------------|
| **Frontend** | http://localhost:5173 | Browser access |
| **Backend API** | http://localhost:8080 | `curl http://localhost:8080/health` |
| **API Docs** | http://localhost:8080/swagger | Browser access |
| **PostgreSQL** | localhost:5432 | `docker exec sis_postgres pg_isready` |
| **Redis** | localhost:6379 | `docker exec sis_redis redis-cli ping` |
| **RabbitMQ** | localhost:5672 | `docker exec sis_rabbitmq rabbitmq-diagnostics ping` |
| **RabbitMQ Mgmt** | http://localhost:15672 | Browser login |

---

## Troubleshooting

### Port Already in Use

**Windows PowerShell:**
```powershell
# Find process using port 8080
Get-NetTCPConnection -LocalPort 8080 | Select-Object OwningProcess

# Kill the process
Stop-Process -Id <PID> -Force

# Or kill all api.exe processes
Stop-Process -Name api -Force
```

### Database Connection Issues

```powershell
# Reset database (WARNING: deletes all data)
docker-compose down -v
docker-compose up -d

# Re-run migrations
cd backend
go run cmd/migrate/main.go up
```

### Frontend Module Errors

```powershell
cd sis-web

# Clear Vite cache
Remove-Item -Recurse -Force node_modules/.vite

# Reinstall dependencies
Remove-Item -Recurse -Force node_modules
npm install

# Restart dev server
npm run dev
```

### Backend Won't Start

Check logs:
```powershell
cd backend
Get-Content api_err.log -Tail 50
```

Common fixes:
1. **Casbin error**: Run `go mod tidy` and rebuild
2. **Database migration error**: Check PostgreSQL is running, drop conflicting views/policies
3. **Port conflict**: Kill existing process on port 8080

---

## Development Workflow

### Daily Startup (PowerShell)

Create a script `start-all.ps1`:

```powershell
# Start infrastructure
Write-Host "Starting Docker services..."
docker-compose up -d

# Wait for PostgreSQL
Start-Sleep 5

# Start backend (in background)
Write-Host "Starting Backend API..."
$backend = Start-Process -FilePath "./backend/api.exe" -WorkingDirectory "./backend" -PassThru -WindowStyle Hidden

# Start frontend
Write-Host "Starting Frontend..."
cd sis-web
npm run dev

# Cleanup on Ctrl+C
Register-EngineEvent PowerShell.Exiting -Action {
    Write-Host "Shutting down..."
    Stop-Process -Id $backend.Id -Force -ErrorAction SilentlyContinue
    docker-compose down
} | Out-Null
```

### Stop All Services

```powershell
# Stop backend
Stop-Process -Name api -Force

# Stop infrastructure
docker-compose down

# Or stop everything including volumes (WARNING: data loss)
docker-compose down -v
```

---

## API Endpoints

### Authentication
```http
POST /api/v1/auth/login
Content-Type: application/json
X-Tenant-Subdomain: demo

{
  "email": "admin@demo.school",
  "password": "Demo123!"
}
```

### Key Endpoints
| Endpoint | Description |
|----------|-------------|
| `GET /api/v1/health` | Health check |
| `POST /api/v1/auth/login` | User login |
| `POST /api/v1/auth/logout` | User logout |
| `GET /api/v1/users/me` | Current user profile |
| `GET /api/v1/students` | List students |
| `GET /api/v1/classes` | List classes |
| `GET /api/v1/grades` | List grades |

---

## Additional Resources

- [Development Guide](docs/development.md) - Detailed development setup
- [Architecture](docs/architecture.md) - System architecture overview
- [RBAC Matrix](docs/rbac-matrix.md) - Role permissions
- [Deployment](docs/deployment.md) - Production deployment

---

## Support

For issues:
1. Check [Troubleshooting](#troubleshooting) section
2. Review logs in `backend/api_err.log`
3. Check Docker logs: `docker-compose logs <service>`
