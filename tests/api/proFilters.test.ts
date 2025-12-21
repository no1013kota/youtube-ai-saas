/**
 * Pro Filters API Integration Tests
 * Tests Pro feature access control and query functionality
 */

import { NextRequest } from 'next/server';
import { GET } from '@/app/api/channels/route';
import { getServerSession } from 'next-auth';
import { PrismaClient } from '@prisma/client';

// Mock NextAuth
jest.mock('next-auth', () => ({
  getServerSession: jest.fn(),
}));

// Mock PrismaClient
jest.mock('@prisma/client', () => ({
  PrismaClient: jest.fn().mockImplementation(() => ({
    channel: {
      findMany: jest.fn(),
    },
  })),
}));

const mockGetServerSession = getServerSession as jest.MockedFunction<typeof getServerSession>;
const mockPrisma = new PrismaClient() as jest.Mocked<PrismaClient>;

describe('Pro Filters API Integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Free User Access Control', () => {
    beforeEach(() => {
      mockGetServerSession.mockResolvedValue({
        user: { id: '1', email: 'free@example.com', plan_type: 'free' }
      });
    });

    it('should block country filter for free users', async () => {
      const request = new NextRequest('https://example.com/api/channels?country=US');
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(403);
      expect(data.error.code).toBe('PRO_REQUIRED');
      expect(data.error.message).toContain('country');
    });

    it('should block category filter for free users', async () => {
      const request = new NextRequest('https://example.com/api/channels?category=10');
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(403);
      expect(data.error.code).toBe('PRO_REQUIRED');
    });

    it('should block subscriber range for free users', async () => {
      const request = new NextRequest('https://example.com/api/channels?min_subscribers=1000');
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(403);
      expect(data.error.code).toBe('PRO_REQUIRED');
    });

    it('should block video range for free users', async () => {
      const request = new NextRequest('https://example.com/api/channels?min_videos=10');
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(403);
      expect(data.error.code).toBe('PRO_REQUIRED');
    });

    it('should block date range for free users', async () => {
      const request = new NextRequest('https://example.com/api/channels?published_from=2023-01-01');
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(403);
      expect(data.error.code).toBe('PRO_REQUIRED');
    });

    it('should block hashtag filters for free users', async () => {
      const request = new NextRequest('https://example.com/api/channels?hashtags=gaming,tech');
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(403);
      expect(data.error.code).toBe('PRO_REQUIRED');
    });

    it('should block multiple Pro features for free users', async () => {
      const request = new NextRequest('https://example.com/api/channels?country=US&category=10&hashtags=gaming');
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(403);
      expect(data.error.code).toBe('PRO_REQUIRED');
    });

    it('should allow basic queries for free users', async () => {
      mockPrisma.channel.findMany.mockResolvedValue([]);

      const request = new NextRequest('https://example.com/api/channels?q=test&limit=10');
      const response = await GET(request);

      expect(response.status).toBe(200);
      expect(mockPrisma.channel.findMany).toHaveBeenCalled();
    });
  });

  describe('Pro User Access', () => {
    beforeEach(() => {
      mockGetServerSession.mockResolvedValue({
        user: { id: '2', email: 'pro@example.com', plan_type: 'pro' }
      });
      mockPrisma.channel.findMany.mockResolvedValue([]);
    });

    it('should allow country filter for pro users', async () => {
      const request = new NextRequest('https://example.com/api/channels?country=US');
      const response = await GET(request);

      expect(response.status).toBe(200);
      expect(mockPrisma.channel.findMany).toHaveBeenCalled();
    });

    it('should allow category filter for pro users', async () => {
      const request = new NextRequest('https://example.com/api/channels?category=10');
      const response = await GET(request);

      expect(response.status).toBe(200);
      expect(mockPrisma.channel.findMany).toHaveBeenCalled();
    });

    it('should allow subscriber range for pro users', async () => {
      const request = new NextRequest('https://example.com/api/channels?min_subscribers=1000&max_subscribers=100000');
      const response = await GET(request);

      expect(response.status).toBe(200);
      expect(mockPrisma.channel.findMany).toHaveBeenCalled();
    });

    it('should allow video range for pro users', async () => {
      const request = new NextRequest('https://example.com/api/channels?min_videos=10&max_videos=1000');
      const response = await GET(request);

      expect(response.status).toBe(200);
      expect(mockPrisma.channel.findMany).toHaveBeenCalled();
    });

    it('should allow date range for pro users', async () => {
      const request = new NextRequest('https://example.com/api/channels?published_from=2023-01-01&published_to=2023-12-31');
      const response = await GET(request);

      expect(response.status).toBe(200);
      expect(mockPrisma.channel.findMany).toHaveBeenCalled();
    });

    it('should allow hashtag filters for pro users', async () => {
      const request = new NextRequest('https://example.com/api/channels?hashtags=gaming,tech');
      const response = await GET(request);

      expect(response.status).toBe(200);
      expect(mockPrisma.channel.findMany).toHaveBeenCalled();
    });

    it('should allow complex Pro queries for pro users', async () => {
      const request = new NextRequest('https://example.com/api/channels?country=US&category=10&min_subscribers=1000&hashtags=gaming,tech');
      const response = await GET(request);

      expect(response.status).toBe(200);
      expect(mockPrisma.channel.findMany).toHaveBeenCalled();
    });
  });

  describe('Unauthenticated Access Control', () => {
    beforeEach(() => {
      mockGetServerSession.mockResolvedValue(null);
    });

    it('should block Pro features for unauthenticated users', async () => {
      const request = new NextRequest('https://example.com/api/channels?country=US');
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(403);
      expect(data.error.code).toBe('PRO_REQUIRED');
    });

    it('should allow basic queries for unauthenticated users', async () => {
      mockPrisma.channel.findMany.mockResolvedValue([]);

      const request = new NextRequest('https://example.com/api/channels?q=test');
      const response = await GET(request);

      expect(response.status).toBe(200);
    });
  });

  describe('Client Bypass Prevention', () => {
    it('should prevent manipulation of session headers', async () => {
      const request = new NextRequest('https://example.com/api/channels?country=US', {
        headers: {
          'Authorization': 'Bearer fake-token',
          'X-User-Plan': 'pro', // Attempt to bypass
        }
      });
      
      // Mock no session (security measure worked)
      mockGetServerSession.mockResolvedValue(null);

      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(403);
      expect(data.error.code).toBe('PRO_REQUIRED');
    });

    it('should prevent direct API calls without proper authentication', async () => {
      mockGetServerSession.mockResolvedValue(null);

      const request = new NextRequest('https://example.com/api/channels?country=US&category=10&hashtags=gaming');
      const response = await GET(request);

      expect(response.status).toBe(403);
    });
  });

  describe('Validation and Error Handling', () => {
    beforeEach(() => {
      mockGetServerSession.mockResolvedValue({
        user: { id: '2', email: 'pro@example.com', plan_type: 'pro' }
      });
    });

    it('should validate country code format', async () => {
      const request = new NextRequest('https://example.com/api/channels?country=INVALID');
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error.code).toBe('VALIDATION_FAILED');
    });

    it('should validate date format', async () => {
      const request = new NextRequest('https://example.com/api/channels?published_from=invalid-date');
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error.code).toBe('VALIDATION_FAILED');
    });

    it('should validate numeric ranges', async () => {
      const request = new NextRequest('https://example.com/api/channels?min_subscribers=-1');
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error.code).toBe('VALIDATION_FAILED');
    });

    it('should handle malformed Pro parameters gracefully', async () => {
      const request = new NextRequest('https://example.com/api/channels?category=invalid&min_subscribers=abc');
      const response = await GET(request);

      expect(response.status).toBe(400);
    });
  });

  describe('Feature Combinations', () => {
    beforeEach(() => {
      mockGetServerSession.mockResolvedValue({
        user: { id: '2', email: 'pro@example.com', plan_type: 'pro' }
      });
      mockPrisma.channel.findMany.mockResolvedValue([]);
    });

    it('should handle all Pro filters together', async () => {
      const params = [
        'country=US',
        'category=10',
        'min_subscribers=1000',
        'max_subscribers=100000',
        'min_videos=10',
        'max_videos=1000',
        'published_from=2023-01-01',
        'published_to=2023-12-31',
        'hashtags=gaming,tech,youtube'
      ].join('&');

      const request = new NextRequest(`https://example.com/api/channels?${params}`);
      const response = await GET(request);

      expect(response.status).toBe(200);
      expect(mockPrisma.channel.findMany).toHaveBeenCalled();
    });

    it('should maintain normal functionality with Pro filters', async () => {
      const request = new NextRequest('https://example.com/api/channels?q=gaming&country=US&sort=view_count&order=desc');
      const response = await GET(request);

      expect(response.status).toBe(200);
      expect(mockPrisma.channel.findMany).toHaveBeenCalled();
    });
  });
});