#!/bin/bash
# Script to seed SaaS data
# Run this after the database is set up

echo "Seeding SaaS data..."

# Get database URL from environment or use default
DATABASE_URL=${DATABASE_URL:-"postgresql://postgres:postgres@localhost:5432/sis"}

# Run the seed SQL directly
psql "$DATABASE_URL" -f backend/migrations/99999999999998_seed_saas_data.sql

echo "Done!"
