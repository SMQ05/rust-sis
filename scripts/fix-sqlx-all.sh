#!/bin/bash
# Fix all remaining SQLx macro issues
# This script converts remaining sqlx::query! and sqlx::query_as! macros to non-macro versions

cd /home/Kynex_Solutions/Pictures/SIS_Rust/backend/src/handlers

echo "Fixing saas/schools.rs..."
sed -i 's/sqlx::query_as!(\([A-Za-z0-9_]\+\),/sqlx::query_as::<_, \1>(/g' saas/schools.rs
sed -i 's/sqlx::query!(/sqlx::query(/g' saas/schools.rs

echo "Fixing saas/billing.rs..."
sed -i 's/sqlx::query_as!(\([A-Za-z0-9_]\+\),/sqlx::query_as::<_, \1>(/g' saas/billing.rs
sed -i 's/sqlx::query!(/sqlx::query(/g' saas/billing.rs

echo "Fixing saas/dashboard.rs..."
sed -i 's/sqlx::query_as!(\([A-Za-z0-9_]\+\),/sqlx::query_as::<_, \1>(/g' saas/dashboard.rs
sed -i 's/sqlx::query!(/sqlx::query(/g' saas/dashboard.rs

echo "Fixing saas/plans.rs..."
sed -i 's/sqlx::query_as!(\([A-Za-z0-9_]\+\),/sqlx::query_as::<_, \1>(/g' saas/plans.rs
sed -i 's/sqlx::query!(/sqlx::query(/g' saas/plans.rs

echo "Fixing saas/support.rs..."
sed -i 's/sqlx::query_as!(\([A-Za-z0-9_]\+\),/sqlx::query_as::<_, \1>(/g' saas/support.rs
sed -i 's/sqlx::query!(/sqlx::query(/g' saas/support.rs

echo "Fixing saas/auth.rs..."
sed -i 's/sqlx::query_as!(\([A-Za-z0-9_]\+\),/sqlx::query_as::<_, \1>(/g' saas/auth.rs
sed -i 's/sqlx::query!(/sqlx::query(/g' saas/auth.rs

echo "Fixing exams.rs..."
sed -i 's/sqlx::query_as!(\([A-Za-z0-9_]\+\),/sqlx::query_as::<_, \1>(/g' exams.rs
sed -i 's/sqlx::query!(/sqlx::query(/g' exams.rs

echo "Fixing accounting.rs..."
sed -i 's/sqlx::query_as!(\([A-Za-z0-9_]\+\),/sqlx::query_as::<_, \1>(/g' accounting.rs
sed -i 's/sqlx::query!(/sqlx::query(/g' accounting.rs

echo "Fixing public_results.rs..."
sed -i 's/sqlx::query_as!(\([A-Za-z0-9_]\+\),/sqlx::query_as::<_, \1>(/g' public_results.rs
sed -i 's/sqlx::query!(/sqlx::query(/g' public_results.rs

echo "Fixing portals.rs..."
sed -i 's/sqlx::query_as!(\([A-Za-z0-9_]\+\),/sqlx::query_as::<_, \1>(/g' portals.rs
sed -i 's/sqlx::query!(/sqlx::query(/g' portals.rs

echo "Done! Now run: cargo check --package sis-backend"
