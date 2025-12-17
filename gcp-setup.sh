#!/bin/bash

# GCP Infrastructure Setup Script for YouTube AI SaaS
# Run this script to provision all required GCP resources

set -e

# Configuration
PROJECT_ID="${PROJECT_ID:-youtube-ai-saas-$(date +%s)}"
REGION="${REGION:-us-central1}"
ZONE="${ZONE:-us-central1-a}"
DB_INSTANCE_NAME="${DB_INSTANCE_NAME:-youtube-ai-saas-db}"
DB_NAME="${DB_NAME:-youtube_ai_saas}"
DB_USER="${DB_USER:-postgres}"
SERVICE_NAME="${SERVICE_NAME:-youtube-ai-saas}"

echo "🚀 Setting up GCP infrastructure for YouTube AI SaaS"
echo "Project ID: $PROJECT_ID"
echo "Region: $REGION"
echo "Zone: $ZONE"

# Check if gcloud is installed
if ! command -v gcloud &> /dev/null; then
    echo "❌ gcloud CLI not found. Please install Google Cloud SDK first."
    echo "Visit: https://cloud.google.com/sdk/docs/install"
    exit 1
fi

# Create GCP project
echo "📋 Creating GCP project..."
gcloud projects create $PROJECT_ID --name="YouTube AI SaaS" || echo "Project already exists"

# Set the project
gcloud config set project $PROJECT_ID

# Enable billing (requires manual billing account setup)
echo "💳 Please ensure billing is enabled for project $PROJECT_ID"
echo "Visit: https://console.cloud.google.com/billing/linkedaccount?project=$PROJECT_ID"
read -p "Press Enter once billing is enabled..."

# Enable required APIs
echo "🔌 Enabling required APIs..."
gcloud services enable \
    cloudsql.googleapis.com \
    sqladmin.googleapis.com \
    run.googleapis.com \
    secretmanager.googleapis.com \
    cloudbuild.googleapis.com \
    containerregistry.googleapis.com \
    compute.googleapis.com \
    servicenetworking.googleapis.com \
    vpcaccess.googleapis.com

# Create service account for Cloud Run
echo "👤 Creating service accounts..."
gcloud iam service-accounts create youtube-ai-saas-run \
    --display-name="YouTube AI SaaS Cloud Run Service Account" \
    --description="Service account for Cloud Run application" || echo "Service account already exists"

# Grant necessary permissions to service account
echo "🔐 Setting up IAM permissions..."
gcloud projects add-iam-policy-binding $PROJECT_ID \
    --member="serviceAccount:youtube-ai-saas-run@$PROJECT_ID.iam.gserviceaccount.com" \
    --role="roles/cloudsql.client"

gcloud projects add-iam-policy-binding $PROJECT_ID \
    --member="serviceAccount:youtube-ai-saas-run@$PROJECT_ID.iam.gserviceaccount.com" \
    --role="roles/secretmanager.secretAccessor"

# Create VPC for private networking
echo "🌐 Setting up VPC and networking..."
gcloud compute networks create youtube-ai-saas-vpc \
    --subnet-mode=custom || echo "VPC already exists"

gcloud compute networks subnets create youtube-ai-saas-subnet \
    --network=youtube-ai-saas-vpc \
    --range=10.0.0.0/24 \
    --region=$REGION || echo "Subnet already exists"

# Create private connection for Cloud SQL
gcloud compute addresses create google-managed-services-youtube-ai-saas-vpc \
    --global \
    --purpose=VPC_PEERING \
    --prefix-length=16 \
    --network=youtube-ai-saas-vpc || echo "Private IP range already exists"

gcloud services vpc-peerings connect \
    --service=servicenetworking.googleapis.com \
    --ranges=google-managed-services-youtube-ai-saas-vpc \
    --network=youtube-ai-saas-vpc \
    --project=$PROJECT_ID || echo "VPC peering already exists"

# Create VPC connector for Cloud Run
gcloud compute networks vpc-access connectors create youtube-ai-saas-connector \
    --region=$REGION \
    --subnet=youtube-ai-saas-subnet \
    --subnet-project=$PROJECT_ID \
    --min-instances=2 \
    --max-instances=10 || echo "VPC connector already exists"

# Create Cloud SQL instance
echo "🗄️ Creating Cloud SQL instance..."
gcloud sql instances create $DB_INSTANCE_NAME \
    --database-version=POSTGRES_15 \
    --tier=db-f1-micro \
    --region=$REGION \
    --network=projects/$PROJECT_ID/global/networks/youtube-ai-saas-vpc \
    --no-assign-ip \
    --storage-size=10GB \
    --storage-type=SSD \
    --storage-auto-increase \
    --backup-start-time=02:00 \
    --enable-bin-log \
    --maintenance-window-day=SUN \
    --maintenance-window-hour=03 || echo "Cloud SQL instance already exists"

# Set up database user
echo "👤 Setting up database user..."
DB_PASSWORD=$(openssl rand -base64 32)
gcloud sql users set-password postgres \
    --instance=$DB_INSTANCE_NAME \
    --password=$DB_PASSWORD || echo "User password already set"

# Create database
echo "📊 Creating database..."
gcloud sql databases create $DB_NAME \
    --instance=$DB_INSTANCE_NAME || echo "Database already exists"

# Get the private IP of Cloud SQL instance
echo "🔍 Getting Cloud SQL private IP..."
DB_PRIVATE_IP=$(gcloud sql instances describe $DB_INSTANCE_NAME \
    --format="value(ipAddresses[0].ipAddress)")

echo "Database private IP: $DB_PRIVATE_IP"

# Create Secret Manager secrets
echo "🔒 Creating secrets in Secret Manager..."

# Database URL secret
DATABASE_URL="postgresql://postgres:$DB_PASSWORD@$DB_PRIVATE_IP:5432/$DB_NAME?sslmode=require"
echo -n "$DATABASE_URL" | gcloud secrets create database-url \
    --data-file=- || echo "database-url secret already exists"

# NextAuth secret
NEXTAUTH_SECRET=$(openssl rand -base64 32)
echo -n "$NEXTAUTH_SECRET" | gcloud secrets create nextauth-secret \
    --data-file=- || echo "nextauth-secret already exists"

# Placeholder secrets
echo -n "your-youtube-api-key-here" | gcloud secrets create youtube-api-key \
    --data-file=- || echo "youtube-api-key secret already exists"

echo -n "your-sendgrid-api-key-here" | gcloud secrets create sendgrid-api-key \
    --data-file=- || echo "sendgrid-api-key secret already exists"

# Create Cloud Run service (placeholder)
echo "🚀 Creating Cloud Run service..."
gcloud run deploy $SERVICE_NAME \
    --image=gcr.io/cloudrun/hello \
    --region=$REGION \
    --platform=managed \
    --allow-unauthenticated \
    --port=8080 \
    --memory=512Mi \
    --cpu=1 \
    --max-instances=10 \
    --service-account=youtube-ai-saas-run@$PROJECT_ID.iam.gserviceaccount.com \
    --vpc-connector=youtube-ai-saas-connector || echo "Cloud Run service already exists"

# Setup Cloud Build trigger (optional)
echo "🏗️ Setting up Cloud Build..."
echo "To connect to your GitHub repository, visit:"
echo "https://console.cloud.google.com/cloud-build/triggers?project=$PROJECT_ID"

echo ""
echo "✅ GCP Infrastructure setup complete!"
echo ""
echo "📋 Summary:"
echo "- Project ID: $PROJECT_ID"
echo "- Cloud SQL Instance: $DB_INSTANCE_NAME"
echo "- Database Private IP: $DB_PRIVATE_IP"
echo "- Database Name: $DB_NAME"
echo "- Cloud Run Service: $SERVICE_NAME"
echo "- Region: $REGION"
echo ""
echo "🔐 Secrets created:"
echo "- database-url (contains full connection string)"
echo "- nextauth-secret (generated)"
echo "- youtube-api-key (placeholder - update with real key)"
echo "- sendgrid-api-key (placeholder - update with real key)"
echo ""
echo "🚀 Next steps:"
echo "1. Update placeholder secrets with real API keys"
echo "2. Connect Cloud Build to your GitHub repository"
echo "3. Deploy your application using: gcloud builds submit"
echo ""
echo "📖 Environment variables for local development:"
echo "DATABASE_URL=\"$DATABASE_URL\""
echo "NEXTAUTH_SECRET=\"$NEXTAUTH_SECRET\""