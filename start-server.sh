#!/bin/bash
# Kynex SIS Backend Startup Script

set -e

echo "==================================="
echo "  KYNEX SIS - Backend Server"
echo "==================================="
echo ""

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
    echo "❌ Docker is not running. Please start Docker first."
    exit 1
fi

echo "✓ Docker is running"

# Start PostgreSQL and Redis
echo ""
echo "🔄 Starting PostgreSQL and Redis..."
docker compose up -d postgres redis

# Wait for services to be healthy
echo "⏳ Waiting for database to be ready..."
sleep 10

# Check if services are healthy
if ! docker compose ps postgres | grep -q "healthy"; then
    echo "❌ PostgreSQL is not healthy. Check logs with: docker compose logs postgres"
    exit 1
fi

if ! docker compose ps redis | grep -q "healthy"; then
    echo "❌ Redis is not healthy. Check logs with: docker compose logs redis"
    exit 1
fi

echo "✓ PostgreSQL and Redis are ready"

# Set environment variables
export DATABASE_URL="postgres://sis_user:sis_local_password@localhost:5432/sis_db"
export REDIS_URL="redis://127.0.0.1:6380"
export JWT_SECRET="local-testing-secret-key-for-development-only"
export PORT="8080"
export RUST_LOG="info,sis_backend=debug"

echo ""
echo "🚀 Starting Kynex SIS Backend Server..."
echo ""
echo "📋 Server Configuration:"
echo "   - API URL: http://localhost:8080"
echo "   - Health Check: http://localhost:8080/health"
echo "   - API Docs: http://localhost:8080/api/v1"
echo ""
echo "🔑 Environment:"
echo "   - Database: $DATABASE_URL"
echo "   - Redis: $REDIS_URL"
echo ""
echo "📝 To stop the server, press Ctrl+C"
echo ""

# Run the server
./target/release/sis-server
