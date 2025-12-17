# GCP Infrastructure Documentation

## Overview

This document describes the Google Cloud Platform infrastructure setup for the YouTube AI SaaS application. The infrastructure includes Cloud Run for application hosting, Cloud SQL for PostgreSQL database, Secret Manager for secure configuration, and VPC networking for security.

## Architecture

```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   Cloud Build   │    │   Cloud Run      │    │  Secret Manager │
│                 │───▶│                  │◄───│                 │
│ - Build & Deploy│    │ - Next.js App    │    │ - API Keys      │
└─────────────────┘    │ - Auto Scaling   │    │ - DB Password   │
                       └──────────────────┘    └─────────────────┘
                                │                        
                                │ VPC Connector          
                       ┌────────▼──────────┐              
                       │   Private VPC     │              
                       │                   │              
                       │ ┌───────────────┐ │              
                       │ │  Cloud SQL    │ │              
                       │ │ (PostgreSQL)  │ │              
                       │ │ - Private IP  │ │              
                       │ │ - Auto Backup │ │              
                       │ └───────────────┘ │              
                       └───────────────────┘              
```

## Components

### 1. Cloud Run Service
- **Purpose**: Hosts the Next.js application
- **Configuration**: 
  - Memory: 1GB
  - CPU: 1
  - Max Instances: 10
  - Port: 3000
- **Security**: Uses dedicated service account with minimal permissions

### 2. Cloud SQL PostgreSQL
- **Version**: PostgreSQL 15
- **Tier**: db-f1-micro (can be scaled up)
- **Storage**: 10GB SSD with auto-increase
- **Networking**: Private IP only (no public access)
- **Backup**: Daily backups at 2:00 AM UTC
- **Maintenance**: Sundays at 3:00 AM UTC

### 3. Secret Manager
Stores sensitive configuration securely:
- `database-url`: Full PostgreSQL connection string
- `nextauth-secret`: NextAuth.js secret key
- `youtube-api-key`: YouTube Data API key
- `sendgrid-api-key`: SendGrid email service key

### 4. VPC Network
- **Network**: `youtube-ai-saas-vpc`
- **Subnet**: `youtube-ai-saas-subnet` (10.0.0.0/24)
- **VPC Connector**: Connects Cloud Run to private resources
- **Private Service Access**: For Cloud SQL communication

### 5. IAM & Security
- **Cloud Run Service Account**: `youtube-ai-saas-run@{PROJECT_ID}.iam.gserviceaccount.com`
- **Permissions**:
  - `roles/cloudsql.client`: Access Cloud SQL
  - `roles/secretmanager.secretAccessor`: Read secrets

## Deployment

### Using Cloud Build
```bash
# Submit build
gcloud builds submit --config cloudbuild.yaml

# Or with specific tag
gcloud builds submit --tag gcr.io/$PROJECT_ID/youtube-ai-saas
```

### Manual Deployment
```bash
# Build and push image
docker build -t gcr.io/$PROJECT_ID/youtube-ai-saas .
docker push gcr.io/$PROJECT_ID/youtube-ai-saas

# Deploy to Cloud Run
gcloud run deploy youtube-ai-saas \
    --image gcr.io/$PROJECT_ID/youtube-ai-saas \
    --region us-central1 \
    --platform managed \
    --allow-unauthenticated \
    --port 3000 \
    --memory 1Gi \
    --cpu 1 \
    --max-instances 10 \
    --set-secrets DATABASE_URL=database-url:latest \
    --set-secrets NEXTAUTH_SECRET=nextauth-secret:latest \
    --set-secrets YOUTUBE_API_KEY=youtube-api-key:latest \
    --set-secrets SENDGRID_API_KEY=sendgrid-api-key:latest \
    --service-account youtube-ai-saas-run@$PROJECT_ID.iam.gserviceaccount.com \
    --vpc-connector youtube-ai-saas-connector
```

## Environment Variables

### Production (Cloud Run)
Environment variables are automatically injected from Secret Manager:
- `DATABASE_URL`: PostgreSQL connection string
- `NEXTAUTH_SECRET`: NextAuth.js secret
- `YOUTUBE_API_KEY`: YouTube Data API key
- `SENDGRID_API_KEY`: SendGrid API key
- `NODE_ENV`: Set to "production"

### Local Development
Create `.env.local` file:
```env
DATABASE_URL="postgresql://user:pass@localhost:5432/youtube_ai_saas"
NEXTAUTH_SECRET="your-local-secret"
YOUTUBE_API_KEY="your-youtube-api-key"
SENDGRID_API_KEY="your-sendgrid-api-key"
NODE_ENV="development"
```