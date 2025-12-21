/**
 * API Response Types for YouTube Analytics SaaS
 * Standardized response formats for all public API endpoints
 */

import { z } from 'zod';

// Standard API Response Format
export interface ApiResponse<T> {
  data: T;
  pagination?: {
    cursor: string;
    hasNext: boolean;
    limit: number;
  };
  meta?: {
    total?: number;
    cached?: boolean;
  };
}

// Standard API Error Format
export interface ApiError {
  error: {
    code: string;
    message: string;
    details?: Record<string, any>;
  };
}

// Query parameter validation schemas
export const PaginationQuerySchema = z.object({
  limit: z.coerce.number().min(1).max(100).default(20),
  cursor: z.string().optional(),
});

export const SortQuerySchema = z.object({
  sort: z.enum(['subscriber_count', 'view_count', 'video_count', 'published_at']).default('subscriber_count'),
  order: z.enum(['asc', 'desc']).default('desc'),
});

export const SearchQuerySchema = z.object({
  q: z.string().min(1).max(100).optional(),
});

// Channel query schemas
export const ChannelsQuerySchema = PaginationQuerySchema.merge(SortQuerySchema).merge(SearchQuerySchema).merge(
  z.object({
    country: z.string().length(2).optional(), // Pro feature
    category: z.coerce.number().min(1).optional(), // Pro feature
    min_subscribers: z.coerce.number().min(0).optional(), // Pro feature
    max_subscribers: z.coerce.number().min(0).optional(), // Pro feature
    min_videos: z.coerce.number().min(0).optional(), // Pro feature
    max_videos: z.coerce.number().min(0).optional(), // Pro feature
    published_from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), // Pro feature
    published_to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), // Pro feature
    hashtags: z.string().optional(), // Pro feature - comma separated for AND logic
  })
);

// Video query schemas
export const VideosQuerySchema = PaginationQuerySchema.merge(
  z.object({
    type: z.enum(['all', 'video', 'short']).default('all'),
    category: z.coerce.number().min(1).optional(), // Pro feature
    hashtags: z.string().optional(), // Pro feature - comma separated for AND logic
    date_from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), // Pro feature
    date_to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), // Pro feature
    sort: z.enum(['published_at', 'view_count', 'like_count']).default('published_at'),
    order: z.enum(['asc', 'desc']).default('desc'),
  })
);

// Channel response types
export interface ChannelListItem {
  id: string;
  handle: string;
  title: string;
  thumbnail_url: string | null;
  country_code: string | null;
  published_at: string;
  metrics: {
    subscriber_count: string;
    view_count: string;
    video_count: string;
    diff_subscribers_30d: string;
    rate_subscribers_30d: number;
    diff_views_30d: string;
    rate_views_30d: number;
    diff_videos_30d: number;
    rate_videos_30d: number;
    est_revenue_30d: string;
    primary_category_id: number | null;
    is_shorts_channel: boolean;
    shorts_ratio_recent: number;
  };
}

export interface ChannelDetail extends ChannelListItem {
  description: string | null;
  hashtags: Array<{
    id: string;
    tag: string;
  }>;
}

export interface ChannelStats {
  channel_id: string;
  stats_30d: Array<{
    date: string;
    subscriber_count: string;
    view_count: string;
    video_count: string;
    daily_views: string | null;
    daily_revenue: string | null;
  }>;
}

// Video response types
export interface VideoListItem {
  id: string;
  title: string;
  thumbnail_url: string | null;
  published_at: string;
  category_id: number | null;
  duration_sec: number;
  is_short: boolean;
  view_count: string;
  like_count: string;
  comment_count: string;
}

export interface VideoDetail extends VideoListItem {
  channel_id: string;
  description: string | null;
  channel: {
    id: string;
    handle: string;
    title: string;
    thumbnail_url: string | null;
  };
}

// Pro feature detection
export const PRO_FEATURES = {
  COUNTRY_FILTER: 'country',
  CATEGORY_FILTER: 'category',
  SUBSCRIBER_RANGE: 'subscriber_range',
  VIDEO_RANGE: 'video_range',
  HASHTAG_FILTER: 'hashtags',
  DATE_RANGE: 'date_range',
} as const;

export type ProFeature = typeof PRO_FEATURES[keyof typeof PRO_FEATURES];

// HTTP Status codes
export const HTTP_STATUS = {
  OK: 200,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  INTERNAL_SERVER_ERROR: 500,
} as const;

// Error codes
export const ERROR_CODES = {
  VALIDATION_FAILED: 'VALIDATION_FAILED',
  PRO_REQUIRED: 'PRO_REQUIRED',
  CHANNEL_NOT_FOUND: 'CHANNEL_NOT_FOUND',
  VIDEO_NOT_FOUND: 'VIDEO_NOT_FOUND',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  INVALID_CURSOR: 'INVALID_CURSOR',
} as const;

export type ErrorCode = typeof ERROR_CODES[keyof typeof ERROR_CODES];

// Type exports for query parameters
export type ChannelsQuery = z.infer<typeof ChannelsQuerySchema>;
export type VideosQuery = z.infer<typeof VideosQuerySchema>;
export type PaginationQuery = z.infer<typeof PaginationQuerySchema>;