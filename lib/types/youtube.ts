/**
 * YouTube Data API v3 Types
 * Comprehensive type definitions for YouTube API responses and service layer
 */

// Base YouTube API Response Structure
export interface YouTubeApiResponse<T> {
  kind: string;
  etag: string;
  nextPageToken?: string;
  prevPageToken?: string;
  pageInfo: {
    totalResults: number;
    resultsPerPage: number;
  };
  items: T[];
}

// YouTube Channel Types
export interface YouTubeChannelResource {
  kind: 'youtube#channel';
  etag: string;
  id: string;
  snippet?: YouTubeChannelSnippet;
  statistics?: YouTubeChannelStatistics;
  contentDetails?: YouTubeChannelContentDetails;
  status?: YouTubeChannelStatus;
}

export interface YouTubeChannelSnippet {
  title: string;
  description: string;
  publishedAt: string;
  thumbnails: YouTubeThumbnails;
  country?: string;
  customUrl?: string;
}

export interface YouTubeChannelStatistics {
  viewCount: string;
  subscriberCount?: string; // Can be hidden by channel
  hiddenSubscriberCount: boolean;
  videoCount: string;
}

export interface YouTubeChannelContentDetails {
  relatedPlaylists: {
    uploads: string;
    likes?: string;
  };
}

export interface YouTubeChannelStatus {
  privacyStatus: 'public' | 'private' | 'unlisted';
  isLinked: boolean;
}

// YouTube Search Types (for handle resolution)
export interface YouTubeSearchResource {
  kind: 'youtube#searchResult';
  etag: string;
  id: {
    kind: string;
    channelId?: string;
    videoId?: string;
  };
  snippet: {
    publishedAt: string;
    channelId: string;
    title: string;
    description: string;
    thumbnails: YouTubeThumbnails;
    channelTitle: string;
  };
}

// YouTube Video Types
export interface YouTubeVideoResource {
  kind: 'youtube#video';
  etag: string;
  id: string;
  snippet?: YouTubeVideoSnippet;
  statistics?: YouTubeVideoStatistics;
  contentDetails?: YouTubeVideoContentDetails;
  status?: YouTubeVideoStatus;
}

export interface YouTubeVideoSnippet {
  publishedAt: string;
  channelId: string;
  title: string;
  description: string;
  thumbnails: YouTubeThumbnails;
  channelTitle: string;
  categoryId: string;
  defaultLanguage?: string;
  tags?: string[];
}

export interface YouTubeVideoStatistics {
  viewCount: string;
  likeCount?: string;
  favoriteCount: string;
  commentCount?: string;
}

export interface YouTubeVideoContentDetails {
  duration: string; // ISO 8601 format (e.g., "PT4M13S")
  dimension: '2d' | '3d';
  definition: 'hd' | 'sd';
  caption: 'true' | 'false';
}

export interface YouTubeVideoStatus {
  uploadStatus: string;
  privacyStatus: 'public' | 'private' | 'unlisted';
  license: 'youtube' | 'creativeCommon';
  embeddable: boolean;
  publicStatsViewable: boolean;
}

// YouTube Playlist Item Types
export interface YouTubePlaylistItemResource {
  kind: 'youtube#playlistItem';
  etag: string;
  id: string;
  snippet?: YouTubePlaylistItemSnippet;
  contentDetails?: YouTubePlaylistItemContentDetails;
  status?: YouTubePlaylistItemStatus;
}

export interface YouTubePlaylistItemSnippet {
  publishedAt: string;
  channelId: string;
  title: string;
  description: string;
  thumbnails: YouTubeThumbnails;
  channelTitle: string;
  playlistId: string;
  position: number;
  resourceId: {
    kind: string;
    videoId: string;
  };
}

export interface YouTubePlaylistItemContentDetails {
  videoId: string;
  startAt?: string;
  endAt?: string;
  note?: string;
  videoPublishedAt: string;
}

export interface YouTubePlaylistItemStatus {
  privacyStatus: 'public' | 'private' | 'unlisted';
}

// Shared Types
export interface YouTubeThumbnails {
  default?: YouTubeThumbnail;
  medium?: YouTubeThumbnail;
  high?: YouTubeThumbnail;
  standard?: YouTubeThumbnail;
  maxres?: YouTubeThumbnail;
}

export interface YouTubeThumbnail {
  url: string;
  width: number;
  height: number;
}

// Service Layer Types (for our internal use)
export interface ChannelLookupResult {
  channelId: string;
  title: string;
  description: string;
  thumbnailUrl?: string;
  customUrl?: string;
  publishedAt: Date;
  country?: string;
  uploadsPlaylistId: string;
}

export interface ChannelStatsResult {
  channelId: string;
  subscriberCount: bigint;
  viewCount: bigint;
  videoCount: bigint;
  hiddenSubscriberCount: boolean;
  fetchedAt: Date;
}

export interface VideoResult {
  videoId: string;
  channelId: string;
  title: string;
  description?: string;
  publishedAt: Date;
  thumbnailUrl?: string;
  categoryId?: number;
  durationSeconds: number;
  isShort: boolean;
  viewCount: bigint;
  likeCount?: bigint;
  commentCount?: bigint;
  tags?: string[];
}

export interface PlaylistItemResult {
  videoId: string;
  title: string;
  publishedAt: Date;
  position: number;
}

// Error Types
export interface YouTubeApiError {
  code: number;
  message: string;
  errors?: Array<{
    domain: string;
    reason: string;
    message: string;
  }>;
}

export interface YouTubeServiceError extends Error {
  type: 'QUOTA_EXCEEDED' | 'RATE_LIMITED' | 'INVALID_CREDENTIALS' | 'NOT_FOUND' | 'NETWORK_ERROR' | 'UNKNOWN';
  originalError?: YouTubeApiError;
  retryable: boolean;
  quotaCost?: number;
}

// Service Configuration Types
export interface YouTubeServiceOptions {
  apiKey: string;
  enableQuotaTracking?: boolean;
  enableRetries?: boolean;
  maxRetries?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
}

export interface BatchRequest<T> {
  ids: string[];
  batchSize: number;
  processBatch: (batch: string[]) => Promise<T[]>;
}

export interface BatchResult<T> {
  results: T[];
  errors: Array<{
    id: string;
    error: YouTubeServiceError;
  }>;
  quotaUsed: number;
  requestCount: number;
}

// Utility Types for Handle Resolution
export interface HandleSearchResult {
  channelId: string;
  title: string;
  customUrl?: string;
  found: boolean;
}

// Duration Parsing Types
export interface ParsedDuration {
  hours: number;
  minutes: number;
  seconds: number;
  totalSeconds: number;
}

// Export commonly used type aliases
export type YouTubeChannelResponse = YouTubeApiResponse<YouTubeChannelResource>;
export type YouTubeSearchResponse = YouTubeApiResponse<YouTubeSearchResource>;
export type YouTubeVideoResponse = YouTubeApiResponse<YouTubeVideoResource>;
export type YouTubePlaylistItemResponse = YouTubeApiResponse<YouTubePlaylistItemResource>;