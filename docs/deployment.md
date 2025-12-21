# Deployment Guide

## Overview

This document provides comprehensive instructions for deploying the YouTube AI SaaS platform to production. The deployment includes database migrations, application build, Cloud Run deployment, and monitoring setup.

## Prerequisites

### Required Software
- Node.js 18+ installed
- Docker and Docker Compose
- Google Cloud SDK configured
- Git
- k6 (for load testing)

### Required Accounts & Services
- Google Cloud Platform account with billing enabled
- Upstash Redis account (for rate limiting)
- SendGrid account (for email delivery)
- Domain name (optional but recommended)

### Required Permissions
- Cloud Run Admin
- Cloud SQL Admin
- Cloud Scheduler Admin
- IAM Service Account Admin
- Cloud Build Editor

## Environment Variables

### Required Environment Variables

Create a `.env.production` file with the following variables:

```bash
# Application
NODE_ENV=production
NEXTAUTH_URL=https://your-domain.com
NEXTAUTH_SECRET=your-super-secret-nextauth-secret-here

# Database
DATABASE_URL=postgresql://username:password@host:5432/database

# API Keys
YOUTUBE_API_KEY=your-youtube-data-api-v3-key
SENDGRID_API_KEY=SG.your-sendgrid-api-key

# Rate Limiting (Upstash Redis)
UPSTASH_REDIS_REST_URL=https://your-redis-instance.upstash.io
UPSTASH_REDIS_REST_TOKEN=your-upstash-redis-token

# Contact Form
CONTACT_EMAIL=contact@your-domain.com
SENDGRID_FROM_EMAIL=noreply@your-domain.com

# Monitoring & Logging
GOOGLE_CLOUD_PROJECT_ID=your-gcp-project-id
LOG_LEVEL=info

# Optional: Error Tracking
SENTRY_DSN=https://your-sentry-dsn@sentry.io/project-id
```

### Security Guidelines for Environment Variables

1. **Use strong secrets**: Generate cryptographically secure random strings
2. **Rotate regularly**: Change secrets every 90 days
3. **Limit access**: Only provide necessary variables to each service
4. **Use secret management**: Consider Google Secret Manager for production

## Pre-Deployment Checklist

### Code Quality
- [ ] All tests pass (`npm test`)
- [ ] Linting passes (`npm run lint`)
- [ ] TypeScript compilation succeeds (`npm run build`)
- [ ] Security audit passes (`npm audit`)

### Database
- [ ] Database migrations are up to date
- [ ] Database indexes are optimized
- [ ] Connection limits are configured
- [ ] Backup strategy is in place

### Security
- [ ] Environment variables are secure
- [ ] Rate limiting is configured
- [ ] HTTPS is enforced
- [ ] Security headers are set
- [ ] Input validation is implemented

### Performance
- [ ] Load testing completed
- [ ] Performance benchmarks meet requirements
- [ ] CDN is configured (if applicable)
- [ ] Caching strategies are implemented

## Deployment Steps

### 1. Database Setup

First, set up your production database and run migrations:

```bash
# Set up Cloud SQL instance (if using Google Cloud)
gcloud sql instances create youtube-ai-db \
  --database-version=POSTGRES_14 \
  --tier=db-g1-small \
  --region=us-central1 \
  --storage-type=SSD \
  --storage-size=20GB

# Create database user
gcloud sql users create app-user \
  --instance=youtube-ai-db \
  --password=secure-password-here

# Create database
gcloud sql databases create youtube_ai_saas \
  --instance=youtube-ai-db

# Run database migrations
export DATABASE_URL="postgresql://app-user:password@host:5432/youtube_ai_saas"
npx prisma migrate deploy

# Verify migrations
npx prisma db execute --file prisma/migrations/verify_indexes.sql
```

### 2. Build Application

Build the Next.js application for production:

```bash
# Install dependencies (production only)
npm ci --omit=dev

# Run build
npm run build

# Verify build output
ls -la .next/standalone
ls -la .next/static
ls -la public
```

### 3. Docker Image Build

Build and push the Docker image to Google Container Registry:

```bash
# Build Docker image
docker build -t youtube-ai-saas .

# Tag for GCR
docker tag youtube-ai-saas gcr.io/PROJECT_ID/youtube-ai-saas:latest

# Push to registry
docker push gcr.io/PROJECT_ID/youtube-ai-saas:latest

# Alternative: Use Cloud Build
gcloud builds submit --tag gcr.io/PROJECT_ID/youtube-ai-saas:latest
```

### 4. Deploy to Cloud Run

Deploy the application to Cloud Run:

```bash
# Deploy with environment variables from file
gcloud run deploy youtube-ai-saas \
  --image gcr.io/PROJECT_ID/youtube-ai-saas:latest \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated \
  --memory 1Gi \
  --cpu 1 \
  --max-instances 100 \
  --concurrency 80 \
  --env-vars-file .env.production \
  --port 3000

# Alternative: Set environment variables manually
gcloud run deploy youtube-ai-saas \
  --image gcr.io/PROJECT_ID/youtube-ai-saas:latest \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated \
  --set-env-vars NODE_ENV=production \
  --set-env-vars NEXTAUTH_URL=https://your-domain.com \
  --update-secrets DATABASE_URL=database-url:latest \
  --update-secrets YOUTUBE_API_KEY=youtube-api-key:latest
```

### 5. Setup Cloud Scheduler (Cron Jobs)

Configure scheduled tasks for data updates:

```bash
# Create service account for cron jobs
gcloud iam service-accounts create cron-service \
  --description="Service account for cron jobs" \
  --display-name="Cron Service Account"

# Grant necessary permissions
gcloud projects add-iam-policy-binding PROJECT_ID \
  --member="serviceAccount:cron-service@PROJECT_ID.iam.gserviceaccount.com" \
  --role="roles/run.invoker"

# Create daily data update job
gcloud scheduler jobs create http daily-channel-update \
  --schedule="0 2 * * *" \
  --uri="https://your-domain.com/api/internal/cron/daily" \
  --http-method=POST \
  --oidc-service-account-email=cron-service@PROJECT_ID.iam.gserviceaccount.com \
  --location=us-central1

# Create weekly cleanup job
gcloud scheduler jobs create http weekly-cleanup \
  --schedule="0 3 * * 0" \
  --uri="https://your-domain.com/api/internal/cron/cleanup" \
  --http-method=POST \
  --oidc-service-account-email=cron-service@PROJECT_ID.iam.gserviceaccount.com \
  --location=us-central1
```

### 6. Configure Custom Domain (Optional)

Set up a custom domain with SSL:

```bash
# Map domain to Cloud Run service
gcloud run domain-mappings create \
  --service youtube-ai-saas \
  --domain your-domain.com \
  --region us-central1

# Follow instructions to verify domain ownership
# Update DNS records as instructed
```

### 7. Setup Monitoring and Alerts

Configure monitoring and alerting:

```bash
# Create notification channel (example: email)
gcloud alpha monitoring channels create \
  --display-name="Production Alerts" \
  --type=email \
  --channel-labels=email_address=admin@your-domain.com

# Create alert policy for error rate
gcloud alpha monitoring policies create \
  --policy-from-file=monitoring/error-rate-policy.yaml

# Create alert policy for response time
gcloud alpha monitoring policies create \
  --policy-from-file=monitoring/response-time-policy.yaml
```

## Post-Deployment Verification

### 1. Health Checks

Verify that the application is running correctly:

```bash
# Basic health check
curl https://your-domain.com/api/health

# Test critical endpoints
curl "https://your-domain.com/api/channels?limit=5"
curl "https://your-domain.com/"

# Test rate limiting
for i in {1..12}; do
  curl -X POST https://your-domain.com/api/contact \
    -H "Content-Type: application/json" \
    -d '{"name":"Test","email":"test@example.com","subject":"Test","message":"Test message"}'
done
```

### 2. Load Testing

Run load tests to verify performance:

```bash
# Install k6 if not already installed
# macOS: brew install k6
# Ubuntu: sudo apt install k6

# Run load tests
k6 run tests/load/loadTest.js --env BASE_URL=https://your-domain.com

# Check specific scenarios
k6 run tests/load/scenarios/channelListing.js --env BASE_URL=https://your-domain.com
k6 run tests/load/scenarios/authentication.js --env BASE_URL=https://your-domain.com
```

### 3. Monitor Key Metrics

Check these metrics after deployment:

- **Response time**: p95 should be < 2 seconds
- **Error rate**: Should be < 1%
- **Memory usage**: Should be < 80% of allocated
- **Database connections**: Should not exceed limits
- **Rate limiting**: Should block excessive requests

### 4. Test Critical User Flows

Manually test these flows:

- [ ] User registration and login
- [ ] Channel search and filtering
- [ ] Favorites functionality
- [ ] Contact form submission
- [ ] Pro tier features (if applicable)

## Rollback Procedure

If issues are detected after deployment:

### 1. Immediate Rollback

```bash
# List recent Cloud Run revisions
gcloud run revisions list --service=youtube-ai-saas --region=us-central1

# Route traffic to previous revision
gcloud run services update-traffic youtube-ai-saas \
  --to-revisions=PREVIOUS_REVISION_NAME=100 \
  --region=us-central1
```

### 2. Database Rollback (if needed)

```bash
# Restore from backup (if schema changes were made)
gcloud sql backups restore BACKUP_ID \
  --restore-instance=youtube-ai-db

# Or rollback migrations
npx prisma migrate reset --force
npx prisma migrate deploy
```

### 3. Verify Rollback

```bash
# Verify application is working
curl https://your-domain.com/api/health

# Check application logs
gcloud run services logs read youtube-ai-saas --region=us-central1
```

## Monitoring and Maintenance

### Daily Monitoring

Check these daily:

- [ ] Application logs for errors
- [ ] Response time metrics
- [ ] Database performance
- [ ] Cron job execution
- [ ] Error rates

### Weekly Maintenance

Perform weekly:

- [ ] Review security alerts
- [ ] Check resource usage trends
- [ ] Update dependencies (if needed)
- [ ] Review and rotate logs
- [ ] Backup verification

### Monthly Maintenance

Perform monthly:

- [ ] Security audit
- [ ] Performance optimization review
- [ ] Cost optimization review
- [ ] Database maintenance
- [ ] Secret rotation

## Troubleshooting

### Common Issues

1. **Application won't start**
   - Check environment variables
   - Verify database connection
   - Review application logs

2. **High response times**
   - Check database performance
   - Review query execution plans
   - Consider scaling up resources

3. **Database connection issues**
   - Verify connection string
   - Check database instance status
   - Review connection pooling settings

4. **Rate limiting not working**
   - Verify Redis connection
   - Check rate limiting configuration
   - Review load balancer settings

### Log Analysis

```bash
# View recent application logs
gcloud run services logs read youtube-ai-saas \
  --region=us-central1 \
  --limit=50

# Filter error logs
gcloud run services logs read youtube-ai-saas \
  --region=us-central1 \
  --filter="severity>=ERROR"

# Monitor real-time logs
gcloud run services logs tail youtube-ai-saas --region=us-central1
```

### Performance Analysis

```bash
# Check Cloud Run metrics
gcloud run services describe youtube-ai-saas \
  --region=us-central1 \
  --format="value(status.traffic[0].latestRevision)"

# Database performance
gcloud sql operations list --instance=youtube-ai-db

# Monitor resource usage
gcloud monitoring metrics list --filter="resource.type=cloud_run_revision"
```

## Security Considerations

### Production Security Checklist

- [ ] HTTPS enforced everywhere
- [ ] Security headers configured
- [ ] Rate limiting active
- [ ] Input validation implemented
- [ ] SQL injection protection verified
- [ ] XSS protection enabled
- [ ] CSRF protection configured
- [ ] Environment variables secured
- [ ] Database access restricted
- [ ] Error messages sanitized
- [ ] Audit logging enabled

### Regular Security Tasks

1. **Update dependencies monthly**
2. **Rotate secrets quarterly**
3. **Review access permissions quarterly**
4. **Security scan weekly**
5. **Penetration testing annually**

## Support and Documentation

### Additional Resources

- [Next.js Deployment Documentation](https://nextjs.org/docs/deployment)
- [Google Cloud Run Documentation](https://cloud.google.com/run/docs)
- [Prisma Production Guidelines](https://www.prisma.io/docs/guides/deployment)
- [k6 Load Testing Documentation](https://k6.io/docs/)

### Getting Help

1. Check application logs first
2. Review this deployment guide
3. Consult component-specific documentation
4. Contact the development team

### Emergency Contacts

- **Production Issues**: [emergency-email@your-domain.com]
- **Database Issues**: [dba@your-domain.com]
- **Security Issues**: [security@your-domain.com]

---

**Last Updated**: December 2024  
**Version**: 1.0  
**Maintainer**: Development Team