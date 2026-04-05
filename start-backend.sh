#!/bin/bash
# SIS Backend Startup Script

# Load environment variables from .env file if it exists
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
if [ -f "$SCRIPT_DIR/.env" ]; then
  set -a
  source "$SCRIPT_DIR/.env"
  set +a
  echo "Loaded .env from $SCRIPT_DIR"
fi

# Ensure critical environment variables are set
export DATABASE_URL="${DATABASE_URL:-postgres://sis_user:sis_local_password@localhost:5432/sis_db}"
export REDIS_URL="${REDIS_URL:-redis://localhost:6380}"
export JWT_SECRET="${JWT_SECRET:-your-super-secret-jwt-key-change-in-production}"

echo "========================================"
echo "  Starting SIS Backend Server"
echo "========================================"
echo ""
echo "Database: PostgreSQL on port 5432"
echo "Cache: Redis on port 6380"
echo "API Server: http://localhost:8080"
echo "JWT_SECRET: (set)"
echo ""
echo "Press Ctrl+C to stop"
echo ""

cd "$SCRIPT_DIR"
./target/release/sis-server
