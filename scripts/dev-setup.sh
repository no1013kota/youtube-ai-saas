#!/bin/bash

# Development Environment Setup Script
# This script helps developers get started quickly with the YouTube Analytics SaaS

set -e

echo "🚀 YouTube Analytics SaaS - Development Setup"
echo "=============================================="

# Check if Docker is installed and running
if ! command -v docker &> /dev/null; then
    echo "❌ Docker is not installed. Please install Docker first."
    echo "Visit: https://docs.docker.com/get-docker/"
    exit 1
fi

if ! docker info &> /dev/null; then
    echo "❌ Docker is not running. Please start Docker and try again."
    exit 1
fi

# Check if Docker Compose is available
if ! command -v docker-compose &> /dev/null && ! docker compose version &> /dev/null; then
    echo "❌ Docker Compose is not available. Please install Docker Compose."
    exit 1
fi

echo "✅ Docker is installed and running"

# Create .env.local if it doesn't exist
if [ ! -f .env.local ]; then
    echo "📝 Creating .env.local from .env.example"
    cp .env.example .env.local
    echo "⚠️  Please edit .env.local and add your API keys before continuing"
    echo "   Required: YOUTUBE_API_KEY, SENDGRID_API_KEY, NEXTAUTH_SECRET"
    echo ""
    read -p "Press Enter to continue after updating .env.local..."
fi

echo "🐳 Starting development environment with Docker Compose"

# Use docker compose (new) if available, otherwise fallback to docker-compose
if docker compose version &> /dev/null; then
    COMPOSE_CMD="docker compose"
else
    COMPOSE_CMD="docker-compose"
fi

# Start services
$COMPOSE_CMD up -d postgres redis

echo "⏳ Waiting for PostgreSQL to be ready..."
sleep 10

# Check if PostgreSQL is ready
until docker exec youtube-analytics-db pg_isready -U postgres; do
    echo "Waiting for PostgreSQL..."
    sleep 2
done

echo "✅ PostgreSQL is ready"

# Install Node.js dependencies if needed (for local development)
if [ -f package.json ] && [ ! -d node_modules ]; then
    echo "📦 Installing Node.js dependencies"
    npm install
fi

# Generate Prisma client and run migrations if Prisma is set up
if [ -f prisma/schema.prisma ]; then
    echo "🗄️  Setting up database schema with Prisma"
    npx prisma generate
    npx prisma db push
    
    # Run seed if available
    if [ -f prisma/seed.ts ] || [ -f prisma/seed.js ]; then
        echo "🌱 Seeding database"
        npx prisma db seed
    fi
fi

echo ""
echo "🎉 Development environment is ready!"
echo ""
echo "Available services:"
echo "  📱 Next.js App:     http://localhost:3000"
echo "  🗄️  Database Admin: http://localhost:8080 (Adminer)"
echo "  🐘 PostgreSQL:     localhost:5432"
echo "  🔴 Redis:          localhost:6379"
echo ""
echo "To start the Next.js development server:"
echo "  npm run dev"
echo ""
echo "To start all services with Docker:"
echo "  $COMPOSE_CMD up"
echo ""
echo "To stop all services:"
echo "  $COMPOSE_CMD down"
echo ""
echo "Happy coding! 🚀"