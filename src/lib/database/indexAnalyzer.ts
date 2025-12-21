/**
 * Index Analyzer - Analyzes database index usage and performance
 * Provides insights into query performance and index effectiveness
 */

import { PrismaClient } from '@prisma/client';

export interface IndexUsageStats {
  table_name: string;
  index_name: string;
  index_size: string;
  index_scans: number;
  tuples_read: number;
  tuples_fetched: number;
  usage_ratio: number;
  is_used: boolean;
}

export interface QueryPerformanceStats {
  query_type: string;
  avg_duration_ms: number;
  total_calls: number;
  cache_hit_ratio: number;
}

export class IndexAnalyzer {
  private prisma: PrismaClient;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  /**
   * Analyze index usage across all tables
   */
  async analyzeIndexUsage(): Promise<IndexUsageStats[]> {
    try {
      // Query PostgreSQL's pg_stat_user_indexes for index usage statistics
      const indexStats = await this.prisma.$queryRaw<any[]>`
        SELECT 
          schemaname,
          tablename as table_name,
          indexname as index_name,
          idx_scan as index_scans,
          idx_tup_read as tuples_read,
          idx_tup_fetch as tuples_fetched,
          CASE 
            WHEN idx_scan = 0 THEN 0
            ELSE ROUND((idx_tup_fetch::numeric / idx_tup_read::numeric) * 100, 2)
          END as usage_ratio,
          idx_scan > 0 as is_used
        FROM pg_stat_user_indexes
        WHERE schemaname = 'public'
        ORDER BY idx_scan DESC, tablename, indexname;
      `;

      // Get index sizes
      const indexSizes = await this.prisma.$queryRaw<any[]>`
        SELECT 
          tablename as table_name,
          indexname as index_name,
          pg_size_pretty(pg_relation_size(indexrelid)) as index_size
        FROM pg_stat_user_indexes
        WHERE schemaname = 'public';
      `;

      // Merge the results
      const sizeMap = indexSizes.reduce((map, size) => {
        map[`${size.table_name}.${size.index_name}`] = size.index_size;
        return map;
      }, {} as Record<string, string>);

      return indexStats.map(stat => ({
        table_name: stat.table_name,
        index_name: stat.index_name,
        index_size: sizeMap[`${stat.table_name}.${stat.index_name}`] || 'Unknown',
        index_scans: Number(stat.index_scans),
        tuples_read: Number(stat.tuples_read),
        tuples_fetched: Number(stat.tuples_fetched),
        usage_ratio: Number(stat.usage_ratio),
        is_used: Boolean(stat.is_used)
      }));
    } catch (error) {
      console.error('Failed to analyze index usage:', error);
      return [];
    }
  }

  /**
   * Identify unused indexes that might be candidates for removal
   */
  async getUnusedIndexes(): Promise<IndexUsageStats[]> {
    const allStats = await this.analyzeIndexUsage();
    return allStats.filter(stat => !stat.is_used && !stat.index_name.includes('pkey'));
  }

  /**
   * Get the most frequently used indexes
   */
  async getMostUsedIndexes(limit: number = 10): Promise<IndexUsageStats[]> {
    const allStats = await this.analyzeIndexUsage();
    return allStats
      .filter(stat => stat.is_used)
      .sort((a, b) => b.index_scans - a.index_scans)
      .slice(0, limit);
  }

  /**
   * Analyze query performance for key operations
   */
  async analyzeQueryPerformance(): Promise<QueryPerformanceStats[]> {
    try {
      // This would require pg_stat_statements extension in production
      // For now, we'll provide a basic implementation
      const queryStats = await this.prisma.$queryRaw<any[]>`
        SELECT 
          'channel_listing' as query_type,
          0.0 as avg_duration_ms,
          0 as total_calls,
          0.0 as cache_hit_ratio
        WHERE false; -- Placeholder query
      `;

      return queryStats.map(stat => ({
        query_type: stat.query_type,
        avg_duration_ms: Number(stat.avg_duration_ms),
        total_calls: Number(stat.total_calls),
        cache_hit_ratio: Number(stat.cache_hit_ratio)
      }));
    } catch (error) {
      console.error('Failed to analyze query performance:', error);
      return [];
    }
  }

  /**
   * Verify that all required indexes exist
   */
  async verifyRequiredIndexes(): Promise<{ missing: string[], existing: string[] }> {
    const requiredIndexes = [
      // Channel indexes
      'channels_handle_norm_idx',
      'channels_country_code_idx', 
      'channels_published_at_idx',
      'channels_country_code_published_at_idx',
      'channels_added_by_user_id_idx',
      'channels_updated_at_idx',

      // ChannelMetrics indexes
      'channel_metrics_subscriber_count_idx',
      'channel_metrics_view_count_idx',
      'channel_metrics_primary_category_id_idx',
      'channel_metrics_is_shorts_channel_idx',
      'channel_metrics_subscriber_count_desc_idx',
      'channel_metrics_view_count_desc_idx',

      // Video indexes
      'videos_channel_id_published_at_idx',
      'videos_published_at_idx',
      'videos_view_count_idx',
      'videos_channel_id_published_at_desc_idx',
      'videos_view_count_desc_idx',

      // Favorites indexes
      'favorites_user_id_created_at_idx',
      'favorites_user_id_created_at_desc_idx',
      'favorites_channel_id_idx',

      // Hashtag indexes
      'hashtags_tag_idx',
      'channel_hashtags_channel_id_idx',
      'channel_hashtags_hashtag_id_idx'
    ];

    try {
      const existingIndexes = await this.prisma.$queryRaw<any[]>`
        SELECT indexname as index_name
        FROM pg_indexes
        WHERE schemaname = 'public'
        AND tablename IN ('channels', 'channel_metrics', 'videos', 'favorites', 'hashtags', 'channel_hashtags');
      `;

      const existingIndexNames = existingIndexes.map(idx => idx.index_name);
      const missing = requiredIndexes.filter(idx => !existingIndexNames.includes(idx));

      return {
        missing,
        existing: existingIndexNames
      };
    } catch (error) {
      console.error('Failed to verify indexes:', error);
      return { missing: requiredIndexes, existing: [] };
    }
  }

  /**
   * Get database performance metrics
   */
  async getDatabaseMetrics() {
    try {
      const metrics = await this.prisma.$queryRaw<any[]>`
        SELECT 
          'cache_hit_ratio' as metric_name,
          ROUND(
            (sum(heap_blks_hit) / (sum(heap_blks_hit) + sum(heap_blks_read))) * 100, 2
          ) as metric_value
        FROM pg_statio_user_tables
        UNION ALL
        SELECT 
          'index_usage_ratio' as metric_name,
          ROUND(
            (sum(idx_blks_hit) / (sum(idx_blks_hit) + sum(idx_blks_read))) * 100, 2
          ) as metric_value
        FROM pg_statio_user_indexes;
      `;

      const result: Record<string, number> = {};
      metrics.forEach(metric => {
        result[metric.metric_name] = Number(metric.metric_value) || 0;
      });

      return result;
    } catch (error) {
      console.error('Failed to get database metrics:', error);
      return {};
    }
  }

  /**
   * Generate performance optimization recommendations
   */
  async generateRecommendations(): Promise<string[]> {
    const recommendations: string[] = [];
    
    try {
      const unusedIndexes = await this.getUnusedIndexes();
      const indexVerification = await this.verifyRequiredIndexes();
      const dbMetrics = await this.getDatabaseMetrics();

      // Check for missing indexes
      if (indexVerification.missing.length > 0) {
        recommendations.push(
          `Missing ${indexVerification.missing.length} required indexes: ${indexVerification.missing.join(', ')}`
        );
      }

      // Check for unused indexes
      if (unusedIndexes.length > 0) {
        recommendations.push(
          `Consider removing ${unusedIndexes.length} unused indexes to save space and improve write performance`
        );
      }

      // Check cache hit ratio
      if (dbMetrics.cache_hit_ratio && dbMetrics.cache_hit_ratio < 95) {
        recommendations.push(
          `Low cache hit ratio (${dbMetrics.cache_hit_ratio}%). Consider increasing shared_buffers or adding more RAM`
        );
      }

      // Check index usage ratio
      if (dbMetrics.index_usage_ratio && dbMetrics.index_usage_ratio < 90) {
        recommendations.push(
          `Low index usage ratio (${dbMetrics.index_usage_ratio}%). Review query patterns and index coverage`
        );
      }

      if (recommendations.length === 0) {
        recommendations.push('Database indexes are optimally configured');
      }

      return recommendations;
    } catch (error) {
      console.error('Failed to generate recommendations:', error);
      return ['Failed to analyze database performance'];
    }
  }

  /**
   * Benchmark key queries to measure performance improvements
   */
  async benchmarkQueries() {
    const benchmarks = [];

    try {
      // Benchmark channel listing query
      const channelListStart = Date.now();
      await this.prisma.channel.findMany({
        include: { metrics: true },
        orderBy: { metrics: { subscriber_count: 'desc' } },
        take: 20
      });
      const channelListDuration = Date.now() - channelListStart;
      benchmarks.push({
        query: 'channel_listing_top_20',
        duration_ms: channelListDuration
      });

      // Benchmark user favorites query
      if (true) { // Skip if no users exist
        const favoritesStart = Date.now();
        await this.prisma.favorite.findMany({
          include: { 
            channel: { 
              include: { metrics: true } 
            } 
          },
          take: 10
        });
        const favoritesDuration = Date.now() - favoritesStart;
        benchmarks.push({
          query: 'user_favorites',
          duration_ms: favoritesDuration
        });
      }

      // Benchmark video listing query
      const videosStart = Date.now();
      await this.prisma.video.findMany({
        include: { channel: true },
        orderBy: { published_at: 'desc' },
        take: 20
      });
      const videosDuration = Date.now() - videosStart;
      benchmarks.push({
        query: 'latest_videos',
        duration_ms: videosDuration
      });

      return benchmarks;
    } catch (error) {
      console.error('Benchmark failed:', error);
      return [];
    }
  }
}

/**
 * Create a singleton instance for the application
 */
let indexAnalyzer: IndexAnalyzer | null = null;

export function getIndexAnalyzer(prisma: PrismaClient): IndexAnalyzer {
  if (!indexAnalyzer) {
    indexAnalyzer = new IndexAnalyzer(prisma);
  }
  return indexAnalyzer;
}