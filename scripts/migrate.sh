#!/bin/bash

# Database Migration Script for Training Evaluation API
# This script handles database migrations for different environments

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Default environment
ENVIRONMENT=${1:-staging}

echo -e "${GREEN}🗄️  Starting database migration for ${ENVIRONMENT} environment${NC}"

# Validate environment
if [[ ! "$ENVIRONMENT" =~ ^(local|staging|production)$ ]]; then
    echo -e "${RED}❌ Invalid environment: $ENVIRONMENT${NC}"
    echo "Usage: ./scripts/migrate.sh [local|staging|production]"
    exit 1
fi

# Check if wrangler is installed
if ! command -v wrangler &> /dev/null; then
    echo -e "${RED}❌ Wrangler CLI not found. Please install it first:${NC}"
    echo "npm install -g wrangler"
    exit 1
fi

# Function to run migrations
run_migrations() {
    local env_flag=""
    if [ "$ENVIRONMENT" != "local" ]; then
        env_flag="--env $ENVIRONMENT"
    fi
    
    echo -e "${YELLOW}📋 Running database migrations...${NC}"
    
    # Apply initial schema
    if [ -f "migrations/001_initial_schema.sql" ]; then
        echo -e "${YELLOW}  → Applying initial schema...${NC}"
        wrangler d1 execute training-evaluation-db --file=migrations/001_initial_schema.sql $env_flag
    fi
    
    # Apply any additional migrations
    for migration_file in migrations/*.sql; do
        if [ "$migration_file" != "migrations/001_initial_schema.sql" ] && [ -f "$migration_file" ]; then
            echo -e "${YELLOW}  → Applying $(basename $migration_file)...${NC}"
            wrangler d1 execute training-evaluation-db --file="$migration_file" $env_flag
        fi
    done
}

# Function to seed database
seed_database() {
    local env_flag=""
    if [ "$ENVIRONMENT" != "local" ]; then
        env_flag="--env $ENVIRONMENT"
    fi
    
    if [ -f "seed-data.sql" ]; then
        echo -e "${YELLOW}🌱 Seeding database with initial data...${NC}"
        wrangler d1 execute training-evaluation-db --file=seed-data.sql $env_flag
    fi
}

# Check if user is logged in to Cloudflare (not needed for local)
if [ "$ENVIRONMENT" != "local" ] && ! wrangler whoami &> /dev/null; then
    echo -e "${YELLOW}⚠️  Not logged in to Cloudflare. Please run:${NC}"
    echo "wrangler login"
    exit 1
fi

# Run migrations
run_migrations

# Ask if user wants to seed the database
read -p "Do you want to seed the database with initial data? (y/N): " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    seed_database
fi

echo -e "${GREEN}✅ Database migration completed successfully!${NC}"

# Show database info
echo -e "${YELLOW}📋 Database Information:${NC}"
echo "Environment: $ENVIRONMENT"
echo "Database: training-evaluation-db"
echo "Timestamp: $(date)"