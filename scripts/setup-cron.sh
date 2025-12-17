#!/bin/bash

# Cloud Scheduler Setup Script for YouTube Analytics SaaS
# Creates cron jobs for daily data updates

set -e

echo "⏰ Setting up Cloud Scheduler for YouTube Analytics SaaS"
echo "======================================================="

# Configuration
JOB_NAME="youtube-analytics-daily-update"
SCHEDULE="0 2 * * *"  # Daily at 2 AM UTC
TIME_ZONE="UTC"
DESCRIPTION="Daily update job for YouTube channel analytics data"

# Get current project
PROJECT_ID=$(gcloud config get-value project)
if [ -z "$PROJECT_ID" ]; then
    echo "❌ No GCP project set. Please run:"
    echo "   gcloud config set project YOUR_PROJECT_ID"
    exit 1
fi

# Get Cloud Run service URL
SERVICE_NAME="youtube-analytics-saas"
REGION="us-central1"

echo "📋 Getting Cloud Run service URL..."
SERVICE_URL=$(gcloud run services describe "$SERVICE_NAME" \
    --region "$REGION" \
    --project "$PROJECT_ID" \
    --format "value(status.url)" 2>/dev/null)

if [ -z "$SERVICE_URL" ]; then
    echo "❌ Could not find Cloud Run service '$SERVICE_NAME' in region '$REGION'"
    echo "Please deploy the service first using scripts/deploy.sh"
    exit 1
fi

CRON_ENDPOINT="${SERVICE_URL}/api/internal/cron/daily"

echo "📋 Cron Job Configuration:"
echo "  Job Name:        ${JOB_NAME}"
echo "  Schedule:        ${SCHEDULE} (${TIME_ZONE})"
echo "  Target URL:      ${CRON_ENDPOINT}"
echo "  Description:     ${DESCRIPTION}"
echo ""

# Enable Cloud Scheduler API
echo "🔧 Enabling Cloud Scheduler API..."
gcloud services enable cloudscheduler.googleapis.com --project="$PROJECT_ID"

# Create service account for Cloud Scheduler if it doesn't exist
SERVICE_ACCOUNT_NAME="cloud-scheduler-sa"
SERVICE_ACCOUNT_EMAIL="${SERVICE_ACCOUNT_NAME}@${PROJECT_ID}.iam.gserviceaccount.com"

echo "👤 Checking service account..."
if ! gcloud iam service-accounts describe "$SERVICE_ACCOUNT_EMAIL" --project="$PROJECT_ID" &>/dev/null; then
    echo "Creating service account for Cloud Scheduler..."
    gcloud iam service-accounts create "$SERVICE_ACCOUNT_NAME" \
        --display-name="Cloud Scheduler Service Account" \
        --description="Service account for Cloud Scheduler to invoke Cloud Run services" \
        --project="$PROJECT_ID"
    
    # Grant Cloud Run Invoker role
    gcloud projects add-iam-policy-binding "$PROJECT_ID" \
        --member="serviceAccount:${SERVICE_ACCOUNT_EMAIL}" \
        --role="roles/run.invoker"
else
    echo "✅ Service account already exists"
fi

# Delete existing job if it exists
if gcloud scheduler jobs describe "$JOB_NAME" --location="$REGION" --project="$PROJECT_ID" &>/dev/null; then
    echo "🗑️  Deleting existing cron job..."
    gcloud scheduler jobs delete "$JOB_NAME" \
        --location="$REGION" \
        --project="$PROJECT_ID" \
        --quiet
fi

# Create the cron job
echo "⏰ Creating Cloud Scheduler job..."
gcloud scheduler jobs create http "$JOB_NAME" \
    --location="$REGION" \
    --schedule="$SCHEDULE" \
    --time-zone="$TIME_ZONE" \
    --uri="$CRON_ENDPOINT" \
    --http-method=POST \
    --oidc-service-account-email="$SERVICE_ACCOUNT_EMAIL" \
    --description="$DESCRIPTION" \
    --project="$PROJECT_ID"

if [ $? -eq 0 ]; then
    echo ""
    echo "✅ Cloud Scheduler job created successfully!"
    echo ""
    echo "📊 Job Details:"
    gcloud scheduler jobs describe "$JOB_NAME" \
        --location="$REGION" \
        --project="$PROJECT_ID" \
        --format="table(name,schedule,timeZone,state)"
    
    echo ""
    echo "🔍 To view job details:"
    echo "   gcloud scheduler jobs describe $JOB_NAME --location=$REGION"
    echo ""
    echo "🚀 To run job manually (for testing):"
    echo "   gcloud scheduler jobs run $JOB_NAME --location=$REGION"
    echo ""
    echo "📋 To view job logs:"
    echo "   gcloud logging read 'resource.type=\"cloud_scheduler_job\" AND resource.labels.job_id=\"$JOB_NAME\"' --limit=50"
    echo ""
    echo "⚠️  Remember to:"
    echo "   1. Implement /api/internal/cron/daily endpoint in your Next.js app"
    echo "   2. Add CRON_SECRET environment variable to your Cloud Run service"
    echo "   3. Test the cron endpoint manually before relying on the schedule"
    
else
    echo "❌ Failed to create Cloud Scheduler job"
    exit 1
fi