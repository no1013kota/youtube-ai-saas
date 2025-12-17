/**
 * YouTube Data API v3 Zod Schema Definitions
 * 
 * Runtime validation schemas for YouTube API responses using Zod.
 * These schemas provide type-safe validation and parsing of API responses.
 * 
 * @see https://developers.google.com/youtube/v3/docs
 * @see https://zod.dev/
 */

import { z } from 'zod';

// =============================================================================
// Base Schemas & Common Types
// =============================================================================

/**
 * Common properties for all YouTube resources
 */
export const YouTubeResourceSchema = z.object({
  etag: z.string(),
  kind: z.string(),
});

/**
 * Thumbnail information schema
 */
export const YouTubeThumbnailSchema = z.object({
  url: z.string().url(),
  width: z.number().positive(),
  height: z.number().positive(),
});

/**
 * Collection of thumbnails schema
 */
export const YouTubeThumbnailsSchema = z.object({
  default: YouTubeThumbnailSchema.optional(),
  medium: YouTubeThumbnailSchema.optional(),
  high: YouTubeThumbnailSchema.optional(),
  standard: YouTubeThumbnailSchema.optional(),
  maxres: YouTubeThumbnailSchema.optional(),
});

/**
 * Localized strings schema
 */
export const YouTubeLocalizedStringSchema = z.object({
  title: z.string(),
  description: z.string(),
});

// =============================================================================
// Channel Resource Schemas
// =============================================================================

/**
 * YouTube Channel snippet schema
 */
export const YouTubeChannelSnippetSchema = z.object({
  title: z.string(),
  description: z.string(),
  customUrl: z.string().optional(),
  publishedAt: z.string().datetime(),
  thumbnails: YouTubeThumbnailsSchema,
  defaultLanguage: z.string().optional(),
  localized: YouTubeLocalizedStringSchema.optional(),
  country: z.string().optional(),
});

/**
 * YouTube Channel statistics schema
 */
export const YouTubeChannelStatisticsSchema = z.object({
  viewCount: z.string().regex(/^\d+$/, 'Must be numeric string'),
  subscriberCount: z.string().regex(/^\d+$/, 'Must be numeric string'),
  hiddenSubscriberCount: z.boolean(),
  videoCount: z.string().regex(/^\d+$/, 'Must be numeric string'),
});

/**
 * YouTube Channel content details schema
 */
export const YouTubeChannelContentDetailsSchema = z.object({
  relatedPlaylists: z.object({
    likes: z.string().optional(),
    favorites: z.string().optional(),
    uploads: z.string(),
  }),
});

/**
 * YouTube Channel status schema
 */
export const YouTubeChannelStatusSchema = z.object({
  privacyStatus: z.enum(['public', 'unlisted', 'private']),
  isLinked: z.boolean(),
  longUploadsStatus: z.enum(['allowed', 'eligible', 'disallowed']),
  madeForKids: z.boolean().optional(),
  selfDeclaredMadeForKids: z.boolean().optional(),
});

/**
 * YouTube Channel branding settings schema
 */
export const YouTubeChannelBrandingSettingsSchema = z.object({
  channel: z.object({
    title: z.string().optional(),
    description: z.string().optional(),
    keywords: z.string().optional(),
    trackingAnalyticsAccountId: z.string().optional(),
    unsubscribedTrailer: z.string().optional(),
    defaultLanguage: z.string().optional(),
    country: z.string().optional(),
  }),
});

/**
 * Complete YouTube Channel resource schema
 */
export const YouTubeChannelSchema = YouTubeResourceSchema.extend({
  kind: z.literal('youtube#channel'),
  id: z.string(),
  snippet: YouTubeChannelSnippetSchema.optional(),
  statistics: YouTubeChannelStatisticsSchema.optional(),
  contentDetails: YouTubeChannelContentDetailsSchema.optional(),
  status: YouTubeChannelStatusSchema.optional(),
  brandingSettings: YouTubeChannelBrandingSettingsSchema.optional(),
});

// =============================================================================
// Video Resource Schemas
// =============================================================================

/**
 * YouTube Video snippet schema
 */
export const YouTubeVideoSnippetSchema = z.object({
  publishedAt: z.string().datetime(),
  channelId: z.string(),
  title: z.string(),
  description: z.string(),
  thumbnails: YouTubeThumbnailsSchema,
  channelTitle: z.string(),
  tags: z.array(z.string()).optional(),
  categoryId: z.string(),
  liveBroadcastContent: z.enum(['none', 'upcoming', 'live', 'completed']),
  defaultLanguage: z.string().optional(),
  localized: YouTubeLocalizedStringSchema.optional(),
  defaultAudioLanguage: z.string().optional(),
});

/**
 * YouTube Video statistics schema
 */
export const YouTubeVideoStatisticsSchema = z.object({
  viewCount: z.string().regex(/^\d+$/, 'Must be numeric string'),
  likeCount: z.string().regex(/^\d+$/, 'Must be numeric string').optional(),
  commentCount: z.string().regex(/^\d+$/, 'Must be numeric string').optional(),
});

/**
 * YouTube Video content details schema
 */
export const YouTubeVideoContentDetailsSchema = z.object({
  duration: z.string().regex(/^PT(\d+H)?(\d+M)?(\d+S)?$/, 'Must be ISO 8601 duration'),
  dimension: z.enum(['2d', '3d']),
  definition: z.enum(['hd', 'sd']),
  caption: z.enum(['true', 'false']),
  licensedContent: z.boolean(),
  regionRestriction: z.object({
    allowed: z.array(z.string()).optional(),
    blocked: z.array(z.string()).optional(),
  }).optional(),
  projection: z.enum(['rectangular', '360']).optional(),
  hasCustomThumbnail: z.boolean().optional(),
});

/**
 * YouTube Video status schema
 */
export const YouTubeVideoStatusSchema = z.object({
  uploadStatus: z.enum(['uploaded', 'processed', 'failed', 'rejected', 'deleted']),
  failureReason: z.enum(['conversion', 'invalidFile', 'emptyFile', 'tooSmall', 'codec', 'uploadAborted']).optional(),
  rejectionReason: z.enum(['copyright', 'inappropriate', 'duplicate', 'termsOfUse', 'uploaderAccountSuspended', 'length', 'claim', 'uploaderAccountClosed', 'trademark', 'legal']).optional(),
  privacyStatus: z.enum(['public', 'unlisted', 'private']),
  publishAt: z.string().datetime().optional(),
  license: z.enum(['youtube', 'creativeCommon']),
  embeddable: z.boolean(),
  publicStatsViewable: z.boolean(),
  madeForKids: z.boolean().optional(),
  selfDeclaredMadeForKids: z.boolean().optional(),
  containsSyntheticMedia: z.boolean().optional(),
});

/**
 * Complete YouTube Video resource schema
 */
export const YouTubeVideoSchema = YouTubeResourceSchema.extend({
  kind: z.literal('youtube#video'),
  id: z.string(),
  snippet: YouTubeVideoSnippetSchema.optional(),
  statistics: YouTubeVideoStatisticsSchema.optional(),
  contentDetails: YouTubeVideoContentDetailsSchema.optional(),
  status: YouTubeVideoStatusSchema.optional(),
});

// =============================================================================
// Playlist Resource Schemas
// =============================================================================

/**
 * YouTube Playlist snippet schema
 */
export const YouTubePlaylistSnippetSchema = z.object({
  publishedAt: z.string().datetime(),
  channelId: z.string(),
  title: z.string(),
  description: z.string(),
  thumbnails: YouTubeThumbnailsSchema,
  channelTitle: z.string(),
  defaultLanguage: z.string().optional(),
  localized: YouTubeLocalizedStringSchema.optional(),
});

/**
 * YouTube Playlist content details schema
 */
export const YouTubePlaylistContentDetailsSchema = z.object({
  itemCount: z.number().nonnegative(),
});

/**
 * YouTube Playlist status schema
 */
export const YouTubePlaylistStatusSchema = z.object({
  privacyStatus: z.enum(['public', 'unlisted', 'private']),
});

/**
 * Complete YouTube Playlist resource schema
 */
export const YouTubePlaylistSchema = YouTubeResourceSchema.extend({
  kind: z.literal('youtube#playlist'),
  id: z.string(),
  snippet: YouTubePlaylistSnippetSchema.optional(),
  contentDetails: YouTubePlaylistContentDetailsSchema.optional(),
  status: YouTubePlaylistStatusSchema.optional(),
});

/**
 * YouTube PlaylistItem snippet schema
 */
export const YouTubePlaylistItemSnippetSchema = z.object({
  publishedAt: z.string().datetime(),
  channelId: z.string(),
  title: z.string(),
  description: z.string(),
  thumbnails: YouTubeThumbnailsSchema,
  channelTitle: z.string(),
  videoOwnerChannelTitle: z.string().optional(),
  videoOwnerChannelId: z.string().optional(),
  playlistId: z.string(),
  position: z.number().nonnegative(),
  resourceId: z.object({
    kind: z.string(),
    videoId: z.string().optional(),
  }),
});

/**
 * YouTube PlaylistItem content details schema
 */
export const YouTubePlaylistItemContentDetailsSchema = z.object({
  videoId: z.string(),
  startAt: z.string().optional(),
  endAt: z.string().optional(),
  note: z.string().optional(),
  videoPublishedAt: z.string().datetime().optional(),
});

/**
 * YouTube PlaylistItem status schema
 */
export const YouTubePlaylistItemStatusSchema = z.object({
  privacyStatus: z.enum(['public', 'unlisted', 'private']),
});

/**
 * Complete YouTube PlaylistItem resource schema
 */
export const YouTubePlaylistItemSchema = YouTubeResourceSchema.extend({
  kind: z.literal('youtube#playlistItem'),
  id: z.string(),
  snippet: YouTubePlaylistItemSnippetSchema.optional(),
  contentDetails: YouTubePlaylistItemContentDetailsSchema.optional(),
  status: YouTubePlaylistItemStatusSchema.optional(),
});

// =============================================================================
// API Response Schemas
// =============================================================================

/**
 * Generic YouTube API list response schema
 */
export const YouTubeListResponseSchema = <T extends z.ZodTypeAny>(itemSchema: T) =>
  z.object({
    kind: z.string(),
    etag: z.string(),
    nextPageToken: z.string().optional(),
    prevPageToken: z.string().optional(),
    pageInfo: z.object({
      totalResults: z.number().nonnegative(),
      resultsPerPage: z.number().positive(),
    }),
    items: z.array(itemSchema),
  });

/**
 * YouTube Channels list response schema
 */
export const YouTubeChannelListResponseSchema = YouTubeListResponseSchema(YouTubeChannelSchema);

/**
 * YouTube Videos list response schema
 */
export const YouTubeVideoListResponseSchema = YouTubeListResponseSchema(YouTubeVideoSchema);

/**
 * YouTube Playlists list response schema
 */
export const YouTubePlaylistListResponseSchema = YouTubeListResponseSchema(YouTubePlaylistSchema);

/**
 * YouTube PlaylistItems list response schema
 */
export const YouTubePlaylistItemListResponseSchema = YouTubeListResponseSchema(YouTubePlaylistItemSchema);

// =============================================================================
// Error Schemas
// =============================================================================

/**
 * YouTube API error detail schema
 */
export const YouTubeApiErrorDetailSchema = z.object({
  domain: z.string(),
  reason: z.string(),
  message: z.string(),
  locationType: z.enum(['header', 'parameter']).optional(),
  location: z.string().optional(),
});

/**
 * YouTube API error response schema
 */
export const YouTubeApiErrorSchema = z.object({
  error: z.object({
    code: z.number(),
    message: z.string(),
    errors: z.array(YouTubeApiErrorDetailSchema),
    status: z.string().optional(),
  }),
});

/**
 * Common error reasons schema
 */
export const YouTubeApiErrorReasonSchema = z.enum([
  'quotaExceeded',
  'dailyLimitExceeded',
  'usageLimitsExceeded',
  'rateLimitExceeded',
  'playlistNotFound',
  'channelNotFound',
  'videoNotFound',
  'forbidden',
  'badRequest',
  'unauthorized',
  'accessNotConfigured',
  'keyInvalid',
  'keyExpired',
  'backendError',
  'internalError',
]);

// =============================================================================
// Service Layer Schemas
// =============================================================================

/**
 * YouTube API request options schema
 */
export const YouTubeApiRequestOptionsSchema = z.object({
  part: z.union([z.string(), z.array(z.string())]),
  maxResults: z.number().positive().max(50).optional(),
  pageToken: z.string().optional(),
}).catchall(z.any()); // Allow additional properties

/**
 * YouTube service configuration schema
 */
export const YouTubeServiceConfigSchema = z.object({
  apiKey: z.string().min(1),
  baseUrl: z.string().url().optional().default('https://www.googleapis.com/youtube/v3'),
  timeout: z.number().positive().optional().default(30000),
  maxRetries: z.number().nonnegative().optional().default(3),
  trackQuota: z.boolean().optional().default(true),
});

/**
 * Quota usage tracking schema
 */
export const YouTubeQuotaUsageSchema = z.object({
  dailyUsage: z.number().nonnegative(),
  dailyLimit: z.number().positive(),
  remaining: z.number().nonnegative(),
  lastReset: z.date(),
  operations: z.record(z.string(), z.number()),
});

/**
 * Bulk operation result schema
 */
export const YouTubeBulkResultSchema = <T extends z.ZodTypeAny>(itemSchema: T) =>
  z.object({
    success: z.array(itemSchema),
    failures: z.array(z.object({
      id: z.string(),
      error: z.instanceof(Error),
    })),
    quotaCost: z.number().nonnegative(),
  });

/**
 * Handle resolution result schema
 */
export const YouTubeHandleResolutionSchema = z.object({
  channelId: z.string(),
  handle: z.string(),
  success: z.boolean(),
  error: z.string().optional(),
});

// =============================================================================
// Utility Functions
// =============================================================================

/**
 * Validates and parses a YouTube Channel response
 */
export const parseYouTubeChannel = (data: unknown) => {
  return YouTubeChannelSchema.parse(data);
};

/**
 * Validates and parses a YouTube Video response
 */
export const parseYouTubeVideo = (data: unknown) => {
  return YouTubeVideoSchema.parse(data);
};

/**
 * Validates and parses a YouTube Playlist response
 */
export const parseYouTubePlaylist = (data: unknown) => {
  return YouTubePlaylistSchema.parse(data);
};

/**
 * Validates and parses a YouTube PlaylistItem response
 */
export const parseYouTubePlaylistItem = (data: unknown) => {
  return YouTubePlaylistItemSchema.parse(data);
};

/**
 * Validates and parses a YouTube Channels list response
 */
export const parseYouTubeChannelListResponse = (data: unknown) => {
  return YouTubeChannelListResponseSchema.parse(data);
};

/**
 * Validates and parses a YouTube Videos list response
 */
export const parseYouTubeVideoListResponse = (data: unknown) => {
  return YouTubeVideoListResponseSchema.parse(data);
};

/**
 * Validates and parses a YouTube Playlists list response
 */
export const parseYouTubePlaylistListResponse = (data: unknown) => {
  return YouTubePlaylistListResponseSchema.parse(data);
};

/**
 * Validates and parses a YouTube PlaylistItems list response
 */
export const parseYouTubePlaylistItemListResponse = (data: unknown) => {
  return YouTubePlaylistItemListResponseSchema.parse(data);
};

/**
 * Validates and parses a YouTube API error response
 */
export const parseYouTubeApiError = (data: unknown) => {
  return YouTubeApiErrorSchema.parse(data);
};

/**
 * Validates YouTube service configuration
 */
export const parseYouTubeServiceConfig = (data: unknown) => {
  return YouTubeServiceConfigSchema.parse(data);
};

/**
 * Safe parsing with error handling
 */
export const safeParseYouTubeResponse = <T>(
  schema: z.ZodSchema<T>,
  data: unknown
): { success: true; data: T } | { success: false; error: z.ZodError } => {
  const result = schema.safeParse(data);
  return result.success 
    ? { success: true, data: result.data }
    : { success: false, error: result.error };
};

// =============================================================================
// Type Inference
// =============================================================================

// Export inferred types for use with TypeScript
export type YouTubeChannelType = z.infer<typeof YouTubeChannelSchema>;
export type YouTubeVideoType = z.infer<typeof YouTubeVideoSchema>;
export type YouTubePlaylistType = z.infer<typeof YouTubePlaylistSchema>;
export type YouTubePlaylistItemType = z.infer<typeof YouTubePlaylistItemSchema>;
export type YouTubeChannelListResponseType = z.infer<typeof YouTubeChannelListResponseSchema>;
export type YouTubeVideoListResponseType = z.infer<typeof YouTubeVideoListResponseSchema>;
export type YouTubePlaylistListResponseType = z.infer<typeof YouTubePlaylistListResponseSchema>;
export type YouTubePlaylistItemListResponseType = z.infer<typeof YouTubePlaylistItemListResponseSchema>;
export type YouTubeApiErrorType = z.infer<typeof YouTubeApiErrorSchema>;
export type YouTubeServiceConfigType = z.infer<typeof YouTubeServiceConfigSchema>;
export type YouTubeQuotaUsageType = z.infer<typeof YouTubeQuotaUsageSchema>;
export type YouTubeHandleResolutionType = z.infer<typeof YouTubeHandleResolutionSchema>;