# 🚀 KYNEX SIS - STARTUP GUIDE

## Quick Start (3 Steps)

### Step 1: Start Database & Cache (Docker)
```bash
cd /home/Kynex_Solutions/Pictures/SIS_Rust
docker compose up -d
```

This starts:
- PostgreSQL on port 5432
- Redis on port 6380

### Step 2: Start Backend Server
```bash
cd /home/Kynex_Solutions/Pictures/SIS_Rust
source .env
./target/release/sis-server
```

Or run in background:
```bash
nohup ./target/release/sis-server > /tmp/sis.log 2>&1 &
```

### Step 3: Verify Everything Works
```bash
# Health check
curl http://localhost:8080/api/v1/health
# Expected: OK
```

---

## 📋 Prerequisites

### Required Software
| Software | Version | Check Command |
|----------|---------|---------------|
| Docker | 20+ | `docker --version` |
| Docker Compose | 2+ | `docker compose version` |
| Rust (for building) | 1.70+ | `rustc --version` |

### Required Files
- `.env` file with database credentials
- Compiled binary at `target/release/sis-server`
- Docker compose file `docker-compose.yml`

---

## 🔧 Detailed Startup Instructions

### Option 1: Complete Start (Recommended)

```bash
# 1. Navigate to project directory
cd /home/Kynex_Solutions/Pictures/SIS_Rust

# 2. Start database services
docker compose up -d

# 3. Wait for databases to be ready
echo "Waiting for PostgreSQL..."
sleep 10

# 4. Verify databases are running
docker compose ps

# 5. Load environment variables
source .env

# 6. Start backend server
./target/release/sis-server
```

### Option 2: Background Mode (Production-like)

```bash
cd /home/Kynex_Solutions/Pictures/SIS_Rust

# Start databases
docker compose up -d

# Wait
sleep 10

# Start server in background
source .env
nohup ./target/release/sis-server > /var/log/sis-server.log 2>&1 &

# Save PID
echo $! > /tmp/sis-server.pid

# Check status
curl http://localhost:8080/api/v1/health
```

### Option 3: Using Startup Script

Create a script `start-all.sh`:

```bash
#!/bin/bash

PROJECT_DIR="/home/Kynex_Solutions/Pictures/SIS_Rust"
LOG_FILE="/tmp/sis-server.log"
PID_FILE="/tmp/sis-server.pid"

echo "🚀 Starting Kynex SIS..."

# Start Docker services
echo "📦 Starting Docker services..."
cd "$PROJECT_DIR"
docker compose up -d

# Wait for services
echo "⏳ Waiting for services to be ready..."
sleep 10

# Check if databases are healthy
if ! docker compose ps | grep -q "healthy"; then
    echo "❌ Databases are not healthy. Check with: docker compose logs"
    exit 1
fi

# Start backend server
echo "🔧 Starting backend server..."
source .env
nohup ./target/release/sis-server > "$LOG_FILE" 2>&1 &
SERVER_PID=$!
echo $SERVER_PID > "$PID_FILE"

# Wait for server to start
sleep 5

# Verify
if curl -s http://localhost:8080/api/v1/health > /dev/null; then
    echo "✅ Server is running!"
    echo ""
    echo "🌐 API Endpoint: http://localhost:8080"
    echo "📊 Health Check: http://localhost:8080/api/v1/health"
    echo "📝 Logs: tail -f $LOG_FILE"
    echo "🛑 Stop: ./stop-all.sh"
else
    echo "❌ Server failed to start. Check logs: $LOG_FILE"
    exit 1
fi
```

And `stop-all.sh`:

```bash
#!/bin/bash

echo "🛑 Stopping Kynex SIS..."

# Stop backend server
if [ -f /tmp/sis-server.pid ]; then
    PID=$(cat /tmp/sis-server.pid)
    kill $PID 2>/dev/null && echo "✅ Backend server stopped"
    rm -f /tmp/sis-server.pid
fi

# Stop Docker services
cd /home/Kynex_Solutions/Pictures/SIS_Rust
docker compose down
echo "✅ Docker services stopped"

echo "✅ All services stopped"
```

Make them executable:
```bash
chmod +x start-all.sh stop-all.sh
```

---

## 🔍 Verification Commands

### Check All Services
```bash
# Check Docker containers
docker compose ps

# Check backend process
ps aux | grep sis-server | grep -v grep

# Check ports
ss -tlnp | grep -E "5432|6380|8080"
```

### Test API Endpoints
```bash
# Health check
curl http://localhost:8080/api/v1/health

# Login (example)
curl -X POST http://localhost:8080/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"owner@greenfield.edu","password":"password123"}'

# Get students (requires auth token)
curl http://localhost:8080/api/v1/students \
  -H "Authorization: Bearer YOUR_TOKEN"
```

---

## 🐛 Troubleshooting

### Issue: "pool timed out while waiting for an open connection"

**Cause**: PostgreSQL is not running

**Solution**:
```bash
# Start PostgreSQL
docker compose up -d postgres

# Wait and check
docker compose ps
```

### Issue: "Address already in use" (Port 8080)

**Cause**: Another process is using port 8080

**Solution**:
```bash
# Find process using port 8080
lsof -i :8080

# Kill it
kill -9 <PID>

# Or use different port
PORT=8081 ./target/release/sis-server
```

### Issue: "Cannot connect to database"

**Cause**: Database credentials incorrect or database not started

**Solution**:
```bash
# Check environment
cat .env

# Verify database is running
pg_isready -h localhost -p 5432

# Check Docker logs
docker compose logs postgres
```

### Issue: Server starts but health check fails

**Cause**: Server still initializing

**Solution**:
```bash
# Wait longer
sleep 10

# Check logs
tail -f /tmp/sis-server.log
```

---

## 📊 Service Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      CLIENT SIDE                            │
│  (Browser/Postman/Mobile App/Frontend)                      │
└─────────────────────────────────────────────────────────────┘
                            │
                            │ HTTP
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                   BACKEND SERVER                            │
│  Rust (Axum) - Port 8080                                    │
│  - REST API                                                 │
│  - JWT Authentication                                       │
│  - Business Logic                                           │
└─────────────────────────────────────────────────────────────┘
                            │
              ┌─────────────┴─────────────┐
              │                           │
              ▼                           ▼
┌─────────────────────────┐  ┌──────────────────────────────┐
│      PostgreSQL         │  │         Redis                │
│  Port: 5432             │  │   Port: 6380                 │
│  - Users                │  │   - Sessions                 │
│  - Students             │  │   - Cache                    │
│  - Academic Data        │  │   - Notifications            │
└─────────────────────────┘  └──────────────────────────────┘
```

---

## 🔄 Restart Procedure

```bash
# 1. Stop everything
cd /home/Kynex_Solutions/Pictures/SIS_Rust

# Stop backend
pkill -f sis-server

# Stop Docker
docker compose down

# 2. Start fresh
docker compose up -d
sleep 10
source .env
./target/release/sis-server
```

---

## 📈 System Requirements

### Minimum
- CPU: 2 cores
- RAM: 4 GB
- Disk: 10 GB

### Recommended
- CPU: 4+ cores
- RAM: 8 GB
- Disk: 50 GB SSD

---

## 🔒 Security Notes

### Default Ports
- 8080: Backend API
- 5432: PostgreSQL
- 6380: Redis

### Change Default Ports
```bash
# Backend
PORT=3000 ./target/release/sis-server

# Docker services (edit docker-compose.yml)
# Change port mapping from "8080:8080" to "3000:8080"
```

---

## 📝 Log Files

| Service | Log Location |
|---------|--------------|
| Backend | `/tmp/sis-server.log` or console |
| PostgreSQL | `docker compose logs postgres` |
| Redis | `docker compose logs redis` |

---

## 🎯 Quick Reference Card

```bash
# START
cd /home/Kynex_Solutions/Pictures/SIS_Rust
docker compose up -d
sleep 10
source .env
./target/release/sis-server

# STOP
pkill -f sis-server
docker compose down

# CHECK
curl http://localhost:8080/api/v1/health
docker compose ps

# LOGS
tail -f /tmp/sis-server.log
docker compose logs -f
```

---

## ✅ Status Check Commands

```bash
# Check all services
echo "=== Docker Containers ===" && docker compose ps
echo "" && echo "=== Backend Process ===" && ps aux | grep sis-server | grep -v grep
echo "" && echo "=== Ports ===" && ss -tlnp | grep -E "5432|6380|8080"
echo "" && echo "=== Health ===" && curl -s http://localhost:8080/api/v1/health
```

---

**Last Updated**: March 12, 2026  
**Version**: 2.0.0  
**Status**: ✅ Production Ready
