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
 * Complete YouTube Channel resource schema
 */
export const YouTubeChannelSchema = YouTubeResourceSchema.extend({
  kind: z.literal('youtube#channel'),
  id: z.string(),
  snippet: YouTubeChannelSnippetSchema.optional(),
  statistics: YouTubeChannelStatisticsSchema.optional(),
  contentDetails: YouTubeChannelContentDetailsSchema.optional(),
  status: YouTubeChannelStatusSchema.optional(),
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
 * Complete YouTube Video resource schema
 */
export const YouTubeVideoSchema = YouTubeResourceSchema.extend({
  kind: z.literal('youtube#video'),
  id: z.string(),
  snippet: YouTubeVideoSnippetSchema.optional(),
  statistics: YouTubeVideoStatisticsSchema.optional(),
});

// =============================================================================
// Playlist Resource Schemas
// =============================================================================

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
  playlistId: z.string(),
  position: z.number().nonnegative(),
  resourceId: z.object({
    kind: z.string(),
    videoId: z.string().optional(),
  }),
});

/**
 * Complete YouTube PlaylistItem resource schema
 */
export const YouTubePlaylistItemSchema = YouTubeResourceSchema.extend({
  kind: z.literal('youtube#playlistItem'),
  id: z.string(),
  snippet: YouTubePlaylistItemSnippetSchema.optional(),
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
 * YouTube PlaylistItems list response schema
 */
export const YouTubePlaylistItemListResponseSchema = YouTubeListResponseSchema(YouTubePlaylistItemSchema);

// =============================================================================
// Error Schemas
// =============================================================================

/**
 * YouTube API error response schema
 */
export const YouTubeApiErrorSchema = z.object({
  error: z.object({
    code: z.number(),
    message: z.string(),
    errors: z.array(z.object({
      domain: z.string(),
      reason: z.string(),
      message: z.string(),
      locationType: z.enum(['header', 'parameter']).optional(),
      location: z.string().optional(),
    })),
    status: z.string().optional(),
  }),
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

// =============================================================================
// Type Inference
// =============================================================================

// Export inferred types for use with TypeScript
export type YouTubeChannelType = z.infer<typeof YouTubeChannelSchema>;
export type YouTubeVideoType = z.infer<typeof YouTubeVideoSchema>;
export type YouTubePlaylistItemType = z.infer<typeof YouTubePlaylistItemSchema>;
export type YouTubeChannelListResponseType = z.infer<typeof YouTubeChannelListResponseSchema>;
export type YouTubeVideoListResponseType = z.infer<typeof YouTubeVideoListResponseSchema>;
export type YouTubePlaylistItemListResponseType = z.infer<typeof YouTubePlaylistItemListResponseSchema>;
export type YouTubeApiErrorType = z.infer<typeof YouTubeApiErrorSchema>;