# YouTube Analytics SaaS - API Endpoints

## Channel Endpoints

### GET /api/channels
Get paginated list of channels with filtering and sorting.

**Query Parameters:**
- `limit` (number, 1-100, default: 20) - Number of results per page
- `cursor` (string, optional) - Pagination cursor
- `sort` (string, default: 'subscriber_count') - Sort field: subscriber_count, view_count, video_count, published_at
- `order` (string, default: 'desc') - Sort order: asc, desc
- `q` (string, optional) - Search query for title/handle
- `country` (string, 2 chars, optional) - **Pro**: Country filter
- `category` (number, optional) - **Pro**: Category filter
- `min_subscribers` (number, optional) - **Pro**: Minimum subscriber count
- `max_subscribers` (number, optional) - **Pro**: Maximum subscriber count
- `hashtags` (string, optional) - **Pro**: Comma-separated hashtags (AND logic)

**Example Response:**
```json
{
  "data": [
    {
      "id": "UC_x5XG1OV2P6uZZ5FSM9Ttw",
      "handle": "@example",
      "title": "Example Channel",
      "thumbnail_url": "https://example.com/thumb.jpg",
      "country_code": "US",
      "published_at": "2020-01-01T00:00:00.000Z",
      "metrics": {
        "subscriber_count": "1000000",
        "view_count": "50000000",
        "video_count": "150",
        "diff_subscribers_30d": "50000",
        "rate_subscribers_30d": 5.2,
        "est_revenue_30d": "15000",
        "is_shorts_channel": false
      }
    }
  ],
  "pagination": {
    "cursor": "eyJpZCI6IlVDX3g1WEcxT1YyUDZ1Wlo1RlNNOVR0dyJ9",
    "hasNext": true,
    "limit": 20
  }
}
```

### GET /api/channels/[id]
Get detailed channel information with hashtags.

**Example Response:**
```json
{
  "data": {
    "id": "UC_x5XG1OV2P6uZZ5FSM9Ttw",
    "handle": "@example",
    "title": "Example Channel",
    "description": "Channel description with #gaming #tutorial hashtags",
    "hashtags": [
      {"id": "1", "tag": "gaming"},
      {"id": "2", "tag": "tutorial"}
    ],
    "metrics": {
      // ... same as list endpoint
    }
  }
}
```

### GET /api/channels/[id]/stats
Get 30-day trend data for a channel.

**Example Response:**
```json
{
  "data": {
    "channel_id": "UC_x5XG1OV2P6uZZ5FSM9Ttw",
    "stats_30d": [
      {
        "date": "2023-12-01",
        "subscriber_count": "1000000",
        "view_count": "50000000",
        "video_count": "150",
        "daily_views": "100000",
        "daily_revenue": "500"
      }
    ]
  }
}
```

## Video Endpoints

### GET /api/channels/[id]/videos
Get paginated videos for a specific channel.

**Query Parameters:**
- `limit` (number, 1-100, default: 20) - Number of results per page
- `cursor` (string, optional) - Pagination cursor
- `type` (string, default: 'all') - Filter: all, video, short
- `sort` (string, default: 'published_at') - Sort field: published_at, view_count, like_count
- `order` (string, default: 'desc') - Sort order: asc, desc
- `category` (number, optional) - **Pro**: Category filter
- `hashtags` (string, optional) - **Pro**: Comma-separated hashtags
- `date_from` (string, YYYY-MM-DD, optional) - **Pro**: Start date filter
- `date_to` (string, YYYY-MM-DD, optional) - **Pro**: End date filter

**Example Response:**
```json
{
  "data": [
    {
      "id": "dQw4w9WgXcQ",
      "title": "Example Video",
      "thumbnail_url": "https://example.com/video_thumb.jpg",
      "published_at": "2023-12-01T00:00:00.000Z",
      "category_id": 24,
      "duration_sec": 320,
      "is_short": false,
      "view_count": "50000",
      "like_count": "1200",
      "comment_count": "89"
    }
  ],
  "pagination": {
    "cursor": "eyJpZCI6ImRRdzR3OVdnWGNRIn0",
    "hasNext": true,
    "limit": 20
  }
}
```

### GET /api/videos/[id]
Get detailed video information with channel data.

**Example Response:**
```json
{
  "data": {
    "id": "dQw4w9WgXcQ",
    "title": "Example Video",
    "description": "Video description",
    "channel_id": "UC_x5XG1OV2P6uZZ5FSM9Ttw",
    "channel": {
      "id": "UC_x5XG1OV2P6uZZ5FSM9Ttw",
      "handle": "@example",
      "title": "Example Channel",
      "thumbnail_url": "https://example.com/channel_thumb.jpg"
    },
    // ... other video fields
  }
}
```

## Error Responses

All endpoints return standardized error responses:

### 400 Bad Request - Validation Error
```json
{
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "Validation failed",
    "details": {
      "validation_errors": {
        "limit": ["must be between 1 and 100"]
      }
    }
  }
}
```

### 403 Forbidden - Pro Required
```json
{
  "error": {
    "code": "PRO_REQUIRED",
    "message": "Pro subscription required for feature: country_filter",
    "details": {
      "required_feature": "country_filter"
    }
  }
}
```

### 404 Not Found
```json
{
  "error": {
    "code": "CHANNEL_NOT_FOUND",
    "message": "Channel not found",
    "details": {
      "channel_id": "UC_nonexistent"
    }
  }
}
```

## Pro Features

The following features require a Pro subscription:
- Country filtering (`country` parameter)
- Category filtering (`category` parameter) 
- Subscriber range filtering (`min_subscribers`, `max_subscribers`)
- Hashtag filtering (`hashtags` parameter)
- Date range filtering (`date_from`, `date_to` for videos)

Pro restrictions are enforced via middleware that checks user session data.