import { google } from 'googleapis';
import {
  createYouTubeConfig,
  YouTubeQuotaTracker,
  YOUTUBE_BATCH_SIZES,
  YOUTUBE_RATE_LIMITS,
  YOUTUBE_API_QUOTAS,
} from '../config/youtube';
import {
  YouTubeChannelResponse,
  YouTubeSearchResponse,
  YouTubeVideoResponse,
  YouTubePlaylistItemResponse,
  ChannelLookupResult,
  ChannelStatsResult,
  VideoResult,
  PlaylistItemResult,
  YouTubeServiceError,
  YouTubeServiceOptions,
  BatchResult,
  HandleSearchResult,
  ParsedDuration,
} from '../types/youtube';

/**
 * YouTube Data API v3 Service
 * Provides functions for channel lookup, bulk statistics, playlist items, and video details
 * Implements quota tracking, exponential backoff, and comprehensive error handling
 */
export class YouTubeService {
  private youtube;
  private quotaTracker: YouTubeQuotaTracker;
  private options: YouTubeServiceOptions;

  constructor(options: YouTubeServiceOptions) {
    this.options = {
      enableQuotaTracking: true,
      enableRetries: true,
      maxRetries: YOUTUBE_RATE_LIMITS.MAX_RETRY_ATTEMPTS,
      baseDelayMs: YOUTUBE_RATE_LIMITS.BACKOFF_BASE_DELAY_MS,
      maxDelayMs: YOUTUBE_RATE_LIMITS.BACKOFF_MAX_DELAY_MS,
      ...options,
    };

    this.youtube = google.youtube({
      version: 'v3',
      auth: this.options.apiKey,
    });

    this.quotaTracker = new YouTubeQuotaTracker();
  }

  /**
   * Creates a YouTube service instance with API key from Secret Manager
   */
  static async create(options?: Partial<YouTubeServiceOptions>): Promise<YouTubeService> {
    const config = await createYouTubeConfig(options);
    return new YouTubeService({ ...config, ...options });
  }

  /**
   * Resolves a YouTube handle (@username) to channel information
   * Uses search API to find the channel by handle
   */
  async fetchChannelsByHandle(handle: string): Promise<ChannelLookupResult | null> {
    try {
      // Remove @ prefix if present
      const cleanHandle = handle.startsWith('@') ? handle.slice(1) : handle;
      
      // First, try searching for the handle
      const searchResult = await this.searchChannelByHandle(cleanHandle);
      
      if (!searchResult.found) {
        return null;
      }

      // Get detailed channel information
      const channelResponse = await this.makeApiCall<YouTubeChannelResponse>(
        () => this.youtube.channels.list({
          part: ['snippet', 'contentDetails'],
          id: [searchResult.channelId],
        }),
        'CHANNELS_LIST'
      );

      if (!channelResponse.items || channelResponse.items.length === 0) {
        return null;
      }

      const channel = channelResponse.items[0];
      const snippet = channel.snippet!;
      const contentDetails = channel.contentDetails!;

      return {
        channelId: channel.id,
        title: snippet.title,
        description: snippet.description,
        thumbnailUrl: snippet.thumbnails?.medium?.url || snippet.thumbnails?.default?.url,
        customUrl: snippet.customUrl,
        publishedAt: new Date(snippet.publishedAt),
        country: snippet.country,
        uploadsPlaylistId: contentDetails.relatedPlaylists.uploads,
      };
    } catch (error) {
      throw this.handleError(error as Error, 'fetchChannelsByHandle');
    }
  }

  /**
   * Fetches channel statistics in bulk (up to 50 channels per request)
   * Returns subscriber count, view count, and video count for each channel
   */
  async fetchChannelStatsBulk(channelIds: string[]): Promise<BatchResult<ChannelStatsResult>> {
    try {
      const results: ChannelStatsResult[] = [];
      const errors: Array<{ id: string; error: YouTubeServiceError }> = [];
      let quotaUsed = 0;
      let requestCount = 0;

      // Process channels in batches of 50
      for (let i = 0; i < channelIds.length; i += YOUTUBE_BATCH_SIZES.CHANNELS) {
        const batch = channelIds.slice(i, i + YOUTUBE_BATCH_SIZES.CHANNELS);

        try {
          const response = await this.makeApiCall<YouTubeChannelResponse>(
            () => this.youtube.channels.list({
              part: ['statistics'],
              id: batch,
            }),
            'CHANNELS_LIST'
          );

          quotaUsed += YOUTUBE_API_QUOTAS.CHANNELS_LIST;
          requestCount++;

          if (response.items) {
            for (const channel of response.items) {
              const stats = channel.statistics!;
              results.push({
                channelId: channel.id,
                subscriberCount: BigInt(stats.subscriberCount || '0'),
                viewCount: BigInt(stats.viewCount),
                videoCount: BigInt(stats.videoCount),
                hiddenSubscriberCount: stats.hiddenSubscriberCount,
                fetchedAt: new Date(),
              });
            }
          }

          // Track channels that weren't found in the response
          const returnedIds = new Set(response.items?.map(item => item.id) || []);
          for (const channelId of batch) {
            if (!returnedIds.has(channelId)) {
              errors.push({
                id: channelId,
                error: this.createError('NOT_FOUND', `Channel ${channelId} not found`, false),
              });
            }
          }
        } catch (error) {
          // Add error for all channels in this batch
          for (const channelId of batch) {
            errors.push({
              id: channelId,
              error: this.handleError(error as Error, 'fetchChannelStatsBulk'),
            });
          }
        }
      }

      return {
        results,
        errors,
        quotaUsed,
        requestCount,
      };
    } catch (error) {
      throw this.handleError(error as Error, 'fetchChannelStatsBulk');
    }
  }

  /**
   * Fetches video IDs from a channel's uploads playlist
   * Returns up to 50 most recent videos by default
   */
  async fetchPlaylistItems(
    playlistId: string, 
    maxResults: number = 50,
    pageToken?: string
  ): Promise<{ items: PlaylistItemResult[]; nextPageToken?: string }> {
    try {
      const response = await this.makeApiCall<YouTubePlaylistItemResponse>(
        () => this.youtube.playlistItems.list({
          part: ['snippet', 'contentDetails'],
          playlistId,
          maxResults: Math.min(maxResults, YOUTUBE_BATCH_SIZES.PLAYLIST_ITEMS),
          pageToken,
        }),
        'PLAYLIST_ITEMS'
      );

      if (!response.items) {
        return { items: [] };
      }

      const items = response.items.map(item => {
        const snippet = item.snippet!;
        return {
          videoId: snippet.resourceId.videoId,
          title: snippet.title,
          publishedAt: new Date(snippet.publishedAt),
          position: snippet.position,
        };
      });

      return {
        items,
        nextPageToken: response.nextPageToken,
      };
    } catch (error) {
      throw this.handleError(error as Error, 'fetchPlaylistItems');
    }
  }

  /**
   * Fetches video details in bulk (up to 50 videos per request)
   * Returns comprehensive video information including statistics and content details
   */
  async fetchVideosBulk(videoIds: string[]): Promise<BatchResult<VideoResult>> {
    try {
      const results: VideoResult[] = [];
      const errors: Array<{ id: string; error: YouTubeServiceError }> = [];
      let quotaUsed = 0;
      let requestCount = 0;

      // Process videos in batches of 50
      for (let i = 0; i < videoIds.length; i += YOUTUBE_BATCH_SIZES.VIDEOS) {
        const batch = videoIds.slice(i, i + YOUTUBE_BATCH_SIZES.VIDEOS);

        try {
          const response = await this.makeApiCall<YouTubeVideoResponse>(
            () => this.youtube.videos.list({
              part: ['snippet', 'statistics', 'contentDetails', 'status'],
              id: batch,
            }),
            'VIDEOS_LIST'
          );

          quotaUsed += YOUTUBE_API_QUOTAS.VIDEOS_LIST;
          requestCount++;

          if (response.items) {
            for (const video of response.items) {
              const snippet = video.snippet!;
              const stats = video.statistics!;
              const contentDetails = video.contentDetails!;
              const status = video.status!;

              // Skip private or deleted videos
              if (status.privacyStatus !== 'public') {
                continue;
              }

              const duration = this.parseDuration(contentDetails.duration);
              const isShort = duration.totalSeconds <= 60; // YouTube Shorts are 60 seconds or less

              results.push({
                videoId: video.id,
                channelId: snippet.channelId,
                title: snippet.title,
                description: snippet.description,
                publishedAt: new Date(snippet.publishedAt),
                thumbnailUrl: snippet.thumbnails?.medium?.url || snippet.thumbnails?.default?.url,
                categoryId: parseInt(snippet.categoryId, 10),
                durationSeconds: duration.totalSeconds,
                isShort,
                viewCount: BigInt(stats.viewCount || '0'),
                likeCount: stats.likeCount ? BigInt(stats.likeCount) : undefined,
                commentCount: stats.commentCount ? BigInt(stats.commentCount) : undefined,
                tags: snippet.tags,
              });
            }
          }

          // Track videos that weren't found in the response
          const returnedIds = new Set(response.items?.map(item => item.id) || []);
          for (const videoId of batch) {
            if (!returnedIds.has(videoId)) {
              errors.push({
                id: videoId,
                error: this.createError('NOT_FOUND', `Video ${videoId} not found or not public`, false),
              });
            }
          }
        } catch (error) {
          // Add error for all videos in this batch
          for (const videoId of batch) {
            errors.push({
              id: videoId,
              error: this.handleError(error as Error, 'fetchVideosBulk'),
            });
          }
        }
      }

      return {
        results,
        errors,
        quotaUsed,
        requestCount,
      };
    } catch (error) {
      throw this.handleError(error as Error, 'fetchVideosBulk');
    }
  }

  /**
   * Searches for a channel by handle using the search API
   * Private helper method for handle resolution
   */
  private async searchChannelByHandle(handle: string): Promise<HandleSearchResult> {
    try {
      // Try multiple search variations
      const searchQueries = [
        `@${handle}`,
        handle,
        `"${handle}"`,
      ];

      for (const query of searchQueries) {
        const response = await this.makeApiCall<YouTubeSearchResponse>(
          () => this.youtube.search.list({
            part: ['snippet'],
            q: query,
            type: ['channel'],
            maxResults: 10,
          }),
          'SEARCH'
        );

        if (response.items && response.items.length > 0) {
          // Look for exact handle match
          for (const item of response.items) {
            const channelTitle = item.snippet.channelTitle.toLowerCase();
            const searchHandle = handle.toLowerCase();
            
            // Check if the channel title matches the handle
            if (channelTitle.includes(searchHandle) || 
                item.snippet.title.toLowerCase().includes(searchHandle)) {
              return {
                channelId: item.id.channelId!,
                title: item.snippet.channelTitle,
                found: true,
              };
            }
          }
        }
      }

      return {
        channelId: '',
        title: '',
        found: false,
      };
    } catch (error) {
      console.error(`Error searching for handle ${handle}:`, error);
      return {
        channelId: '',
        title: '',
        found: false,
      };
    }
  }

  /**
   * Parses ISO 8601 duration format (PT4M13S) to seconds
   * Private helper method for video duration parsing
   */
  private parseDuration(duration: string): ParsedDuration {
    const match = duration.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
    
    if (!match) {
      return { hours: 0, minutes: 0, seconds: 0, totalSeconds: 0 };
    }

    const hours = parseInt(match[1] || '0', 10);
    const minutes = parseInt(match[2] || '0', 10);
    const seconds = parseInt(match[3] || '0', 10);
    
    return {
      hours,
      minutes,
      seconds,
      totalSeconds: hours * 3600 + minutes * 60 + seconds,
    };
  }

  /**
   * Makes an API call with retry logic and quota tracking
   * Private helper method for all YouTube API calls
   */
  private async makeApiCall<T>(
    apiCall: () => Promise<{ data: T }>,
    operation: keyof typeof YOUTUBE_API_QUOTAS,
    retryCount = 0
  ): Promise<T> {
    try {
      const response = await apiCall();
      
      if (this.options.enableQuotaTracking) {
        this.quotaTracker.recordQuotaUsage(operation);
      }
      
      return response.data;
    } catch (error: any) {
      const youtubeError = this.handleError(error as Error, operation.toString());
      
      // Retry logic for retryable errors
      if (youtubeError.retryable && 
          this.options.enableRetries && 
          retryCount < this.options.maxRetries!) {
        
        const delay = Math.min(
          this.options.baseDelayMs! * Math.pow(2, retryCount),
          this.options.maxDelayMs!
        );
        
        console.log(`Retrying YouTube API call after ${delay}ms (attempt ${retryCount + 1}/${this.options.maxRetries})`);
        await this.sleep(delay);
        
        return this.makeApiCall(apiCall, operation, retryCount + 1);
      }
      
      throw youtubeError;
    }
  }

  /**
   * Handles and classifies errors from YouTube API calls
   * Private helper method for error management
   */
  private handleError(error: Error, context: string): YouTubeServiceError {
    const serviceError = error as any;
    
    // Extract YouTube API error details
    const apiError = serviceError?.response?.data?.error || serviceError?.error;
    const statusCode = serviceError?.response?.status || serviceError?.code;
    
    let errorType: YouTubeServiceError['type'] = 'UNKNOWN';
    let retryable = false;
    let quotaCost = 0;
    
    if (statusCode) {
      switch (statusCode) {
        case 400:
          errorType = 'INVALID_CREDENTIALS';
          retryable = false;
          break;
        case 401:
          errorType = 'INVALID_CREDENTIALS';
          retryable = false;
          break;
        case 403:
          if (apiError?.message?.includes('quota')) {
            errorType = 'QUOTA_EXCEEDED';
            retryable = false;
          } else {
            errorType = 'INVALID_CREDENTIALS';
            retryable = false;
          }
          break;
        case 404:
          errorType = 'NOT_FOUND';
          retryable = false;
          break;
        case 429:
          errorType = 'RATE_LIMITED';
          retryable = true;
          break;
        case 500:
        case 502:
        case 503:
        case 504:
          errorType = 'NETWORK_ERROR';
          retryable = true;
          break;
      }
    } else if (error.message?.includes('network') || error.message?.includes('timeout')) {
      errorType = 'NETWORK_ERROR';
      retryable = true;
    }

    const youtubeServiceError = this.createError(
      errorType,
      `YouTube API error in ${context}: ${error.message}`,
      retryable,
      apiError,
      quotaCost
    );

    console.error('YouTube API error:', {
      context,
      type: errorType,
      retryable,
      statusCode,
      message: error.message,
      apiError: apiError?.message,
    });

    return youtubeServiceError;
  }

  /**
   * Creates a structured YouTube service error
   * Private helper method for error creation
   */
  private createError(
    type: YouTubeServiceError['type'],
    message: string,
    retryable: boolean,
    originalError?: any,
    quotaCost = 0
  ): YouTubeServiceError {
    const error = new Error(message) as YouTubeServiceError;
    error.type = type;
    error.retryable = retryable;
    error.originalError = originalError;
    error.quotaCost = quotaCost;
    return error;
  }

  /**
   * Utility method for sleeping/delaying execution
   * Private helper method for retry logic
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Gets current quota usage statistics
   */
  getQuotaStats() {
    return this.quotaTracker.getUsageStats();
  }

  /**
   * Resets quota tracking counters
   */
  resetQuotaTracking() {
    this.quotaTracker.reset();
  }
}

// Export convenience functions for easier usage

/**
 * Creates a YouTube service instance with default configuration
 */
export async function createYouTubeService(options?: Partial<YouTubeServiceOptions>): Promise<YouTubeService> {
  return YouTubeService.create(options);
}

/**
 * Convenience function to fetch a single channel by handle
 */
export async function fetchChannelByHandle(handle: string): Promise<ChannelLookupResult | null> {
  const service = await createYouTubeService();
  return service.fetchChannelsByHandle(handle);
}

/**
 * Convenience function to fetch channel statistics in bulk
 */
export async function fetchChannelStatsBulk(channelIds: string[]): Promise<BatchResult<ChannelStatsResult>> {
  const service = await createYouTubeService();
  return service.fetchChannelStatsBulk(channelIds);
}

/**
 * Convenience function to fetch playlist items
 */
export async function fetchPlaylistItems(playlistId: string, maxResults?: number): Promise<{ items: PlaylistItemResult[]; nextPageToken?: string }> {
  const service = await createYouTubeService();
  return service.fetchPlaylistItems(playlistId, maxResults);
}

/**
 * Convenience function to fetch video details in bulk
 */
export async function fetchVideosBulk(videoIds: string[]): Promise<BatchResult<VideoResult>> {
  const service = await createYouTubeService();
  return service.fetchVideosBulk(videoIds);
}