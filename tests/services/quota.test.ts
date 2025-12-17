/**
 * Tests for YouTube API Quota Tracking and Management
 */

import {
  QuotaTracker,
  getQuotaTracker,
  recordQuotaUsage,
  canMakeYouTubeRequest,
  YOUTUBE_QUOTA_COSTS,
  type QuotaUsage,
  type QuotaConfig,
} from '../../lib/utils/quota';

describe('QuotaTracker', () => {
  let quotaTracker: QuotaTracker;
  const mockConfig: Partial<QuotaConfig> = {
    dailyLimit: 1000,
    warningThreshold: 80,
    criticalThreshold: 95,
    enableLogging: false, // Disable logging for tests
  };

  beforeEach(() => {
    quotaTracker = new QuotaTracker(mockConfig);
    jest.clearAllMocks();
  });

  describe('Constructor and Configuration', () => {
    it('should initialize with default config', () => {
      const defaultTracker = new QuotaTracker();
      expect(defaultTracker.getDailyUsage().totalLimit).toBe(10000);
    });

    it('should initialize with custom config', () => {
      expect(quotaTracker.getDailyUsage().totalLimit).toBe(1000);
    });

    it('should merge partial config with defaults', () => {
      const partialTracker = new QuotaTracker({ dailyLimit: 500 });
      const usage = partialTracker.getDailyUsage();
      expect(usage.totalLimit).toBe(500);
    });
  });

  describe('recordUsage', () => {
    it('should record quota usage correctly', () => {
      quotaTracker.recordUsage('channels.list', '/youtube/v3/channels', true);
      
      const usage = quotaTracker.getDailyUsage();
      expect(usage.totalUsed).toBe(YOUTUBE_QUOTA_COSTS['channels.list']);
      expect(usage.operations['channels.list']).toBe(1);
    });

    it('should record multiple operations', () => {
      quotaTracker.recordUsage('channels.list', '/youtube/v3/channels', true);
      quotaTracker.recordUsage('videos.list', '/youtube/v3/videos', true);
      quotaTracker.recordUsage('search.list', '/youtube/v3/search', true);

      const usage = quotaTracker.getDailyUsage();
      expect(usage.totalUsed).toBe(
        YOUTUBE_QUOTA_COSTS['channels.list'] + 
        YOUTUBE_QUOTA_COSTS['videos.list'] + 
        YOUTUBE_QUOTA_COSTS['search.list']
      );
      expect(usage.operations['channels.list']).toBe(1);
      expect(usage.operations['videos.list']).toBe(1);
      expect(usage.operations['search.list']).toBe(100);
    });

    it('should handle failed operations', () => {
      quotaTracker.recordUsage('channels.list', '/youtube/v3/channels', false);
      
      const usage = quotaTracker.getDailyUsage();
      expect(usage.totalUsed).toBe(YOUTUBE_QUOTA_COSTS['channels.list']);
    });

    it('should accumulate operations of the same type', () => {
      quotaTracker.recordUsage('channels.list', '/youtube/v3/channels', true);
      quotaTracker.recordUsage('channels.list', '/youtube/v3/channels', true);
      quotaTracker.recordUsage('channels.list', '/youtube/v3/channels', true);

      const usage = quotaTracker.getDailyUsage();
      expect(usage.totalUsed).toBe(YOUTUBE_QUOTA_COSTS['channels.list'] * 3);
      expect(usage.operations['channels.list']).toBe(3);
    });
  });

  describe('getDailyUsage', () => {
    it('should return correct daily usage stats', () => {
      const beforeUsage = quotaTracker.getDailyUsage();
      expect(beforeUsage.totalUsed).toBe(0);
      expect(beforeUsage.totalLimit).toBe(1000);
      expect(beforeUsage.operations).toEqual({});

      quotaTracker.recordUsage('videos.list', '/youtube/v3/videos', true);
      
      const afterUsage = quotaTracker.getDailyUsage();
      expect(afterUsage.totalUsed).toBe(1);
      expect(afterUsage.operations['videos.list']).toBe(1);
      expect(afterUsage.date).toBe(new Date().toISOString().split('T')[0]);
    });

    it('should calculate correct operation costs', () => {
      quotaTracker.recordUsage('search.list', '/youtube/v3/search', true);
      quotaTracker.recordUsage('channels.list', '/youtube/v3/channels', true);
      
      const usage = quotaTracker.getDailyUsage();
      expect(usage.operations['search.list']).toBe(100);
      expect(usage.operations['channels.list']).toBe(1);
      expect(usage.totalUsed).toBe(101);
    });
  });

  describe('canMakeRequest', () => {
    it('should allow requests when quota is available', () => {
      expect(quotaTracker.canMakeRequest('channels.list')).toBe(true);
      expect(quotaTracker.canMakeRequest('videos.list')).toBe(true);
      expect(quotaTracker.canMakeRequest('search.list')).toBe(true);
    });

    it('should consider buffer when checking availability', () => {
      // Use up 900 out of 1000 quota
      for (let i = 0; i < 9; i++) {
        quotaTracker.recordUsage('search.list', '/youtube/v3/search', true);
      }
      
      // Without buffer, should be able to make one more search request (900 + 100 = 1000 <= 1000)
      expect(quotaTracker.canMakeRequest('search.list', 0)).toBe(true);
      
      // With default buffer (100), should not be able to make request (900 + 100 + 100 = 1100 > 1000)
      expect(quotaTracker.canMakeRequest('search.list')).toBe(false);
      
      // Should still be able to make smaller requests with small buffer
      expect(quotaTracker.canMakeRequest('channels.list', 50)).toBe(true);
    });

    it('should deny requests when quota would be exceeded', () => {
      // Use up most quota
      for (let i = 0; i < 10; i++) {
        quotaTracker.recordUsage('search.list', '/youtube/v3/search', true);
      }
      // 1000 used, 0 remaining
      
      expect(quotaTracker.canMakeRequest('search.list', 0)).toBe(false); // Would need 100, would exceed
      expect(quotaTracker.canMakeRequest('channels.list', 0)).toBe(false); // Would need 1, would exceed
    });
  });

  describe('getUsagePercentage', () => {
    it('should calculate correct usage percentage', () => {
      expect(quotaTracker.getUsagePercentage()).toBe(0);

      quotaTracker.recordUsage('search.list', '/youtube/v3/search', true); // 100 quota
      expect(quotaTracker.getUsagePercentage()).toBe(10); // 100/1000 * 100

      quotaTracker.recordUsage('search.list', '/youtube/v3/search', true); // 200 total
      expect(quotaTracker.getUsagePercentage()).toBe(20); // 200/1000 * 100
    });
  });

  describe('getQuotaStatus', () => {
    it('should return normal status for low usage', () => {
      quotaTracker.recordUsage('channels.list', '/youtube/v3/channels', true);
      expect(quotaTracker.getQuotaStatus()).toBe('normal');
    });

    it('should return warning status for high usage', () => {
      // Use 80% of quota (warning threshold)
      for (let i = 0; i < 8; i++) {
        quotaTracker.recordUsage('search.list', '/youtube/v3/search', true);
      }
      expect(quotaTracker.getQuotaStatus()).toBe('warning');
    });

    it('should return critical status for very high usage', () => {
      // Use 95% of quota (critical threshold)
      for (let i = 0; i < 9.5; i++) {
        quotaTracker.recordUsage('search.list', '/youtube/v3/search', true);
      }
      // Add a few more to push over 95%
      for (let i = 0; i < 5; i++) {
        quotaTracker.recordUsage('channels.list', '/youtube/v3/channels', true);
      }
      expect(quotaTracker.getQuotaStatus()).toBe('critical');
    });
  });

  describe('getQuotaReport', () => {
    it('should provide comprehensive quota report', () => {
      // Use some quota with one dominant operation to avoid triggering high usage for all
      quotaTracker.recordUsage('channels.list', '/youtube/v3/channels', true); // 1 quota
      quotaTracker.recordUsage('videos.list', '/youtube/v3/videos', true);     // 1 quota  
      quotaTracker.recordUsage('videos.list', '/youtube/v3/videos', true);     // 1 quota
      quotaTracker.recordUsage('videos.list', '/youtube/v3/videos', true);     // 1 quota
      quotaTracker.recordUsage('videos.list', '/youtube/v3/videos', true);     // 1 quota
      // Total: 5, videos.list: 4 (80%), channels.list: 1 (20%)
      
      const report = quotaTracker.getQuotaReport();
      
      expect(report.status).toBe('normal');
      expect(report.percentage).toBeCloseTo(0.5, 1); // 5 / 1000 * 100
      expect(report.remaining).toBe(995);
      expect(report.stats.totalUsed).toBe(5);
      expect(report.recommendations.length).toBeGreaterThanOrEqual(1); // Should identify videos.list as high usage
      expect(report.recommendations.some(rec => rec.includes('videos.list'))).toBe(true);
    });

    it('should provide warning recommendations', () => {
      // Use 80% of quota to trigger warning
      for (let i = 0; i < 8; i++) {
        quotaTracker.recordUsage('search.list', '/youtube/v3/search', true);
      }
      
      const report = quotaTracker.getQuotaReport();
      
      expect(report.status).toBe('warning');
      expect(report.recommendations.length).toBeGreaterThan(0);
      expect(report.recommendations.some(rec => rec.includes('batching'))).toBe(true);
    });

    it('should provide critical recommendations', () => {
      // Use 95% of quota to trigger critical status
      for (let i = 0; i < 9.5; i++) {
        quotaTracker.recordUsage('search.list', '/youtube/v3/search', true);
      }
      
      const report = quotaTracker.getQuotaReport();
      
      expect(report.status).toBe('critical');
      expect(report.recommendations.length).toBeGreaterThan(0);
      expect(report.recommendations.some(rec => rec.includes('URGENT'))).toBe(true);
    });

    it('should identify high usage operations', () => {
      // Make search operations the dominant usage (>30% of total)
      for (let i = 0; i < 5; i++) {
        quotaTracker.recordUsage('search.list', '/youtube/v3/search', true);
      }
      quotaTracker.recordUsage('channels.list', '/youtube/v3/channels', true);
      
      const report = quotaTracker.getQuotaReport();
      
      expect(report.recommendations.some(rec => 
        rec.includes('High usage operations') && rec.includes('search.list')
      )).toBe(true);
    });
  });

  describe('YOUTUBE_QUOTA_COSTS', () => {
    it('should have correct quota costs for all operations', () => {
      expect(YOUTUBE_QUOTA_COSTS['search.list']).toBe(100);
      expect(YOUTUBE_QUOTA_COSTS['channels.list']).toBe(1);
      expect(YOUTUBE_QUOTA_COSTS['videos.list']).toBe(1);
      expect(YOUTUBE_QUOTA_COSTS['playlistItems.list']).toBe(1);
      expect(YOUTUBE_QUOTA_COSTS['playlists.list']).toBe(1);
    });
  });
});

describe('Global quota tracker functions', () => {
  beforeEach(() => {
    // Reset the global tracker before each test
    jest.resetModules();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getQuotaTracker', () => {
    it('should return the same instance on multiple calls', () => {
      const tracker1 = getQuotaTracker();
      const tracker2 = getQuotaTracker();
      expect(tracker1).toBe(tracker2);
    });

    it('should create tracker with custom config on first call', () => {
      // Reset global instance first by requiring the module fresh
      jest.resetModules();
      const quotaModule = require('../../lib/utils/quota');
      const tracker = quotaModule.getQuotaTracker({ dailyLimit: 5000 });
      expect(tracker.getDailyUsage().totalLimit).toBe(5000);
    });
  });

  describe('recordQuotaUsage', () => {
    it('should record usage on global tracker', () => {
      recordQuotaUsage('channels.list', '/youtube/v3/channels', true);
      
      const tracker = getQuotaTracker();
      const usage = tracker.getDailyUsage();
      expect(usage.totalUsed).toBe(1);
    });
  });

  describe('canMakeYouTubeRequest', () => {
    it('should check availability on global tracker', () => {
      expect(canMakeYouTubeRequest('search.list')).toBe(true);
      
      // Use up all quota
      const tracker = getQuotaTracker();
      for (let i = 0; i < 100; i++) {
        tracker.recordUsage('search.list', '/youtube/v3/search', true);
      }
      
      expect(canMakeYouTubeRequest('search.list')).toBe(false);
    });
  });
});

describe('Quota Tracker Edge Cases', () => {
  let quotaTracker: QuotaTracker;

  beforeEach(() => {
    quotaTracker = new QuotaTracker({
      dailyLimit: 100,
      enableLogging: false,
    });
  });

  it('should handle zero quota limit', () => {
    const zeroQuotaTracker = new QuotaTracker({ dailyLimit: 0, enableLogging: false });
    expect(zeroQuotaTracker.canMakeRequest('channels.list')).toBe(false);
  });

  it('should handle exact quota limit usage', () => {
    // Use exactly the quota limit
    for (let i = 0; i < 100; i++) {
      quotaTracker.recordUsage('channels.list', '/youtube/v3/channels', true);
    }
    
    const usage = quotaTracker.getDailyUsage();
    expect(usage.totalUsed).toBe(100);
    expect(quotaTracker.canMakeRequest('channels.list', 0)).toBe(false);
  });

  it('should handle operations with different costs', () => {
    quotaTracker.recordUsage('search.list', '/youtube/v3/search', true); // 100 cost, exceeds limit of 100
    
    const usage = quotaTracker.getDailyUsage();
    expect(usage.totalUsed).toBe(100);
    expect(quotaTracker.canMakeRequest('channels.list', 0)).toBe(false);
  });
});