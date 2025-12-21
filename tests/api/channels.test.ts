/**
 * Integration tests for Channel API endpoints
 */

import { PrismaClient } from '@prisma/client';
import { formatChannelListItem, formatChannelDetail } from '@/lib/api/responseFormatter';

const prisma = new PrismaClient();

describe('Channel API Endpoints', () => {
  describe('Pro Tier Feature Tests', () => {
    describe('Query Parameter Validation', () => {
      it('should validate Pro filter parameters', () => {
        const { ChannelsQuerySchema } = require('@/lib/types/api');

        // Valid Pro parameters
        const validQuery = {
          country: 'US',
          category: 10,
          min_subscribers: 1000,
          max_subscribers: 100000,
          min_videos: 10,
          max_videos: 1000,
          published_from: '2023-01-01',
          published_to: '2023-12-31',
          hashtags: 'gaming,tech',
          limit: 20,
          sort: 'subscriber_count',
          order: 'desc'
        };

        const result = ChannelsQuerySchema.safeParse(validQuery);
        expect(result.success).toBe(true);
      });

      it('should reject invalid country codes', () => {
        const { ChannelsQuerySchema } = require('@/lib/types/api');

        const invalidQuery = {
          country: 'INVALID',
          limit: 20,
          sort: 'subscriber_count',
          order: 'desc'
        };

        const result = ChannelsQuerySchema.safeParse(invalidQuery);
        expect(result.success).toBe(false);
      });

      it('should reject invalid date formats', () => {
        const { ChannelsQuerySchema } = require('@/lib/types/api');

        const invalidQuery = {
          published_from: 'invalid-date',
          limit: 20,
          sort: 'subscriber_count',
          order: 'desc'
        };

        const result = ChannelsQuerySchema.safeParse(invalidQuery);
        expect(result.success).toBe(false);
      });

      it('should reject negative subscriber ranges', () => {
        const { ChannelsQuerySchema } = require('@/lib/types/api');

        const invalidQuery = {
          min_subscribers: -1,
          limit: 20,
          sort: 'subscriber_count',
          order: 'desc'
        };

        const result = ChannelsQuerySchema.safeParse(invalidQuery);
        expect(result.success).toBe(false);
      });
    });

    describe('Hashtag AND Logic Tests', () => {
      it('should parse hashtags correctly', () => {
        const { parseHashtags } = require('@/src/lib/api/proQueryBuilder');

        expect(parseHashtags('gaming,tech,youtube')).toEqual(['gaming', 'tech', 'youtube']);
        expect(parseHashtags('#gaming,#tech')).toEqual(['gaming', 'tech']);
        expect(parseHashtags(' gaming , tech ')).toEqual(['gaming', 'tech']);
        expect(parseHashtags('')).toEqual([]);
        expect(parseHashtags(undefined)).toEqual([]);
      });

      it('should handle empty hashtag strings', () => {
        const { parseHashtags } = require('@/src/lib/api/proQueryBuilder');

        expect(parseHashtags('gaming,,tech')).toEqual(['gaming', 'tech']);
        expect(parseHashtags(',gaming,tech,')).toEqual(['gaming', 'tech']);
      });
    });

    describe('Pro Query Builder Tests', () => {
      it('should build correct where clause for basic filters', () => {
        const { buildChannelWhereClause } = require('@/src/lib/api/proQueryBuilder');

        const query = {
          q: 'test',
          country: 'US',
          limit: 20,
          sort: 'subscriber_count' as const,
          order: 'desc' as const
        };

        const where = buildChannelWhereClause(query);

        expect(where.OR).toHaveLength(2); // title and handle search
        expect(where.country_code).toBe('US');
      });

      it('should build correct where clause for subscriber range', () => {
        const { buildChannelWhereClause } = require('@/src/lib/api/proQueryBuilder');

        const query = {
          min_subscribers: 1000,
          max_subscribers: 100000,
          limit: 20,
          sort: 'subscriber_count' as const,
          order: 'desc' as const
        };

        const where = buildChannelWhereClause(query);

        expect(where.metrics).toHaveProperty('subscriber_count');
        expect(where.metrics.subscriber_count.gte).toBe(BigInt(1000));
        expect(where.metrics.subscriber_count.lte).toBe(BigInt(100000));
      });

      it('should build correct where clause for video range', () => {
        const { buildChannelWhereClause } = require('@/src/lib/api/proQueryBuilder');

        const query = {
          min_videos: 10,
          max_videos: 1000,
          limit: 20,
          sort: 'subscriber_count' as const,
          order: 'desc' as const
        };

        const where = buildChannelWhereClause(query);

        expect(where.metrics).toHaveProperty('video_count');
        expect(where.metrics.video_count.gte).toBe(BigInt(10));
        expect(where.metrics.video_count.lte).toBe(BigInt(1000));
      });

      it('should build correct where clause for date range', () => {
        const { buildChannelWhereClause } = require('@/src/lib/api/proQueryBuilder');

        const query = {
          published_from: '2023-01-01',
          published_to: '2023-12-31',
          limit: 20,
          sort: 'subscriber_count' as const,
          order: 'desc' as const
        };

        const where = buildChannelWhereClause(query);

        expect(where.published_at).toHaveProperty('gte');
        expect(where.published_at).toHaveProperty('lte');
      });

      it('should build correct orderBy for different sort fields', () => {
        const { buildChannelOrderBy } = require('@/src/lib/api/proQueryBuilder');

        const subscriberOrder = buildChannelOrderBy('subscriber_count', 'desc');
        expect(subscriberOrder[0]).toHaveProperty('metrics');
        expect(subscriberOrder[0].metrics).toHaveProperty('subscriber_count', 'desc');

        const viewOrder = buildChannelOrderBy('view_count', 'asc');
        expect(viewOrder[0].metrics).toHaveProperty('view_count', 'asc');

        const videoOrder = buildChannelOrderBy('video_count', 'desc');
        expect(videoOrder[0].metrics).toHaveProperty('video_count', 'desc');

        const publishedOrder = buildChannelOrderBy('published_at', 'asc');
        expect(publishedOrder[0]).toHaveProperty('published_at', 'asc');
      });
    });
  });

  describe('Channel API Endpoints', () => {
  describe('GET /api/channels', () => {
    it('should return formatted channel list', async () => {
      // Mock channel data for testing
      const mockChannel = {
        id: 'UC_test123',
        handle: '@testchannel',
        title: 'Test Channel',
        thumbnail_url: 'https://example.com/thumb.jpg',
        country_code: 'US',
        published_at: new Date('2020-01-01'),
        description: 'Test description',
        metrics: {
          subscriber_count: BigInt(100000),
          view_count: BigInt(1000000),
          video_count: BigInt(50),
          diff_subscribers_30d: BigInt(5000),
          rate_subscribers_30d: 5.2,
          diff_views_30d: BigInt(50000),
          rate_views_30d: 5.5,
          diff_videos_30d: 3,
          rate_videos_30d: 6.4,
          est_revenue_30d: BigInt(1500),
          primary_category_id: 24,
          is_shorts_channel: false,
          shorts_ratio_recent: 0.2,
        }
      };

      const formatted = formatChannelListItem(mockChannel as any);
      
      expect(formatted).toHaveProperty('id', 'UC_test123');
      expect(formatted).toHaveProperty('handle', '@testchannel');
      expect(formatted).toHaveProperty('title', 'Test Channel');
      expect(formatted.metrics).toHaveProperty('subscriber_count', '100000');
      expect(formatted.metrics).toHaveProperty('view_count', '1000000');
      expect(formatted.metrics).toHaveProperty('is_shorts_channel', false);
    });

    it('should validate query parameters correctly', () => {
      const { ChannelsQuerySchema } = require('@/lib/types/api');
      
      // Valid query
      const validQuery = {
        limit: '20',
        sort: 'subscriber_count',
        order: 'desc',
        q: 'test'
      };
      
      const result = ChannelsQuerySchema.safeParse(validQuery);
      expect(result.success).toBe(true);
      expect(result.data?.limit).toBe(20);
      expect(result.data?.sort).toBe('subscriber_count');
    });

    it('should reject invalid query parameters', () => {
      const { ChannelsQuerySchema } = require('@/lib/types/api');
      
      // Invalid query
      const invalidQuery = {
        limit: '200', // Too high
        sort: 'invalid_field',
        order: 'invalid_order'
      };
      
      const result = ChannelsQuerySchema.safeParse(invalidQuery);
      expect(result.success).toBe(false);
    });
  });

  describe('GET /api/channels/[id]', () => {
    it('should format channel detail with hashtags', () => {
      const mockChannelDetail = {
        id: 'UC_test123',
        handle: '@testchannel',
        title: 'Test Channel',
        thumbnail_url: 'https://example.com/thumb.jpg',
        country_code: 'US',
        published_at: new Date('2020-01-01'),
        description: 'Test description with #gaming #tutorial hashtags',
        metrics: {
          subscriber_count: BigInt(100000),
          view_count: BigInt(1000000),
          video_count: BigInt(50),
          diff_subscribers_30d: BigInt(5000),
          rate_subscribers_30d: 5.2,
          diff_views_30d: BigInt(50000),
          rate_views_30d: 5.5,
          diff_videos_30d: 3,
          rate_videos_30d: 6.4,
          est_revenue_30d: BigInt(1500),
          primary_category_id: 24,
          is_shorts_channel: false,
          shorts_ratio_recent: 0.2,
        },
        hashtags: [
          { hashtag: { id: BigInt(1), tag: 'gaming' } },
          { hashtag: { id: BigInt(2), tag: 'tutorial' } }
        ]
      };

      const formatted = formatChannelDetail(mockChannelDetail as any);
      
      expect(formatted).toHaveProperty('description', 'Test description with #gaming #tutorial hashtags');
      expect(formatted.hashtags).toHaveLength(2);
      expect(formatted.hashtags[0]).toEqual({ id: '1', tag: 'gaming' });
      expect(formatted.hashtags[1]).toEqual({ id: '2', tag: 'tutorial' });
    });
  });

  describe('Pro feature detection', () => {
    it('should detect Pro features in channel queries', () => {
      const { detectProFeaturesInChannels, PRO_FEATURES } = require('@/lib/middleware/pro-tier');
      
      const proQuery = {
        country: 'US',
        category: 24,
        min_subscribers: 10000,
        hashtags: 'gaming,tutorial'
      };
      
      const features = detectProFeaturesInChannels(proQuery);
      
      expect(features).toContain(PRO_FEATURES.COUNTRY_FILTER);
      expect(features).toContain(PRO_FEATURES.CATEGORY_FILTER);
      expect(features).toContain(PRO_FEATURES.SUBSCRIBER_RANGE);
      expect(features).toContain(PRO_FEATURES.HASHTAG_FILTER);
    });

    it('should detect no Pro features for basic query', () => {
      const { detectProFeaturesInChannels } = require('@/lib/middleware/pro-tier');
      
      const basicQuery = {
        limit: 20,
        sort: 'subscriber_count',
        q: 'test'
      };
      
      const features = detectProFeaturesInChannels(basicQuery);
      expect(features).toHaveLength(0);
    });
  });
});