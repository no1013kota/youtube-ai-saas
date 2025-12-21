/**
 * Pro Tier Middleware Tests
 * Tests Pro feature detection and access control enforcement
 */

import { NextRequest } from 'next/server';
import { 
  detectProFeaturesInChannels,
  detectProFeaturesInVideos,
  proTierCheck,
  getUserPlanType
} from '@/src/lib/middleware/proTierCheck';
import { PRO_FEATURES } from '@/lib/types/api';
import { getServerSession } from 'next-auth';

// Mock NextAuth
jest.mock('next-auth', () => ({
  getServerSession: jest.fn(),
}));

const mockGetServerSession = getServerSession as jest.MockedFunction<typeof getServerSession>;

describe('Pro Tier Middleware', () => {
  let mockRequest: NextRequest;

  beforeEach(() => {
    mockRequest = new NextRequest('https://example.com/api/channels');
    mockGetServerSession.mockClear();
  });

  describe('detectProFeaturesInChannels', () => {
    it('should detect country filter as Pro feature', () => {
      const query = { country: 'US', limit: 20, sort: 'subscriber_count' as const, order: 'desc' as const };
      const features = detectProFeaturesInChannels(query);
      expect(features).toContain(PRO_FEATURES.COUNTRY_FILTER);
    });

    it('should detect category filter as Pro feature', () => {
      const query = { category: 10, limit: 20, sort: 'subscriber_count' as const, order: 'desc' as const };
      const features = detectProFeaturesInChannels(query);
      expect(features).toContain(PRO_FEATURES.CATEGORY_FILTER);
    });

    it('should detect subscriber range as Pro feature', () => {
      const query = { min_subscribers: 1000, max_subscribers: 100000, limit: 20, sort: 'subscriber_count' as const, order: 'desc' as const };
      const features = detectProFeaturesInChannels(query);
      expect(features).toContain(PRO_FEATURES.SUBSCRIBER_RANGE);
    });

    it('should detect video range as Pro feature', () => {
      const query = { min_videos: 10, max_videos: 1000, limit: 20, sort: 'subscriber_count' as const, order: 'desc' as const };
      const features = detectProFeaturesInChannels(query);
      expect(features).toContain(PRO_FEATURES.VIDEO_RANGE);
    });

    it('should detect date range as Pro feature', () => {
      const query = { published_from: '2023-01-01', published_to: '2023-12-31', limit: 20, sort: 'subscriber_count' as const, order: 'desc' as const };
      const features = detectProFeaturesInChannels(query);
      expect(features).toContain(PRO_FEATURES.DATE_RANGE);
    });

    it('should detect hashtags as Pro feature', () => {
      const query = { hashtags: 'gaming,tech', limit: 20, sort: 'subscriber_count' as const, order: 'desc' as const };
      const features = detectProFeaturesInChannels(query);
      expect(features).toContain(PRO_FEATURES.HASHTAG_FILTER);
    });

    it('should return empty array for basic queries', () => {
      const query = { q: 'test', limit: 20, sort: 'subscriber_count' as const, order: 'desc' as const };
      const features = detectProFeaturesInChannels(query);
      expect(features).toHaveLength(0);
    });

    it('should detect multiple Pro features', () => {
      const query = { 
        country: 'US', 
        category: 10, 
        hashtags: 'gaming',
        limit: 20, 
        sort: 'subscriber_count' as const, 
        order: 'desc' as const 
      };
      const features = detectProFeaturesInChannels(query);
      expect(features).toContain(PRO_FEATURES.COUNTRY_FILTER);
      expect(features).toContain(PRO_FEATURES.CATEGORY_FILTER);
      expect(features).toContain(PRO_FEATURES.HASHTAG_FILTER);
      expect(features.length).toBeGreaterThan(2);
    });
  });

  describe('detectProFeaturesInVideos', () => {
    it('should detect category filter as Pro feature', () => {
      const query = { category: 10, limit: 20, sort: 'published_at' as const, order: 'desc' as const, type: 'all' as const };
      const features = detectProFeaturesInVideos(query);
      expect(features).toContain(PRO_FEATURES.CATEGORY_FILTER);
    });

    it('should detect date range as Pro feature', () => {
      const query = { date_from: '2023-01-01', date_to: '2023-12-31', limit: 20, sort: 'published_at' as const, order: 'desc' as const, type: 'all' as const };
      const features = detectProFeaturesInVideos(query);
      expect(features).toContain(PRO_FEATURES.DATE_RANGE);
    });

    it('should detect hashtags as Pro feature', () => {
      const query = { hashtags: 'gaming,tech', limit: 20, sort: 'published_at' as const, order: 'desc' as const, type: 'all' as const };
      const features = detectProFeaturesInVideos(query);
      expect(features).toContain(PRO_FEATURES.HASHTAG_FILTER);
    });

    it('should return empty array for basic queries', () => {
      const query = { type: 'video' as const, limit: 20, sort: 'published_at' as const, order: 'desc' as const };
      const features = detectProFeaturesInVideos(query);
      expect(features).toHaveLength(0);
    });
  });

  describe('getUserPlanType', () => {
    it('should return pro for pro user', async () => {
      mockGetServerSession.mockResolvedValue({
        user: { id: '1', email: 'test@example.com', plan_type: 'pro' }
      });

      const planType = await getUserPlanType(mockRequest);
      expect(planType).toBe('pro');
    });

    it('should return free for free user', async () => {
      mockGetServerSession.mockResolvedValue({
        user: { id: '1', email: 'test@example.com', plan_type: 'free' }
      });

      const planType = await getUserPlanType(mockRequest);
      expect(planType).toBe('free');
    });

    it('should return null for no session', async () => {
      mockGetServerSession.mockResolvedValue(null);

      const planType = await getUserPlanType(mockRequest);
      expect(planType).toBe(null);
    });

    it('should return null for invalid plan type', async () => {
      mockGetServerSession.mockResolvedValue({
        user: { id: '1', email: 'test@example.com', plan_type: 'invalid' }
      });

      const planType = await getUserPlanType(mockRequest);
      expect(planType).toBe(null);
    });

    it('should handle session errors gracefully', async () => {
      mockGetServerSession.mockRejectedValue(new Error('Session error'));

      const planType = await getUserPlanType(mockRequest);
      expect(planType).toBe(null);
    });
  });

  describe('proTierCheck', () => {
    it('should allow access for queries without Pro features', async () => {
      const query = { q: 'test', limit: 20, sort: 'subscriber_count' as const, order: 'desc' as const };
      const result = await proTierCheck(query, mockRequest, 'channels');
      expect(result).toBe(null);
    });

    it('should block free user from Pro features', async () => {
      mockGetServerSession.mockResolvedValue({
        user: { id: '1', email: 'test@example.com', plan_type: 'free' }
      });

      const query = { country: 'US', limit: 20, sort: 'subscriber_count' as const, order: 'desc' as const };
      const result = await proTierCheck(query, mockRequest, 'channels');
      
      expect(result).not.toBe(null);
      expect(result?.status).toBe(403);
    });

    it('should allow pro user access to Pro features', async () => {
      mockGetServerSession.mockResolvedValue({
        user: { id: '1', email: 'test@example.com', plan_type: 'pro' }
      });

      const query = { country: 'US', category: 10, hashtags: 'gaming', limit: 20, sort: 'subscriber_count' as const, order: 'desc' as const };
      const result = await proTierCheck(query, mockRequest, 'channels');
      expect(result).toBe(null);
    });

    it('should block unauthenticated user from Pro features', async () => {
      mockGetServerSession.mockResolvedValue(null);

      const query = { country: 'US', limit: 20, sort: 'subscriber_count' as const, order: 'desc' as const };
      const result = await proTierCheck(query, mockRequest, 'channels');
      
      expect(result).not.toBe(null);
      expect(result?.status).toBe(403);
    });

    it('should handle video queries correctly', async () => {
      mockGetServerSession.mockResolvedValue({
        user: { id: '1', email: 'test@example.com', plan_type: 'free' }
      });

      const query = { category: 10, limit: 20, sort: 'published_at' as const, order: 'desc' as const, type: 'all' as const };
      const result = await proTierCheck(query, mockRequest, 'videos');
      
      expect(result).not.toBe(null);
      expect(result?.status).toBe(403);
    });
  });

  describe('Security Logging', () => {
    let consoleSpy: jest.SpyInstance;

    beforeEach(() => {
      consoleSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    });

    afterEach(() => {
      consoleSpy.mockRestore();
    });

    it('should log Pro access denied events', async () => {
      mockGetServerSession.mockResolvedValue({
        user: { id: '1', email: 'test@example.com', plan_type: 'free' }
      });

      const query = { country: 'US', limit: 20, sort: 'subscriber_count' as const, order: 'desc' as const };
      await proTierCheck(query, mockRequest, 'channels');
      
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('Security Event:')
      );
    });

    it('should log Pro access granted events', async () => {
      mockGetServerSession.mockResolvedValue({
        user: { id: '1', email: 'test@example.com', plan_type: 'pro' }
      });

      const query = { country: 'US', limit: 20, sort: 'subscriber_count' as const, order: 'desc' as const };
      await proTierCheck(query, mockRequest, 'channels');
      
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('Security Event:')
      );
    });
  });
});