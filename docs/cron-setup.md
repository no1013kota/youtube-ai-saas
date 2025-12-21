# YouTube Daily Cron Job Setup Guide

This guide covers the setup and configuration of the daily cron job for YouTube channel and video updates.

## Overview

The daily cron job orchestrates:
- Channel statistics updates via YouTube API bulk operations
- Latest video fetching from uploads playlists
- 30-day metrics calculation and revenue estimation
- Channel categorization and hashtag extraction
- Database upserts with duplicate prevention

## Architecture

```
Cloud Scheduler → OIDC Token → API Endpoint → Cron Service → YouTube API
                                    ↓
                              Database Updates (Prisma)
                                    ↓
                           Cloud Logging & Monitoring
```

## Prerequisites

1. **Google Cloud Project** with the following APIs enabled:
   - Cloud Scheduler API
   - Cloud Run API (if using Cloud Run)
   - YouTube Data API v3
   - Cloud Logging API
   - Cloud Monitoring API

2. **Environment Variables**:
   ```bash
   GOOGLE_SERVICE_ACCOUNT_EMAIL=youtube-cron-service@your-project.iam.gserviceaccount.com
   CRON_AUDIENCE=https://your-app-domain.com
   YOUTUBE_API_KEY=your-youtube-api-key
   DATABASE_URL=your-database-connection-string
   ALERT_WEBHOOK_URL=optional-slack-webhook-url
   ```

3. **Database Setup**:
   - Ensure Prisma schema is deployed
   - Revenue master table populated with RPM data
   - Channel data exists for processing

## Deployment Steps

### 1. Infrastructure Deployment

```bash
cd infrastructure/terraform

# Initialize Terraform
terraform init

# Plan deployment
terraform plan \
  -var="project_id=your-google-project" \
  -var="app_url=https://your-app-domain.com" \
  -var="alert_email=your-email@example.com" \
  -var="region=us-central1"

# Apply infrastructure
terraform apply
```

### 2. Environment Configuration

Set required environment variables in your deployment platform:

**Cloud Run:**
```bash
gcloud run services update your-service \
  --set-env-vars GOOGLE_SERVICE_ACCOUNT_EMAIL=youtube-cron-service@your-project.iam.gserviceaccount.com \
  --set-env-vars CRON_AUDIENCE=https://your-app-domain.com
```

**Vercel:**
```bash
vercel env add GOOGLE_SERVICE_ACCOUNT_EMAIL
vercel env add CRON_AUDIENCE
```

### 3. Service Account Permissions

Ensure the cron service account has required permissions:

```bash
# Grant token creator role
gcloud projects add-iam-policy-binding your-project \
  --member="serviceAccount:youtube-cron-service@your-project.iam.gserviceaccount.com" \
  --role="roles/iam.serviceAccountTokenCreator"

# Grant Cloud Run invoker role (if using Cloud Run)
gcloud projects add-iam-policy-binding your-project \
  --member="serviceAccount:youtube-cron-service@your-project.iam.gserviceaccount.com" \
  --role="roles/run.invoker"
```

## Configuration Options

### Cron Schedule

Default: `0 2 * * *` (2 AM UTC daily)

To modify the schedule:

```bash
terraform apply \
  -var="cron_schedule=0 3 * * *"  # 3 AM UTC
```

### Batch Size Configuration

Modify in `cronService.ts`:
```typescript
this.batchProcessor = new BatchProcessor(50); // 50 channels per batch
```

### Quota Management

Monitor YouTube API quota usage:
- Default daily limit: 10,000 quota units
- Channels list: 1 unit per 50 channels
- Videos list: 1 unit per 50 videos
- Playlist items: 1 unit per request

## Monitoring and Alerts

### Cloud Logging

Monitor cron execution with these log queries:

```
# Successful executions
jsonPayload.message="CRON_EXECUTION_COMPLETE"

# Failed executions
jsonPayload.message="CRON_EXECUTION_FAILED"

# Authentication failures
jsonPayload.message="CRON_AUTH_FAILED"
```

### Metrics Dashboard

Access the monitoring dashboard:
```
https://console.cloud.google.com/monitoring/dashboards/custom/{dashboard-id}?project=your-project
```

### Alert Policies

Configured alerts:
1. **Cron Failure Alert** - Triggers on job failures
2. **Quota Warning** - Triggers at 80% API quota usage
3. **Long Execution** - Triggers for jobs > 30 minutes

## Manual Execution

### Local Testing

```bash
# Install dependencies
npm install

# Run tests
npm test

# Execute cron job locally (development)
npm run dev
# Then POST to http://localhost:3000/api/internal/cron/daily
```

### Production Manual Trigger

```bash
# Get OIDC token (requires gcloud auth)
TOKEN=$(gcloud auth print-identity-token \
  --impersonate-service-account=youtube-cron-service@your-project.iam.gserviceaccount.com \
  --audience=https://your-app-domain.com)

# Execute cron job
curl -X POST https://your-app-domain.com/api/internal/cron/daily \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json"
```

## Troubleshooting

### Common Issues

#### 1. Authentication Failures
```
Error: Invalid OIDC token
```

**Solutions:**
- Verify service account email in environment variables
- Check CRON_AUDIENCE matches app URL
- Ensure service account has token creator permissions

#### 2. API Quota Exceeded
```
Error: YouTube API quota exceeded
```

**Solutions:**
- Check quota usage in Google Cloud Console
- Reduce batch sizes temporarily
- Request quota increase if needed
- Implement quota reset detection

#### 3. Database Connection Issues
```
Error: Failed to fetch channels for update
```

**Solutions:**
- Verify DATABASE_URL environment variable
- Check database connectivity
- Review Prisma schema deployment
- Monitor database performance metrics

#### 4. Long Execution Times
```
Warning: Cron job execution > 30 minutes
```

**Solutions:**
- Review channel count and batch sizes
- Check for YouTube API rate limiting
- Monitor database query performance
- Consider splitting into multiple jobs

### Log Analysis

#### Successful Execution
```json
{
  "message": "CRON_EXECUTION_COMPLETE",
  "timestamp": "2024-01-15T02:00:00.000Z",
  "execution_time_ms": 45000,
  "channels_processed": 150,
  "videos_processed": 750,
  "quota_used": 25,
  "error_count": 0
}
```

#### Failed Execution
```json
{
  "message": "CRON_EXECUTION_FAILED",
  "timestamp": "2024-01-15T02:00:00.000Z",
  "error_type": "YouTubeServiceError",
  "error_message": "Quota exceeded",
  "execution_time_ms": 5000
}
```

## Performance Optimization

### Batch Size Tuning

Optimal batch sizes by operation:
- Channel stats: 50 channels (YouTube API limit)
- Video details: 50 videos (YouTube API limit)
- Database operations: 100-500 records

### Database Optimization

```sql
-- Create indexes for performance
CREATE INDEX CONCURRENTLY idx_channel_daily_stats_channel_date 
ON channel_daily_stats(channel_id, date DESC);

CREATE INDEX CONCURRENTLY idx_channel_metrics_calculated_at 
ON channel_metrics(calculated_at DESC);
```

### Memory Management

Monitor memory usage during execution:
- Channel data: ~1KB per channel
- Video data: ~2KB per video
- Batch processing: Linear memory growth

## Maintenance

### Weekly Tasks

1. Review execution logs for patterns
2. Monitor quota usage trends
3. Check database performance metrics
4. Review error rates and types

### Monthly Tasks

1. Update revenue master RPM data
2. Review and tune batch sizes
3. Archive old daily stats data
4. Update alert thresholds if needed

### Quarterly Tasks

1. Review cron execution schedule optimization
2. Analyze cost and performance trends
3. Update documentation and runbooks
4. Plan capacity for growth

## Security

### OIDC Token Security

- Tokens are short-lived (1 hour expiration)
- Audience validation prevents token reuse
- Service account has minimal required permissions
- Rate limiting prevents token abuse

### API Key Protection

- YouTube API key stored in environment variables
- Key rotation supported via configuration update
- Quota monitoring prevents unexpected usage
- Key usage logged for audit

## Support

For issues and questions:

1. **Check Logs**: Start with Cloud Logging queries
2. **Monitor Dashboard**: Review metrics and alerts
3. **Manual Test**: Try manual execution
4. **Documentation**: Review this guide and code comments
5. **Issue Tracking**: Create detailed bug reports

## References

- [Cloud Scheduler Documentation](https://cloud.google.com/scheduler/docs)
- [YouTube Data API v3](https://developers.google.com/youtube/v3)
- [OIDC Authentication](https://cloud.google.com/scheduler/docs/http-target-auth#add-oidc-token)
- [Cloud Monitoring](https://cloud.google.com/monitoring/docs)