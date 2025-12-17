/**
 * Comprehensive tests for YouTube Data API v3 Integration Service
 */

import {
  YouTubeService,
  YouTubeServiceError,
  getYouTubeService,
  resetYouTubeService,
} from '../../lib/services/youtubeService';
import * as quotaModule from '../../lib/utils/quota';
import {
  createMockFetch,
  mockChannelsByHandleResponse,
  mockChannelStatsBulkResponse,
  mockPlaylistItemsResponse,
  mockVideosBulkResponse,
  mockApiErrorResponse,
  mockNotFoundErrorResponse,
  mockAuthErrorResponse,
  mockNetworkErrorResponse,
  mockEmptyChannelResponse,
  mockEmptyPlaylistResponse,
  mockEmptyVideosResponse,
  createMockYouTubeApiKey,
  createMockChannelIds,
  createMockVideoIds,
} from '../mocks/youtube';

// Mock the quota module
jest.mock('../../lib/utils/quota', () => ({
  ...jest.requireActual('../../lib/utils/quota'),
  canMakeYouTubeRequest: jest.fn(),
  recordQuotaUsage: jest.fn(),
}));

// Mock global fetch
const mockFetch = jest.fn();
global.fetch = mockFetch;

describe('YouTubeService', () => {
  let youtubeService: YouTubeService;
  const mockApiKey = createMockYouTubeApiKey();

  const mockCanMakeYouTubeRequest = quotaModule.canMakeYouTubeRequest as jest.MockedFunction<
    typeof quotaModule.canMakeYouTubeRequest
  >;
  const mockRecordQuotaUsage = quotaModule.recordQuotaUsage as jest.MockedFunction<
    typeof quotaModule.recordQuotaUsage
  >;

  beforeEach(() => {
    youtubeService = new YouTubeService(mockApiKey);
    mockFetch.mockClear();
    mockCanMakeYouTubeRequest.mockClear();
    mockRecordQuotaUsage.mockClear();
    mockCanMakeYouTubeRequest.mockReturnValue(true); // Default to allowing requests
  });

  describe('Constructor', () => {
    it('should initialize with API key and default config', () => {
      const service = new YouTubeService('test-api-key');
      expect(service).toBeInstanceOf(YouTubeService);
    });

    it('should initialize with custom retry config', () => {
      const customConfig = {
        maxRetries: 5,
        baseDelayMs: 2000,
        maxDelayMs: 60000,
        exponentialBase: 3,
      };
      const service = new YouTubeService('test-api-key', customConfig);
      expect(service).toBeInstanceOf(YouTubeService);
    });
  });

  describe('fetchChannelsByHandle', () => {
    it('should fetch channel by handle successfully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockChannelsByHandleResponse),
      });

      const result = await youtubeService.fetchChannelsByHandle('@GoogleforDevelopers');

      expect(mockCanMakeYouTubeRequest).toHaveBeenCalledWith('channels.list');
      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('forHandle=GoogleforDevelopers')
      );
      expect(mockRecordQuotaUsage).toHaveBeenCalledWith(
        'channels.list',
        expect.any(String),
        true
      );
      expect(result).toEqual(mockChannelsByHandleResponse);
    });

    it('should handle @ prefix in handle', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockChannelsByHandleResponse),
      });

      await youtubeService.fetchChannelsByHandle('@testchannel');

      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('forHandle=testchannel')
      );
    });

    it('should handle handle without @ prefix', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockChannelsByHandleResponse),
      });

      await youtubeService.fetchChannelsByHandle('testchannel');

      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('forHandle=testchannel')
      );
    });

    it('should throw error when quota is exceeded', async () => {
      mockCanMakeYouTubeRequest.mockReturnValue(false);

      await expect(youtubeService.fetchChannelsByHandle('@test')).rejects.toThrow(
        'Quota exceeded for channels.list operation'
      );
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('should handle API errors correctly', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 404,
        json: () => Promise.resolve(mockNotFoundErrorResponse),
      });

      await expect(youtubeService.fetchChannelsByHandle('@nonexistent')).rejects.toThrow(
        YouTubeServiceError
      );
      expect(mockRecordQuotaUsage).toHaveBeenCalledWith(
        'channels.list',
        expect.any(String),
        false
      );
    });

    it('should include correct query parameters', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockChannelsByHandleResponse),
      });

      await youtubeService.fetchChannelsByHandle('@test');

      const calledUrl = mockFetch.mock.calls[0][0] as string;
      expect(calledUrl).toContain('key=' + mockApiKey);
      expect(calledUrl).toContain('part=snippet,statistics,contentDetails');
      expect(calledUrl).toContain('forHandle=test');
    });
  });

  describe('fetchChannelStatsBulk', () => {
    const mockChannelIds = createMockChannelIds(3);

    it('should fetch channel statistics successfully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockChannelStatsBulkResponse),
      });

      const result = await youtubeService.fetchChannelStatsBulk(mockChannelIds);

      expect(mockCanMakeYouTubeRequest).toHaveBeenCalledWith('channels.list');
      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining(`id=${mockChannelIds.join(',')}`)
      );
      expect(result).toEqual(mockChannelStatsBulkResponse);
    });

    it('should throw error for empty channel IDs array', async () => {
      await expect(youtubeService.fetchChannelStatsBulk([])).rejects.toThrow(
        'Channel IDs array cannot be empty'
      );
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('should throw error for more than 50 channel IDs', async () => {
      const tooManyIds = createMockChannelIds(51);

      await expect(youtubeService.fetchChannelStatsBulk(tooManyIds)).rejects.toThrow(
        'Maximum 50 channel IDs allowed per request'
      );
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('should handle exactly 50 channel IDs', async () => {
      const fiftyIds = createMockChannelIds(50);
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockChannelStatsBulkResponse),
      });

      await youtubeService.fetchChannelStatsBulk(fiftyIds);

      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining(`id=${fiftyIds.join(',')}`)
      );
    });

    it('should throw error when quota is exceeded', async () => {
      mockCanMakeYouTubeRequest.mockReturnValue(false);

      await expect(youtubeService.fetchChannelStatsBulk(mockChannelIds)).rejects.toThrow(
        'Quota exceeded for channels.list operation'
      );
    });
  });

  describe('fetchPlaylistItems', () => {
    const mockPlaylistId = 'UU_x5XG1OV2P6uZZ5FSM9Ttw';

    it('should fetch playlist items successfully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockPlaylistItemsResponse),
      });

      const result = await youtubeService.fetchPlaylistItems(mockPlaylistId);

      expect(mockCanMakeYouTubeRequest).toHaveBeenCalledWith('playlistItems.list');
      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining(`playlistId=${mockPlaylistId}`)
      );
      expect(result).toEqual(mockPlaylistItemsResponse);
    });

    it('should handle custom maxResults parameter', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockPlaylistItemsResponse),
      });

      await youtubeService.fetchPlaylistItems(mockPlaylistId, 25);

      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('maxResults=25')
      );
    });

    it('should handle pageToken parameter', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockPlaylistItemsResponse),
      });

      const pageToken = 'CAUQAA';
      await youtubeService.fetchPlaylistItems(mockPlaylistId, 50, pageToken);

      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining(`pageToken=${pageToken}`)
      );
    });

    it('should throw error for maxResults > 50', async () => {
      await expect(
        youtubeService.fetchPlaylistItems(mockPlaylistId, 51)
      ).rejects.toThrow('Maximum 50 results allowed per request');
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('should use default maxResults of 50', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockPlaylistItemsResponse),
      });

      await youtubeService.fetchPlaylistItems(mockPlaylistId);

      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('maxResults=50')
      );
    });

    it('should throw error when quota is exceeded', async () => {
      mockCanMakeYouTubeRequest.mockReturnValue(false);

      await expect(youtubeService.fetchPlaylistItems(mockPlaylistId)).rejects.toThrow(
        'Quota exceeded for playlistItems.list operation'
      );
    });
  });

  describe('fetchVideosBulk', () => {
    const mockVideoIds = createMockVideoIds(3);

    it('should fetch video details successfully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockVideosBulkResponse),
      });

      const result = await youtubeService.fetchVideosBulk(mockVideoIds);

      expect(mockCanMakeYouTubeRequest).toHaveBeenCalledWith('videos.list');
      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining(`id=${mockVideoIds.join(',')}`)
      );
      expect(result).toEqual(mockVideosBulkResponse);
    });

    it('should throw error for empty video IDs array', async () => {
      await expect(youtubeService.fetchVideosBulk([])).rejects.toThrow(
        'Video IDs array cannot be empty'
      );
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('should throw error for more than 50 video IDs', async () => {
      const tooManyIds = createMockVideoIds(51);

      await expect(youtubeService.fetchVideosBulk(tooManyIds)).rejects.toThrow(
        'Maximum 50 video IDs allowed per request'
      );
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('should handle exactly 50 video IDs', async () => {
      const fiftyIds = createMockVideoIds(50);
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockVideosBulkResponse),
      });

      await youtubeService.fetchVideosBulk(fiftyIds);

      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining(`id=${fiftyIds.join(',')}`)
      );
    });

    it('should throw error when quota is exceeded', async () => {
      mockCanMakeYouTubeRequest.mockReturnValue(false);

      await expect(youtubeService.fetchVideosBulk(mockVideoIds)).rejects.toThrow(
        'Quota exceeded for videos.list operation'
      );
    });
  });

  describe('Error Handling', () => {
    it('should handle 401 authentication errors', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 401,
        json: () => Promise.resolve(mockAuthErrorResponse),
      });

      await expect(youtubeService.fetchChannelsByHandle('@test')).rejects.toThrow(
        expect.objectContaining({
          code: 401,
          message: 'Invalid Credentials',
        })
      );
    });

    it('should handle 403 quota exceeded errors', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 403,
        json: () => Promise.resolve(mockApiErrorResponse),
      });

      await expect(youtubeService.fetchChannelsByHandle('@test')).rejects.toThrow(
        expect.objectContaining({
          code: 403,
          reason: 'quotaExceeded',
        })
      );
    });

    it('should handle 404 not found errors', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 404,
        json: () => Promise.resolve(mockNotFoundErrorResponse),
      });

      await expect(youtubeService.fetchChannelsByHandle('@nonexistent')).rejects.toThrow(
        expect.objectContaining({
          code: 404,
          message: 'The resource was not found.',
        })
      );
    });

    it('should handle 500 server errors', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: () => Promise.resolve(mockNetworkErrorResponse),
      });

      await expect(youtubeService.fetchChannelsByHandle('@test')).rejects.toThrow(
        expect.objectContaining({
          code: 500,
        })
      );
    });

    it('should handle network errors', async () => {
      const networkError = new TypeError('fetch failed');
      mockFetch.mockRejectedValueOnce(networkError);

      await expect(youtubeService.fetchChannelsByHandle('@test')).rejects.toThrow(
        networkError
      );
    });
  });

  describe('Retry Logic and Exponential Backoff', () => {
    beforeEach(() => {
      // Use fake timers to control delays
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('should retry on 429 rate limit errors', async () => {
      const service = new YouTubeService(mockApiKey, { maxRetries: 2, baseDelayMs: 100 });
      
      // First attempt fails with rate limit
      mockFetch
        .mockResolvedValueOnce({
          ok: false,
          status: 429,
          json: () => Promise.resolve({ error: { code: 429, message: 'Rate limit exceeded' } }),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockChannelsByHandleResponse),
        });

      const promise = service.fetchChannelsByHandle('@test');
      
      // Fast-forward through the delay
      jest.advanceTimersByTime(200);
      
      const result = await promise;
      
      expect(mockFetch).toHaveBeenCalledTimes(2);
      expect(result).toEqual(mockChannelsByHandleResponse);
    });

    it('should retry on 500 server errors', async () => {
      const service = new YouTubeService(mockApiKey, { maxRetries: 2, baseDelayMs: 100 });
      
      mockFetch
        .mockResolvedValueOnce({
          ok: false,
          status: 500,
          json: () => Promise.resolve(mockNetworkErrorResponse),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockChannelsByHandleResponse),
        });

      const promise = service.fetchChannelsByHandle('@test');
      jest.advanceTimersByTime(200);
      
      const result = await promise;
      expect(mockFetch).toHaveBeenCalledTimes(2);
      expect(result).toEqual(mockChannelsByHandleResponse);
    });

    it('should retry on network errors', async () => {
      const service = new YouTubeService(mockApiKey, { maxRetries: 2, baseDelayMs: 100 });
      
      mockFetch
        .mockRejectedValueOnce(new TypeError('fetch failed'))
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockChannelsByHandleResponse),
        });

      const promise = service.fetchChannelsByHandle('@test');
      jest.advanceTimersByTime(200);
      
      const result = await promise;
      expect(mockFetch).toHaveBeenCalledTimes(2);
      expect(result).toEqual(mockChannelsByHandleResponse);
    });

    it('should not retry on 404 errors', async () => {
      const service = new YouTubeService(mockApiKey, { maxRetries: 2 });
      
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 404,
        json: () => Promise.resolve(mockNotFoundErrorResponse),
      });

      await expect(service.fetchChannelsByHandle('@test')).rejects.toThrow();
      expect(mockFetch).toHaveBeenCalledTimes(1); // No retry
    });

    it('should calculate exponential backoff correctly', async () => {
      const service = new YouTubeService(mockApiKey, { 
        maxRetries: 3, 
        baseDelayMs: 1000,
        exponentialBase: 2,
      });
      
      // Mock multiple failures followed by success
      mockFetch
        .mockResolvedValueOnce({
          ok: false,
          status: 500,
          json: () => Promise.resolve(mockNetworkErrorResponse),
        })
        .mockResolvedValueOnce({
          ok: false,
          status: 500,
          json: () => Promise.resolve(mockNetworkErrorResponse),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockChannelsByHandleResponse),
        });

      const promise = service.fetchChannelsByHandle('@test');
      
      // First retry after 1000ms (1000 * 2^0)
      jest.advanceTimersByTime(1000);
      await Promise.resolve(); // Allow the promise to progress
      
      // Second retry after 2000ms (1000 * 2^1)  
      jest.advanceTimersByTime(2000);
      
      const result = await promise;
      expect(result).toEqual(mockChannelsByHandleResponse);
      expect(mockFetch).toHaveBeenCalledTimes(3);
    });

    it('should respect maxDelayMs limit', async () => {
      const service = new YouTubeService(mockApiKey, { 
        maxRetries: 3, 
        baseDelayMs: 1000,
        maxDelayMs: 3000,
        exponentialBase: 10, // Would cause very long delays without limit
      });
      
      mockFetch
        .mockResolvedValueOnce({
          ok: false,
          status: 500,
          json: () => Promise.resolve(mockNetworkErrorResponse),
        })
        .mockResolvedValueOnce({
          ok: false,
          status: 500,
          json: () => Promise.resolve(mockNetworkErrorResponse),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockChannelsByHandleResponse),
        });

      const promise = service.fetchChannelsByHandle('@test');
      
      // Should be capped at maxDelayMs (3000)
      jest.advanceTimersByTime(3000);
      await Promise.resolve();
      jest.advanceTimersByTime(3000);
      
      await promise;
      expect(mockFetch).toHaveBeenCalledTimes(3);
    });

    it('should give up after max retries', async () => {
      const service = new YouTubeService(mockApiKey, { 
        maxRetries: 2, 
        baseDelayMs: 100,
      });
      
      // All attempts fail
      mockFetch.mockResolvedValue({
        ok: false,
        status: 500,
        json: () => Promise.resolve(mockNetworkErrorResponse),
      });

      const promise = service.fetchChannelsByHandle('@test');
      
      // Fast forward through all retries
      jest.advanceTimersByTime(1000);
      
      await expect(promise).rejects.toThrow();
      expect(mockFetch).toHaveBeenCalledTimes(3); // Initial + 2 retries
    });
  });

  describe('Quota Integration', () => {
    it('should record successful quota usage', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockChannelsByHandleResponse),
      });

      await youtubeService.fetchChannelsByHandle('@test');

      expect(mockRecordQuotaUsage).toHaveBeenCalledWith(
        'channels.list',
        expect.stringContaining('/channels'),
        true
      );
    });

    it('should record failed quota usage', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 404,
        json: () => Promise.resolve(mockNotFoundErrorResponse),
      });

      await expect(youtubeService.fetchChannelsByHandle('@test')).rejects.toThrow();

      expect(mockRecordQuotaUsage).toHaveBeenCalledWith(
        'channels.list',
        expect.stringContaining('/channels'),
        false
      );
    });
  });
});

describe('Global YouTube Service Functions', () => {
  const mockApiKey = createMockYouTubeApiKey();

  afterEach(() => {
    resetYouTubeService();
  });

  describe('getYouTubeService', () => {
    it('should create and return service instance', () => {
      const service = getYouTubeService(mockApiKey);
      expect(service).toBeInstanceOf(YouTubeService);
    });

    it('should return same instance on multiple calls', () => {
      const service1 = getYouTubeService(mockApiKey);
      const service2 = getYouTubeService();
      expect(service1).toBe(service2);
    });

    it('should throw error if no API key provided and no instance exists', () => {
      expect(() => getYouTubeService()).toThrow('API key is required to initialize YouTube service');
    });
  });

  describe('resetYouTubeService', () => {
    it('should reset the default service instance', () => {
      const service1 = getYouTubeService(mockApiKey);
      resetYouTubeService();
      const service2 = getYouTubeService(mockApiKey);
      expect(service1).not.toBe(service2);
    });
  });
});