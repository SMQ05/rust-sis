#!/bin/bash
# Prepare SQLx for offline compilation
# Run this to fix the remaining build errors

set -e

echo "========================================"
echo "SQLx Preparation Script"
echo "========================================"

# Check if database is running
echo "Checking database connection..."
if ! pg_isready -h localhost -p 5432 -U sis_user > /dev/null 2>&1; then
    echo "❌ Database not running. Starting Docker containers..."
    cd /home/Kynex_Solutions/Pictures/SIS_Rust
    docker compose up -d
    sleep 5
fi

echo "✅ Database is ready"

# Set environment
cd /home/Kynex_Solutions/Pictures/SIS_Rust/backend
export DATABASE_URL="postgres://sis_user:sis_local_password@localhost:5432/sis_db"

# Install sqlx-cli if not present
echo "Checking sqlx-cli..."
if ! command -v cargo-sqlx &> /dev/null; then
    echo "Installing sqlx-cli..."
    cargo install sqlx-cli --no-default-features --features native-tls,postgres
fi

# Run migrations
echo "Running migrations..."
sqlx migrate run

# Prepare queries
echo "Preparing SQLx queries (this may take 2-3 minutes)..."
cargo sqlx prepare

echo ""
echo "========================================"
echo "✅ SQLx preparation complete!"
echo "========================================"
echo ""
echo "You can now build the project:"
echo "  cargo build --release"
echo ""
echo "Or run the server:"
echo "  cargo run --release"
echo ""
