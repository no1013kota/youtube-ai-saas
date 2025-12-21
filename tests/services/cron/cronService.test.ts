import { CronService } from '../../../src/services/cron/cronService';
import { MetricsService } from '../../../src/services/cron/metricsService';
import { YouTubeService } from '../../../lib/services/youtubeService';
import { PrismaClient } from '@prisma/client';

// Mock dependencies
jest.mock('@prisma/client');
jest.mock('../../../lib/services/youtubeService');
jest.mock('../../../src/services/cron/metricsService');

const mockPrisma = {
  channel: {
    findMany: jest.fn(),
  },
  channelDailyStats: {
    upsert: jest.fn(),
  },
  channelMetrics: {
    upsert: jest.fn(),
  },
  channelHashtag: {
    deleteMany: jest.fn(),
    create: jest.fn(),
  },
  hashtag: {
    upsert: jest.fn(),
  },
  $disconnect: jest.fn(),
} as any;

(PrismaClient as jest.Mock).mockImplementation(() => mockPrisma);

describe('CronService', () => {
  let cronService: CronService;
  let mockYoutubeService: jest.Mocked<YouTubeService>;
  let mockMetricsService: jest.Mocked<MetricsService>;

  beforeEach(() => {
    jest.clearAllMocks();
    
    mockYoutubeService = {
      fetchChannelStatsBulk: jest.fn(),
      fetchPlaylistItems: jest.fn(),
      fetchVideosBulk: jest.fn(),
    } as any;

    mockMetricsService = {
      calculateChannelMetrics: jest.fn(),
    } as any;

    cronService = new CronService(mockYoutubeService);
    (cronService as any).metricsService = mockMetricsService;
  });

  afterEach(async () => {
    await cronService.shutdown();
  });

  describe('executeDailyUpdate', () => {
    const mockChannels = [
      {
        id: 'channel_1',
        handle: '@test1',
        title: 'Test Channel 1',
        uploads_playlist_id: 'playlist_1',
        country_code: 'US'
      },
      {
        id: 'channel_2',
        handle: '@test2',
        title: 'Test Channel 2',
        uploads_playlist_id: 'playlist_2',
        country_code: 'CA'
      }
    ];

    const mockChannelStats = [
      {
        channelId: 'channel_1',
        subscriberCount: BigInt(1000),
        viewCount: BigInt(50000),
        videoCount: BigInt(100),
        hiddenSubscriberCount: false,
        fetchedAt: new Date()
      }
    ];

    const mockVideos = [
      {
        videoId: 'video_1',
        channelId: 'channel_1',
        title: 'Test Video',
        publishedAt: new Date(),
        categoryId: 22,
        durationSeconds: 120,
        isShort: false,
        viewCount: BigInt(1000),
        likeCount: BigInt(50),
        commentCount: BigInt(10)
      }
    ];

    beforeEach(() => {
      mockPrisma.channel.findMany.mockResolvedValue(mockChannels);
      mockYoutubeService.fetchChannelStatsBulk.mockResolvedValue({
        results: mockChannelStats,
        errors: [],
        quotaUsed: 2,
        requestCount: 1
      });
      mockYoutubeService.fetchPlaylistItems.mockResolvedValue({
        items: [{ videoId: 'video_1', title: 'Test Video', publishedAt: new Date(), position: 0 }]
      });
      mockYoutubeService.fetchVideosBulk.mockResolvedValue({
        results: mockVideos,
        errors: [],
        quotaUsed: 2,
        requestCount: 1
      });
      mockMetricsService.calculateChannelMetrics.mockResolvedValue([{
        channel_id: 'channel_1',
        subscriber_count: '1000',
        view_count: '50000',
        video_count: '100',
        diff_subscribers_30d: '100',
        rate_subscribers_30d: 10.5,
        diff_views_30d: '5000',
        rate_views_30d: 11.1,
        diff_videos_30d: 5,
        rate_videos_30d: 5.3,
        est_revenue_30d: '100',
        primary_category_id: 22,
        is_shorts_channel: false,
        shorts_ratio_recent: 0,
        hashtags: ['test', 'youtube']
      }]);
    });

    it('should execute daily update successfully', async () => {
      const result = await cronService.executeDailyUpdate();

      expect(result.channelsProcessed).toBe(2);
      expect(result.channelsBatches).toBe(1);
      expect(result.quotaUsed).toBeGreaterThan(0);
      expect(result.errors).toHaveLength(0);
      expect(result.executionTimeMs).toBeGreaterThan(0);
    });

    it('should handle empty channel list', async () => {
      mockPrisma.channel.findMany.mockResolvedValue([]);

      const result = await cronService.executeDailyUpdate();

      expect(result.channelsProcessed).toBe(0);
      expect(result.channelsBatches).toBe(0);
      expect(result.executionTimeMs).toBeGreaterThan(0);
      expect(mockYoutubeService.fetchChannelStatsBulk).not.toHaveBeenCalled();
    });

    it('should process channels in batches of 50', async () => {
      // Create 150 channels to test batching
      const manyChannels = Array.from({length: 150}, (_, i) => ({
        id: `channel_${i + 1}`,
        handle: `@test${i + 1}`,
        title: `Test Channel ${i + 1}`,
        uploads_playlist_id: `playlist_${i + 1}`,
        country_code: 'US'
      }));

      mockPrisma.channel.findMany.mockResolvedValue(manyChannels);

      const result = await cronService.executeDailyUpdate();

      expect(result.channelsBatches).toBe(3); // 150 / 50 = 3 batches
      expect(mockYoutubeService.fetchChannelStatsBulk).toHaveBeenCalledTimes(3);
    });

    it('should handle YouTube API errors gracefully', async () => {
      const apiError = new Error('YouTube API Error');
      mockYoutubeService.fetchChannelStatsBulk.mockRejectedValue(apiError);

      const result = await cronService.executeDailyUpdate();

      expect(result.errors.length).toBeGreaterThan(0);
      expect(result.errors[0].error).toContain('Batch processing error');
      expect(result.channelsProcessed).toBe(0); // Should not process any channels due to error
    });

    it('should handle quota exhaustion', async () => {
      const quotaError = {
        message: 'YouTube API quota exceeded',
        response: { status: 403, data: { error: { message: 'quotaExceeded' }}}
      };
      mockYoutubeService.fetchChannelStatsBulk.mockRejectedValue(quotaError);

      await expect(cronService.executeDailyUpdate()).rejects.toThrow();
    });

    it('should upsert channel daily stats correctly', async () => {
      const result = await cronService.executeDailyUpdate();

      expect(mockPrisma.channelDailyStats.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            channel_id_date: expect.any(Object)
          }),
          update: expect.objectContaining({
            subscriber_count: BigInt(1000),
            view_count: BigInt(50000),
            video_count: BigInt(100)
          }),
          create: expect.objectContaining({
            channel_id: 'channel_1',
            subscriber_count: BigInt(1000),
            view_count: BigInt(50000),
            video_count: BigInt(100)
          })
        })
      );
    });

    it('should update channel metrics correctly', async () => {
      await cronService.executeDailyUpdate();

      expect(mockPrisma.channelMetrics.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { channel_id: 'channel_1' },
          update: expect.objectContaining({
            subscriber_count: BigInt(1000),
            est_revenue_30d: BigInt(100),
            primary_category_id: 22,
            is_shorts_channel: false
          }),
          create: expect.objectContaining({
            channel_id: 'channel_1',
            subscriber_count: BigInt(1000),
            est_revenue_30d: BigInt(100)
          })
        })
      );
    });

    it('should handle database errors gracefully', async () => {
      const dbError = new Error('Database connection failed');
      mockPrisma.channelDailyStats.upsert.mockRejectedValue(dbError);

      await expect(cronService.executeDailyUpdate()).rejects.toThrow('Database connection failed');
    });

    it('should track execution metrics', async () => {
      const result = await cronService.executeDailyUpdate();

      expect(result).toMatchObject({
        channelsProcessed: expect.any(Number),
        channelsBatches: expect.any(Number),
        videosProcessed: expect.any(Number),
        quotaUsed: expect.any(Number),
        requestCount: expect.any(Number),
        executionTimeMs: expect.any(Number),
        errors: expect.any(Array)
      });
    });
  });

  describe('error handling', () => {
    it('should log critical errors', async () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
      const criticalError = new Error('Critical system failure');
      
      mockPrisma.channel.findMany.mockRejectedValue(criticalError);

      await expect(cronService.executeDailyUpdate()).rejects.toThrow('Critical system failure');
      expect(consoleSpy).toHaveBeenCalledWith(
        'Critical error in daily cron execution:',
        criticalError
      );

      consoleSpy.mockRestore();
    });

    it('should handle cron service shutdown', async () => {
      await cronService.shutdown();
      expect(mockPrisma.$disconnect).toHaveBeenCalled();
    });
  });

  describe('channel hashtag updates', () => {
    it('should update channel hashtags when present', async () => {
      const mockHashtag = { id: BigInt(1), tag: 'test', created_at: new Date() };
      mockPrisma.hashtag.upsert.mockResolvedValue(mockHashtag);

      mockMetricsService.calculateChannelMetrics.mockResolvedValue([{
        channel_id: 'channel_1',
        subscriber_count: '1000',
        view_count: '50000',
        video_count: '100',
        diff_subscribers_30d: '100',
        rate_subscribers_30d: 10.5,
        diff_views_30d: '5000',
        rate_views_30d: 11.1,
        diff_videos_30d: 5,
        rate_videos_30d: 5.3,
        est_revenue_30d: '100',
        primary_category_id: 22,
        is_shorts_channel: false,
        shorts_ratio_recent: 0,
        hashtags: ['test', 'youtube']
      }]);

      await cronService.executeDailyUpdate();

      expect(mockPrisma.channelHashtag.deleteMany).toHaveBeenCalledWith({
        where: { channel_id: 'channel_1' }
      });
      expect(mockPrisma.hashtag.upsert).toHaveBeenCalledWith({
        where: { tag: 'test' },
        update: {},
        create: { tag: 'test' }
      });
    });
  });
});