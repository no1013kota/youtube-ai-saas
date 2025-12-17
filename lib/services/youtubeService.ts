/**
 * YouTube Data API v3 Integration Service
 * 
 * This service provides functions to interact with the YouTube Data API v3
 * with proper error handling, quota tracking, and exponential backoff.
 */

import { getQuotaTracker, recordQuotaUsage, canMakeYouTubeRequest } from '../utils/quota';

// Types for YouTube API responses
export interface YouTubeAPIError {
  code: number;
  message: string;
  errors: Array<{
    message: string;
    domain: string;
    reason: string;
  }>;
}

export interface YouTubeChannelResponse {
  kind: string;
  etag: string;
  pageInfo: {
    totalResults: number;
    resultsPerPage: number;
  };
  items: Array<{
    id: string;
    snippet: {
      title: string;
      description: string;
      customUrl?: string;
      publishedAt: string;
      thumbnails: {
        default: { url: string };
        medium: { url: string };
        high: { url: string };
      };
    };
    statistics: {
      viewCount: string;
      subscriberCount: string;
      videoCount: string;
    };
    contentDetails: {
      relatedPlaylists: {
        uploads: string;
      };
    };
  }>;
}

export interface YouTubeVideoResponse {
  kind: string;
  etag: string;
  pageInfo: {
    totalResults: number;
    resultsPerPage: number;
  };
  items: Array<{
    id: string;
    snippet: {
      title: string;
      description: string;
      channelId: string;
      publishedAt: string;
      thumbnails: {
        default: { url: string };
        medium: { url: string };
        high: { url: string };
      };
      tags?: string[];
    };
    statistics: {
      viewCount: string;
      likeCount: string;
      commentCount: string;
    };
    contentDetails: {
      duration: string;
    };
  }>;
}

export interface YouTubePlaylistResponse {
  kind: string;
  etag: string;
  nextPageToken?: string;
  pageInfo: {
    totalResults: number;
    resultsPerPage: number;
  };
  items: Array<{
    id: string;
    snippet: {
      playlistId: string;
      title: string;
      description: string;
      publishedAt: string;
      resourceId: {
        kind: string;
        videoId: string;
      };
    };
  }>;
}

export interface RetryConfig {
  maxRetries: number;
  baseDelayMs: number;
  maxDelayMs: number;
  exponentialBase: number;
}

export class YouTubeServiceError extends Error {
  constructor(
    public code: number,
    message: string,
    public reason?: string,
    public domain?: string
  ) {
    super(message);
    this.name = 'YouTubeServiceError';
  }
}

/**
 * YouTube Data API v3 Service Class
 */
export class YouTubeService {
  private apiKey: string;
  private baseUrl: string = 'https://www.googleapis.com/youtube/v3';
  private retryConfig: RetryConfig;

  constructor(apiKey: string, retryConfig?: Partial<RetryConfig>) {
    this.apiKey = apiKey;
    this.retryConfig = {
      maxRetries: 3,
      baseDelayMs: 1000,
      maxDelayMs: 30000,
      exponentialBase: 2,
      ...retryConfig,
    };
  }

  /**
   * Fetch channels by handle (@username)
   */
  async fetchChannelsByHandle(handle: string): Promise<YouTubeChannelResponse> {
    if (!canMakeYouTubeRequest('channels.list')) {
      throw new YouTubeServiceError(429, 'Quota exceeded for channels.list operation');
    }

    const cleanHandle = handle.startsWith('@') ? handle.slice(1) : handle;
    const url = `${this.baseUrl}/channels`;
    const params = new URLSearchParams({
      key: this.apiKey,
      part: 'snippet,statistics,contentDetails',
      forHandle: cleanHandle,
    });

    return this.makeRequest(`${url}?${params}`, 'channels.list');
  }

  /**
   * Fetch channel statistics in bulk (up to 50 channels)
   */
  async fetchChannelStatsBulk(channelIds: string[]): Promise<YouTubeChannelResponse> {
    if (channelIds.length === 0) {
      throw new YouTubeServiceError(400, 'Channel IDs array cannot be empty');
    }

    if (channelIds.length > 50) {
      throw new YouTubeServiceError(400, 'Maximum 50 channel IDs allowed per request');
    }

    if (!canMakeYouTubeRequest('channels.list')) {
      throw new YouTubeServiceError(429, 'Quota exceeded for channels.list operation');
    }

    const url = `${this.baseUrl}/channels`;
    const params = new URLSearchParams({
      key: this.apiKey,
      part: 'snippet,statistics,contentDetails',
      id: channelIds.join(','),
    });

    return this.makeRequest(`${url}?${params}`, 'channels.list');
  }

  /**
   * Fetch playlist items (video IDs from uploads playlist)
   */
  async fetchPlaylistItems(
    playlistId: string,
    maxResults: number = 50,
    pageToken?: string
  ): Promise<YouTubePlaylistResponse> {
    if (maxResults > 50) {
      throw new YouTubeServiceError(400, 'Maximum 50 results allowed per request');
    }

    if (!canMakeYouTubeRequest('playlistItems.list')) {
      throw new YouTubeServiceError(429, 'Quota exceeded for playlistItems.list operation');
    }

    const url = `${this.baseUrl}/playlistItems`;
    const params = new URLSearchParams({
      key: this.apiKey,
      part: 'snippet,contentDetails',
      playlistId,
      maxResults: maxResults.toString(),
    });

    if (pageToken) {
      params.append('pageToken', pageToken);
    }

    return this.makeRequest(`${url}?${params}`, 'playlistItems.list');
  }

  /**
   * Fetch video details in bulk (up to 50 videos)
   */
  async fetchVideosBulk(videoIds: string[]): Promise<YouTubeVideoResponse> {
    if (videoIds.length === 0) {
      throw new YouTubeServiceError(400, 'Video IDs array cannot be empty');
    }

    if (videoIds.length > 50) {
      throw new YouTubeServiceError(400, 'Maximum 50 video IDs allowed per request');
    }

    if (!canMakeYouTubeRequest('videos.list')) {
      throw new YouTubeServiceError(429, 'Quota exceeded for videos.list operation');
    }

    const url = `${this.baseUrl}/videos`;
    const params = new URLSearchParams({
      key: this.apiKey,
      part: 'snippet,statistics,contentDetails',
      id: videoIds.join(','),
    });

    return this.makeRequest(`${url}?${params}`, 'videos.list');
  }

  /**
   * Make HTTP request with retry logic and error handling
   */
  private async makeRequest(
    url: string,
    operation: keyof typeof import('../utils/quota').YOUTUBE_QUOTA_COSTS
  ): Promise<any> {
    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= this.retryConfig.maxRetries; attempt++) {
      try {
        const response = await fetch(url);
        const data = await response.json();

        if (!response.ok) {
          const error = data.error as YouTubeAPIError;
          recordQuotaUsage(operation, url, false);

          if (this.shouldRetry(error.code) && attempt < this.retryConfig.maxRetries) {
            await this.delay(this.calculateDelay(attempt));
            continue;
          }

          throw new YouTubeServiceError(
            error.code,
            error.message,
            error.errors?.[0]?.reason,
            error.errors?.[0]?.domain
          );
        }

        recordQuotaUsage(operation, url, true);
        return data;
      } catch (error) {
        lastError = error instanceof Error ? error : new Error('Unknown error');
        recordQuotaUsage(operation, url, false);

        if (this.isNetworkError(error) && attempt < this.retryConfig.maxRetries) {
          await this.delay(this.calculateDelay(attempt));
          continue;
        }

        throw lastError;
      }
    }

    throw lastError || new Error('Max retries exceeded');
  }

  /**
   * Determine if error should trigger retry
   */
  private shouldRetry(statusCode: number): boolean {
    return statusCode === 429 || statusCode >= 500;
  }

  /**
   * Check if error is network-related
   */
  private isNetworkError(error: any): boolean {
    return (
      error instanceof TypeError ||
      error.message?.includes('fetch') ||
      error.message?.includes('network') ||
      error.code === 'ECONNRESET' ||
      error.code === 'ECONNREFUSED' ||
      error.code === 'ETIMEDOUT'
    );
  }

  /**
   * Calculate exponential backoff delay
   */
  private calculateDelay(attempt: number): number {
    const delay = this.retryConfig.baseDelayMs * 
      Math.pow(this.retryConfig.exponentialBase, attempt);
    return Math.min(delay, this.retryConfig.maxDelayMs);
  }

  /**
   * Promise-based delay
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// Default service instance factory
let defaultService: YouTubeService | null = null;

/**
 * Get or create default YouTube service instance
 */
export function getYouTubeService(apiKey?: string): YouTubeService {
  if (!defaultService) {
    if (!apiKey) {
      throw new Error('API key is required to initialize YouTube service');
    }
    defaultService = new YouTubeService(apiKey);
  }
  return defaultService;
}

/**
 * Reset the default service (useful for testing)
 */
export function resetYouTubeService(): void {
  defaultService = null;
}