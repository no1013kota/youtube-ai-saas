---
name: youtube_list_and_search
status: backlog
created: 2025-12-17T14:45:01Z
progress: 0%
prd: .claude/prds/youtube_list_and_search.md
github: [Will be updated when synced to GitHub]
---

# Epic: YouTube List and Search

## Overview

Build a YouTube channel analytics SaaS platform as a single Next.js application on Cloud Run. The system provides public channel metrics with 30-day trends, freemium authentication with favorites, Pro-tier filtering, and automated daily data updates via YouTube Data API v3. All components (UI, API, cron) live in one codebase for rapid MVP delivery.

**Key Technical Decisions:**
- **Monolithic Next.js App:** App Router handles UI + API + cron endpoint (no microservices)
- **Derived Caching Strategy:** Pre-calculate 30-day metrics in `channel_metrics` table to optimize read performance
- **Cloud Run Single Service:** Auto-scales, minimal ops overhead
- **Prisma ORM:** Type-safe schema with automatic migrations
- **OIDC-Protected Cron:** Cloud Scheduler directly triggers cron API endpoint

## Architecture Decisions

### 1. Monolithic Next.js Architecture
**Decision:** Single Next.js application handles all concerns (UI, API routes, cron endpoint)

**Rationale:**
- Fastest MVP development with one codebase
- Shared TypeScript types between frontend/backend
- Simplified deployment (one Cloud Run service)
- Cloud Run auto-scaling handles traffic spikes
- Future migration to Cloud Run Jobs if cron grows heavy

**Trade-offs:**
- Cron runs synchronously in same container (acceptable for MVP with <500 channels)
- Future: Add sharding query params (`?shard=0&total=10`) if cron exceeds timeout

### 2. Database Design: Normalized with Derived Cache
**Decision:** Separate tables for raw time-series (`channel_daily_stats`) and aggregated metrics (`channel_metrics`)

**Rationale:**
- `channel_metrics` acts as materialized view for 30-day calculations
- Read queries avoid expensive window functions on every page load
- Daily cron updates both raw stats and aggregates atomically
- Indexes on metrics table enable fast sorting/filtering

**Implementation:**
- Daily cron: Upsert raw stats → Recalculate 30-day diffs/rates → Update metrics cache
- UI queries: Always read from `channel_metrics` (never aggregate on-the-fly)

### 3. YouTube API Integration Pattern
**Decision:** Bulk batch requests (50 channels/videos per call) with upsert logic

**Rationale:**
- Minimize quota usage (~2-3 requests per channel per day)
- `channels.list` supports batch IDs (comma-separated)
- Upsert prevents duplicates on cron re-runs
- Future: Exponential backoff for rate limit errors

**Quota Estimation (100 channels):**
- `channels.list`: 2 requests (50 per batch) × 1 quota = 2
- `playlistItems.list`: 100 requests × 1 quota = 100
- `videos.list`: 100 requests × 1 quota = 100
- **Total:** ~202 quota/day (well under 10,000 limit)

### 4. Authentication: NextAuth.js with Credentials Provider
**Decision:** Use NextAuth.js v5 with custom credentials provider (email/password)

**Rationale:**
- Industry-standard library with JWT/session management
- Built-in CSRF protection
- Easy middleware for protected routes
- Custom provider allows 6-digit email verification flow
- Pro plan check via session/JWT claims

**Flow:**
1. Signup → Store user + hashed password + verification code
2. Verify → Update `email_verified_at` → Create session
3. Login → Check `email_verified_at` → Issue JWT
4. Middleware: Protect `/api/favorites`, `/api/channels/add`

### 5. Pro Tier Enforcement
**Decision:** Server-side middleware checks `user.plan_type` from session before query execution

**Pattern:**
```typescript
// In API route
if (requiresProFeatures(queryParams) && user.plan_type !== 'pro') {
  return res.status(403).json({ error: { code: 'PRO_REQUIRED', ... }})
}
```

**Pro Features Trigger:**
- Query params: `country`, `category`, `published_from/to`, `min_sub`, `max_sub`, `min_videos`, `max_videos`, `tags`

### 6. Cron Security: OIDC Token Validation
**Decision:** Cloud Scheduler sends OIDC token; cron API validates via GCP metadata server

**Implementation:**
```typescript
// /api/internal/cron/daily
const token = req.headers.authorization?.split('Bearer ')[1]
const isValid = await verifyCloudSchedulerToken(token)
if (!isValid) return res.status(401).json({ error: 'Unauthorized' })
```

**Rationale:**
- No hardcoded secrets
- Only Cloud Scheduler can invoke cron
- GCP-native authentication

### 7. Frontend Stack: React Server Components + Client Islands
**Decision:** App Router with RSC for data-heavy pages, client components for interactivity

**Pattern:**
- Dashboard/Detail pages: RSC fetch data server-side (no loading spinners)
- Search/filter/sort: Client components with URL params (shareable links)
- Charts: Client component (recharts or similar)
- Auth forms: Client components with form validation

**Benefits:**
- Faster initial page loads (RSC streams HTML)
- SEO-friendly (public pages fully rendered)
- Reduced client JS bundle

## Technical Approach

### Frontend Components

#### Pages (App Router)
1. **`/` (Dashboard)** - RSC
   - Fetches channels with metrics (default sort: subscriber count desc)
   - Renders table with all metric columns
   - Client component: Search input, sort controls, pagination

2. **`/channel/[id]` (Detail)** - RSC
   - Fetches channel + metrics + hashtags + 30-day stats
   - Renders metadata, metrics cards, trend charts (client component)
   - Tabs: Videos / Shorts (client component)

3. **`/favorites` (Favorites List)** - RSC, Protected
   - Fetches user's favorited channels with metrics
   - Same layout as dashboard

4. **`/auth/signup`, `/auth/login`, `/auth/verify`** - Client forms
   - Standard form validation (Zod schemas)

5. **`/settings`** - Client forms
   - Email change, password change, logout

6. **`/contact`** - Client form
   - Simple contact form with rate limiting

#### Shared Components
- `ChannelTable`: Reusable table component (dashboard, favorites)
- `MetricCard`: Displays metric + 30-day change with color coding
- `TrendChart`: Line chart for 30-day history (recharts)
- `ProBadge`: Lock icon + upgrade prompt for free users
- `VideoGrid`: Video/Shorts list with thumbnails

### Backend Services

#### API Routes (`/app/api/`)

**Public Routes:**
- `GET /api/channels` - List with search/sort/filter (Pro enforcement)
- `GET /api/channels/[id]` - Detail
- `GET /api/channels/[id]/stats` - 30-day trends
- `GET /api/channels/[id]/videos` - Videos/Shorts list
- `POST /api/contact` - Contact form (SendGrid + log)

**Auth Routes:**
- `POST /api/auth/signup` - Create user + send verification email
- `POST /api/auth/verify` - Validate code + set verified_at
- `POST /api/auth/login` - NextAuth credentials provider
- `POST /api/auth/logout` - NextAuth signOut

**Protected Routes (Middleware):**
- `POST /api/channels/add` - Add channel via handle URL
- `POST /api/favorites` - Add favorite
- `DELETE /api/favorites/[id]` - Remove favorite
- `GET /api/favorites` - List favorites

**Internal Routes (OIDC-protected):**
- `POST /api/internal/cron/daily` - Daily update job

#### Core Services (`/lib/services/`)

1. **`youtubeService.ts`**
   - `fetchChannelsByHandle(handle: string)` → channelId, metadata
   - `fetchChannelStatsBulk(channelIds: string[])` → statistics
   - `fetchPlaylistItems(playlistId: string)` → videoIds
   - `fetchVideosBulk(videoIds: string[])` → video details
   - API key from Secret Manager

2. **`cronService.ts`**
   - `runDailyUpdate()` - Orchestrates full update flow
   - `updateChannelStats(channels)` - Bulk fetch + upsert
   - `updateChannelVideos(channel)` - Fetch videos + upsert
   - `calculateMetrics(channelId)` - 30-day diffs, rates, revenue
   - `extractHashtags(description)` - Regex + normalize

3. **`metricsService.ts`**
   - `calculate30DayMetrics(channelId)` - Query daily_stats, compute diffs/rates
   - `calculateRevenue(channelId)` - Lookup RPM + compute daily/30d revenue
   - `determinePrimaryCategory(channelId)` - Mode of recent N videos
   - `determineShortsChannel(channelId)` - Shorts ratio calculation

4. **`authService.ts`**
   - `hashPassword(password)` - bcrypt
   - `generateVerificationCode()` - 6-digit random
   - `sendVerificationEmail(email, code)` - SendGrid
   - `validatePassword(input, rules)` - Uppercase/lowercase/digit check

5. **`emailService.ts`**
   - `sendVerificationCode(email, code)` - SendGrid template
   - `sendContactFormEmail(from, subject, body)` - Forward to admin

#### Database Layer (`/prisma/`)

**Prisma Schema (`schema.prisma`):**
- Define 11 tables (channels, channel_metrics, channel_daily_stats, videos, categories, hashtags, channel_hashtags, revenue_master, users, favorites)
- Indexes for performance (handle_norm, country_code, subscriber_count, etc.)
- Relations: FK constraints, cascade deletes

**Migrations:**
- `prisma migrate dev` for local development
- `prisma migrate deploy` in Cloud Run (via build step)

**Seed Script (`seed.ts`):**
- Insert YouTube categories (videoCategories.list API result)
- Insert initial revenue_master configs (JP/US/ALL with default RPM)

### Infrastructure

#### GCP Setup

**Cloud Run Service:**
- Single service: `youtube-analytics`
- Environment variables:
  - `DATABASE_URL` (Cloud SQL connection string via Unix socket)
  - `NEXTAUTH_SECRET` (from Secret Manager)
  - `NEXTAUTH_URL`
- Min instances: 0 (cost optimization)
- Max instances: 10 (sufficient for MVP)
- Timeout: 300s (for cron if needed)

**Cloud SQL (PostgreSQL 15):**
- Instance tier: db-f1-micro (MVP, upgradeable)
- Private IP for Cloud Run
- Automated backups enabled
- Connection pooling: PgBouncer via Cloud SQL Proxy

**Cloud Scheduler:**
- Job: `daily-cron`
- Schedule: `0 2 * * *` (2 AM UTC daily)
- Target: Cloud Run cron endpoint
- Auth: OIDC token with Cloud Run Invoker role

**Secret Manager:**
- `youtube-api-key`
- `sendgrid-api-key`
- `nextauth-secret`

**Cloud Logging:**
- Structured logs from Next.js (Winston or pino)
- Cron execution logs (success/failure, duration, quota usage)
- Error tracking

#### Deployment Pipeline

**Build Steps:**
1. Install dependencies (`npm ci`)
2. Run Prisma generate (`prisma generate`)
3. Build Next.js (`npm run build`)
4. Run Prisma migrations (`prisma migrate deploy`)
5. Build Docker image
6. Push to Artifact Registry
7. Deploy to Cloud Run

**Environment-Specific Configs:**
- `dev`: Local PostgreSQL, mock YouTube API
- `staging`: Cloud SQL, real API with test quota
- `prod`: Cloud SQL, real API with billing enabled

## Implementation Strategy

### Phase 1: Foundation (Week 1-2)
**Goal:** Basic infrastructure + database + YouTube API integration

**Tasks:**
1. Initialize Next.js 14 with App Router, TypeScript, Tailwind
2. Setup Prisma with all 11 tables + indexes
3. Create seed script (categories, revenue_master)
4. Implement YouTube API service (handle lookup, bulk stats, videos)
5. Setup GCP: Cloud Run, Cloud SQL, Secret Manager
6. Deploy hello-world to Cloud Run

**Validation:**
- Can manually add a channel via handle URL
- YouTube API calls work with batching
- Database schema handles all required fields

### Phase 2: Core UI + Public APIs (Week 3-4)
**Goal:** Dashboard, detail page, videos/Shorts tabs

**Tasks:**
1. Build dashboard page (RSC + client table component)
2. Implement `GET /api/channels` (search, sort, pagination)
3. Build channel detail page (RSC + trend charts)
4. Implement `GET /api/channels/[id]` and `GET /api/channels/[id]/stats`
5. Build videos/Shorts tabs (client component)
6. Implement `GET /api/channels/[id]/videos` (type filter)

**Validation:**
- Can browse channels with metrics
- Search/sort/pagination work
- Trend charts render correctly
- Videos/Shorts tabs filter correctly

### Phase 3: Auth + Favorites (Week 4-5)
**Goal:** User signup/login + favorites system

**Tasks:**
1. Setup NextAuth.js with credentials provider
2. Implement signup flow (validation + verification email)
3. Implement verify endpoint + login check
4. Build favorites UI (add/remove buttons, list page)
5. Implement `POST /api/favorites`, `DELETE /api/favorites/[id]`, `GET /api/favorites`
6. Add middleware protection for auth routes

**Validation:**
- Full signup → verify → login flow works
- Can favorite/unfavorite channels
- Favorites list shows user's channels

### Phase 4: Pro Tier + Cron (Week 5-6)
**Goal:** Pro filtering + daily data updates

**Tasks:**
1. Implement Pro tier middleware (query param check)
2. Build Pro filter UI (country, category, ranges, hashtags)
3. Extend `GET /api/channels` with Pro filters + hashtag AND logic
4. Implement daily cron service (`cronService.ts`, `metricsService.ts`)
5. Implement `POST /api/internal/cron/daily` with OIDC validation
6. Setup Cloud Scheduler job

**Validation:**
- Free users get 403 on Pro filters
- Pro users can filter by all criteria
- Hashtag AND search works
- Cron successfully updates all channels
- 30-day metrics calculate correctly

### Phase 5: Polish + Launch Prep (Week 7)
**Goal:** Performance, security, monitoring

**Tasks:**
1. Add database indexes and optimize slow queries
2. Implement rate limiting (contact form, auth endpoints)
3. Add error boundaries and loading states
4. Setup Cloud Logging structured logs
5. Add admin email notification for cron failures
6. Write deployment docs
7. Security audit (secrets, OIDC, password hashing)
8. Load testing (simulate 100 concurrent users)

**Validation:**
- All pages load <2s (p95)
- Rate limiting blocks abuse
- Failed cron sends alert
- No secrets in logs/codebase

## Task Breakdown Preview

High-level task categories (≤10 total tasks):

1. **Project Setup & Infrastructure**
   - Initialize Next.js + Prisma + GCP resources
   - Setup Cloud Run, Cloud SQL, Secret Manager
   - Create database schema + seed data

2. **YouTube API Integration**
   - Implement YouTube service (handle lookup, bulk fetch, videos)
   - Add quota tracking and error handling

3. **Dashboard & Public Pages**
   - Build dashboard UI with channel table
   - Build channel detail page with trend charts
   - Implement videos/Shorts tabs

4. **Public API Endpoints**
   - Implement `GET /api/channels` (search, sort, pagination)
   - Implement `GET /api/channels/[id]`, `/stats`, `/videos`

5. **Authentication System**
   - Setup NextAuth.js with email verification flow
   - Implement signup, verify, login, logout
   - Add protected route middleware

6. **Favorites Feature**
   - Build favorites UI (add/remove, list page)
   - Implement favorites API endpoints

7. **Pro Tier & Filtering**
   - Implement Pro tier enforcement middleware
   - Build Pro filter UI (country, category, ranges, hashtags)
   - Add hashtag AND search logic

8. **Daily Cron Job**
   - Implement cron service (channel stats, videos, metrics calculation)
   - Implement metrics service (30-day diffs, revenue estimation)
   - Setup OIDC-protected cron endpoint
   - Configure Cloud Scheduler

9. **Contact Form & Email**
   - Build contact form UI
   - Implement SendGrid integration
   - Add rate limiting

10. **Performance, Security & Monitoring**
    - Add database indexes and query optimization
    - Implement rate limiting (auth, contact)
    - Setup structured logging and alerts
    - Security audit and load testing

## Dependencies

### External Services (Critical Path)
- **YouTube Data API v3:** Must obtain API key before development
- **SendGrid Account:** Required for email verification (or alternative: AWS SES, Mailgun)
- **GCP Project:** Setup billing, enable APIs (Cloud Run, Cloud SQL, Secret Manager, Cloud Scheduler)

### Internal Dependencies
- **Database Schema:** Must be finalized before UI development (affects API contracts)
- **Auth System:** Favorites and channel addition blocked until auth complete
- **Cron Job:** Metrics won't populate until cron runs successfully
- **Seed Data:** Categories and revenue_master must be seeded before cron runs

### Pre-Deployment Checklist
- [ ] YouTube API key in Secret Manager
- [ ] SendGrid API key in Secret Manager
- [ ] Cloud SQL instance provisioned
- [ ] Prisma migrations applied
- [ ] Seed data inserted (categories, revenue_master)
- [ ] NextAuth secret generated
- [ ] Cloud Scheduler OIDC permissions configured

## Success Criteria (Technical)

### Performance Benchmarks
- Dashboard load time: <2s p95 (target: <1s p50)
- Channel detail load time: <2s p95
- API response time: <500ms p95 (excluding cron)
- Database query time: <100ms p95
- Cron job duration: <5 minutes for 100 channels (scales linearly)

### Quality Gates (Must Pass Before Launch)
- [ ] All API endpoints return correct status codes (200, 400, 401, 403, 404, 500)
- [ ] Password validation enforces rules (8+ chars, uppercase, lowercase, digit)
- [ ] Email verification codes expire after 10 minutes
- [ ] Pro tier enforcement works on all Pro features
- [ ] Cron job idempotent (can re-run same day without duplicates)
- [ ] 30-day metrics match manual calculations (spot check 10 channels)
- [ ] Hashtag extraction handles edge cases (#, ##, unicode)
- [ ] No N+1 queries (Prisma includes used correctly)
- [ ] All secrets loaded from Secret Manager (not env vars)
- [ ] OIDC validation rejects unauthorized requests

### Acceptance Criteria (From PRD)
- [ ] User can sign up, verify email, log in
- [ ] Dashboard displays channels with all metrics
- [ ] Search, sort, pagination work
- [ ] Channel detail shows 30-day trends
- [ ] Videos/Shorts tabs filter correctly
- [ ] User can add channel via handle URL
- [ ] User can favorite/unfavorite channels
- [ ] Free users blocked from Pro features (UI + API)
- [ ] Pro users can filter by country, category, ranges, hashtags
- [ ] Hashtag AND search returns only channels with ALL tags
- [ ] Cron updates all channels daily
- [ ] Revenue estimates calculated correctly
- [ ] Contact form sends email

### Security Requirements
- [ ] Passwords hashed with bcrypt (min 10 rounds)
- [ ] Verification codes hashed before storage
- [ ] OIDC token validated on cron endpoint
- [ ] Rate limiting: 10 req/min on contact form, 5 req/min on auth endpoints
- [ ] SQL injection prevented (Prisma parameterized queries)
- [ ] XSS prevented (React auto-escaping, no dangerouslySetInnerHTML)
- [ ] CSRF protection enabled (NextAuth default)
- [ ] HTTPS enforced on Cloud Run

## Estimated Effort

### Overall Timeline
**7-8 weeks** (1 developer, full-time)

**Breakdown:**
- Week 1-2: Infrastructure + YouTube API (16 days)
- Week 3-4: UI + Public APIs (16 days)
- Week 4-5: Auth + Favorites (8 days)
- Week 5-6: Pro + Cron (12 days)
- Week 7: Polish + Testing (5 days)
- Week 8: Buffer for issues (5 days)

**Total Estimated Dev Days:** ~50 days

### Resource Requirements
- **1 Full-Stack Developer** (Next.js + TypeScript + GCP)
- **GCP Monthly Cost (MVP):** ~$50-100/month
  - Cloud Run: $5-20 (mostly idle)
  - Cloud SQL: $30-50 (db-f1-micro)
  - Cloud Scheduler: $0.10
  - Secret Manager: $1
  - YouTube API: Free (under 10k quota)
  - SendGrid: Free tier (100 emails/day)

### Critical Path Items
1. **YouTube API Integration** (Week 1-2) - Blocks all data features
2. **Database Schema** (Week 1) - Blocks UI development
3. **Auth System** (Week 4) - Blocks favorites and channel addition
4. **Cron Job** (Week 5-6) - Blocks metric population
5. **Performance Optimization** (Week 7) - Blocks launch

### Risk Buffer
- **YouTube API Quota:** If exceeded, may need to throttle cron or enable billing (+$1-10/day)
- **Cloud SQL Performance:** db-f1-micro may struggle with 1000+ channels → upgrade to db-g1-small (+$30/month)
- **Cron Timeout:** If >300s with many channels → migrate to Cloud Run Jobs (adds complexity)

---

**Epic Status:** Ready for Decomposition
**Next Action:** `/pm:epic-decompose youtube_list_and_search` to create detailed task tickets
