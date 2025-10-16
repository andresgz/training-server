# Environment Setup Guide

Quick reference for setting up the Training Evaluation API in different environments.

## Local Development

### Prerequisites
- Node.js 18+
- Git

### Setup
```bash
# Clone repository
git clone <repository-url>
cd training-evaluation-api

# Run setup script
./scripts/setup.sh

# Start development server
npm run dev
```

### Environment Variables (Development)
```
ENVIRONMENT=development
JWT_SECRET=dev-secret-key-change-in-production
ADMIN_PASSWORD_SALT=dev-salt-change-in-production
LOG_LEVEL=debug
```

## Staging Environment

### Setup
```bash
# Deploy to staging
npm run deploy:staging

# Run migrations
npm run migrate:staging
```

### Environment Variables (Staging)
```
ENVIRONMENT=staging
JWT_SECRET=staging-secret-key-change-in-production
ADMIN_PASSWORD_SALT=staging-salt-change-in-production
LOG_LEVEL=debug
```

## Production Environment

### Prerequisites
- Cloudflare account with Workers and D1 access
- Production secrets configured

### Setup
```bash
# Set production secrets (first time only)
wrangler secret put JWT_SECRET --env production
wrangler secret put ADMIN_PASSWORD_SALT --env production

# Deploy to production
npm run deploy:production

# Run migrations
npm run migrate:production
```

### Environment Variables (Production)
```
ENVIRONMENT=production
LOG_LEVEL=info
# JWT_SECRET and ADMIN_PASSWORD_SALT set via Wrangler secrets
```

## Database Configuration

### D1 Database Binding
```toml
[[d1_databases]]
binding = "DB"
database_name = "training-evaluation-db"
database_id = "your-database-id-here"
```

### Migration Files
- `migrations/001_initial_schema.sql` - Initial database schema
- `seed-data.sql` - Initial data (admin user, sample content)

## Content Structure

### File Organization
```
content/
├── workspace-name/
│   └── topic-name/
│       └── level-name.md

questions/
├── workspace-name/
│   └── topic-name/
│       ├── level-name-en.json
│       └── level-name-es.json
```

### Sample Content Files

**Content File** (`content/sample-workspace/sample-topic/level-1.md`):
```markdown
# Level 1: Introduction

## Overview
This is the introduction level...

## Learning Objectives
- Understand basic concepts
- Apply fundamental principles
```

**Questions File** (`questions/sample-workspace/sample-topic/level-1-en.json`):
```json
{
  "questions": [
    {
      "id": "q1",
      "text": "What is the main concept?",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctAnswer": 2,
      "explanation": "The correct answer is Option C because..."
    }
  ]
}
```

## Quick Commands

### Development
```bash
npm run dev          # Start development server
npm test             # Run tests
npm run build        # Build project
```

### Deployment
```bash
npm run setup                # Initial setup
npm run deploy:staging       # Deploy to staging
npm run deploy:production    # Deploy to production
```

### Database
```bash
npm run migrate              # Run local migrations
npm run migrate:staging      # Run staging migrations
npm run migrate:production   # Run production migrations
```

### Debugging
```bash
wrangler tail                # View logs
wrangler whoami              # Check login status
wrangler d1 execute training-evaluation-db --command="SELECT * FROM administrators" --local
```

## Troubleshooting

### Common Issues

1. **"Database not found"**
   - Run migrations: `npm run migrate`
   - Check database ID in `wrangler.toml`

2. **"Authentication failed"**
   - Check if admin user exists
   - Verify JWT_SECRET is set
   - Reset admin password if needed

3. **"Content not found"**
   - Verify file structure matches expected format
   - Check file permissions
   - Validate JSON format in question files

4. **"Deployment failed"**
   - Login to Cloudflare: `wrangler login`
   - Check build passes: `npm run build`
   - Verify tests pass: `npm test`

### Getting Help

- Check deployment logs: `wrangler tail`
- Validate configuration: `wrangler dev --dry-run`
- Review error messages in console
- Check Cloudflare Workers dashboard