/**
 * Integration tests for Video API endpoints
 */

import { formatVideoListItem, formatVideoDetail } from '@/lib/api/responseFormatter';

describe('Video API Endpoints', () => {
  describe('Video formatting', () => {
    it('should format video list item correctly', () => {
      const mockVideo = {
        id: 'test_video_123',
        title: 'Test Video Title',
        thumbnail_url: 'https://example.com/video_thumb.jpg',
        published_at: new Date('2023-01-01'),
        category_id: 24,
        duration_sec: 320,
        is_short: false,
        view_count: BigInt(50000),
        like_count: BigInt(1200),
        comment_count: BigInt(89),
      };

      const formatted = formatVideoListItem(mockVideo as any);
      
      expect(formatted).toHaveProperty('id', 'test_video_123');
      expect(formatted).toHaveProperty('title', 'Test Video Title');
      expect(formatted).toHaveProperty('duration_sec', 320);
      expect(formatted).toHaveProperty('is_short', false);
      expect(formatted).toHaveProperty('view_count', '50000');
      expect(formatted).toHaveProperty('like_count', '1200');
      expect(formatted).toHaveProperty('comment_count', '89');
    });

    it('should format video detail with channel info', () => {
      const mockVideoDetail = {
        id: 'test_video_123',
        channel_id: 'UC_test123',
        title: 'Test Video Title',
        description: 'Test video description',
        thumbnail_url: 'https://example.com/video_thumb.jpg',
        published_at: new Date('2023-01-01'),
        category_id: 24,
        duration_sec: 320,
        is_short: false,
        view_count: BigInt(50000),
        like_count: BigInt(1200),
        comment_count: BigInt(89),
        channel: {
          id: 'UC_test123',
          handle: '@testchannel',
          title: 'Test Channel',
          thumbnail_url: 'https://example.com/channel_thumb.jpg',
        }
      };

      const formatted = formatVideoDetail(mockVideoDetail as any);
      
      expect(formatted).toHaveProperty('channel_id', 'UC_test123');
      expect(formatted).toHaveProperty('description', 'Test video description');
      expect(formatted.channel).toHaveProperty('handle', '@testchannel');
      expect(formatted.channel).toHaveProperty('title', 'Test Channel');
    });
  });

  describe('Video query validation', () => {
    it('should validate video query parameters correctly', () => {
      const { VideosQuerySchema } = require('@/lib/types/api');
      
      const validQuery = {
        limit: '20',
        type: 'video',
        sort: 'published_at',
        order: 'desc',
        date_from: '2023-01-01',
        date_to: '2023-12-31'
      };
      
      const result = VideosQuerySchema.safeParse(validQuery);
      expect(result.success).toBe(true);
      expect(result.data?.type).toBe('video');
      expect(result.data?.date_from).toBe('2023-01-01');
    });

    it('should reject invalid date formats', () => {
      const { VideosQuerySchema } = require('@/lib/types/api');
      
      const invalidQuery = {
        date_from: '2023/01/01', // Wrong format
        date_to: 'invalid-date'
      };
      
      const result = VideosQuerySchema.safeParse(invalidQuery);
      expect(result.success).toBe(false);
    });
  });

  describe('Pro feature detection for videos', () => {
    it('should detect Pro features in video queries', () => {
      const { detectProFeaturesInVideos, PRO_FEATURES } = require('@/lib/middleware/pro-tier');
      
      const proQuery = {
        category: 24,
        hashtags: 'gaming,tutorial',
        date_from: '2023-01-01',
        date_to: '2023-12-31'
      };
      
      const features = detectProFeaturesInVideos(proQuery);
      
      expect(features).toContain(PRO_FEATURES.CATEGORY_FILTER);
      expect(features).toContain(PRO_FEATURES.HASHTAG_FILTER);
      expect(features).toContain(PRO_FEATURES.DATE_RANGE);
    });

    it('should allow basic video filtering for free users', () => {
      const { detectProFeaturesInVideos } = require('@/lib/middleware/pro-tier');
      
      const basicQuery = {
        type: 'video',
        sort: 'view_count',
        order: 'desc',
        limit: 20
      };
      
      const features = detectProFeaturesInVideos(basicQuery);
      expect(features).toHaveLength(0);
    });
  });

  describe('Pagination utilities', () => {
    it('should generate and parse cursor correctly', () => {
      const { generateCursor, parseCursor } = require('@/lib/api/responseFormatter');
      
      const record = { id: 'test_123' };
      const cursor = generateCursor(record);
      
      expect(cursor).toBe(Buffer.from('test_123').toString('base64'));
      
      const parsed = parseCursor(cursor);
      expect(parsed.id).toBe('test_123');
    });

    it('should handle cursor with sort value', () => {
      const { generateCursor, parseCursor } = require('@/lib/api/responseFormatter');
      
      const record = { id: 'test_123' };
      const sortValue = '50000';
      const cursor = generateCursor(record, 'view_count', sortValue);
      
      const parsed = parseCursor(cursor);
      expect(parsed.id).toBe('test_123');
      expect(parsed.sortValue).toBe(sortValue);
    });

    it('should throw error for invalid cursor', () => {
      const { parseCursor } = require('@/lib/api/responseFormatter');
      
      expect(() => {
        parseCursor('invalid_cursor');
      }).toThrow('Invalid cursor format');
    });
  });
});