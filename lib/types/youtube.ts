/**
 * YouTube Data API v3 TypeScript Interface Definitions
 * 
 * Comprehensive type definitions for YouTube API responses including:
 * - Channel resources
 * - Video resources  
 * - Playlist and PlaylistItem resources
 * - Error responses
 * - API request/response wrappers
 * 
 * @see https://developers.google.com/youtube/v3/docs
 */

// =============================================================================
// Base Types & Common Interfaces
// =============================================================================

/**
 * Common properties for all YouTube resources
 */
export interface YouTubeResource {
  /** The Etag of this resource */
  etag: string;
  /** The type of the API resource */
  kind: string;
}

/**
 * Thumbnail information for YouTube resources
 */
export interface YouTubeThumbnail {
  /** The thumbnail image's URL */
  url: string;
  /** The thumbnail image's width */
  width: number;
  /** The thumbnail image's height */
  height: number;
}

/**
 * Collection of thumbnails for a YouTube resource
 */
export interface YouTubeThumbnails {
  /** Default thumbnail (120x90) */
  default?: YouTubeThumbnail;
  /** Medium thumbnail (320x180) */
  medium?: YouTubeThumbnail;
  /** High quality thumbnail (480x360) */
  high?: YouTubeThumbnail;
  /** Standard thumbnail (640x480) */
  standard?: YouTubeThumbnail;
  /** Maximum resolution thumbnail (1280x720) */
  maxres?: YouTubeThumbnail;
}

/**
 * Localized strings for YouTube resources
 */
export interface YouTubeLocalizedString {
  /** The localized title */
  title: string;
  /** The localized description */
  description: string;
}

// =============================================================================
// Channel Resource Types
// =============================================================================

/**
 * YouTube Channel resource
 * @see https://developers.google.com/youtube/v3/docs/channels
 */
export interface YouTubeChannel extends YouTubeResource {
  kind: 'youtube#channel';
  /** The ID that YouTube uses to uniquely identify the channel */
  id: string;
  /** Basic details about the channel */
  snippet?: YouTubeChannelSnippet;
  /** Statistics about the channel */
  statistics?: YouTubeChannelStatistics;
  /** Content details for the channel */
  contentDetails?: YouTubeChannelContentDetails;
  /** Status of the channel */
  status?: YouTubeChannelStatus;
  /** Branding settings for the channel */
  brandingSettings?: YouTubeChannelBrandingSettings;
}

/**
 * Basic details about a YouTube channel
 */
export interface YouTubeChannelSnippet {
  /** The channel's title */
  title: string;
  /** The channel's description */
  description: string;
  /** The custom URL for the channel */
  customUrl?: string;
  /** The date and time that the channel was published */
  publishedAt: string;
  /** Thumbnails for the channel */
  thumbnails: YouTubeThumbnails;
  /** The default language of the channel's metadata */
  defaultLanguage?: string;
  /** Localized channel title and description */
  localized?: YouTubeLocalizedString;
  /** The country with which the channel is associated */
  country?: string;
}

/**
 * Statistics about a YouTube channel
 */
export interface YouTubeChannelStatistics {
  /** The number of times the channel has been viewed */
  viewCount: string;
  /** The number of subscribers that the channel has */
  subscriberCount: string;
  /** Indicates whether the subscriber count is publicly visible */
  hiddenSubscriberCount: boolean;
  /** The number of public videos uploaded to the channel */
  videoCount: string;
}

/**
 * Content details for a YouTube channel
 */
export interface YouTubeChannelContentDetails {
  /** Playlists related to the channel */
  relatedPlaylists: {
    /** The ID of the playlist that contains the channel's liked videos */
    likes?: string;
    /** The ID of the playlist that contains the channel's favorite videos */
    favorites?: string;
    /** The ID of the playlist that contains the channel's uploaded videos */
    uploads: string;
  };
}

/**
 * Status of a YouTube channel
 */
export interface YouTubeChannelStatus {
  /** Privacy status of the channel */
  privacyStatus: 'public' | 'unlisted' | 'private';
  /** Indicates whether the channel is linked to a Google+ account */
  isLinked: boolean;
  /** Indicates whether the channel can upload long videos */
  longUploadsStatus: 'allowed' | 'eligible' | 'disallowed';
  /** Indicates whether the channel is designated as made for kids */
  madeForKids?: boolean;
  /** Indicates whether the channel owner self-declared as made for kids */
  selfDeclaredMadeForKids?: boolean;
}

/**
 * Branding settings for a YouTube channel
 */
export interface YouTubeChannelBrandingSettings {
  channel: {
    /** The channel's title */
    title?: string;
    /** The channel's description */
    description?: string;
    /** Keywords describing the channel */
    keywords?: string;
    /** The ID for a Google Analytics account to track website traffic */
    trackingAnalyticsAccountId?: string;
    /** The video to show when users visit the channel and aren't subscribed */
    unsubscribedTrailer?: string;
    /** The default language for the channel's metadata */
    defaultLanguage?: string;
    /** The country associated with the channel */
    country?: string;
  };
}

// =============================================================================
// Video Resource Types
// =============================================================================

/**
 * YouTube Video resource
 * @see https://developers.google.com/youtube/v3/docs/videos
 */
export interface YouTubeVideo extends YouTubeResource {
  kind: 'youtube#video';
  /** The ID that YouTube uses to uniquely identify the video */
  id: string;
  /** Basic details about the video */
  snippet?: YouTubeVideoSnippet;
  /** Statistics about the video */
  statistics?: YouTubeVideoStatistics;
  /** Content details about the video */
  contentDetails?: YouTubeVideoContentDetails;
  /** Status of the video */
  status?: YouTubeVideoStatus;
}

/**
 * Basic details about a YouTube video
 */
export interface YouTubeVideoSnippet {
  /** The date and time that the video was published */
  publishedAt: string;
  /** The ID that YouTube uses to uniquely identify the channel that the video was uploaded to */
  channelId: string;
  /** The video's title */
  title: string;
  /** The video's description */
  description: string;
  /** Thumbnails for the video */
  thumbnails: YouTubeThumbnails;
  /** Channel title for the channel that the video belongs to */
  channelTitle: string;
  /** A list of keyword tags associated with the video */
  tags?: string[];
  /** The YouTube video category associated with the video */
  categoryId: string;
  /** Indicates if the video is an upcoming/active live broadcast */
  liveBroadcastContent: 'none' | 'upcoming' | 'live' | 'completed';
  /** The default language of the video's title, description, and default audio track */
  defaultLanguage?: string;
  /** Localized snippet selected with the hl parameter */
  localized?: YouTubeLocalizedString;
  /** The default audio language of the video's audio track */
  defaultAudioLanguage?: string;
}

/**
 * Statistics about a YouTube video
 */
export interface YouTubeVideoStatistics {
  /** The number of times the video has been viewed */
  viewCount: string;
  /** The number of users who have indicated that they liked the video */
  likeCount?: string;
  /** The number of comments for the video */
  commentCount?: string;
}

/**
 * Content details about a YouTube video
 */
export interface YouTubeVideoContentDetails {
  /** The length of the video. The tag value is an ISO 8601 duration */
  duration: string;
  /** Indicates whether the video is available in 2D or 3D */
  dimension: '2d' | '3d';
  /** Indicates whether the video is available in high definition (HD) or only in standard definition */
  definition: 'hd' | 'sd';
  /** Indicates whether captions are available for the video */
  caption: 'true' | 'false';
  /** Indicates whether the video represents licensed content */
  licensedContent: boolean;
  /** The regionRestriction object contains information about the countries where a video is (or is not) viewable */
  regionRestriction?: {
    /** A list of region codes that identify countries where the video is viewable */
    allowed?: string[];
    /** A list of region codes that identify countries where the video is blocked */
    blocked?: string[];
  };
  /** The projection format of the video */
  projection?: 'rectangular' | '360';
  /** Indicates whether the video uploader has provided a custom thumbnail image for the video */
  hasCustomThumbnail?: boolean;
}

/**
 * Status of a YouTube video
 */
export interface YouTubeVideoStatus {
  /** The status of the uploaded video */
  uploadStatus: 'uploaded' | 'processed' | 'failed' | 'rejected' | 'deleted';
  /** The reason that YouTube failed to process the video */
  failureReason?: 'conversion' | 'invalidFile' | 'emptyFile' | 'tooSmall' | 'codec' | 'uploadAborted';
  /** The reason that YouTube rejected the uploaded video */
  rejectionReason?: 'copyright' | 'inappropriate' | 'duplicate' | 'termsOfUse' | 'uploaderAccountSuspended' | 'length' | 'claim' | 'uploaderAccountClosed' | 'trademark' | 'legal';
  /** The video's privacy status */
  privacyStatus: 'public' | 'unlisted' | 'private';
  /** The date and time when the video is scheduled to publish */
  publishAt?: string;
  /** The video's license */
  license: 'youtube' | 'creativeCommon';
  /** Indicates whether the video can be embedded on another website */
  embeddable: boolean;
  /** Indicates whether the extended video statistics on the video's watch page are publicly viewable */
  publicStatsViewable: boolean;
  /** Indicates whether the video is designated as child-directed */
  madeForKids?: boolean;
  /** Indicates whether the video is self-declared as child-directed */
  selfDeclaredMadeForKids?: boolean;
  /** Indicates whether the video contains synthetic media */
  containsSyntheticMedia?: boolean;
}

// =============================================================================
// Playlist Resource Types
// =============================================================================

/**
 * YouTube Playlist resource
 * @see https://developers.google.com/youtube/v3/docs/playlists
 */
export interface YouTubePlaylist extends YouTubeResource {
  kind: 'youtube#playlist';
  /** The ID that YouTube uses to uniquely identify the playlist */
  id: string;
  /** Basic details about the playlist */
  snippet?: YouTubePlaylistSnippet;
  /** Content details about the playlist */
  contentDetails?: YouTubePlaylistContentDetails;
  /** Status of the playlist */
  status?: YouTubePlaylistStatus;
}

/**
 * Basic details about a YouTube playlist
 */
export interface YouTubePlaylistSnippet {
  /** The date and time that the playlist was created */
  publishedAt: string;
  /** The ID that YouTube uses to uniquely identify the channel that published the playlist */
  channelId: string;
  /** The playlist's title */
  title: string;
  /** The playlist's description */
  description: string;
  /** Thumbnails for the playlist */
  thumbnails: YouTubeThumbnails;
  /** Channel title for the channel that the playlist belongs to */
  channelTitle: string;
  /** The default language of the playlist's title and description */
  defaultLanguage?: string;
  /** Localized title and description for the playlist */
  localized?: YouTubeLocalizedString;
}

/**
 * Content details about a YouTube playlist
 */
export interface YouTubePlaylistContentDetails {
  /** The number of videos in the playlist */
  itemCount: number;
}

/**
 * Status of a YouTube playlist
 */
export interface YouTubePlaylistStatus {
  /** The playlist's privacy status */
  privacyStatus: 'public' | 'unlisted' | 'private';
}

/**
 * YouTube PlaylistItem resource
 * @see https://developers.google.com/youtube/v3/docs/playlistItems
 */
export interface YouTubePlaylistItem extends YouTubeResource {
  kind: 'youtube#playlistItem';
  /** The ID that YouTube uses to uniquely identify the playlist item */
  id: string;
  /** Basic details about the playlist item */
  snippet?: YouTubePlaylistItemSnippet;
  /** Content details about the playlist item */
  contentDetails?: YouTubePlaylistItemContentDetails;
  /** Status of the playlist item */
  status?: YouTubePlaylistItemStatus;
}

/**
 * Basic details about a YouTube playlist item
 */
export interface YouTubePlaylistItemSnippet {
  /** The date and time that the item was added to the playlist */
  publishedAt: string;
  /** The ID that YouTube uses to uniquely identify the user that added the item to the playlist */
  channelId: string;
  /** The item's title */
  title: string;
  /** The item's description */
  description: string;
  /** Thumbnails for the playlist item */
  thumbnails: YouTubeThumbnails;
  /** Channel title for the channel that the playlist item belongs to */
  channelTitle: string;
  /** Channel title for the channel that owns the video in the playlist item */
  videoOwnerChannelTitle?: string;
  /** Channel ID for the channel that owns the video in the playlist item */
  videoOwnerChannelId?: string;
  /** The ID that YouTube uses to uniquely identify the playlist that the playlist item is in */
  playlistId: string;
  /** The order in which the item appears in the playlist. The value uses a zero-based index */
  position: number;
  /** The id object contains information that can be used to uniquely identify the resource that is included in the playlist as the playlist item */
  resourceId: {
    /** The type of the API resource */
    kind: string;
    /** The value that YouTube uses to uniquely identify the referred resource if that resource is a video */
    videoId?: string;
  };
}

/**
 * Content details about a YouTube playlist item
 */
export interface YouTubePlaylistItemContentDetails {
  /** The ID that YouTube uses to uniquely identify a video */
  videoId: string;
  /** The time, measured in seconds from the start of the video, when the video should start playing */
  startAt?: string;
  /** The time, measured in seconds from the start of the video, when the video should stop playing */
  endAt?: string;
  /** A user-generated note for this item */
  note?: string;
  /** The date and time that the video was published to YouTube */
  videoPublishedAt?: string;
}

/**
 * Status of a YouTube playlist item
 */
export interface YouTubePlaylistItemStatus {
  /** The playlist item's privacy status */
  privacyStatus: 'public' | 'unlisted' | 'private';
}

// =============================================================================
// API Response Types
// =============================================================================

/**
 * Generic YouTube API list response
 */
export interface YouTubeListResponse<T> {
  /** Identifies the API resource's type */
  kind: string;
  /** The Etag of this resource */
  etag: string;
  /** The token that can be used as the value of the pageToken parameter to retrieve the next page in the result set */
  nextPageToken?: string;
  /** The token that can be used as the value of the pageToken parameter to retrieve the previous page in the result set */
  prevPageToken?: string;
  /** Paging details for lists of resources */
  pageInfo: {
    /** The total number of results in the result set */
    totalResults: number;
    /** The number of results included in the API response */
    resultsPerPage: number;
  };
  /** A list of resources that match the request criteria */
  items: T[];
}

/**
 * YouTube Channels list response
 */
export type YouTubeChannelListResponse = YouTubeListResponse<YouTubeChannel>;

/**
 * YouTube Videos list response
 */
export type YouTubeVideoListResponse = YouTubeListResponse<YouTubeVideo>;

/**
 * YouTube Playlists list response
 */
export type YouTubePlaylistListResponse = YouTubeListResponse<YouTubePlaylist>;

/**
 * YouTube PlaylistItems list response
 */
export type YouTubePlaylistItemListResponse = YouTubeListResponse<YouTubePlaylistItem>;

// =============================================================================
// Error Types
// =============================================================================

/**
 * YouTube API error response
 */
export interface YouTubeApiError {
  /** A container for the error information */
  error: {
    /** A global error code that identifies the type of error that occurred */
    code: number;
    /** A description of the error that occurred */
    message: string;
    /** A list of error details */
    errors: Array<{
      /** The error domain */
      domain: string;
      /** A description of the error */
      reason: string;
      /** A description of the error */
      message: string;
      /** The location of the error */
      locationType?: 'header' | 'parameter';
      /** The name of the field that caused the error */
      location?: string;
    }>;
    /** HTTP status code */
    status?: string;
  };
}

/**
 * Common error reasons from YouTube API
 */
export type YouTubeApiErrorReason =
  | 'quotaExceeded'
  | 'dailyLimitExceeded'
  | 'usageLimitsExceeded'
  | 'rateLimitExceeded'
  | 'playlistNotFound'
  | 'channelNotFound'
  | 'videoNotFound'
  | 'forbidden'
  | 'badRequest'
  | 'unauthorized'
  | 'accessNotConfigured'
  | 'keyInvalid'
  | 'keyExpired'
  | 'backendError'
  | 'internalError';

// =============================================================================
// Service Layer Types
// =============================================================================

/**
 * Options for YouTube API requests
 */
export interface YouTubeApiRequestOptions {
  /** The part parameter specifies which resource properties the API response will include */
  part: string | string[];
  /** Maximum number of items that should be returned */
  maxResults?: number;
  /** Page token for pagination */
  pageToken?: string;
  /** Additional query parameters */
  [key: string]: any;
}

/**
 * Configuration for YouTube service
 */
export interface YouTubeServiceConfig {
  /** YouTube Data API v3 key */
  apiKey: string;
  /** Base URL for YouTube Data API */
  baseUrl?: string;
  /** Request timeout in milliseconds */
  timeout?: number;
  /** Maximum retry attempts for failed requests */
  maxRetries?: number;
  /** Enable quota tracking */
  trackQuota?: boolean;
}

/**
 * Quota usage tracking information
 */
export interface YouTubeQuotaUsage {
  /** Current quota usage for the day */
  dailyUsage: number;
  /** Daily quota limit */
  dailyLimit: number;
  /** Remaining quota for the day */
  remaining: number;
  /** Last reset timestamp */
  lastReset: Date;
  /** Individual operation costs */
  operations: Record<string, number>;
}

/**
 * Bulk operation result
 */
export interface YouTubeBulkResult<T> {
  /** Successfully fetched items */
  success: T[];
  /** Failed requests with error information */
  failures: Array<{
    /** The identifier that failed */
    id: string;
    /** Error that occurred */
    error: Error;
  }>;
  /** Total quota cost for the operation */
  quotaCost: number;
}

/**
 * Handle resolution result
 */
export interface YouTubeHandleResolution {
  /** The resolved channel ID */
  channelId: string;
  /** The original handle that was resolved */
  handle: string;
  /** Whether the resolution was successful */
  success: boolean;
  /** Error if resolution failed */
  error?: string;
}