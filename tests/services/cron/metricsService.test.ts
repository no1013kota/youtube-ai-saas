import { MetricsService } from '../../../src/services/cron/metricsService';
import { PrismaClient } from '@prisma/client';

jest.mock('@prisma/client');

const mockPrisma = {
  channelDailyStats: {
    findFirst: jest.fn(),
    findUnique: jest.fn(),
  },
  revenueMaster: {
    findUnique: jest.fn(),
    findFirst: jest.fn(),
  },
  $disconnect: jest.fn(),
} as any;

(PrismaClient as jest.Mock).mockImplementation(() => mockPrisma);

describe('MetricsService', () => {
  let metricsService: MetricsService;

  const mockChannels = [
    {
      id: 'channel_1',
      handle: '@test1',
      title: 'Test Channel 1',
      uploads_playlist_id: 'playlist_1',
      country_code: 'US'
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

  beforeEach(() => {
    jest.clearAllMocks();
    metricsService = new MetricsService();
  });

  afterEach(async () => {
    await metricsService.cleanup();
  });

  describe('calculateChannelMetrics', () => {
    const mockVideoUpdates = {
      channel_1: [
        {
          videoId: 'video_1',
          channelId: 'channel_1',
          title: 'Test Video 1',
          publishedAt: new Date(),
          categoryId: 22,
          durationSeconds: 120,
          isShort: false,
          viewCount: BigInt(1000),
          likeCount: BigInt(50),
          commentCount: BigInt(10),
          description: 'Test video with #test #hashtag'
        },
        {
          videoId: 'video_2',
          channelId: 'channel_1',
          title: 'Short Video',
          publishedAt: new Date(),
          categoryId: 22,
          durationSeconds: 45,
          isShort: true,
          viewCount: BigInt(500),
          likeCount: BigInt(25),
          commentCount: BigInt(5),
          description: 'Short video #shorts'
        }
      ]
    };

    beforeEach(() => {
      // Mock 30-day historical data
      mockPrisma.channelDailyStats.findFirst.mockResolvedValue({
        channel_id: 'channel_1',
        date: new Date('2024-01-01'),
        subscriber_count: BigInt(900),
        view_count: BigInt(45000),
        video_count: BigInt(95)
      });

      // Mock revenue master data
      mockPrisma.revenueMaster.findFirst.mockResolvedValue({
        category_id: 22,
        country_code: 'US',
        rpm: 2.5,
        shorts_coef: 0.3
      });
    });

    it('should calculate metrics for all channels', async () => {
      const results = await metricsService.calculateChannelMetrics(
        mockChannels,
        mockChannelStats,
        mockVideoUpdates
      );

      expect(results).toHaveLength(1);
      expect(results[0]).toMatchObject({
        channel_id: 'channel_1',
        subscriber_count: '1000',
        view_count: '50000',
        video_count: '100'
      });
    });

    it('should calculate 30-day growth metrics', async () => {
      const results = await metricsService.calculateChannelMetrics(
        mockChannels,
        mockChannelStats,
        mockVideoUpdates
      );

      expect(results[0]).toMatchObject({
        diff_subscribers_30d: '100', // 1000 - 900
        rate_subscribers_30d: expect.closeTo(11.11, 2), // (100/900) * 100
        diff_views_30d: '5000', // 50000 - 45000
        diff_videos_30d: 5 // 100 - 95
      });
    });

    it('should handle missing historical data', async () => {
      mockPrisma.channelDailyStats.findFirst.mockResolvedValue(null);

      const results = await metricsService.calculateChannelMetrics(
        mockChannels,
        mockChannelStats,
        mockVideoUpdates
      );

      expect(results[0]).toMatchObject({
        diff_subscribers_30d: '0',
        rate_subscribers_30d: 0,
        diff_views_30d: '0',
        rate_views_30d: 0
      });
    });
  });

  describe('calculateRevenueEstimate', () => {
    it('should calculate revenue with US RPM', async () => {
      mockPrisma.revenueMaster.findFirst.mockResolvedValue({
        category_id: 22,
        country_code: 'US',
        rpm: 3.0,
        shorts_coef: 0.3
      });

      const revenue = await metricsService.calculateRevenueEstimate(
        mockChannelStats[0],
        'US',
        []
      );

      // 50000 views * $3.0 RPM / 1000 = $150
      expect(Number(revenue)).toBe(150);
    });

    it('should apply shorts coefficient for shorts channels', async () => {
      mockPrisma.revenueMaster.findFirst.mockResolvedValue({
        category_id: 22,
        country_code: 'US',
        rpm: 3.0,
        shorts_coef: 0.3
      });

      const shortsVideos = [
        {
          videoId: 'short_1',
          channelId: 'channel_1',
          title: 'Short Video 1',
          publishedAt: new Date(),
          categoryId: 22,
          durationSeconds: 30,
          isShort: true,
          viewCount: BigInt(1000),
          description: '#shorts'
        },
        {
          videoId: 'short_2',
          channelId: 'channel_1',
          title: 'Short Video 2',
          publishedAt: new Date(),
          categoryId: 22,
          durationSeconds: 45,
          isShort: true,
          viewCount: BigInt(500),
          description: '#shorts'
        }
      ];

      const revenue = await metricsService.calculateRevenueEstimate(
        mockChannelStats[0],
        'US',
        shortsVideos as any
      );

      // 50000 views * $3.0 RPM / 1000 * 0.3 (shorts coefficient) = $45
      expect(Number(revenue)).toBe(45);
    });

    it('should fall back to default RPM when not found', async () => {
      mockPrisma.revenueMaster.findFirst.mockResolvedValue(null);

      const revenue = await metricsService.calculateRevenueEstimate(
        mockChannelStats[0],
        'XX', // Unknown country
        []
      );

      // Should use default RPM of 2.0
      // 50000 views * $2.0 RPM / 1000 = $100
      expect(Number(revenue)).toBe(100);
    });
  });

  describe('determinePrimaryCategory', () => {
    it('should return most frequent category', () => {
      const videos = [
        { categoryId: 22 }, // People & Blogs
        { categoryId: 22 }, // People & Blogs  
        { categoryId: 24 }, // Entertainment
        { categoryId: 22 }, // People & Blogs
        { categoryId: 10 }  // Music
      ] as any;

      const primaryCategory = metricsService.determinePrimaryCategory(videos);
      expect(primaryCategory).toBe(22); // Most frequent category
    });

    it('should return undefined for empty video list', () => {
      const primaryCategory = metricsService.determinePrimaryCategory([]);
      expect(primaryCategory).toBeUndefined();
    });

    it('should return undefined when no videos have categories', () => {
      const videos = [
        { categoryId: null },
        { categoryId: undefined },
        {} // No categoryId property
      ] as any;

      const primaryCategory = metricsService.determinePrimaryCategory(videos);
      expect(primaryCategory).toBeUndefined();
    });
  });

  describe('calculateShortsChannelStatus', () => {
    it('should return true for channels with ≥70% Shorts', () => {
      const videos = [
        { isShort: true },  // Short
        { isShort: true },  // Short
        { isShort: true },  // Short
        { isShort: false }, // Long
        { isShort: true }   // Short
      ] as any;

      const result = metricsService.calculateShortsChannelStatus(videos);
      expect(result.is_shorts_channel).toBe(true); // 4/5 = 80% are shorts
      expect(result.shorts_ratio).toBe(80);
    });

    it('should return false for channels with <70% Shorts', () => {
      const videos = [
        { isShort: true },  // Short
        { isShort: false }, // Long
        { isShort: false }, // Long
        { isShort: false }, // Long
        { isShort: false }  // Long
      ] as any;

      const result = metricsService.calculateShortsChannelStatus(videos);
      expect(result.is_shorts_channel).toBe(false); // 1/5 = 20% are shorts
      expect(result.shorts_ratio).toBe(20);
    });

    it('should handle empty video list', () => {
      const result = metricsService.calculateShortsChannelStatus([]);
      expect(result.is_shorts_channel).toBe(false);
      expect(result.shorts_ratio).toBe(0);
    });

    it('should handle exactly 70% shorts threshold', () => {
      const videos = [
        { isShort: true },  // Short
        { isShort: true },  // Short
        { isShort: true },  // Short
        { isShort: true },  // Short
        { isShort: true },  // Short
        { isShort: true },  // Short
        { isShort: true },  // Short (7 shorts)
        { isShort: false }, // Long
        { isShort: false }, // Long
        { isShort: false }  // Long (3 long = 10 total)
      ] as any;

      const result = metricsService.calculateShortsChannelStatus(videos);
      expect(result.is_shorts_channel).toBe(true); // 7/10 = 70% exactly
      expect(result.shorts_ratio).toBe(70);
    });
  });

  describe('getTopCategories', () => {
    it('should return top categories with counts and percentages', () => {
      const videos = [
        { categoryId: 22 }, // People & Blogs (3 occurrences)
        { categoryId: 22 },
        { categoryId: 22 },
        { categoryId: 24 }, // Entertainment (2 occurrences)
        { categoryId: 24 },
        { categoryId: 10 }  // Music (1 occurrence)
      ] as any;

      const topCategories = metricsService.getTopCategories(videos, 3);
      
      expect(topCategories).toHaveLength(3);
      expect(topCategories[0]).toMatchObject({
        categoryId: 22,
        count: 3,
        percentage: 50 // 3/6 = 50%
      });
      expect(topCategories[1]).toMatchObject({
        categoryId: 24,
        count: 2,
        percentage: expect.closeTo(33.33, 2) // 2/6 = 33.33%
      });
    });

    it('should limit results to specified count', () => {
      const videos = [
        { categoryId: 1 },
        { categoryId: 2 },
        { categoryId: 3 },
        { categoryId: 4 },
        { categoryId: 5 }
      ] as any;

      const topCategories = metricsService.getTopCategories(videos, 3);
      expect(topCategories).toHaveLength(3);
    });
  });

  describe('error handling', () => {
    it('should handle database errors gracefully', async () => {
      const dbError = new Error('Database connection failed');
      mockPrisma.channelDailyStats.findFirst.mockRejectedValue(dbError);

      // Should not throw, but return zero metrics
      const results = await metricsService.calculateChannelMetrics(
        mockChannels,
        mockChannelStats,
        { channel_1: [] }
      );

      expect(results).toHaveLength(1);
      expect(results[0].diff_subscribers_30d).toBe('0');
    });

    it('should handle revenue calculation errors', async () => {
      const revenueError = new Error('Revenue master query failed');
      mockPrisma.revenueMaster.findFirst.mockRejectedValue(revenueError);

      const revenue = await metricsService.calculateRevenueEstimate(
        mockChannelStats[0],
        'US',
        []
      );

      // Should return 0 on error
      expect(Number(revenue)).toBe(0);
    });
  });
});