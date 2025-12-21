import { NextRequest } from 'next/server';
import { GET, POST } from '@/app/api/favorites/route';
import { DELETE } from '@/app/api/favorites/[id]/route';
import { PrismaClient } from '@prisma/client';
import { getServerSession } from 'next-auth';

// Mock dependencies
jest.mock('next-auth');
jest.mock('@prisma/client');

const mockGetServerSession = getServerSession as jest.MockedFunction<typeof getServerSession>;
const mockPrisma = {
  favorite: {
    findMany: jest.fn(),
    findUnique: jest.fn(),
    create: jest.fn(),
    delete: jest.fn(),
    count: jest.fn(),
  },
  channel: {
    findUnique: jest.fn(),
  },
} as unknown as jest.Mocked<PrismaClient>;

// Mock PrismaClient constructor
(PrismaClient as jest.Mock).mockImplementation(() => mockPrisma);

describe('/api/favorites', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /api/favorites', () => {
    const createMockRequest = (searchParams: Record<string, string> = {}) => {
      const url = new URL('http://localhost:3000/api/favorites');
      Object.entries(searchParams).forEach(([key, value]) => {
        url.searchParams.set(key, value);
      });
      return new NextRequest(url);
    };

    it('should return 401 for unauthenticated users', async () => {
      mockGetServerSession.mockResolvedValue(null);
      
      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(401);
      expect(data).toEqual({ error: 'Unauthorized' });
    });

    it('should return user favorites with pagination', async () => {
      const mockSession = {
        user: { id: 'user-123' }
      };
      mockGetServerSession.mockResolvedValue(mockSession);

      const mockFavorites = [
        {
          id: 1,
          created_at: new Date('2024-01-01'),
          channel: {
            id: 'channel-1',
            title: 'Test Channel',
            handle: '@testchannel',
            thumbnail_url: null,
            country_code: 'US',
            published_at: new Date('2023-01-01'),
            description: 'Test description',
            metrics: {
              subscriber_count: 1000n,
              view_count: 10000n,
              video_count: 100n,
              diff_subscribers_30d: 100n,
              rate_subscribers_30d: 0.1,
              diff_views_30d: 1000n,
              rate_views_30d: 0.1,
              diff_videos_30d: 10,
              rate_videos_30d: 0.1,
              est_revenue_30d: 100n,
              is_shorts_channel: false,
              shorts_ratio_recent: 0.0,
              fetched_at: new Date('2024-01-01'),
            }
          }
        }
      ];

      mockPrisma.favorite.findMany.mockResolvedValue(mockFavorites);
      mockPrisma.favorite.count.mockResolvedValue(1);

      const request = createMockRequest();
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.data).toHaveLength(1);
      expect(data.data[0].id).toBe('channel-1');
      expect(data.data[0].title).toBe('Test Channel');
      expect(data.pagination).toEqual({
        page: 1,
        limit: 20,
        total: 1,
        totalPages: 1
      });
    });

    it('should support search functionality', async () => {
      const mockSession = {
        user: { id: 'user-123' }
      };
      mockGetServerSession.mockResolvedValue(mockSession);

      mockPrisma.favorite.findMany.mockResolvedValue([]);
      mockPrisma.favorite.count.mockResolvedValue(0);

      const request = createMockRequest({ search: 'test' });
      await GET(request);

      expect(mockPrisma.favorite.findMany).toHaveBeenCalledWith({
        where: {
          user_id: 'user-123',
          channel: {
            OR: [
              { title: { contains: 'test', mode: 'insensitive' } },
              { handle: { contains: 'test', mode: 'insensitive' } },
            ],
          },
        },
        include: {
          channel: {
            include: {
              metrics: true,
            },
          },
        },
        orderBy: {
          created_at: 'desc',
        },
        skip: 0,
        take: 20,
      });
    });
  });

  describe('POST /api/favorites', () => {
    const createMockRequest = (body: any) => {
      return new NextRequest('http://localhost:3000/api/favorites', {
        method: 'POST',
        body: JSON.stringify(body),
        headers: {
          'Content-Type': 'application/json',
        },
      });
    };

    it('should return 401 for unauthenticated users', async () => {
      mockGetServerSession.mockResolvedValue(null);
      
      const request = createMockRequest({ channel_id: 'channel-1' });
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(401);
      expect(data).toEqual({ error: 'Unauthorized' });
    });

    it('should return 400 for invalid request data', async () => {
      const mockSession = {
        user: { id: 'user-123' }
      };
      mockGetServerSession.mockResolvedValue(mockSession);

      const request = createMockRequest({ invalid: 'data' });
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('Invalid request data');
    });

    it('should return 404 for non-existent channel', async () => {
      const mockSession = {
        user: { id: 'user-123' }
      };
      mockGetServerSession.mockResolvedValue(mockSession);
      mockPrisma.channel.findUnique.mockResolvedValue(null);

      const request = createMockRequest({ channel_id: 'non-existent' });
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(404);
      expect(data).toEqual({ error: 'Channel not found' });
    });

    it('should return 409 for already favorited channel', async () => {
      const mockSession = {
        user: { id: 'user-123' }
      };
      mockGetServerSession.mockResolvedValue(mockSession);

      const mockChannel = { id: 'channel-1', title: 'Test Channel' };
      const mockExistingFavorite = { id: 1, user_id: 'user-123', channel_id: 'channel-1' };

      mockPrisma.channel.findUnique.mockResolvedValue(mockChannel);
      mockPrisma.favorite.findUnique.mockResolvedValue(mockExistingFavorite);

      const request = createMockRequest({ channel_id: 'channel-1' });
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(409);
      expect(data).toEqual({ error: 'Channel already favorited' });
    });

    it('should successfully add channel to favorites', async () => {
      const mockSession = {
        user: { id: 'user-123' }
      };
      mockGetServerSession.mockResolvedValue(mockSession);

      const mockChannel = { id: 'channel-1', title: 'Test Channel' };
      const mockCreatedFavorite = {
        id: 1,
        channel_id: 'channel-1',
        created_at: new Date('2024-01-01'),
        channel: {
          id: 'channel-1',
          title: 'Test Channel',
          handle: '@testchannel',
          thumbnail_url: null,
          metrics: null
        }
      };

      mockPrisma.channel.findUnique.mockResolvedValue(mockChannel);
      mockPrisma.favorite.findUnique.mockResolvedValue(null);
      mockPrisma.favorite.create.mockResolvedValue(mockCreatedFavorite);

      const request = createMockRequest({ channel_id: 'channel-1' });
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(201);
      expect(data.channel_id).toBe('channel-1');
      expect(data.channel.title).toBe('Test Channel');
    });
  });

  describe('DELETE /api/favorites/[id]', () => {
    const createMockContext = (params: { id: string }) => ({
      params
    });

    it('should return 401 for unauthenticated users', async () => {
      mockGetServerSession.mockResolvedValue(null);
      
      const request = new NextRequest('http://localhost:3000/api/favorites/1', {
        method: 'DELETE'
      });
      const context = createMockContext({ id: '1' });
      
      const response = await DELETE(request, context);
      const data = await response.json();

      expect(response.status).toBe(401);
      expect(data).toEqual({ error: 'Unauthorized' });
    });

    it('should return 400 for invalid favorite ID', async () => {
      const mockSession = {
        user: { id: 'user-123' }
      };
      mockGetServerSession.mockResolvedValue(mockSession);

      const request = new NextRequest('http://localhost:3000/api/favorites/invalid', {
        method: 'DELETE'
      });
      const context = createMockContext({ id: 'invalid' });
      
      const response = await DELETE(request, context);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data).toEqual({ error: 'Invalid favorite ID' });
    });

    it('should return 404 for non-existent favorite', async () => {
      const mockSession = {
        user: { id: 'user-123' }
      };
      mockGetServerSession.mockResolvedValue(mockSession);
      mockPrisma.favorite.findUnique.mockResolvedValue(null);

      const request = new NextRequest('http://localhost:3000/api/favorites/999', {
        method: 'DELETE'
      });
      const context = createMockContext({ id: '999' });
      
      const response = await DELETE(request, context);
      const data = await response.json();

      expect(response.status).toBe(404);
      expect(data).toEqual({ error: 'Favorite not found' });
    });

    it('should return 404 for favorite not owned by user', async () => {
      const mockSession = {
        user: { id: 'user-123' }
      };
      mockGetServerSession.mockResolvedValue(mockSession);

      const mockFavorite = {
        id: 1,
        user_id: 'other-user',
        channel_id: 'channel-1',
        channel: { id: 'channel-1' }
      };
      mockPrisma.favorite.findUnique.mockResolvedValue(mockFavorite);

      const request = new NextRequest('http://localhost:3000/api/favorites/1', {
        method: 'DELETE'
      });
      const context = createMockContext({ id: '1' });
      
      const response = await DELETE(request, context);
      const data = await response.json();

      expect(response.status).toBe(404);
      expect(data).toEqual({ error: 'Favorite not found' });
    });

    it('should successfully delete favorite', async () => {
      const mockSession = {
        user: { id: 'user-123' }
      };
      mockGetServerSession.mockResolvedValue(mockSession);

      const mockFavorite = {
        id: 1,
        user_id: 'user-123',
        channel_id: 'channel-1',
        channel: { id: 'channel-1' }
      };
      mockPrisma.favorite.findUnique.mockResolvedValue(mockFavorite);
      mockPrisma.favorite.delete.mockResolvedValue(mockFavorite);

      const request = new NextRequest('http://localhost:3000/api/favorites/1', {
        method: 'DELETE'
      });
      const context = createMockContext({ id: '1' });
      
      const response = await DELETE(request, context);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.message).toBe('Favorite removed successfully');
      expect(data.channel_id).toBe('channel-1');
    });
  });
});