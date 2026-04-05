#!/bin/bash
# Fix remaining backend errors for 100% completion

cd /home/Kynex_Solutions/Pictures/SIS_Rust/backend

# Fix 1: Replace PgRow field access with try_get
echo "Fixing PgRow field access..."
find src/handlers -name "*.rs" -exec sed -i \
    -e 's/\.id\.unwrap_or_default()/\.try_get::<Uuid, _>("id")\.unwrap_or_default()/g' \
    -e 's/\.name\.unwrap_or_default()/\.try_get::<String, _>("name")\.unwrap_or_default()/g' \
    -e 's/\.email\.unwrap_or_default()/\.try_get::<String, _>("email")\.unwrap_or_default()/g' \
    -e 's/\.status\.unwrap_or_default()/\.try_get::<String, _>("status")\.unwrap_or_default()/g' \
    -e 's/\.created_at\.unwrap_or_default()/\.try_get::<DateTime<Utc>, _>("created_at")\.unwrap_or_default()/g' \
    -e 's/\.updated_at\.unwrap_or_default()/\.try_get::<DateTime<Utc>, _>("updated_at")\.unwrap_or_default()/g' \
    -e 's/\.is_active\.unwrap_or_default()/\.try_get::<bool, _>("is_active")\.unwrap_or_default()/g' \
    -e 's/\.phone\.unwrap_or_default()/\.try_get::<String, _>("phone")\.unwrap_or_default()/g' \
    {} \;

# Fix 2: Add Row import where missing
echo "Adding Row imports..."
find src/handlers -name "*.rs" -exec grep -l "sqlx::query" {} \; | xargs -I{} sed -i '/use sqlx::/a use sqlx::Row;' {}

echo "Done! Run 'cargo check' to verify."
