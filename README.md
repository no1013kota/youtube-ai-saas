# YouTube Analytics SaaS

A comprehensive SaaS platform for YouTube creators to analyze channel metrics, track growth trends, and conduct competitive research. Built with Next.js 14, TypeScript, Prisma, and deployed on Google Cloud Platform.

## 🚀 Features

- **Channel Analytics Dashboard** - Visualize subscriber counts, view counts, and growth metrics
- **Competitive Research** - Discover and analyze competitor channels
- **30-Day Trend Tracking** - Monitor growth patterns and performance changes
- **Video & Shorts Analysis** - Separate analytics for regular videos and YouTube Shorts
- **Favorites System** - Save and monitor important channels
- **Pro Features** - Advanced filtering and revenue estimation
- **Automated Data Updates** - Daily refresh via scheduled cron jobs

## 🏗️ Tech Stack

- **Frontend & Backend**: Next.js 14 with App Router, TypeScript
- **Database**: PostgreSQL with Prisma ORM
- **Hosting**: Google Cloud Run
- **Authentication**: NextAuth.js
- **Styling**: Tailwind CSS
- **Email**: SendGrid
- **Data Source**: YouTube Data API v3
- **Containerization**: Docker with multi-stage builds

## 📋 Prerequisites

Before you begin, ensure you have the following installed:

- [Node.js 18+](https://nodejs.org/)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/)
- [Git](https://git-scm.com/)

### Required API Keys

You'll need the following API keys for full functionality:

1. **YouTube Data API v3 Key**
   - Go to [Google Cloud Console](https://console.cloud.google.com/)
   - Enable YouTube Data API v3
   - Create credentials (API key)

2. **SendGrid API Key** (for email functionality)
   - Sign up at [SendGrid](https://sendgrid.com/)
   - Create an API key in Settings > API Keys

## 🛠️ Development Setup

### Option 1: Quick Start with Docker (Recommended)

1. **Clone the repository**
   ```bash
   git clone https://github.com/your-username/youtube-analytics-saas.git
   cd youtube-analytics-saas
   ```

2. **Run the setup script**
   ```bash
   ./scripts/dev-setup.sh
   ```
   
   This script will:
   - Check Docker installation
   - Create `.env.local` from `.env.example`
   - Start PostgreSQL and Redis containers
   - Set up the database schema
   - Guide you through the configuration

3. **Configure environment variables**
   
   Edit `.env.local` and add your API keys:
   ```env
   YOUTUBE_API_KEY="your-youtube-api-key-here"
   SENDGRID_API_KEY="your-sendgrid-api-key-here"
   NEXTAUTH_SECRET="your-nextauth-secret-key-here"
   ```

4. **Start the development server**
   ```bash
   npm run dev
   ```

### Option 2: Manual Setup

1. **Clone and install dependencies**
   ```bash
   git clone https://github.com/your-username/youtube-analytics-saas.git
   cd youtube-analytics-saas
   npm install
   ```

2. **Start the database**
   ```bash
   docker-compose up -d postgres redis
   ```

3. **Set up environment variables**
   ```bash
   cp .env.example .env.local
   # Edit .env.local with your configuration
   ```

4. **Set up the database**
   ```bash
   npx prisma generate
   npx prisma db push
   npx prisma db seed  # If seed file exists
   ```

5. **Start the development server**
   ```bash
   npm run dev
   ```

## 🌐 Available Services

When running locally, you can access:

- **Next.js Application**: http://localhost:3000
- **Database Admin (Adminer)**: http://localhost:8080
- **PostgreSQL**: localhost:5432
- **Redis**: localhost:6379

### Default Database Credentials (Development)

- Host: localhost
- Port: 5432
- Database: youtube_analytics
- Username: postgres
- Password: postgres123

## 🔧 Development Commands

```bash
# Start development server
npm run dev

# Build for production
npm run build

# Start production server
npm start

# Run tests
npm test

# Run linting
npm run lint

# Format code
npm run format

# Database commands
npx prisma studio          # Open Prisma Studio
npx prisma generate        # Generate Prisma client
npx prisma db push         # Push schema changes
npx prisma migrate dev     # Create and apply migration
npx prisma db seed         # Run seed script
```

## 🐳 Docker Commands

```bash
# Start all services
docker-compose up

# Start services in background
docker-compose up -d

# Stop all services
docker-compose down

# View logs
docker-compose logs -f

# Rebuild and start
docker-compose up --build

# Build production image
./scripts/docker-build.sh

# Build with custom tag
./scripts/docker-build.sh -t v1.0.0
```

## ☁️ Deployment

### Deploy to Google Cloud Run

1. **Prerequisites**
   - [Google Cloud SDK](https://cloud.google.com/sdk/docs/install)
   - GCP project with billing enabled
   - Required APIs enabled (Cloud Run, Cloud SQL, Secret Manager)

2. **Configure GCP**
   ```bash
   gcloud auth login
   gcloud config set project YOUR_PROJECT_ID
   ```

3. **Set up Cloud SQL** (optional, for production database)
   ```bash
   # Create Cloud SQL instance
   gcloud sql instances create youtube-analytics-db \
     --database-version=POSTGRES_15 \
     --tier=db-f1-micro \
     --region=us-central1
   
   # Create database
   gcloud sql databases create youtube_analytics \
     --instance=youtube-analytics-db
   ```

4. **Deploy using the script**
   ```bash
   ./scripts/deploy.sh
   ```

5. **Set up scheduled jobs**
   ```bash
   ./scripts/setup-cron.sh
   ```

### Manual Deployment

```bash
# Build and deploy
gcloud builds submit --tag gcr.io/YOUR_PROJECT_ID/youtube-analytics-saas

# Deploy to Cloud Run
gcloud run deploy youtube-analytics-saas \
  --image gcr.io/YOUR_PROJECT_ID/youtube-analytics-saas \
  --region us-central1 \
  --allow-unauthenticated
```

## 🔐 Environment Variables

### Required Variables

| Variable | Description | Example |
|----------|-------------|---------|
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://user:pass@localhost:5432/db` |
| `NEXTAUTH_SECRET` | Secret for NextAuth.js | Random 32+ character string |
| `YOUTUBE_API_KEY` | YouTube Data API v3 key | `AIza...` |
| `SENDGRID_API_KEY` | SendGrid API key for emails | `SG.xxx` |

### Optional Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `REDIS_URL` | Redis connection string | `redis://localhost:6379` |
| `NODE_ENV` | Environment mode | `development` |
| `PORT` | Server port | `3000` |

### Production Variables (Cloud Run)

| Variable | Description |
|----------|-------------|
| `CLOUD_SQL_CONNECTION_NAME` | Cloud SQL instance connection |
| `GCP_PROJECT_ID` | Google Cloud project ID |

## 📁 Project Structure

```
youtube-analytics-saas/
├── app/                    # Next.js 14 app directory
│   ├── api/               # API routes
│   ├── components/        # React components
│   └── (pages)/          # Page components
├── lib/                   # Utility functions
├── prisma/               # Database schema and migrations
│   ├── schema.prisma     # Database schema
│   └── migrations/       # Migration files
├── public/               # Static assets
├── scripts/              # Development and deployment scripts
│   ├── dev-setup.sh      # Development environment setup
│   ├── docker-build.sh   # Docker build script
│   ├── deploy.sh         # Cloud Run deployment
│   └── setup-cron.sh     # Cloud Scheduler setup
├── docker-compose.yml    # Local development environment
├── Dockerfile           # Production container configuration
├── cloudbuild.yaml      # Cloud Build configuration
└── .env.example         # Environment variables template
```

## 🧪 Testing

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm run test:coverage

# Run E2E tests (if configured)
npm run test:e2e
```

## 🚀 Production Checklist

Before deploying to production, ensure:

- [ ] All environment variables are properly configured
- [ ] Database migrations are up to date
- [ ] API keys are stored in Secret Manager (not environment files)
- [ ] HTTPS is enabled (automatic with Cloud Run)
- [ ] Error monitoring is configured
- [ ] Backup strategy is in place for database
- [ ] Rate limiting is properly configured
- [ ] CORS settings are appropriate for your domain

## 🐛 Troubleshooting

### Common Issues

1. **Docker build fails**
   ```bash
   # Clear Docker cache and rebuild
   docker system prune -f
   ./scripts/docker-build.sh --no-cache
   ```

2. **Database connection errors**
   ```bash
   # Check if PostgreSQL is running
   docker-compose ps postgres
   
   # Restart database service
   docker-compose restart postgres
   ```

3. **Prisma client issues**
   ```bash
   # Regenerate Prisma client
   npx prisma generate
   
   # Reset database (development only)
   npx prisma db push --force-reset
   ```

4. **Environment variable issues**
   ```bash
   # Check if .env.local exists and has correct values
   cat .env.local
   
   # Verify environment variables are loaded
   npm run dev
   ```

### Getting Help

- Check the [Issues](https://github.com/your-username/youtube-analytics-saas/issues) page
- Review the [documentation](docs/)
- Contact the development team

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📮 Contact

- Project Link: [https://github.com/your-username/youtube-analytics-saas](https://github.com/your-username/youtube-analytics-saas)
- Issues: [https://github.com/your-username/youtube-analytics-saas/issues](https://github.com/your-username/youtube-analytics-saas/issues)

---

**Happy coding! 🚀**