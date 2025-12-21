import { PrismaClient } from '@prisma/client';
import { YouTubeService } from '../../../lib/services/youtubeService';
import { BatchProcessor } from './batchProcessor';
import { MetricsService } from './metricsService';
import { extractHashtagsFromVideos } from '../../../src/lib/utils/hashtagExtractor';
import { YouTubeServiceError } from '../../../lib/types/youtube';

const prisma = new PrismaClient();

export interface CronExecutionResult {
  channelsProcessed: number;
  channelsBatches: number;
  videosProcessed: number;
  quotaUsed: number;
  requestCount: number;
  executionTimeMs: number;
  errors: Array<{ channelId: string; error: string }>;
}

export interface ChannelForUpdate {
  id: string;
  handle: string;
  title: string;
  uploads_playlist_id: string;
  country_code?: string;
}

/**
 * Main cron service orchestrating the daily update workflow
 * Handles batch processing, YouTube API operations, metrics calculation, and data upserts
 */
export class CronService {
  private youtubeService: YouTubeService;
  private metricsService: MetricsService;
  private batchProcessor: BatchProcessor;

  constructor(youtubeService?: YouTubeService) {
    this.metricsService = new MetricsService();
    this.batchProcessor = new BatchProcessor(50); // 50 channels per batch as per YouTube API limits
    
    // Allow injection for testing, otherwise create default
    if (youtubeService) {
      this.youtubeService = youtubeService;
    }
  }

  /**
   * Initialize YouTube service - separated to allow async initialization
   */
  async initialize(): Promise<void> {
    if (!this.youtubeService) {
      this.youtubeService = await YouTubeService.create();
    }
  }

  /**
   * Main entry point for daily cron job execution
   * Orchestrates the complete update workflow with comprehensive error handling
   */
  async executeDailyUpdate(): Promise<CronExecutionResult> {
    const startTime = Date.now();
    const result: CronExecutionResult = {
      channelsProcessed: 0,
      channelsBatches: 0,
      videosProcessed: 0,
      quotaUsed: 0,
      requestCount: 0,
      executionTimeMs: 0,
      errors: []
    };

    try {
      await this.initialize();
      
      console.log('Starting daily cron job execution...');

      // 1. Fetch all channels that need updates
      const channels = await this.getChannelsForUpdate();
      console.log(`Found ${channels.length} channels to process`);

      if (channels.length === 0) {
        console.log('No channels to process, exiting early');
        result.executionTimeMs = Date.now() - startTime;
        return result;
      }

      // 2. Process channels in batches to respect YouTube API limits
      await this.batchProcessor.processBatches(channels, async (channelBatch) => {
        result.channelsBatches++;
        
        try {
          // 3. Fetch channel statistics in bulk (50 per request)
          const channelIds = channelBatch.map(c => c.id);
          const channelStatsResult = await this.youtubeService.fetchChannelStatsBulk(channelIds);
          
          result.quotaUsed += channelStatsResult.quotaUsed;
          result.requestCount += channelStatsResult.requestCount;

          // Log any channel stats errors but continue processing
          if (channelStatsResult.errors.length > 0) {
            for (const error of channelStatsResult.errors) {
              result.errors.push({
                channelId: error.id,
                error: `Channel stats error: ${error.error.message}`
              });
            }
          }

          // 4. Fetch latest videos from uploads playlists
          const videoUpdates = await this.fetchLatestVideos(channelBatch);
          result.videosProcessed += Object.values(videoUpdates).flat().length;

          // 5. Calculate metrics and revenue estimates
          const metricsData = await this.metricsService.calculateChannelMetrics(
            channelBatch,
            channelStatsResult.results,
            videoUpdates
          );

          // 6. Upsert channel daily stats and update metrics
          await this.upsertChannelDailyStats(metricsData);
          await this.updateChannelMetrics(metricsData);

          result.channelsProcessed += channelBatch.length;

          console.log(`Processed batch of ${channelBatch.length} channels (${result.channelsProcessed}/${channels.length} total)`);

        } catch (batchError) {
          console.error(`Error processing batch:`, batchError);
          
          // Add error for all channels in this failed batch
          for (const channel of channelBatch) {
            result.errors.push({
              channelId: channel.id,
              error: `Batch processing error: ${batchError.message || batchError}`
            });
          }
        }
      });

      // 7. Log completion metrics
      await this.logCronExecution(startTime, result);
      
      console.log(`Daily cron job completed successfully. Processed ${result.channelsProcessed} channels in ${result.channelsBatches} batches`);

    } catch (error) {
      console.error('Critical error in daily cron execution:', error);
      await this.handleCronError(error as Error);
      throw error;
    } finally {
      result.executionTimeMs = Date.now() - startTime;
    }

    return result;
  }

  /**
   * Retrieves all channels that need daily updates
   */
  private async getChannelsForUpdate(): Promise<ChannelForUpdate[]> {
    try {
      const channels = await prisma.channel.findMany({
        select: {
          id: true,
          handle: true,
          title: true,
          uploads_playlist_id: true,
          country_code: true
        },
        orderBy: {
          created_at: 'asc' // Process older channels first to ensure fair distribution
        }
      });

      return channels;
    } catch (error) {
      console.error('Error fetching channels for update:', error);
      throw new Error(`Failed to fetch channels for update: ${error.message}`);
    }
  }

  /**
   * Fetches latest videos from channels' uploads playlists
   * Returns a map of channelId -> VideoResult[]
   */
  private async fetchLatestVideos(
    channels: ChannelForUpdate[]
  ): Promise<{ [channelId: string]: any[] }> {
    const videoUpdates: { [channelId: string]: any[] } = {};

    for (const channel of channels) {
      try {
        // Fetch latest 10 videos from uploads playlist
        const playlistResult = await this.youtubeService.fetchPlaylistItems(
          channel.uploads_playlist_id,
          10
        );

        if (playlistResult.items.length > 0) {
          // Get detailed video information
          const videoIds = playlistResult.items.map(item => item.videoId);
          const videoDetails = await this.youtubeService.fetchVideosBulk(videoIds);
          
          videoUpdates[channel.id] = videoDetails.results;
        } else {
          videoUpdates[channel.id] = [];
        }

      } catch (error) {
        console.error(`Error fetching videos for channel ${channel.id}:`, error);
        videoUpdates[channel.id] = [];
      }
    }

    return videoUpdates;
  }

  /**
   * Upserts channel daily statistics (prevents duplicates on re-runs)
   */
  private async upsertChannelDailyStats(metricsData: any[]): Promise<void> {
    const today = new Date().toISOString().split('T')[0];

    try {
      for (const metrics of metricsData) {
        await prisma.channelDailyStats.upsert({
          where: {
            channel_id_date: {
              channel_id: metrics.channel_id,
              date: new Date(today)
            }
          },
          update: {
            subscriber_count: BigInt(metrics.subscriber_count),
            view_count: BigInt(metrics.view_count),
            video_count: BigInt(metrics.video_count),
            daily_views: metrics.daily_views ? BigInt(metrics.daily_views) : null,
            daily_revenue: metrics.daily_revenue ? BigInt(metrics.daily_revenue) : null,
            fetched_at: new Date()
          },
          create: {
            channel_id: metrics.channel_id,
            date: new Date(today),
            subscriber_count: BigInt(metrics.subscriber_count),
            view_count: BigInt(metrics.view_count),
            video_count: BigInt(metrics.video_count),
            daily_views: metrics.daily_views ? BigInt(metrics.daily_views) : null,
            daily_revenue: metrics.daily_revenue ? BigInt(metrics.daily_revenue) : null,
            fetched_at: new Date()
          }
        });
      }

      console.log(`Upserted daily stats for ${metricsData.length} channels`);
    } catch (error) {
      console.error('Error upserting channel daily stats:', error);
      throw new Error(`Failed to upsert channel daily stats: ${error.message}`);
    }
  }

  /**
   * Updates channel metrics with calculated values
   */
  private async updateChannelMetrics(metricsData: any[]): Promise<void> {
    try {
      for (const metrics of metricsData) {
        await prisma.channelMetrics.upsert({
          where: {
            channel_id: metrics.channel_id
          },
          update: {
            subscriber_count: BigInt(metrics.subscriber_count),
            view_count: BigInt(metrics.view_count),
            video_count: BigInt(metrics.video_count),
            diff_subscribers_30d: BigInt(metrics.diff_subscribers_30d || 0),
            rate_subscribers_30d: metrics.rate_subscribers_30d || 0,
            diff_views_30d: BigInt(metrics.diff_views_30d || 0),
            rate_views_30d: metrics.rate_views_30d || 0,
            diff_videos_30d: metrics.diff_videos_30d || 0,
            rate_videos_30d: metrics.rate_videos_30d || 0,
            est_revenue_30d: BigInt(metrics.est_revenue_30d || 0),
            primary_category_id: metrics.primary_category_id,
            is_shorts_channel: metrics.is_shorts_channel || false,
            shorts_ratio_recent: metrics.shorts_ratio_recent || 0,
            fetched_at: new Date(),
            calculated_at: new Date()
          },
          create: {
            channel_id: metrics.channel_id,
            subscriber_count: BigInt(metrics.subscriber_count),
            view_count: BigInt(metrics.view_count),
            video_count: BigInt(metrics.video_count),
            diff_subscribers_30d: BigInt(metrics.diff_subscribers_30d || 0),
            rate_subscribers_30d: metrics.rate_subscribers_30d || 0,
            diff_views_30d: BigInt(metrics.diff_views_30d || 0),
            rate_views_30d: metrics.rate_views_30d || 0,
            diff_videos_30d: metrics.diff_videos_30d || 0,
            rate_videos_30d: metrics.rate_videos_30d || 0,
            est_revenue_30d: BigInt(metrics.est_revenue_30d || 0),
            primary_category_id: metrics.primary_category_id,
            is_shorts_channel: metrics.is_shorts_channel || false,
            shorts_ratio_recent: metrics.shorts_ratio_recent || 0,
            fetched_at: new Date(),
            calculated_at: new Date()
          }
        });

        // Update hashtags if present
        if (metrics.hashtags && metrics.hashtags.length > 0) {
          await this.updateChannelHashtags(metrics.channel_id, metrics.hashtags);
        }
      }

      console.log(`Updated metrics for ${metricsData.length} channels`);
    } catch (error) {
      console.error('Error updating channel metrics:', error);
      throw new Error(`Failed to update channel metrics: ${error.message}`);
    }
  }

  /**
   * Updates channel hashtags extracted from video descriptions
   */
  private async updateChannelHashtags(channelId: string, hashtags: string[]): Promise<void> {
    try {
      // Remove old hashtags
      await prisma.channelHashtag.deleteMany({
        where: { channel_id: channelId }
      });

      // Add new hashtags
      for (const tag of hashtags) {
        // Upsert hashtag
        const hashtag = await prisma.hashtag.upsert({
          where: { tag },
          update: {},
          create: { tag }
        });

        // Link to channel
        await prisma.channelHashtag.create({
          data: {
            channel_id: channelId,
            hashtag_id: hashtag.id,
            source: 'description'
          }
        });
      }
    } catch (error) {
      console.error(`Error updating hashtags for channel ${channelId}:`, error);
      // Don't throw - hashtag errors shouldn't stop the whole process
    }
  }

  /**
   * Logs cron execution metrics for monitoring and alerting
   */
  private async logCronExecution(startTime: number, result: CronExecutionResult): Promise<void> {
    const executionTime = Date.now() - startTime;
    const logData = {
      timestamp: new Date().toISOString(),
      execution_time_ms: executionTime,
      channels_processed: result.channelsProcessed,
      channels_batches: result.channelsBatches,
      videos_processed: result.videosProcessed,
      quota_used: result.quotaUsed,
      request_count: result.requestCount,
      error_count: result.errors.length,
      success: result.errors.length === 0
    };

    // Log to console (will appear in Cloud Logging)
    console.log('CRON_EXECUTION_COMPLETE', JSON.stringify(logData));

    // Could also store in database for historical tracking
    try {
      // Optional: Store execution log in database
      // await prisma.cronExecutionLog.create({ data: logData });
    } catch (error) {
      console.error('Error storing cron execution log:', error);
      // Don't throw - logging failures shouldn't stop execution
    }
  }

  /**
   * Handles critical cron errors with alerting
   */
  async handleCronError(error: Error): Promise<void> {
    const errorLog = {
      timestamp: new Date().toISOString(),
      error_type: error.constructor.name,
      error_message: error.message,
      stack_trace: error.stack,
      context: 'daily_cron_execution'
    };

    // Log error (will appear in Cloud Logging)
    console.error('CRON_EXECUTION_FAILED', JSON.stringify(errorLog));

    // Send failure alert (implementation depends on notification service)
    try {
      await this.sendCronFailureAlert(error);
    } catch (alertError) {
      console.error('Failed to send cron failure alert:', alertError);
    }
  }

  /**
   * Sends failure alert for cron job errors
   * Implementation depends on notification service (email, Slack, etc.)
   */
  private async sendCronFailureAlert(error: Error): Promise<void> {
    // This would integrate with your notification service
    // For now, just log the alert
    console.error('CRON_FAILURE_ALERT: Daily cron job failed', {
      error: error.message,
      timestamp: new Date().toISOString()
    });

    // TODO: Integrate with actual alerting service:
    // - Send email via SendGrid
    // - Post to Slack webhook
    // - Create incident in monitoring system
  }

  /**
   * Graceful shutdown cleanup
   */
  async shutdown(): Promise<void> {
    try {
      await prisma.$disconnect();
    } catch (error) {
      console.error('Error during cron service shutdown:', error);
    }
  }
}

/**
 * Export convenience function for easy usage
 */
export async function executeDailyCronJob(): Promise<CronExecutionResult> {
  const cronService = new CronService();
  try {
    return await cronService.executeDailyUpdate();
  } finally {
    await cronService.shutdown();
  }
}