#!/bin/bash

# Local Development Setup Script
# This script sets up the local development environment

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${GREEN}🛠️  Setting up Training Evaluation API development environment${NC}"

# Check Node.js version
echo -e "${YELLOW}📋 Checking Node.js version...${NC}"
if ! command -v node &> /dev/null; then
    echo -e "${RED}❌ Node.js not found. Please install Node.js 18+ first.${NC}"
    exit 1
fi

NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo -e "${RED}❌ Node.js version 18+ required. Current version: $(node -v)${NC}"
    exit 1
fi

echo -e "${GREEN}✅ Node.js version: $(node -v)${NC}"

# Install dependencies
echo -e "${YELLOW}📦 Installing dependencies...${NC}"
npm install

# Check if wrangler is installed globally
if ! command -v wrangler &> /dev/null; then
    echo -e "${YELLOW}⚠️  Wrangler CLI not found globally. Installing locally...${NC}"
    npm install -g wrangler
fi

echo -e "${GREEN}✅ Wrangler CLI version: $(wrangler --version)${NC}"

# Login to Cloudflare (optional for local development)
echo -e "${BLUE}🔐 Cloudflare Authentication${NC}"
if ! wrangler whoami &> /dev/null; then
    read -p "Do you want to login to Cloudflare now? (recommended) (y/N): " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        wrangler login
    else
        echo -e "${YELLOW}⚠️  You can login later with: wrangler login${NC}"
    fi
else
    echo -e "${GREEN}✅ Already logged in to Cloudflare as: $(wrangler whoami)${NC}"
fi

# Create local D1 database
echo -e "${YELLOW}🗄️  Setting up local D1 database...${NC}"
if ! wrangler d1 info training-evaluation-db --local &> /dev/null; then
    echo -e "${YELLOW}  → Creating local D1 database...${NC}"
    # The database will be created automatically when we run migrations
fi

# Run database migrations
echo -e "${YELLOW}📋 Running database migrations...${NC}"
./scripts/migrate.sh local

# Build the project
echo -e "${YELLOW}🔨 Building project...${NC}"
npm run build

# Run tests
echo -e "${YELLOW}🧪 Running tests...${NC}"
npm test

echo -e "${GREEN}✅ Setup completed successfully!${NC}"

echo -e "${BLUE}📋 Next Steps:${NC}"
echo "1. Start development server: npm run dev"
echo "2. Run tests: npm test"
echo "3. Deploy to staging: ./scripts/deploy.sh staging"
echo "4. Deploy to production: ./scripts/deploy.sh production"

echo -e "${YELLOW}📚 Useful Commands:${NC}"
echo "• View local database: wrangler d1 execute training-evaluation-db --command='SELECT * FROM administrators' --local"
echo "• Reset local database: rm -rf .wrangler/state && ./scripts/migrate.sh local"
echo "• View logs: wrangler tail"