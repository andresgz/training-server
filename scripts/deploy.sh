#!/bin/bash

# Training Evaluation API Deployment Script
# This script handles deployment to different environments

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Default environment
ENVIRONMENT=${1:-staging}

echo -e "${GREEN}🚀 Starting deployment to ${ENVIRONMENT} environment${NC}"

# Validate environment
if [[ ! "$ENVIRONMENT" =~ ^(staging|production)$ ]]; then
    echo -e "${RED}❌ Invalid environment: $ENVIRONMENT${NC}"
    echo "Usage: ./scripts/deploy.sh [staging|production]"
    exit 1
fi

# Check if wrangler is installed
if ! command -v wrangler &> /dev/null; then
    echo -e "${RED}❌ Wrangler CLI not found. Please install it first:${NC}"
    echo "npm install -g wrangler"
    exit 1
fi

# Check if user is logged in to Cloudflare
if ! wrangler whoami &> /dev/null; then
    echo -e "${YELLOW}⚠️  Not logged in to Cloudflare. Please run:${NC}"
    echo "wrangler login"
    exit 1
fi

# Build the project
echo -e "${YELLOW}📦 Building project...${NC}"
npm run build

# Run tests before deployment
echo -e "${YELLOW}🧪 Running tests...${NC}"
npm test

# Deploy to specified environment
echo -e "${YELLOW}🚀 Deploying to ${ENVIRONMENT}...${NC}"
if [ "$ENVIRONMENT" = "production" ]; then
    wrangler deploy --env production
else
    wrangler deploy --env staging
fi

echo -e "${GREEN}✅ Deployment to ${ENVIRONMENT} completed successfully!${NC}"

# Show deployment info
echo -e "${YELLOW}📋 Deployment Information:${NC}"
echo "Environment: $ENVIRONMENT"
echo "Timestamp: $(date)"
echo "Git commit: $(git rev-parse --short HEAD 2>/dev/null || echo 'N/A')"

# Remind about secrets for production
if [ "$ENVIRONMENT" = "production" ]; then
    echo -e "${YELLOW}⚠️  Remember to set production secrets if not already done:${NC}"
    echo "wrangler secret put JWT_SECRET --env production"
    echo "wrangler secret put ADMIN_PASSWORD_SALT --env production"
fi