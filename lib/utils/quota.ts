/**
 * YouTube API Quota Tracking and Management
 * 
 * Tracks API quota usage to prevent quota exhaustion and optimize request patterns.
 * The YouTube Data API v3 has a daily quota limit that needs careful monitoring.
 */

export interface QuotaUsage {
  readonly operation: string;
  readonly cost: number;
  readonly timestamp: Date;
  readonly endpoint: string;
  readonly success: boolean;
}

export interface DailyQuotaStats {
  readonly date: string;
  readonly totalUsed: number;
  readonly totalLimit: number;
  readonly operations: Record<string, number>;
  readonly lastReset: Date;
}

export interface QuotaConfig {
  readonly dailyLimit: number;
  readonly warningThreshold: number; // Percentage (0-100)
  readonly criticalThreshold: number; // Percentage (0-100)
  readonly enableLogging: boolean;
}

// YouTube API v3 quota costs per operation
export const YOUTUBE_QUOTA_COSTS = {
  // Search operations
  'search.list': 100,
  
  // Channel operations
  'channels.list': 1,
  'channelSections.list': 1,
  
  // Video operations
  'videos.list': 1,
  'videoCategories.list': 1,
  
  // Playlist operations
  'playlistItems.list': 1,
  'playlists.list': 1,
  
  // Comment operations
  'commentThreads.list': 1,
  'comments.list': 1,
  
  // Activity operations
  'activities.list': 1,
} as const;

type QuotaOperation = keyof typeof YOUTUBE_QUOTA_COSTS;

export class QuotaTracker {
  private usage: QuotaUsage[] = [];
  private config: QuotaConfig;
  private currentDate: string;

  constructor(config: Partial<QuotaConfig> = {}) {
    this.config = {
      dailyLimit: 10000, // Default YouTube API quota
      warningThreshold: 80,
      criticalThreshold: 95,
      enableLogging: true,
      ...config,
    };
    this.currentDate = this.getCurrentDateString();
  }

  /**
   * Record API quota usage for an operation
   */
  recordUsage(operation: QuotaOperation, endpoint: string, success: boolean): void {
    const cost = YOUTUBE_QUOTA_COSTS[operation];
    const usage: QuotaUsage = {
      operation,
      cost,
      timestamp: new Date(),
      endpoint,
      success,
    };

    this.usage.push(usage);

    // Reset daily usage if date changed
    if (this.getCurrentDateString() !== this.currentDate) {
      this.resetDailyUsage();
    }

    if (this.config.enableLogging) {
      this.logUsage(usage);
    }

    // Check thresholds and warn if necessary
    this.checkThresholds();
  }

  /**
   * Get current daily quota usage
   */
  getDailyUsage(): DailyQuotaStats {
    const today = this.getCurrentDateString();
    const todayUsage = this.usage.filter(u => 
      this.getDateString(u.timestamp) === today
    );

    const totalUsed = todayUsage.reduce((sum, u) => sum + u.cost, 0);
    const operations = todayUsage.reduce((acc, u) => {
      acc[u.operation] = (acc[u.operation] || 0) + u.cost;
      return acc;
    }, {} as Record<string, number>);

    return {
      date: today,
      totalUsed,
      totalLimit: this.config.dailyLimit,
      operations,
      lastReset: new Date(today + 'T00:00:00.000Z'),
    };
  }

  /**
   * Check if there's enough quota for an operation
   */
  canMakeRequest(operation: QuotaOperation, buffer: number = 100): boolean {
    const cost = YOUTUBE_QUOTA_COSTS[operation];
    const currentUsage = this.getDailyUsage();
    return (currentUsage.totalUsed + cost + buffer) <= this.config.dailyLimit;
  }

  /**
   * Get quota usage percentage (0-100)
   */
  getUsagePercentage(): number {
    const currentUsage = this.getDailyUsage();
    return (currentUsage.totalUsed / this.config.dailyLimit) * 100;
  }

  /**
   * Check if quota is in warning or critical state
   */
  getQuotaStatus(): 'normal' | 'warning' | 'critical' {
    const percentage = this.getUsagePercentage();
    if (percentage >= this.config.criticalThreshold) return 'critical';
    if (percentage >= this.config.warningThreshold) return 'warning';
    return 'normal';
  }

  /**
   * Get detailed quota report for monitoring
   */
  getQuotaReport(): {
    status: 'normal' | 'warning' | 'critical';
    percentage: number;
    remaining: number;
    stats: DailyQuotaStats;
    recommendations: string[];
  } {
    const stats = this.getDailyUsage();
    const status = this.getQuotaStatus();
    const percentage = this.getUsagePercentage();
    const remaining = this.config.dailyLimit - stats.totalUsed;

    const recommendations: string[] = [];
    
    if (status === 'warning') {
      recommendations.push('Consider batching requests to reduce quota usage');
      recommendations.push('Prioritize essential operations only');
    }
    
    if (status === 'critical') {
      recommendations.push('URGENT: Quota near limit - disable non-essential operations');
      recommendations.push('Consider enabling quota billing if available');
      recommendations.push('Implement request queuing for tomorrow');
    }

    // Operation-specific recommendations
    const highUsageOps = Object.entries(stats.operations)
      .filter(([, cost]) => cost > stats.totalUsed * 0.3)
      .map(([op]) => op);

    if (highUsageOps.length > 0) {
      recommendations.push(`High usage operations: ${highUsageOps.join(', ')}`);
    }

    return {
      status,
      percentage,
      remaining,
      stats,
      recommendations,
    };
  }

  private getCurrentDateString(): string {
    return new Date().toISOString().split('T')[0];
  }

  private getDateString(date: Date): string {
    return date.toISOString().split('T')[0];
  }

  private resetDailyUsage(): void {
    this.currentDate = this.getCurrentDateString();
    this.usage = this.usage.filter(u => 
      this.getDateString(u.timestamp) === this.currentDate
    );
    
    if (this.config.enableLogging) {
      console.log('QuotaTracker: Daily quota usage reset');
    }
  }

  private logUsage(usage: QuotaUsage): void {
    const stats = this.getDailyUsage();
    console.log(`[QuotaTracker] ${usage.operation} (+${usage.cost}) | Total: ${stats.totalUsed}/${this.config.dailyLimit} (${this.getUsagePercentage().toFixed(1)}%)`);
  }

  private checkThresholds(): void {
    const status = this.getQuotaStatus();
    const percentage = this.getUsagePercentage();

    if (status === 'warning') {
      console.warn(`[QuotaTracker] WARNING: Quota usage at ${percentage.toFixed(1)}% (${this.config.warningThreshold}% threshold exceeded)`);
    } else if (status === 'critical') {
      console.error(`[QuotaTracker] CRITICAL: Quota usage at ${percentage.toFixed(1)}% (${this.config.criticalThreshold}% threshold exceeded)`);
    }
  }
}

// Global quota tracker instance
let globalQuotaTracker: QuotaTracker | null = null;

/**
 * Get or create the global quota tracker instance
 */
export function getQuotaTracker(config?: Partial<QuotaConfig>): QuotaTracker {
  if (!globalQuotaTracker) {
    globalQuotaTracker = new QuotaTracker(config);
  }
  return globalQuotaTracker;
}

/**
 * Convenience function to record quota usage
 */
export function recordQuotaUsage(
  operation: QuotaOperation, 
  endpoint: string, 
  success: boolean
): void {
  const tracker = getQuotaTracker();
  tracker.recordUsage(operation, endpoint, success);
}

/**
 * Convenience function to check if a request can be made
 */
export function canMakeYouTubeRequest(
  operation: QuotaOperation, 
  buffer?: number
): boolean {
  const tracker = getQuotaTracker();
  return tracker.canMakeRequest(operation, buffer);
}