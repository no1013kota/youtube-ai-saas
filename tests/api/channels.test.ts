/**
 * Integration tests for Channel API endpoints
 */

import { PrismaClient } from '@prisma/client';
import { formatChannelListItem, formatChannelDetail } from '@/lib/api/responseFormatter';

const prisma = new PrismaClient();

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