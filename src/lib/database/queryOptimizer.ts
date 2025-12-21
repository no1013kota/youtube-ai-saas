/**
 * Query Optimizer - Eliminates N+1 queries and optimizes database access patterns
 * Provides optimized Prisma queries with proper includes and batch operations
 */

import { PrismaClient, Prisma } from '@prisma/client';

export interface ChannelFilters {
  q?: string;
  country?: string;
  category?: number;
  min_subscribers?: number;
  max_subscribers?: number;
  min_videos?: number;
  max_videos?: number;
  published_from?: string;
  published_to?: string;
  sortBy?: 'subscriber_count' | 'view_count' | 'video_count' | 'published_at';
  order?: 'asc' | 'desc';
  page: number;
  pageSize: number;
}

export class QueryOptimizer {
  private prisma: PrismaClient;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  /**
   * Optimized channel listing with proper includes to avoid N+1 queries
   */
  async getChannelsOptimized(filters: ChannelFilters) {
    const where = this.buildChannelFilters(filters);
    const orderBy = this.buildOrderBy(filters.sortBy || 'subscriber_count', filters.order || 'desc');

    return await this.prisma.channel.findMany({
      where,
      include: {
        // Only include necessary relations to avoid N+1
        metrics: {
          select: {
            subscriber_count: true,
            view_count: true,
            video_count: true,
            rate_subscribers_30d: true,
            est_revenue_30d: true,
            primary_category_id: true,
            is_shorts_channel: true,
            calculated_at: true
          }
        },
        // Count relations instead of loading full data
        _count: {
          select: {
            favorites: true,
            videos: true,
            hashtags: true
          }
        },
        // Include latest daily stats for recent metrics (limit 1 for efficiency)
        daily_stats: {
          orderBy: { date: 'desc' },
          take: 1,
          select: {
            date: true,
            subscriber_count: true,
            view_count: true,
            video_count: true,
            daily_views: true,
            daily_revenue: true
          }
        }
      },
      orderBy,
      skip: (filters.page - 1) * filters.pageSize,
      take: filters.pageSize
    });
  }

  /**
   * Optimized user favorites with channel data - eliminates N+1 queries
   */
  async getUserFavoritesOptimized(userId: string, limit: number = 50) {
    return await this.prisma.favorite.findMany({
      where: { user_id: userId },
      include: {
        channel: {
          include: {
            metrics: {
              select: {
                subscriber_count: true,
                view_count: true,
                video_count: true,
                rate_subscribers_30d: true,
                primary_category_id: true,
                is_shorts_channel: true
              }
            },
            // Get latest stats in single query
            daily_stats: {
              orderBy: { date: 'desc' },
              take: 1,
              select: {
                date: true,
                subscriber_count: true,
                view_count: true
              }
            }
          }
        }
      },
      orderBy: { created_at: 'desc' },
      take: limit
    });
  }

  /**
   * Batch channel statistics lookup - prevents N+1 queries for multiple channels
   */
  async getChannelStatsMap(channelIds: string[]) {
    if (channelIds.length === 0) return {};

    const stats = await this.prisma.channelMetrics.findMany({
      where: {
        channel_id: { in: channelIds }
      },
      select: {
        channel_id: true,
        subscriber_count: true,
        view_count: true,
        video_count: true,
        rate_subscribers_30d: true,
        est_revenue_30d: true,
        primary_category_id: true,
        is_shorts_channel: true,
        calculated_at: true
      }
    });
    
    return stats.reduce((map, stat) => {
      map[stat.channel_id] = stat;
      return map;
    }, {} as Record<string, any>);
  }

  /**
   * Optimized video queries with channel data
   */
  async getVideosOptimized(channelId?: string, filters?: {
    type?: 'video' | 'short';
    category?: number;
    limit?: number;
    offset?: number;
  }) {
    const where: Prisma.VideoWhereInput = {};
    
    if (channelId) {
      where.channel_id = channelId;
    }
    
    if (filters?.type === 'video') {
      where.is_short = false;
    } else if (filters?.type === 'short') {
      where.is_short = true;
    }
    
    if (filters?.category) {
      where.category_id = filters.category;
    }

    return await this.prisma.video.findMany({
      where,
      include: {
        // Only include minimal channel data to avoid over-fetching
        channel: {
          select: {
            id: true,
            title: true,
            handle: true,
            thumbnail_url: true
          }
        },
        category: {
          select: {
            id: true,
            name: true
          }
        }
      },
      orderBy: [
        { published_at: 'desc' }
      ],
      skip: filters?.offset || 0,
      take: filters?.limit || 20
    });
  }

  /**
   * Batch favorites check - prevents N+1 queries when checking multiple channels
   */
  async getUserFavoritesMap(userId: string, channelIds: string[]) {
    if (channelIds.length === 0) return {};

    const favorites = await this.prisma.favorite.findMany({
      where: {
        user_id: userId,
        channel_id: { in: channelIds }
      },
      select: {
        channel_id: true,
        created_at: true
      }
    });

    return favorites.reduce((map, fav) => {
      map[fav.channel_id] = true;
      return map;
    }, {} as Record<string, boolean>);
  }

  /**
   * Optimized hashtag queries with channel counts
   */
  async getHashtagsWithChannelCounts(limit: number = 50) {
    return await this.prisma.hashtag.findMany({
      include: {
        _count: {
          select: {
            channels: true
          }
        }
      },
      orderBy: {
        channels: {
          _count: 'desc'
        }
      },
      take: limit
    });
  }

  /**
   * Build optimized where clause for channels
   */
  private buildChannelFilters(filters: ChannelFilters): Prisma.ChannelWhereInput {
    const where: Prisma.ChannelWhereInput = {};

    // Basic search
    if (filters.q) {
      where.OR = [
        { title: { contains: filters.q, mode: 'insensitive' } },
        { handle: { contains: filters.q, mode: 'insensitive' } }
      ];
    }

    // Country filter
    if (filters.country) {
      where.country_code = filters.country;
    }

    // Date range filtering
    if (filters.published_from || filters.published_to) {
      const dateFilter: Prisma.DateTimeFilter = {};
      if (filters.published_from) dateFilter.gte = new Date(filters.published_from);
      if (filters.published_to) dateFilter.lte = new Date(filters.published_to + 'T23:59:59Z');
      where.published_at = dateFilter;
    }

    // Metrics-based filtering (properly nested)
    const metricsFilter: Prisma.ChannelMetricsWhereInput = {};
    let hasMetricsFilter = false;

    if (filters.category) {
      metricsFilter.primary_category_id = filters.category;
      hasMetricsFilter = true;
    }

    if (filters.min_subscribers || filters.max_subscribers) {
      const subscriberFilter: Prisma.BigIntFilter = {};
      if (filters.min_subscribers) subscriberFilter.gte = BigInt(filters.min_subscribers);
      if (filters.max_subscribers) subscriberFilter.lte = BigInt(filters.max_subscribers);
      metricsFilter.subscriber_count = subscriberFilter;
      hasMetricsFilter = true;
    }

    if (filters.min_videos || filters.max_videos) {
      const videoFilter: Prisma.BigIntFilter = {};
      if (filters.min_videos) videoFilter.gte = BigInt(filters.min_videos);
      if (filters.max_videos) videoFilter.lte = BigInt(filters.max_videos);
      metricsFilter.video_count = videoFilter;
      hasMetricsFilter = true;
    }

    if (hasMetricsFilter) {
      where.metrics = metricsFilter;
    }

    return where;
  }

  /**
   * Build optimized orderBy clause leveraging indexes
   */
  private buildOrderBy(
    sortBy: 'subscriber_count' | 'view_count' | 'video_count' | 'published_at',
    order: 'asc' | 'desc'
  ): Prisma.ChannelOrderByWithRelationInput[] {
    const orderByArray: Prisma.ChannelOrderByWithRelationInput[] = [];

    switch (sortBy) {
      case 'subscriber_count':
        orderByArray.push({ metrics: { subscriber_count: order } });
        break;
      case 'view_count':
        orderByArray.push({ metrics: { view_count: order } });
        break;
      case 'video_count':
        orderByArray.push({ metrics: { video_count: order } });
        break;
      case 'published_at':
        orderByArray.push({ published_at: order });
        break;
      default:
        // Default to subscriber count descending (most common use case)
        orderByArray.push({ metrics: { subscriber_count: 'desc' } });
    }

    // Add secondary sort for consistent ordering
    orderByArray.push({ id: 'asc' });

    return orderByArray;
  }

  /**
   * Get optimized channel details with all related data in single query
   */
  async getChannelDetailsOptimized(channelId: string) {
    return await this.prisma.channel.findUnique({
      where: { id: channelId },
      include: {
        metrics: true,
        daily_stats: {
          orderBy: { date: 'desc' },
          take: 30 // Last 30 days for trending analysis
        },
        videos: {
          orderBy: { published_at: 'desc' },
          take: 10, // Latest 10 videos
          include: {
            category: {
              select: { id: true, name: true }
            }
          }
        },
        hashtags: {
          include: {
            hashtag: {
              select: { id: true, tag: true }
            }
          },
          take: 20 // Top 20 hashtags
        },
        _count: {
          select: {
            favorites: true,
            videos: true
          }
        }
      }
    });
  }
}

/**
 * Create a singleton instance for the application
 */
let queryOptimizer: QueryOptimizer | null = null;

export function getQueryOptimizer(prisma: PrismaClient): QueryOptimizer {
  if (!queryOptimizer) {
    queryOptimizer = new QueryOptimizer(prisma);
  }
  return queryOptimizer;
}