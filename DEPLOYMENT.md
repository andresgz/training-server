# Deployment Guide

This guide covers deployment and environment setup for the Training Evaluation API on Cloudflare Workers.

## Prerequisites

- Node.js 18+ installed
- Cloudflare account with Workers and D1 access
- Git (for version tracking)

## Quick Start

1. **Initial Setup**
   ```bash
   ./scripts/setup.sh
   ```

2. **Deploy to Staging**
   ```bash
   ./scripts/deploy.sh staging
   ```

3. **Deploy to Production**
   ```bash
   ./scripts/deploy.sh production
   ```

## Environment Configuration

### Development Environment

The development environment uses local D1 database and development secrets:

```bash
npm run dev
```

Configuration is handled automatically through `wrangler.toml`.

### Staging Environment

Staging environment mirrors production but uses separate database and relaxed security:

```bash
# Deploy to staging
./scripts/deploy.sh staging

# Run migrations on staging
./scripts/migrate.sh staging
```

### Production Environment

Production environment requires additional security setup:

```bash
# Set production secrets (required before first deployment)
wrangler secret put JWT_SECRET --env production
wrangler secret put ADMIN_PASSWORD_SALT --env production

# Deploy to production
./scripts/deploy.sh production

# Run migrations on production
./scripts/migrate.sh production
```

## Database Management

### Initial Setup

1. **Create D1 Database**
   ```bash
   wrangler d1 create training-evaluation-db
   ```

2. **Update wrangler.toml**
   Update the `database_id` in `wrangler.toml` with the ID from step 1.

3. **Run Migrations**
   ```bash
   ./scripts/migrate.sh local    # For local development
   ./scripts/migrate.sh staging  # For staging
   ./scripts/migrate.sh production # For production
   ```

### Migration Management

Migrations are stored in the `migrations/` directory:

- `001_initial_schema.sql` - Initial database schema
- Additional migrations can be added as needed

To add a new migration:

1. Create a new SQL file in `migrations/` with incremental naming
2. Run the migration script for your target environment

### Database Operations

```bash
# View database contents (local)
wrangler d1 execute training-evaluation-db --command="SELECT * FROM administrators" --local

# View database contents (production)
wrangler d1 execute training-evaluation-db --command="SELECT * FROM administrators" --env production

# Backup database (production)
wrangler d1 export training-evaluation-db --env production --output backup.sql

# Reset local database
rm -rf .wrangler/state && ./scripts/migrate.sh local
```

## Secrets Management

### Development Secrets

Development secrets are stored in `wrangler.toml` and should not be used in production.

### Production Secrets

Production secrets must be set using Wrangler CLI:

```bash
# Required secrets for production
wrangler secret put JWT_SECRET --env production
wrangler secret put ADMIN_PASSWORD_SALT --env production

# List current secrets
wrangler secret list --env production

# Delete a secret (if needed)
wrangler secret delete SECRET_NAME --env production
```

### Secret Generation

Generate secure secrets for production:

```bash
# Generate JWT secret (32+ characters recommended)
openssl rand -base64 32

# Generate password salt (16+ characters recommended)
openssl rand -base64 16
```

## Deployment Scripts

### `scripts/setup.sh`

Sets up local development environment:
- Installs dependencies
- Configures Wrangler CLI
- Creates local database
- Runs initial migrations
- Builds and tests project

### `scripts/deploy.sh`

Handles deployment to staging/production:
- Validates environment
- Builds project
- Runs tests
- Deploys to Cloudflare Workers
- Shows deployment information

Usage:
```bash
./scripts/deploy.sh staging     # Deploy to staging
./scripts/deploy.sh production  # Deploy to production
```

### `scripts/migrate.sh`

Manages database migrations:
- Applies schema migrations
- Seeds initial data (optional)
- Supports local, staging, and production environments

Usage:
```bash
./scripts/migrate.sh local      # Local development
./scripts/migrate.sh staging    # Staging environment
./scripts/migrate.sh production # Production environment
```

## Monitoring and Debugging

### Viewing Logs

```bash
# View real-time logs
wrangler tail

# View logs for specific environment
wrangler tail --env production

# Filter logs
wrangler tail --format pretty
```

### Health Checks

The API includes health check endpoints:

- `GET /health` - Basic health check
- `GET /api/health` - API health with database connectivity

### Performance Monitoring

Monitor key metrics:
- Response times
- Error rates
- Database query performance
- Memory usage

## Troubleshooting

### Common Issues

1. **Database Connection Errors**
   - Verify D1 database binding in `wrangler.toml`
   - Check database ID matches created database
   - Ensure migrations have been run

2. **Authentication Errors**
   - Verify JWT_SECRET is set for production
   - Check ADMIN_PASSWORD_SALT is configured
   - Ensure admin user exists in database

3. **File Reading Errors**
   - Verify content files exist in correct structure
   - Check file permissions
   - Validate JSON format in question files

4. **Deployment Failures**
   - Check Wrangler CLI is logged in: `wrangler whoami`
   - Verify account has Workers and D1 access
   - Check build passes: `npm run build`
   - Ensure tests pass: `npm test`

### Debug Commands

```bash
# Check Wrangler configuration
wrangler whoami

# Validate wrangler.toml
wrangler dev --dry-run

# Test database connection
wrangler d1 execute training-evaluation-db --command="SELECT 1" --local

# Check build output
npm run build && ls -la dist/

# Run tests with verbose output
npm test -- --reporter=verbose
```

## Security Considerations

### Production Security Checklist

- [ ] JWT_SECRET set to secure random value
- [ ] ADMIN_PASSWORD_SALT set to secure random value
- [ ] Default admin password changed
- [ ] HTTPS enforced (automatic with Cloudflare Workers)
- [ ] Rate limiting configured
- [ ] Input validation implemented
- [ ] Error messages don't leak sensitive information

### Access Control

- Admin endpoints require authentication
- JWT tokens have expiration
- Database access is restricted to application
- File access is limited to content directories

## Backup and Recovery

### Database Backup

```bash
# Export production database
wrangler d1 export training-evaluation-db --env production --output backup-$(date +%Y%m%d).sql

# Import database (if needed)
wrangler d1 execute training-evaluation-db --file=backup.sql --env production
```

### Content Backup

Content files are stored in the repository and backed up through Git version control.

### Recovery Procedures

1. **Database Recovery**
   - Restore from latest backup
   - Re-run migrations if needed
   - Verify data integrity

2. **Application Recovery**
   - Redeploy from last known good commit
   - Verify environment variables
   - Check health endpoints

## Performance Optimization

### Caching Strategy

- Content files cached in memory
- Database queries optimized with indexes
- Cloudflare edge caching for static content

### Monitoring Performance

- Use Wrangler analytics: `wrangler pages deployment list`
- Monitor response times and error rates
- Track database query performance

### Scaling Considerations

- Cloudflare Workers auto-scale
- D1 database has usage limits
- Consider content CDN for large files