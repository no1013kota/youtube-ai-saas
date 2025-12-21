import { PrismaClient } from '@prisma/client';
import { ChannelStatsResult, VideoResult } from '../../../lib/types/youtube';

const prisma = new PrismaClient();

export class MetricsService {
  async calculateChannelMetrics(channels: any[], channelStats: ChannelStatsResult[], videoUpdates: any): Promise<any[]> {
    const results = [];
    const statsMap = new Map();
    channelStats.forEach(stat => statsMap.set(stat.channelId, stat));

    for (const channel of channels) {
      const channelStat = statsMap.get(channel.id);
      if (!channelStat) continue;

      const channelVideos = videoUpdates[channel.id] || [];
      const metrics30d = await this.calculate30DayMetrics(channel.id, channelStat);
      const revenueEstimate = await this.calculateRevenueEstimate(channelStat, channel.country_code, channelVideos);
      const primaryCategory = this.determinePrimaryCategory(channelVideos);
      const shortsMetrics = this.calculateShortsChannelStatus(channelVideos);

      results.push({
        channel_id: channel.id,
        subscriber_count: channelStat.subscriberCount.toString(),
        view_count: channelStat.viewCount.toString(),
        video_count: channelStat.videoCount.toString(),
        diff_subscribers_30d: metrics30d.diff_subscribers_30d.toString(),
        rate_subscribers_30d: metrics30d.rate_subscribers_30d,
        diff_views_30d: metrics30d.diff_views_30d.toString(),
        rate_views_30d: metrics30d.rate_views_30d,
        diff_videos_30d: metrics30d.diff_videos_30d,
        rate_videos_30d: metrics30d.rate_videos_30d,
        est_revenue_30d: revenueEstimate.toString(),
        primary_category_id: primaryCategory,
        is_shorts_channel: shortsMetrics.is_shorts_channel,
        shorts_ratio_recent: shortsMetrics.shorts_ratio,
        hashtags: []
      });
    }
    return results;
  }

  private async calculate30DayMetrics(channelId: string, currentStats: ChannelStatsResult) {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const historicalStats = await prisma.channelDailyStats.findFirst({
      where: { channel_id: channelId, date: { gte: new Date(thirtyDaysAgo.toISOString().split('T')[0]) }},
      orderBy: { date: 'asc' }
    });

    if (!historicalStats) {
      return { diff_subscribers_30d: BigInt(0), rate_subscribers_30d: 0, diff_views_30d: BigInt(0), rate_views_30d: 0, diff_videos_30d: 0, rate_videos_30d: 0 };
    }

    const diffSubscribers = currentStats.subscriberCount - historicalStats.subscriber_count;
    const diffViews = currentStats.viewCount - historicalStats.view_count;
    const diffVideos = Number(currentStats.videoCount) - Number(historicalStats.video_count);

    return {
      diff_subscribers_30d: diffSubscribers,
      rate_subscribers_30d: Number(historicalStats.subscriber_count) > 0 ? (Number(diffSubscribers) / Number(historicalStats.subscriber_count)) * 100 : 0,
      diff_views_30d: diffViews,
      rate_views_30d: Number(historicalStats.view_count) > 0 ? (Number(diffViews) / Number(historicalStats.view_count)) * 100 : 0,
      diff_videos_30d: diffVideos,
      rate_videos_30d: Number(historicalStats.video_count) > 0 ? (diffVideos / Number(historicalStats.video_count)) * 100 : 0
    };
  }

  async calculateRevenueEstimate(channelStats: ChannelStatsResult, countryCode?: string, recentVideos: VideoResult[] = []): Promise<bigint> {
    const primaryCategory = this.determinePrimaryCategory(recentVideos);
    const rpm = await this.getRevenueMasterRPM(primaryCategory || 0, countryCode || 'ALL');
    let estimatedRevenue = Number(channelStats.viewCount) * rpm / 1000;
    
    const shortsMetrics = this.calculateShortsChannelStatus(recentVideos);
    if (shortsMetrics.is_shorts_channel) estimatedRevenue *= 0.3;
    
    return BigInt(Math.round(estimatedRevenue));
  }

  private async getRevenueMasterRPM(categoryId: number, countryCode: string): Promise<number> {
    const revenueMaster = await prisma.revenueMaster.findFirst({
      where: { OR: [{ category_id: categoryId, country_code: countryCode }, { category_id: 0, country_code: 'ALL' }] }
    });
    return revenueMaster?.rpm || 2.0;
  }

  determinePrimaryCategory(recentVideos: VideoResult[]): number | undefined {
    if (!recentVideos?.length) return undefined;
    const categoryCounts = new Map<number, number>();
    recentVideos.forEach(video => {
      if (video.categoryId) categoryCounts.set(video.categoryId, (categoryCounts.get(video.categoryId) || 0) + 1);
    });
    if (!categoryCounts.size) return undefined;
    let maxCount = 0, primaryCategory: number | undefined;
    categoryCounts.forEach((count, categoryId) => {
      if (count > maxCount) { maxCount = count; primaryCategory = categoryId; }
    });
    return primaryCategory;
  }

  calculateShortsChannelStatus(recentVideos: VideoResult[]) {
    if (!recentVideos?.length) return { is_shorts_channel: false, shorts_ratio: 0 };
    const shortsCount = recentVideos.filter(video => video.isShort).length;
    const shortsRatio = shortsCount / recentVideos.length;
    return { is_shorts_channel: shortsRatio >= 0.70, shorts_ratio: Math.round(shortsRatio * 10000) / 100 };
  }
}