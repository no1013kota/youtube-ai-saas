#!/bin/bash

# Docker Build Script for YouTube Analytics SaaS
# Builds optimized Docker image for production deployment

set -e

echo "🐳 Building Docker image for YouTube Analytics SaaS"
echo "=================================================="

# Default values
IMAGE_NAME="youtube-analytics-saas"
TAG="latest"
PLATFORM="linux/amd64"
BUILD_CONTEXT="."

# Parse command line arguments
while [[ $# -gt 0 ]]; do
  case $1 in
    -n|--name)
      IMAGE_NAME="$2"
      shift 2
      ;;
    -t|--tag)
      TAG="$2"
      shift 2
      ;;
    -p|--platform)
      PLATFORM="$2"
      shift 2
      ;;
    --no-cache)
      NO_CACHE="--no-cache"
      shift
      ;;
    -h|--help)
      echo "Usage: $0 [OPTIONS]"
      echo ""
      echo "Options:"
      echo "  -n, --name IMAGE_NAME     Docker image name (default: youtube-analytics-saas)"
      echo "  -t, --tag TAG             Docker image tag (default: latest)"
      echo "  -p, --platform PLATFORM   Target platform (default: linux/amd64)"
      echo "  --no-cache               Build without using cache"
      echo "  -h, --help               Show this help message"
      echo ""
      echo "Examples:"
      echo "  $0                        # Build with defaults"
      echo "  $0 -t v1.0.0              # Build with specific tag"
      echo "  $0 -n my-app -t production # Build with custom name and tag"
      exit 0
      ;;
    *)
      echo "Unknown option: $1"
      exit 1
      ;;
  esac
done

FULL_IMAGE_NAME="${IMAGE_NAME}:${TAG}"

echo "📋 Build Configuration:"
echo "  Image Name: ${FULL_IMAGE_NAME}"
echo "  Platform:   ${PLATFORM}"
echo "  Context:    ${BUILD_CONTEXT}"
echo ""

# Check if Dockerfile exists
if [ ! -f Dockerfile ]; then
    echo "❌ Dockerfile not found in current directory"
    exit 1
fi

# Check if package.json exists
if [ ! -f package.json ]; then
    echo "❌ package.json not found in current directory"
    exit 1
fi

echo "🔨 Starting Docker build..."

# Build the Docker image
docker build \
  --platform="${PLATFORM}" \
  ${NO_CACHE} \
  -t "${FULL_IMAGE_NAME}" \
  "${BUILD_CONTEXT}"

if [ $? -eq 0 ]; then
    echo ""
    echo "✅ Docker image built successfully!"
    echo "   Image: ${FULL_IMAGE_NAME}"
    echo ""
    echo "📊 Image Details:"
    docker images "${IMAGE_NAME}" --format "table {{.Repository}}\t{{.Tag}}\t{{.Size}}\t{{.CreatedAt}}"
    echo ""
    echo "🚀 To run the container:"
    echo "   docker run -p 3000:3000 ${FULL_IMAGE_NAME}"
    echo ""
    echo "🔍 To inspect the image:"
    echo "   docker inspect ${FULL_IMAGE_NAME}"
    echo ""
    echo "📤 To push to registry (configure your registry first):"
    echo "   docker tag ${FULL_IMAGE_NAME} your-registry/${FULL_IMAGE_NAME}"
    echo "   docker push your-registry/${FULL_IMAGE_NAME}"
else
    echo "❌ Docker build failed"
    exit 1
fi