#!/bin/bash

# Cloud Run Deployment Script for YouTube Analytics SaaS
# Deploys the application to Google Cloud Run

set -e

echo "☁️ Deploying YouTube Analytics SaaS to Google Cloud Run"
echo "======================================================"

# Default values
SERVICE_NAME="youtube-analytics-saas"
REGION="us-central1"
MIN_INSTANCES=0
MAX_INSTANCES=10
MEMORY="1Gi"
CPU=1
TIMEOUT="300s"
CONCURRENCY=100

# Check if gcloud is installed and authenticated
if ! command -v gcloud &> /dev/null; then
    echo "❌ gcloud CLI is not installed. Please install it first."
    echo "Visit: https://cloud.google.com/sdk/docs/install"
    exit 1
fi

# Check if authenticated
if ! gcloud auth list --filter=status:ACTIVE --format="value(account)" | grep -q .; then
    echo "❌ Not authenticated with gcloud. Please run:"
    echo "   gcloud auth login"
    exit 1
fi

# Get current project
PROJECT_ID=$(gcloud config get-value project)
if [ -z "$PROJECT_ID" ]; then
    echo "❌ No GCP project set. Please run:"
    echo "   gcloud config set project YOUR_PROJECT_ID"
    exit 1
fi

echo "📋 Deployment Configuration:"
echo "  Project ID:     ${PROJECT_ID}"
echo "  Service Name:   ${SERVICE_NAME}"
echo "  Region:         ${REGION}"
echo "  Memory:         ${MEMORY}"
echo "  CPU:            ${CPU}"
echo "  Min Instances:  ${MIN_INSTANCES}"
echo "  Max Instances:  ${MAX_INSTANCES}"
echo ""

# Enable required APIs
echo "🔧 Ensuring required APIs are enabled..."
gcloud services enable \
    cloudbuild.googleapis.com \
    run.googleapis.com \
    sql-component.googleapis.com \
    sqladmin.googleapis.com \
    secretmanager.googleapis.com \
    --project="$PROJECT_ID"

# Build and deploy using Cloud Build
echo "🏗️ Building and deploying with Cloud Build..."

gcloud run deploy "$SERVICE_NAME" \
    --source . \
    --platform managed \
    --region "$REGION" \
    --allow-unauthenticated \
    --memory "$MEMORY" \
    --cpu "$CPU" \
    --min-instances "$MIN_INSTANCES" \
    --max-instances "$MAX_INSTANCES" \
    --timeout "$TIMEOUT" \
    --concurrency "$CONCURRENCY" \
    --set-env-vars "NODE_ENV=production" \
    --project "$PROJECT_ID"

if [ $? -eq 0 ]; then
    echo ""
    echo "✅ Deployment successful!"
    
    # Get the service URL
    SERVICE_URL=$(gcloud run services describe "$SERVICE_NAME" \
        --region "$REGION" \
        --project "$PROJECT_ID" \
        --format "value(status.url)")
    
    echo ""
    echo "🌐 Service URL: $SERVICE_URL"
    echo ""
    echo "📊 Service Status:"
    gcloud run services describe "$SERVICE_NAME" \
        --region "$REGION" \
        --project "$PROJECT_ID" \
        --format "table(metadata.name,status.url,status.conditions[0].type:label=READY)"
    
    echo ""
    echo "📋 Next Steps:"
    echo "  1. Configure environment variables in Cloud Run:"
    echo "     gcloud run services update $SERVICE_NAME --region $REGION --set-env-vars KEY=VALUE"
    echo ""
    echo "  2. Setup Cloud SQL connection if not already configured"
    echo ""
    echo "  3. Configure custom domain (optional):"
    echo "     gcloud run domain-mappings create --service $SERVICE_NAME --domain your-domain.com"
    echo ""
    echo "  4. Setup Cloud Scheduler for cron jobs:"
    echo "     Check scripts/setup-cron.sh"
    
else
    echo "❌ Deployment failed"
    exit 1
fi