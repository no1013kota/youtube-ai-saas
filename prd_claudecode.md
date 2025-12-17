---
name: youtube_list_and_search
description: YouTube channel analytics dashboard with competitive analysis and growth tracking
status: backlog
created: 2025-12-14T01:48:43Z
---

# PRD: YouTube List and Search

## Executive Summary

A SaaS tool for YouTube creators to visualize channel metrics, track 30-day growth trends, and conduct competitive research. Users can discover growing competitor channels, analyze performance metrics, and monitor favorites through a tiered freemium model. Data is sourced exclusively from YouTube Data API v3, with daily automated updates.

**Target Users:** YouTube creators seeking competitive intelligence and market research

**Business Model:** Freemium (Free + Pro subscription)

**Key Value Proposition:** Efficient competitive analysis and content strategy research through consolidated channel metrics and trend visualization

## Problem Statement

### Current Pain Points
YouTube creators lack efficient tools to:
- Identify fast-growing competitor channels in their niche
- Track competitor performance trends over time
- Analyze multiple channels' metrics in a consolidated view
- Monitor favorites channels for strategic insights

### Why Now?
- YouTube's creator economy continues expanding
- Data-driven content strategy is becoming essential
- Existing tools are fragmented or overly expensive
- YouTube Data API v3 provides sufficient public data for analysis

## User Stories

### Primary Persona: YouTube Creator (Individual/Small Team)
**Background:** Creates content regularly, wants to understand competitive landscape and identify successful strategies

**Goals:**
- Find channels with recent growth in their category
- Understand what types of content are performing well
- Track competitor channel metrics over time
- Make data-informed content planning decisions

### User Journeys

#### Journey 1: Discovery (Free User, No Login)
1. Visits dashboard and browses channel list
2. Searches by keyword to find relevant channels
3. Clicks channel to view detailed metrics and 30-day trends
4. Reviews video/Shorts performance
5. Identifies interesting channels for deeper research

**Pain Points Addressed:** Quick access to channel metrics without barriers

#### Journey 2: Regular Monitoring (Free User, Logged In)
1. Signs up with email verification
2. Searches and adds competitor channels via handle URL
3. Favorites 5-10 channels to monitor
4. Returns weekly to check favorites dashboard
5. Reviews 30-day trends to spot growth patterns

**Pain Points Addressed:** Persistent tracking of key competitors

#### Journey 3: Advanced Research (Pro User)
1. Uses country/category filters to segment channels
2. Applies subscriber/view range filters to find similar-sized channels
3. Searches by multiple hashtags (AND logic) to find niche channels
4. Analyzes 30-day revenue estimates
5. Exports insights for content planning meetings

**Pain Points Addressed:** Granular filtering for targeted competitive intelligence

## Requirements

### Functional Requirements

#### FR-1: Authentication & User Management
- **FR-1.1:** Email/password signup with 8+ character password (must include uppercase, lowercase, digit)
- **FR-1.2:** 6-digit email verification code sent after signup
- **FR-1.3:** Email verification required before login
- **FR-1.4:** Login with email/password
- **FR-1.5:** Email change with re-verification
- **FR-1.6:** Password change
- **FR-1.7:** Logout functionality

#### FR-2: Channel Dashboard (Public Access)
- **FR-2.1:** Display channel list with metrics:
  - Country, category (primary)
  - Channel icon (clickable), name
  - Published date, subscriber count, video count, total views
  - 30-day growth: subscribers (count & %), videos (count & %), views (count & %)
  - 30-day estimated revenue
  - Last updated timestamp
- **FR-2.2:** Keyword search (partial match on channel name)
- **FR-2.3:** Sort by any metric column
- **FR-2.4:** Pagination (configurable per_page)

#### FR-3: Channel Detail Page (Public Access)
- **FR-3.1:** Display channel metadata (country, category, name, published date)
- **FR-3.2:** Display current metrics (subscribers, videos, views)
- **FR-3.3:** Display 30-day estimated revenue
- **FR-3.4:** Show channel description and hashtags
- **FR-3.5:** Display 30-day trend charts:
  - Subscriber count
  - Video count
  - View count
  - Daily estimated revenue
- **FR-3.6:** Favorite button (login required)

#### FR-4: Videos & Shorts Tabs (Public Access)
- **FR-4.1:** Tab switch between Videos (>180 sec) and Shorts (≤180 sec)
- **FR-4.2:** Display video list with:
  - Thumbnail (clickable to YouTube)
  - Title, description
  - Published date, duration
  - Views, likes, comments
- **FR-4.3:** Sort by any metric
- **FR-4.4:** Pagination

#### FR-5: Channel Addition (Login Required)
- **FR-5.1:** Accept only `https://www.youtube.com/@handle` format URLs
- **FR-5.2:** Extract handle and resolve via YouTube API
- **FR-5.3:** Store channel ID and uploads playlist ID
- **FR-5.4:** Display "collecting data" status until next daily update
- **FR-5.5:** Added channels become visible to all users (shared dataset)

#### FR-6: Favorites (Login Required)
- **FR-6.1:** Add/remove channel to/from favorites
- **FR-6.2:** View favorites list with same format as dashboard
- **FR-6.3:** Apply same search/sort/filter as dashboard
- **FR-6.4:** Support pagination

#### FR-7: Pro Features (Paid Tier)
- **FR-7.1:** Filter by country code
- **FR-7.2:** Filter by category
- **FR-7.3:** Filter by published date range
- **FR-7.4:** Filter by subscriber count range
- **FR-7.5:** Filter by video count range
- **FR-7.6:** Hashtag AND search (find channels with ALL specified tags)
- **FR-7.7:** Server-side enforcement: Return 403 PRO_REQUIRED if non-Pro user attempts Pro features

#### FR-8: Contact Form (Public Access)
- **FR-8.1:** Accept email, subject, body
- **FR-8.2:** Send email to admin (no DB storage)
- **FR-8.3:** Log submission for audit
- **FR-8.4:** Basic rate limiting by IP

#### FR-9: Daily Data Update (Automated Cron)
- **FR-9.1:** Update channel statistics via YouTube API (bulk, 50 channels per request)
- **FR-9.2:** Fetch latest videos from uploads playlist (first page, max 50 per channel)
- **FR-9.3:** Calculate daily view deltas and store in daily_stats
- **FR-9.4:** Calculate 30-day growth metrics (count & percentage)
- **FR-9.5:** Estimate daily revenue: `daily_views * rpm * shorts_coefficient`
- **FR-9.6:** Calculate 30-day revenue sum
- **FR-9.7:** Determine primary category (mode of recent N videos)
- **FR-9.8:** Determine Shorts channel status (≥70% Shorts in recent N videos)
- **FR-9.9:** Extract and normalize hashtags from channel description
- **FR-9.10:** Upsert operations to prevent duplicates on re-run

### Non-Functional Requirements

#### NFR-1: Performance
- **NFR-1.1:** Dashboard load time p95 < 2 seconds
- **NFR-1.2:** Channel detail load time p95 < 2 seconds
- **NFR-1.3:** Video/Shorts tab load time p95 < 2 seconds
- **NFR-1.4:** Database queries optimized with appropriate indexes

#### NFR-2: Security
- **NFR-2.1:** Passwords hashed with bcrypt or Argon2
- **NFR-2.2:** Email verification codes hashed before storage
- **NFR-2.3:** Cron API protected with Cloud Scheduler OIDC authentication
- **NFR-2.4:** No plaintext secrets in codebase (use Secret Manager)
- **NFR-2.5:** Rate limiting on contact form and authentication endpoints

#### NFR-3: Reliability
- **NFR-3.1:** Daily cron job completes successfully with logging
- **NFR-3.2:** Failed cron runs logged to Cloud Logging
- **NFR-3.3:** Email notification on critical cron failures
- **NFR-3.4:** Graceful API error handling with appropriate status codes

#### NFR-4: Scalability
- **NFR-4.1:** Cloud Run auto-scales based on traffic
- **NFR-4.2:** Database connection pooling configured
- **NFR-4.3:** Cron job supports future sharding (e.g., `?shard=0&total=10`)

#### NFR-5: Maintainability
- **NFR-5.1:** TypeScript for type safety
- **NFR-5.2:** Prisma for schema management and migrations
- **NFR-5.3:** Structured logging for debugging
- **NFR-5.4:** Clear error codes in API responses

## Success Criteria

### Launch Criteria (MVP)
- [ ] 100+ channels indexed with complete metrics
- [ ] Daily cron successfully running for 7 consecutive days
- [ ] All core pages (dashboard, detail, videos/Shorts) loading under 2 seconds
- [ ] Signup, verification, and login flow functional
- [ ] Favorites system working end-to-end
- [ ] Pro tier filtering enforced server-side

### Business Metrics (3 Months Post-Launch)
- **User Acquisition:** 1,000+ registered users
- **Engagement:** 30% weekly active users (logged-in)
- **Conversion:** 5% Pro plan conversion rate
- **Data Quality:** <1% daily cron failures
- **Performance:** p95 response time <2 seconds maintained

### Key Performance Indicators
- **Channel Coverage:** Number of channels indexed
- **Data Freshness:** Hours since last successful cron run
- **User Retention:** 7-day and 30-day retention rates
- **Pro Feature Usage:** % of Pro users using advanced filters
- **API Quota Usage:** % of daily YouTube API quota consumed

## Technical Architecture

### Technology Stack

| Layer | Technology | Rationale |
|-------|-----------|-----------|
| Frontend + Backend | Next.js (App Router) / TypeScript | Single repository, fast development |
| Hosting | Cloud Run (single service) | Minimal ops, auto-scaling |
| Scheduled Jobs | Cloud Scheduler → Cloud Run (Cron API) | No separate Jobs service needed for MVP |
| Database | Cloud SQL (PostgreSQL) | Relational model for normalized data |
| ORM | Prisma | Schema management, type safety |
| Secrets | Secret Manager | YouTube API key, email API key |
| Logging | Cloud Logging | Audit trail and debugging |
| Email | SendGrid or equivalent | Verification codes, contact form |

### Architecture Diagram

```mermaid
graph TD
  User((User)) -->|HTTPS| CR[Cloud Run: Next.js UI + API]
  CR --> SQL[(Cloud SQL: PostgreSQL)]

  Scheduler[Cloud Scheduler] -->|OIDC Auth| CronAPI[Cloud Run: /api/internal/cron/daily]
  CronAPI --> YT[YouTube Data API v3]
  CronAPI --> SQL

  CR --> SM[Secret Manager]
  CronAPI --> SM
  
  CR --> Email[SendGrid API]
```

### Database Schema

#### Core Tables

**channels** (Static metadata)
- id (VARCHAR PK): YouTube channel ID
- handle (VARCHAR): Handle without @
- handle_norm (VARCHAR UNIQUE): Lowercase handle
- title (VARCHAR)
- thumbnail_url (VARCHAR)
- country_code (VARCHAR)
- published_at (TIMESTAMP)
- description (TEXT)
- uploads_playlist_id (VARCHAR)
- added_by_user_id (UUID FK)
- created_at, updated_at (TIMESTAMP)

**channel_metrics** (Derived cache: 30-day aggregates + features)
- channel_id (VARCHAR PK FK)
- subscriber_count, view_count, video_count (BIGINT)
- diff_subscribers_30d, rate_subscribers_30d (BIGINT, DOUBLE)
- diff_views_30d, rate_views_30d (BIGINT, DOUBLE)
- diff_videos_30d, rate_videos_30d (INT, DOUBLE)
- est_revenue_30d (BIGINT)
- primary_category_id (INT FK)
- is_shorts_channel (BOOLEAN)
- shorts_ratio_recent (DOUBLE)
- fetched_at, calculated_at (TIMESTAMP)

**channel_daily_stats** (Time series)
- id (BIGSERIAL PK)
- channel_id (VARCHAR FK), date (DATE)
- subscriber_count, view_count, video_count (BIGINT)
- daily_views, daily_revenue (BIGINT)
- fetched_at (TIMESTAMP)
- UNIQUE(channel_id, date)

**videos** (Recent N videos cache)
- id (VARCHAR PK): YouTube video ID
- channel_id (VARCHAR FK)
- title, description (VARCHAR, TEXT)
- published_at (TIMESTAMP)
- thumbnail_url (VARCHAR)
- category_id (INT)
- duration_sec (INT)
- is_short (BOOLEAN)
- view_count, like_count, comment_count (BIGINT)
- fetched_at, updated_at (TIMESTAMP)

**categories** (Master data)
- id (INT PK)
- name (VARCHAR)
- created_at (TIMESTAMP)

**hashtags** (Master data)
- id (BIGSERIAL PK)
- tag (VARCHAR UNIQUE): Normalized tag without #
- created_at (TIMESTAMP)

**channel_hashtags** (Many-to-many)
- channel_id (VARCHAR FK), hashtag_id (BIGINT FK)
- source (VARCHAR): "description"
- created_at (TIMESTAMP)
- UNIQUE(channel_id, hashtag_id)

**revenue_master** (RPM configuration)
- id (SERIAL PK)
- category_id (INT): 0 = ALL
- country_code (VARCHAR): "JP", "US", "ALL"
- rpm (DOUBLE): Revenue per 1000 views
- shorts_coef (DOUBLE): Shorts revenue coefficient
- UNIQUE(category_id, country_code)

**users**
- id (UUID PK)
- email (VARCHAR UNIQUE)
- password_hash (VARCHAR)
- email_verified_at (TIMESTAMP)
- plan_type (VARCHAR): "free" or "pro"
- email_verification_code_hash (VARCHAR)
- email_verification_expires_at (TIMESTAMP)
- pending_email (VARCHAR)
- created_at, updated_at (TIMESTAMP)

**favorites**
- id (BIGSERIAL PK)
- user_id (UUID FK), channel_id (VARCHAR FK)
- created_at (TIMESTAMP)
- UNIQUE(user_id, channel_id)

## API Specifications

### Public APIs (No Authentication Required)

#### GET /api/channels
List channels with metrics

**Query Parameters (Free):**
- q: keyword search (partial match on channel name)
- sort: field name (subscriber_count, view_count, etc.)
- order: asc | desc
- page, per_page: pagination

**Query Parameters (Pro Only):**
- country: country code filter
- category: category ID filter
- published_from, published_to: date range
- min_sub, max_sub: subscriber range
- min_videos, max_videos: video count range
- tags: comma-separated hashtags (AND logic)

**Response:**
```json
{
  "data": [{
    "channel": {
      "id": "UCxxxx",
      "handle": "examplehandle",
      "title": "Example Channel",
      "country_code": "JP",
      "published_at": "2020-01-01T00:00:00Z"
    },
    "metrics": {
      "subscriber_count": 12345,
      "diff_subscribers_30d": 120,
      "rate_subscribers_30d": 0.98,
      "est_revenue_30d": 15000,
      "primary_category_id": 10,
      "is_shorts_channel": false
    }
  }],
  "meta": { "page": 1, "per_page": 50, "total": 1234 }
}
```

**Error (Pro feature without Pro plan):**
```json
{
  "error": {
    "code": "PRO_REQUIRED",
    "message": "This feature is available for Pro plan.",
    "details": { "required": "pro" }
  }
}
```

#### GET /api/channels/{id}
Channel detail with hashtags

**Response:** channel + channel_metrics + hashtags array

#### GET /api/channels/{id}/stats
30-day trend data

**Query Parameters:**
- metrics: subscriber | view | video | revenue (comma-separated)

**Response:**
```json
{
  "channel_id": "UCxxxx",
  "period": "30d",
  "history": {
    "view": [{ "date": "2025-12-01", "value": 1000 }],
    "subscriber": [{ "date": "2025-12-01", "value": 10 }]
  }
}
```

#### GET /api/channels/{id}/videos
Videos or Shorts list

**Query Parameters:**
- type: video | short
- sort, order, page, per_page

**Response:**
```json
{
  "channel_id": "UCxxxx",
  "type": "short",
  "data": [{
    "id": "dQw4w9WgXcQ",
    "title": "Example",
    "duration_sec": 58,
    "is_short": true,
    "view_count": 100000
  }],
  "meta": { "page": 1, "per_page": 20, "total": 200 }
}
```

#### POST /api/contact
Contact form submission

**Body:**
```json
{
  "email": "user@example.com",
  "subject": "Question",
  "body": "Message text"
}
```

**Action:** Send email to admin, log to Cloud Logging, no DB storage

### Authenticated APIs (Login Required)

#### POST /api/auth/signup
Create new user

**Body:**
```json
{
  "email": "user@example.com",
  "password": "SecurePass123"
}
```

**Action:** Create user, send 6-digit verification code

#### POST /api/auth/verify
Verify email with code

**Body:**
```json
{
  "email": "user@example.com",
  "code": "123456"
}
```

**Action:** Set email_verified_at, log user in

#### POST /api/auth/login
Login user

**Body:**
```json
{
  "email": "user@example.com",
  "password": "SecurePass123"
}
```

**Validation:** Only if email_verified_at is set

#### POST /api/auth/logout
Logout user (invalidate session/JWT)

#### POST /api/channels/add
Add channel to shared dataset

**Body:**
```json
{
  "channel_url": "https://www.youtube.com/@handle"
}
```

**Validation:** Only accept handle format URLs

#### POST /api/favorites
Add channel to favorites

**Body:**
```json
{
  "channel_id": "UCxxxx"
}
```

**Error:** 409 if already favorited

#### DELETE /api/favorites/{id}
Remove from favorites (verify user ownership)

#### GET /api/favorites
List user's favorited channels (same format as /api/channels)

### Internal APIs (OIDC-Protected)

#### POST /api/internal/cron/daily
Daily data update job

**Authentication:** Cloud Scheduler with OIDC token

**Process:**
1. Bulk fetch channel statistics (50 per request)
2. Fetch recent videos (first page per channel)
3. Calculate daily deltas
4. Calculate 30-day aggregates
5. Estimate revenues
6. Determine primary category and Shorts status
7. Extract hashtags

**Future Extension:** Support sharding with `?shard=0&total=10` query params

## Constraints & Assumptions

### Constraints
- **YouTube API Quota:** ~10,000 units/day initially (expandable with billing)
- **Handle URLs Only:** Only `https://www.youtube.com/@handle` format supported (other formats require different API calls)
- **API Data Limits:** Subscriber counts may be rounded/hidden by YouTube
- **Shorts Definition:** Duration ≤180 seconds (approximation, not official YouTube metadata)
- **Revenue Estimates:** Based on configurable RPM, not actual YouTube Analytics data

### Assumptions
- Users understand that revenue is estimated, not actual
- Daily updates are sufficient (no real-time data needed)
- Channel handle format will remain stable
- Most channels have <50 recent videos per day
- Free tier users will upgrade to Pro for advanced filters
- Shared dataset model is acceptable (users don't expect private channel collections)

## Out of Scope (MVP)

### Not Included in Initial Launch
- **OAuth Integration:** No user channel ownership verification
- **Private Analytics:** Cannot access creator's actual YouTube Analytics data
- **Video-Level Trends:** Only channel-level 30-day history
- **Comment Analysis:** No sentiment analysis or comment metrics
- **Export Functionality:** No CSV/Excel export
- **Custom Alerts:** No email/Slack notifications for channel milestones
- **Team Collaboration:** No shared workspaces or team accounts
- **Mobile Apps:** Web-only, responsive design
- **Account Deletion:** Users cannot self-delete accounts (contact admin)
- **Payment Integration:** Pro plan upgrade flow (manual admin upgrade initially)
- **Advanced Shorts Detection:** Using duration heuristic, not official Shorts API

### Future Considerations
- Video-level favorites and notes
- Historical data beyond 30 days
- Competitor comparison views (side-by-side)
- Content topic analysis (NLP on titles/descriptions)
- Bulk channel import via CSV
- White-label options for agencies

## Dependencies

### External Services
- **YouTube Data API v3:** Core data source (quota limit applies)
- **SendGrid (or equivalent):** Email delivery for verification codes
- **Google Cloud Platform:** Cloud Run, Cloud SQL, Secret Manager, Cloud Scheduler

### Internal Dependencies
- **Daily Cron Job:** Must run successfully for metrics to update
- **Database Migrations:** Prisma migrations applied before deployment
- **Seed Data:** Category master data and initial revenue_master config

### Integration Points
- Cloud Scheduler triggers cron via OIDC-authenticated HTTP POST
- Next.js API routes call YouTube Data API with API key from Secret Manager
- SendGrid API called for email verification and contact form

## Risks & Mitigations

### Risk 1: YouTube API Quota Exceeded
**Impact:** Daily updates fail, stale data shown to users

**Mitigation:**
- Monitor quota usage in Cloud Logging
- Implement quota-aware batching
- Enable billing for quota expansion
- Consider caching strategies for frequent requests

### Risk 2: API Rate Limiting
**Impact:** Cron job takes too long or fails

**Mitigation:**
- Respect YouTube API rate limits (batch requests)
- Implement exponential backoff on errors
- Design for future sharding if channel count grows
- Consider Cloud Run Jobs migration if needed

### Risk 3: Data Accuracy
**Impact:** Users trust incorrect estimates

**Mitigation:**
- Clearly label revenue as "estimated"
- Document Shorts detection heuristic
- Provide "last updated" timestamps
- Add disclaimer in UI about data sources

### Risk 4: Security Breach
**Impact:** User data or API keys compromised

**Mitigation:**
- Use Secret Manager for all secrets
- Hash passwords and verification codes
- Protect cron API with OIDC
- Implement rate limiting on auth endpoints
- Regular security audits

### Risk 5: Performance Degradation
**Impact:** Slow page loads, poor user experience

**Mitigation:**
- Comprehensive database indexing
- Query optimization and monitoring
- Cloud Run auto-scaling configured
- Consider caching layer (Redis) if needed
- Load testing before launch

## Acceptance Criteria

### User Registration & Authentication
- [ ] User can sign up with email/password (validation enforced)
- [ ] 6-digit verification code sent to email
- [ ] User can verify email and log in
- [ ] Unverified users cannot log in
- [ ] User can change email (with re-verification)
- [ ] User can change password
- [ ] User can log out

### Channel Discovery (Public)
- [ ] Dashboard displays channel list with all specified metrics
- [ ] Keyword search works (partial match)
- [ ] Sort works on all metric columns
- [ ] Pagination works correctly
- [ ] Channel detail page shows metadata, metrics, hashtags
- [ ] 30-day trend charts display correctly
- [ ] Videos tab shows only videos >180 sec
- [ ] Shorts tab shows only videos ≤180 sec
- [ ] Video/Shorts lists are sortable and paginated

### Channel Addition (Logged In)
- [ ] User can add channel via `https://www.youtube.com/@handle` URL
- [ ] Invalid URL formats are rejected with clear error
- [ ] Added channel shows "collecting data" until first cron run
- [ ] Added channel becomes visible to all users

### Favorites (Logged In)
- [ ] User can favorite a channel from detail page
- [ ] User can unfavorite a channel
- [ ] Favorites list displays with same format as dashboard
- [ ] Favorites list supports search/sort/filter

### Pro Features
- [ ] Free users see UI lock/upgrade prompt for Pro filters
- [ ] API returns 403 PRO_REQUIRED when Free user attempts Pro filters
- [ ] Pro users can filter by country, category, date range, subscriber range, video range
- [ ] Hashtag AND search works (finds channels with ALL specified tags)

### Daily Cron Job
- [ ] Cron successfully fetches channel statistics (bulk)
- [ ] Cron fetches recent videos (first page per channel)
- [ ] Daily stats are upserted (no duplicates on re-run)
- [ ] 30-day metrics calculated correctly
- [ ] Revenue estimates calculated using RPM master data
- [ ] Primary category determined from recent videos
- [ ] Shorts channel status calculated correctly
- [ ] Hashtags extracted and normalized
- [ ] Cron job completion logged to Cloud Logging
- [ ] Failed runs trigger alert notification

### Performance
- [ ] Dashboard loads in <2 seconds (p95)
- [ ] Channel detail loads in <2 seconds (p95)
- [ ] Video/Shorts tabs load in <2 seconds (p95)
- [ ] API responses include appropriate cache headers

### Security
- [ ] Passwords are hashed (never stored plaintext)
- [ ] Verification codes are hashed
- [ ] Cron API only accepts requests from Cloud Scheduler (OIDC)
- [ ] Rate limiting active on contact form
- [ ] No secrets in codebase or logs

## Timeline & Milestones

### Phase 1: Foundation (Weeks 1-2)
- [ ] Project setup (Next.js, Prisma, Cloud Run)
- [ ] Database schema design and migration
- [ ] YouTube API integration (channels.list, playlistItems.list, videos.list)
- [ ] Basic authentication flow (signup, verify, login)

### Phase 2: Core Features (Weeks 3-4)
- [ ] Dashboard with channel list and metrics
- [ ] Channel detail page with 30-day trends
- [ ] Videos/Shorts tabs with sorting/pagination
- [ ] Channel addition via handle URL
- [ ] Favorites system

### Phase 3: Pro Features & Cron (Weeks 5-6)
- [ ] Pro plan filtering (server-side enforcement)
- [ ] Hashtag AND search
- [ ] Daily cron job implementation
- [ ] Revenue estimation logic
- [ ] Contact form with email sending

### Phase 4: Testing & Launch (Week 7)
- [ ] End-to-end testing
- [ ] Performance optimization
- [ ] Security audit
- [ ] Documentation
- [ ] Soft launch with beta users

### Phase 5: Monitoring & Iteration (Week 8+)
- [ ] Monitor cron job success rate
- [ ] Collect user feedback
- [ ] Optimize slow queries
- [ ] Plan Pro plan payment integration
- [ ] Roadmap for post-MVP features

---

## Appendix: Data Flow Details

### Channel Addition Flow
1. User submits `https://www.youtube.com/@handle`
2. Server validates URL format
3. Extract handle, normalize to lowercase
4. Call `channels.list(forHandle=handle)`
5. Store channel ID, uploads playlist ID, metadata
6. Create placeholder metrics record
7. Return "collecting data" status
8. Next cron run populates metrics

### Daily Cron Flow
1. Fetch all channel IDs from database
2. Batch channels into groups of 50
3. Call `channels.list(id=...)` for each batch
4. Update channels table (metadata) and channel_metrics (statistics)
5. For each channel, call `playlistItems.list(playlistId=uploads_playlist_id, maxResults=50)`
6. Extract video IDs, batch call `videos.list(id=...)`
7. Upsert videos table with video metadata and statistics
8. Calculate daily view delta: today_view_count - yesterday_view_count
9. Upsert channel_daily_stats with daily_views and fetched_at
10. Fetch 30 days of daily_stats for each channel
11. Calculate 30-day diffs and rates: (today - 30daysAgo) / 30daysAgo * 100
12. Lookup RPM from revenue_master (category + country, fallback to ALL)
13. Calculate daily_revenue and sum for 30 days
14. Determine primary_category_id (mode of recent N videos)
15. Calculate Shorts ratio (count of is_short=true / total recent N videos)
16. Set is_shorts_channel = true if Shorts ratio >= 70%
17. Extract hashtags from channel description (regex for #tag)
18. Normalize tags (remove #, lowercase), upsert hashtags table
19. Upsert channel_hashtags (many-to-many)
20. Update channel_metrics.calculated_at
21. Log success/failure to Cloud Logging

### Revenue Estimation Formula
```
daily_revenue = max(0, daily_views) * rpm * (is_shorts_channel ? shorts_coef : 1.0)
est_revenue_30d = SUM(daily_revenue) over last 30 days
```

Where:
- daily_views = today_view_count - yesterday_view_count (null if missing)
- rpm = revenue per 1000 views from revenue_master (category × country)
- shorts_coef = Shorts revenue multiplier (typically <1.0)
- is_shorts_channel = true if recent N videos are ≥70% Shorts

### Hashtag AND Search Logic (Pro)
Example: User searches for tags: `vlog,travel,japan`

SQL (conceptual):
```sql
SELECT c.* FROM channels c
JOIN channel_hashtags ch1 ON c.id = ch1.channel_id
JOIN hashtags h1 ON ch1.hashtag_id = h1.id AND h1.tag = 'vlog'
JOIN channel_hashtags ch2 ON c.id = ch2.channel_id
JOIN hashtags h2 ON ch2.hashtag_id = h2.id AND h2.tag = 'travel'
JOIN channel_hashtags ch3 ON c.id = ch3.channel_id
JOIN hashtags h3 ON ch3.hashtag_id = h3.id AND h3.tag = 'japan'
```

Result: Only channels with ALL three hashtags

---

**Document Status:** Ready for Review
**Next Steps:** Team review → Epic creation → Sprint planning
