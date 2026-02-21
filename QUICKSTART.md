# SIS - Quick Start Guide

Complete guide to start all servers and access the School Information System.

## Prerequisites

- **C++17 compiler** (GCC 9+, Clang 10+)
- **CMake 3.16+**
- **OpenSSL & SQLite3** development libraries
- **Node.js 20+**

---

## Step 1: Install Backend Dependencies

### Ubuntu/Debian
```bash
sudo apt-get install build-essential cmake libssl-dev libsqlite3-dev
```

### macOS
```bash
brew install cmake openssl sqlite3
```

---

## Step 2: Build and Start Backend API (C++)

```bash
cd backend
mkdir build && cd build
cmake ..
make -j$(nproc)
./sis_server
```

### Configuration

| Environment Variable | CLI Flag | Default | Description |
|---------------------|----------|---------|-------------|
| `SIS_PORT` | `--port` | 8080 | Server port |
| `SIS_HOST` | `--host` | 0.0.0.0 | Server host |
| `SIS_DB_PATH` | `--db` | sis.db | SQLite database path |
| `SIS_JWT_SECRET` | `--secret` | (dev default) | JWT signing secret |

### Verify Backend is Running

```bash
curl http://localhost:8080/health
```

Expected response:
```json
{"status":"ok","service":"SIS Backend (C++)"}
```

---

## Step 3: Start Frontend (React + Vite)

```bash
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

## Step 4: Create Demo Data (First Time)

Register users via the API:

```bash
# Register admin
curl -X POST http://localhost:8080/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@demo.school","password":"Demo123!","first_name":"Admin","last_name":"User","role":"admin"}'

# Register teacher
curl -X POST http://localhost:8080/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"teacher@demo.school","password":"Demo123!","first_name":"John","last_name":"Smith","role":"teacher"}'

# Register student
curl -X POST http://localhost:8080/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"student@demo.school","password":"Demo123!","first_name":"Jane","last_name":"Doe","role":"student"}'
```

---

## Demo Account Credentials

### Default Demo Accounts (after registration)

| Role | Email | Password | Dashboard |
|------|-------|----------|-----------|
| **Admin** | admin@demo.school | Demo123! | Admin Dashboard |
| **Teacher** | teacher@demo.school | Demo123! | Teacher Portal |
| **Student** | student@demo.school | Demo123! | Student Portal |

---

## All Running Services Summary

| Service | URL | Status Check |
|---------|-----|--------------|
| **Frontend** | http://localhost:5173 | Browser access |
| **Backend API** | http://localhost:8080 | `curl http://localhost:8080/health` |

---

## Troubleshooting

### Port Already in Use

```bash
# Find process using port 8080
lsof -i :8080

# Kill the process
kill <PID>
```

### Backend Build Errors

```bash
# Ensure dependencies are installed
sudo apt-get install build-essential cmake libssl-dev libsqlite3-dev

# Clean build
cd backend
rm -rf build
mkdir build && cd build
cmake ..
make -j$(nproc)
```

### Frontend Module Errors

```bash
cd sis-web

# Clear Vite cache
rm -rf node_modules/.vite

# Reinstall dependencies
rm -rf node_modules
npm install

# Restart dev server
npm run dev
```

---

## Development Workflow

### Daily Startup

```bash
# Build backend (if not already built)
cd backend/build
make -j$(nproc)

# Start backend
./sis_server &

# Start frontend
cd ../../sis-web
npm run dev
```

### Stop All Services

```bash
# Stop backend (find PID and kill)
lsof -i :8080 | grep sis_server | awk '{print $2}' | xargs kill

# Or use Ctrl+C if running in foreground
```

---

## API Endpoints

### Authentication
```http
POST /api/v1/auth/login
Content-Type: application/json

{
  "email": "admin@demo.school",
  "password": "Demo123!"
}
```

### Key Endpoints
| Endpoint | Description |
|----------|-------------|
| `GET /health` | Health check |
| `POST /api/v1/auth/login` | User login |
| `POST /api/v1/auth/register` | User registration |
| `POST /api/v1/auth/refresh` | Refresh token |
| `GET /api/v1/auth/profile` | Current user profile |
| `GET /api/v1/students` | List students |
| `GET /api/v1/courses` | List courses |
| `GET /api/v1/grades` | List grades |
| `GET /api/v1/attendance` | List attendance |
| `GET /api/v1/invoices` | List invoices |
| `GET /api/v1/payments` | List payments |
| `GET /api/v1/health-records` | Student health records |
| `GET /api/v1/library/books` | Library catalog |
| `GET /api/v1/notifications` | Notifications |
| `GET /api/v1/leads` | Admission leads |
| `GET /api/v1/schools` | List schools |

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
