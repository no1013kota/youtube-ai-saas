#!/bin/bash

# Deployment script for YouTube AI SaaS
# This script builds and deploys the application to Google Cloud Run

set -e

# Configuration
PROJECT_ID="${PROJECT_ID:-$(gcloud config get-value project)}"
REGION="${REGION:-us-central1}"
SERVICE_NAME="${SERVICE_NAME:-youtube-ai-saas}"
IMAGE_TAG="${IMAGE_TAG:-latest}"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}🚀 Deploying YouTube AI SaaS to Google Cloud Run${NC}"
echo -e "${BLUE}Project ID: $PROJECT_ID${NC}"
echo -e "${BLUE}Region: $REGION${NC}"
echo -e "${BLUE}Service: $SERVICE_NAME${NC}"

# Check if project ID is set
if [ -z "$PROJECT_ID" ]; then
    echo -e "${RED}❌ PROJECT_ID is not set. Please set it as environment variable or configure gcloud.${NC}"
    exit 1
fi

# Check if gcloud is authenticated
if ! gcloud auth list --filter=status:ACTIVE --format="value(account)" | head -n 1 > /dev/null; then
    echo -e "${RED}❌ No active gcloud authentication found. Please run 'gcloud auth login'${NC}"
    exit 1
fi

# Function to check if command exists
command_exists() {
    command -v "$1" >/dev/null 2>&1
}

# Check required tools
echo -e "${YELLOW}🔍 Checking required tools...${NC}"
if ! command_exists gcloud; then
    echo -e "${RED}❌ gcloud CLI not found. Please install Google Cloud SDK.${NC}"
    exit 1
fi

if ! command_exists docker; then
    echo -e "${RED}❌ Docker not found. Please install Docker.${NC}"
    exit 1
fi

echo -e "${GREEN}✅ All required tools found${NC}"

# Set the project
echo -e "${YELLOW}🏗️ Setting up project...${NC}"
gcloud config set project $PROJECT_ID

# Build and deploy using Cloud Build
echo -e "${YELLOW}🏗️ Building and deploying with Cloud Build...${NC}"
if gcloud builds submit --config cloudbuild.yaml --substitutions _REGION=$REGION; then
    echo -e "${GREEN}✅ Build and deployment completed successfully!${NC}"
else
    echo -e "${RED}❌ Build failed. Trying local build and push...${NC}"
    
    # Fallback to local build
    echo -e "${YELLOW}🐳 Building Docker image locally...${NC}"
    docker build -t gcr.io/$PROJECT_ID/$SERVICE_NAME:$IMAGE_TAG .
    
    echo -e "${YELLOW}📤 Pushing Docker image...${NC}"
    docker push gcr.io/$PROJECT_ID/$SERVICE_NAME:$IMAGE_TAG
    
    echo -e "${YELLOW}🚀 Deploying to Cloud Run...${NC}"
    gcloud run deploy $SERVICE_NAME \
        --image gcr.io/$PROJECT_ID/$SERVICE_NAME:$IMAGE_TAG \
        --region $REGION \
        --platform managed \
        --allow-unauthenticated \
        --port 3000 \
        --memory 1Gi \
        --cpu 1 \
        --max-instances 10 \
        --set-env-vars NODE_ENV=production \
        --set-secrets DATABASE_URL=database-url:latest \
        --set-secrets NEXTAUTH_SECRET=nextauth-secret:latest \
        --set-secrets YOUTUBE_API_KEY=youtube-api-key:latest \
        --set-secrets SENDGRID_API_KEY=sendgrid-api-key:latest \
        --service-account youtube-ai-saas-run@$PROJECT_ID.iam.gserviceaccount.com \
        --vpc-connector youtube-ai-saas-connector
    
    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✅ Deployment completed successfully!${NC}"
    else
        echo -e "${RED}❌ Deployment failed${NC}"
        exit 1
    fi
fi

# Get the service URL
echo -e "${YELLOW}🔍 Getting service URL...${NC}"
SERVICE_URL=$(gcloud run services describe $SERVICE_NAME --region=$REGION --format="value(status.url)")

if [ ! -z "$SERVICE_URL" ]; then
    echo -e "${GREEN}🎉 Deployment successful!${NC}"
    echo -e "${GREEN}Service URL: $SERVICE_URL${NC}"
    
    # Test the deployment
    echo -e "${YELLOW}🧪 Testing deployment...${NC}"
    if curl -s -o /dev/null -w "%{http_code}" $SERVICE_URL | grep -q "200\|301\|302"; then
        echo -e "${GREEN}✅ Service is responding${NC}"
    else
        echo -e "${YELLOW}⚠️ Service may still be starting up. Check logs with:${NC}"
        echo -e "${YELLOW}gcloud logging read \"resource.type=cloud_run_revision AND resource.labels.service_name=$SERVICE_NAME\" --limit 50${NC}"
    fi
else
    echo -e "${RED}❌ Could not retrieve service URL${NC}"
    exit 1
fi

echo ""
echo -e "${BLUE}📊 Useful commands:${NC}"
echo -e "${BLUE}View logs: gcloud logging tail \"resource.type=cloud_run_revision AND resource.labels.service_name=$SERVICE_NAME\"${NC}"
echo -e "${BLUE}Check service: gcloud run services describe $SERVICE_NAME --region=$REGION${NC}"
echo -e "${BLUE}Open in browser: open $SERVICE_URL${NC}"
echo ""
echo -e "${GREEN}🎉 Deployment complete!${NC}"