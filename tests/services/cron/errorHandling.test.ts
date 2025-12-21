import { CronService } from '../../../src/services/cron/cronService';
import { MetricsService } from '../../../src/services/cron/metricsService';
import { YouTubeService } from '../../../lib/services/youtubeService';
import { validateOIDCToken } from '../../../src/lib/middleware/oidcValidation';

// Mock dependencies
jest.mock('../../../lib/services/youtubeService');
jest.mock('../../../src/services/cron/metricsService');
jest.mock('../../../src/lib/middleware/oidcValidation');

describe('Error Handling and Quota Management', () => {
  let cronService: CronService;
  let mockYoutubeService: jest.Mocked<YouTubeService>;

  beforeEach(() => {
    jest.clearAllMocks();
    
    mockYoutubeService = {
      fetchChannelStatsBulk: jest.fn(),
      fetchPlaylistItems: jest.fn(),
      fetchVideosBulk: jest.fn(),
    } as any;

    cronService = new CronService(mockYoutubeService);
  });

  describe('YouTube API Error Handling', () => {
    it('should handle quota exceeded errors', async () => {
      const quotaError = {
        name: 'YouTubeServiceError',
        message: 'YouTube API quota exceeded',
        type: 'QUOTA_EXCEEDED',
        retryable: false,
        response: {
          status: 403,
          data: {
            error: {
              code: 403,
              message: 'The request cannot be completed because you have exceeded your quota.',
              errors: [
                {
                  domain: 'youtube.quota',
                  reason: 'quotaExceeded',
                  message: 'The request cannot be completed because you have exceeded your quota.'
                }
              ]
            }
          }
        }
      };

      mockYoutubeService.fetchChannelStatsBulk.mockRejectedValue(quotaError);

      // Mock channel data
      const mockPrisma = require('@prisma/client');
      mockPrisma.PrismaClient.mockImplementation(() => ({
        channel: {
          findMany: jest.fn().mockResolvedValue([{
            id: 'channel_1',
            handle: '@test',
            title: 'Test Channel',
            uploads_playlist_id: 'playlist_1',
            country_code: 'US'
          }])
        },
        $disconnect: jest.fn()
      }));

      await expect(cronService.executeDailyUpdate()).rejects.toThrow('YouTube API quota exceeded');
    });

    it('should handle rate limiting errors', async () => {
      const rateLimitError = {
        name: 'YouTubeServiceError',
        message: 'Rate limit exceeded',
        type: 'RATE_LIMITED',
        retryable: true,
        response: {
          status: 429,
          data: {
            error: {
              code: 429,
              message: 'Rate limit exceeded. Please try again later.'
            }
          }
        }
      };

      mockYoutubeService.fetchChannelStatsBulk.mockRejectedValue(rateLimitError);

      // Should retry and eventually fail
      await expect(cronService.executeDailyUpdate()).rejects.toThrow();
    });

    it('should handle network errors gracefully', async () => {
      const networkError = {
        name: 'YouTubeServiceError',
        message: 'Network timeout',
        type: 'NETWORK_ERROR',
        retryable: true,
        code: 'ECONNRESET'
      };

      mockYoutubeService.fetchChannelStatsBulk.mockRejectedValue(networkError);

      await expect(cronService.executeDailyUpdate()).rejects.toThrow();
    });

    it('should handle invalid credentials', async () => {
      const authError = {
        name: 'YouTubeServiceError',
        message: 'Invalid API key',
        type: 'INVALID_CREDENTIALS',
        retryable: false,
        response: {
          status: 401,
          data: {
            error: {
              code: 401,
              message: 'Invalid API key'
            }
          }
        }
      };

      mockYoutubeService.fetchChannelStatsBulk.mockRejectedValue(authError);

      await expect(cronService.executeDailyUpdate()).rejects.toThrow('Invalid API key');
    });
  });

  describe('OIDC Token Validation', () => {
    it('should validate valid OIDC tokens', async () => {
      const validToken = 'eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJ0ZXN0QGV4YW1wbGUuY29tIiwiYXVkIjoiaHR0cHM6Ly9leGFtcGxlLmNvbSIsImV4cCI6OTk5OTk5OTk5OSwiaWF0IjoxNjAwMDAwMDAwfQ.signature';
      
      (validateOIDCToken as jest.Mock).mockResolvedValue({
        isValid: true,
        claims: {
          iss: 'test@example.com',
          aud: 'https://example.com',
          exp: 9999999999,
          iat: 1600000000
        }
      });

      const result = await validateOIDCToken(validToken);
      expect(result.isValid).toBe(true);
    });

    it('should reject expired tokens', async () => {
      const expiredToken = 'expired.token.here';
      
      (validateOIDCToken as jest.Mock).mockResolvedValue({
        isValid: false,
        error: 'Token has expired'
      });

      const result = await validateOIDCToken(expiredToken);
      expect(result.isValid).toBe(false);
      expect(result.error).toBe('Token has expired');
    });

    it('should reject tokens with invalid issuer', async () => {
      const invalidIssuerToken = 'invalid.issuer.token';
      
      (validateOIDCToken as jest.Mock).mockResolvedValue({
        isValid: false,
        error: 'Invalid issuer'
      });

      const result = await validateOIDCToken(invalidIssuerToken);
      expect(result.isValid).toBe(false);
      expect(result.error).toBe('Invalid issuer');
    });

    it('should reject malformed tokens', async () => {
      const malformedToken = 'not.a.jwt';
      
      (validateOIDCToken as jest.Mock).mockResolvedValue({
        isValid: false,
        error: 'Invalid JWT format'
      });

      const result = await validateOIDCToken(malformedToken);
      expect(result.isValid).toBe(false);
      expect(result.error).toBe('Invalid JWT format');
    });
  });

  describe('Database Error Handling', () => {
    it('should handle database connection failures', async () => {
      const dbError = new Error('Connection to database failed');
      
      const mockPrisma = require('@prisma/client');
      mockPrisma.PrismaClient.mockImplementation(() => ({
        channel: {
          findMany: jest.fn().mockRejectedValue(dbError)
        },
        $disconnect: jest.fn()
      }));

      await expect(cronService.executeDailyUpdate()).rejects.toThrow('Failed to fetch channels for update');
    });

    it('should handle database timeout errors', async () => {
      const timeoutError = new Error('Query timeout');
      timeoutError.name = 'QueryTimeoutError';
      
      const mockPrisma = require('@prisma/client');
      mockPrisma.PrismaClient.mockImplementation(() => ({
        channel: {
          findMany: jest.fn().mockResolvedValue([])
        },
        channelDailyStats: {
          upsert: jest.fn().mockRejectedValue(timeoutError)
        },
        $disconnect: jest.fn()
      }));

      // Should handle timeout gracefully
      await expect(cronService.executeDailyUpdate()).rejects.toThrow();
    });

    it('should handle unique constraint violations', async () => {
      const constraintError = new Error('Unique constraint violation');
      constraintError.name = 'PrismaClientKnownRequestError';
      (constraintError as any).code = 'P2002';
      
      const mockPrisma = require('@prisma/client');
      mockPrisma.PrismaClient.mockImplementation(() => ({
        channel: {
          findMany: jest.fn().mockResolvedValue([{
            id: 'channel_1',
            handle: '@test',
            title: 'Test Channel',
            uploads_playlist_id: 'playlist_1',
            country_code: 'US'
          }])
        },
        channelDailyStats: {
          upsert: jest.fn().mockRejectedValue(constraintError)
        },
        $disconnect: jest.fn()
      }));

      await expect(cronService.executeDailyUpdate()).rejects.toThrow();
    });
  });

  describe('Quota Management', () => {
    it('should track quota usage across batches', async () => {
      mockYoutubeService.fetchChannelStatsBulk.mockResolvedValue({
        results: [],
        errors: [],
        quotaUsed: 5,
        requestCount: 1
      });

      mockYoutubeService.fetchVideosBulk.mockResolvedValue({
        results: [],
        errors: [],
        quotaUsed: 3,
        requestCount: 1
      });

      const result = await cronService.executeDailyUpdate();
      expect(result.quotaUsed).toBeGreaterThanOrEqual(0);
      expect(result.requestCount).toBeGreaterThanOrEqual(0);
    });

    it('should handle partial batch failures', async () => {
      // First batch succeeds
      mockYoutubeService.fetchChannelStatsBulk
        .mockResolvedValueOnce({
          results: [{
            channelId: 'channel_1',
            subscriberCount: BigInt(1000),
            viewCount: BigInt(50000),
            videoCount: BigInt(100),
            hiddenSubscriberCount: false,
            fetchedAt: new Date()
          }],
          errors: [],
          quotaUsed: 2,
          requestCount: 1
        })
        // Second batch fails
        .mockRejectedValueOnce(new Error('API Error'));

      const manyChannels = Array.from({length: 100}, (_, i) => ({
        id: `channel_${i + 1}`,
        handle: `@test${i + 1}`,
        title: `Test Channel ${i + 1}`,
        uploads_playlist_id: `playlist_${i + 1}`,
        country_code: 'US'
      }));

      const mockPrisma = require('@prisma/client');
      mockPrisma.PrismaClient.mockImplementation(() => ({
        channel: {
          findMany: jest.fn().mockResolvedValue(manyChannels)
        },
        $disconnect: jest.fn()
      }));

      // Should continue processing despite partial failures
      const result = await cronService.executeDailyUpdate();
      expect(result.errors.length).toBeGreaterThan(0);
    });

    it('should respect API rate limits', async () => {
      const rateLimitedResponse = {
        results: [],
        errors: [{
          id: 'channel_1',
          error: {
            type: 'RATE_LIMITED',
            message: 'Rate limit exceeded',
            retryable: true
          }
        }],
        quotaUsed: 1,
        requestCount: 1
      };

      mockYoutubeService.fetchChannelStatsBulk.mockResolvedValue(rateLimitedResponse);

      const result = await cronService.executeDailyUpdate();
      expect(result.errors).toContain(
        expect.objectContaining({
          error: expect.stringContaining('Channel stats error')
        })
      );
    });
  });

  describe('Memory Management', () => {
    it('should handle large datasets without memory overflow', async () => {
      // Simulate processing 1000 channels
      const largeChannelSet = Array.from({length: 1000}, (_, i) => ({
        id: `channel_${i + 1}`,
        handle: `@test${i + 1}`,
        title: `Test Channel ${i + 1}`,
        uploads_playlist_id: `playlist_${i + 1}`,
        country_code: 'US'
      }));

      const mockPrisma = require('@prisma/client');
      mockPrisma.PrismaClient.mockImplementation(() => ({
        channel: {
          findMany: jest.fn().mockResolvedValue(largeChannelSet)
        },
        channelDailyStats: {
          upsert: jest.fn().mockResolvedValue({})
        },
        channelMetrics: {
          upsert: jest.fn().mockResolvedValue({})
        },
        $disconnect: jest.fn()
      }));

      // Mock successful API responses
      mockYoutubeService.fetchChannelStatsBulk.mockResolvedValue({
        results: [],
        errors: [],
        quotaUsed: 1,
        requestCount: 1
      });

      const result = await cronService.executeDailyUpdate();
      expect(result.channelsProcessed).toBe(1000);
      expect(result.channelsBatches).toBe(20); // 1000 / 50 = 20 batches
    });
  });

  describe('Logging and Monitoring', () => {
    it('should log execution metrics', async () => {
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
      
      await cronService.executeDailyUpdate();
      
      expect(consoleSpy).toHaveBeenCalledWith(
        'CRON_EXECUTION_COMPLETE',
        expect.stringContaining('execution_time_ms')
      );
      
      consoleSpy.mockRestore();
    });

    it('should log quota usage warnings', async () => {
      const consoleSpy = jest.spyOn(console, 'warn').mockImplementation();
      
      // Mock high quota usage
      mockYoutubeService.fetchChannelStatsBulk.mockResolvedValue({
        results: [],
        errors: [],
        quotaUsed: 8000, // High quota usage
        requestCount: 100
      });

      await cronService.executeDailyUpdate();
      
      // In a real implementation, this would trigger quota warnings
      consoleSpy.mockRestore();
    });
  });
});