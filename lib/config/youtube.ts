import { SecretManagerServiceClient } from '@google-cloud/secret-manager';

/**
 * YouTube API Configuration
 * Handles API key retrieval from Google Cloud Secret Manager
 * and manages API quotas and rate limiting
 */

// YouTube API v3 Quota costs per operation
export const YOUTUBE_API_QUOTAS = {
  CHANNELS_LIST: 1,
  SEARCH: 100,
  PLAYLIST_ITEMS: 1,
  VIDEOS_LIST: 1,
} as const;

// Batch sizes for bulk operations (YouTube API limits)
export const YOUTUBE_BATCH_SIZES = {
  CHANNELS: 50,
  VIDEOS: 50,
  PLAYLIST_ITEMS: 50,
} as const;

// Rate limiting configuration
export const YOUTUBE_RATE_LIMITS = {
  REQUESTS_PER_100_SECONDS: 10000,
  REQUESTS_PER_DAY: 1000000,
  BACKOFF_BASE_DELAY_MS: 1000,
  BACKOFF_MAX_DELAY_MS: 32000,
  MAX_RETRY_ATTEMPTS: 5,
} as const;

/**
 * Retrieves YouTube API key from Google Cloud Secret Manager
 */
export async function getYouTubeApiKey(): Promise<string> {
  try {
    const client = new SecretManagerServiceClient();
    const projectId = process.env.GOOGLE_CLOUD_PROJECT || process.env.GCP_PROJECT;
    
    if (!projectId) {
      throw new Error('Google Cloud Project ID not found in environment variables');
    }

    const secretName = `projects/${projectId}/secrets/youtube-api-key/versions/latest`;
    
    const [version] = await client.accessSecretVersion({
      name: secretName,
    });

    const apiKey = version.payload?.data?.toString();
    
    if (!apiKey) {
      throw new Error('YouTube API key not found in Secret Manager');
    }

    return apiKey;
  } catch (error) {
    console.error('Failed to retrieve YouTube API key from Secret Manager:', error);
    
    // Fallback to environment variable for local development
    const fallbackKey = process.env.YOUTUBE_API_KEY;
    if (fallbackKey) {
      console.warn('Using fallback YouTube API key from environment variable');
      return fallbackKey;
    }
    
    throw new Error('YouTube API key not available from Secret Manager or environment variables');
  }
}

/**
 * YouTube API configuration options
 */
export interface YouTubeConfig {
  apiKey: string;
  quotaTracking?: boolean;
  enableRateLimiting?: boolean;
  maxRetryAttempts?: number;
}

/**
 * Creates YouTube API configuration with default settings
 */
export async function createYouTubeConfig(options?: Partial<YouTubeConfig>): Promise<YouTubeConfig> {
  const apiKey = await getYouTubeApiKey();
  
  return {
    apiKey,
    quotaTracking: options?.quotaTracking ?? true,
    enableRateLimiting: options?.enableRateLimiting ?? true,
    maxRetryAttempts: options?.maxRetryAttempts ?? YOUTUBE_RATE_LIMITS.MAX_RETRY_ATTEMPTS,
  };
}

/**
 * Quota tracker for monitoring YouTube API usage
 */
export class YouTubeQuotaTracker {
  private quotaUsed = 0;
  private requestCount = 0;
  private startTime = Date.now();

  /**
   * Records quota usage for an operation
   */
  recordQuotaUsage(operation: keyof typeof YOUTUBE_API_QUOTAS, count = 1): void {
    const quotaCost = YOUTUBE_API_QUOTAS[operation] * count;
    this.quotaUsed += quotaCost;
    this.requestCount++;
    
    console.log(`YouTube API quota used: ${quotaCost} (total: ${this.quotaUsed}, requests: ${this.requestCount})`);
  }

  /**
   * Gets current quota usage statistics
   */
  getUsageStats() {
    const timeElapsed = Date.now() - this.startTime;
    const requestsPerSecond = this.requestCount / (timeElapsed / 1000);
    
    return {
      quotaUsed: this.quotaUsed,
      requestCount: this.requestCount,
      timeElapsed,
      requestsPerSecond,
      estimatedDailyQuota: Math.round(this.quotaUsed * (24 * 60 * 60 * 1000) / timeElapsed),
    };
  }

  /**
   * Resets quota tracking counters
   */
  reset(): void {
    this.quotaUsed = 0;
    this.requestCount = 0;
    this.startTime = Date.now();
  }
}