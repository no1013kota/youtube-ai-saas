/**
 * Response Formatter Utilities for YouTube Analytics SaaS API
 * Standardizes response formatting across all endpoints
 */

import { NextResponse } from 'next/server';
import { 
  ApiResponse, 
  ApiError, 
  HTTP_STATUS, 
  ERROR_CODES, 
  ErrorCode,
  ChannelListItem,
  ChannelDetail,
  VideoListItem,
  VideoDetail,
  ChannelStats,
  ChannelsQuerySchema,
  VideosQuerySchema
} from '@/lib/types/api';
import { Channel, ChannelMetrics, Video, ChannelDailyStats, Hashtag } from '@prisma/client';

// Re-export schemas for use in endpoints
export { ChannelsQuerySchema, VideosQuerySchema } from '@/lib/types/api';

/**
 * Format successful API response
 */
export function formatSuccessResponse<T>(
  data: T,
  pagination?: {
    cursor: string;
    hasNext: boolean;
    limit: number;
  },
  meta?: {
    total?: number;
    cached?: boolean;
  }
): NextResponse<ApiResponse<T>> {
  return NextResponse.json({
    data,
    ...(pagination && { pagination }),
    ...(meta && { meta }),
  }, { 
    status: HTTP_STATUS.OK,
    headers: {
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=3600',
    }
  });
}

/**
 * Format error API response
 */
export function formatErrorResponse(
  code: ErrorCode,
  message: string,
  details?: Record<string, any>,
  status: number = HTTP_STATUS.INTERNAL_SERVER_ERROR
): NextResponse<ApiError> {
  return NextResponse.json({
    error: {
      code,
      message,
      ...(details && { details }),
    },
  }, { status });
}

/**
 * Format validation error response
 */
export function formatValidationError(
  errors: Record<string, string[]>
): NextResponse<ApiError> {
  return formatErrorResponse(
    ERROR_CODES.VALIDATION_FAILED,
    'Validation failed',
    { validation_errors: errors },
    HTTP_STATUS.BAD_REQUEST
  );
}

/**
 * Format Pro required error response
 */
export function formatProRequiredError(
  feature: string
): NextResponse<ApiError> {
  return formatErrorResponse(
    ERROR_CODES.PRO_REQUIRED,
    `Pro subscription required for feature: ${feature}`,
    { required_feature: feature },
    HTTP_STATUS.FORBIDDEN
  );
}

/**
 * Format not found error response
 */
export function formatNotFoundError(
  resource: string,
  id: string
): NextResponse<ApiError> {
  const code = resource === 'channel' ? ERROR_CODES.CHANNEL_NOT_FOUND : ERROR_CODES.VIDEO_NOT_FOUND;
  return formatErrorResponse(
    code,
    `${resource.charAt(0).toUpperCase() + resource.slice(1)} not found`,
    { [resource + '_id']: id },
    HTTP_STATUS.NOT_FOUND
  );
}

/**
 * Format Prisma channel data for API response
 */
export function formatChannelListItem(
  channel: Channel & { 
    metrics: ChannelMetrics | null;
  }
): ChannelListItem {
  if (!channel.metrics) {
    throw new Error(`Channel ${channel.id} missing metrics data`);
  }

  return {
    id: channel.id,
    handle: channel.handle,
    title: channel.title,
    thumbnail_url: channel.thumbnail_url,
    country_code: channel.country_code,
    published_at: channel.published_at.toISOString(),
    metrics: {
      subscriber_count: channel.metrics.subscriber_count.toString(),
      view_count: channel.metrics.view_count.toString(),
      video_count: channel.metrics.video_count.toString(),
      diff_subscribers_30d: channel.metrics.diff_subscribers_30d.toString(),
      rate_subscribers_30d: channel.metrics.rate_subscribers_30d,
      diff_views_30d: channel.metrics.diff_views_30d.toString(),
      rate_views_30d: channel.metrics.rate_views_30d,
      diff_videos_30d: channel.metrics.diff_videos_30d,
      rate_videos_30d: channel.metrics.rate_videos_30d,
      est_revenue_30d: channel.metrics.est_revenue_30d.toString(),
      primary_category_id: channel.metrics.primary_category_id,
      is_shorts_channel: channel.metrics.is_shorts_channel,
      shorts_ratio_recent: channel.metrics.shorts_ratio_recent,
    },
  };
}

/**
 * Format Prisma channel data with hashtags for detailed API response
 */
export function formatChannelDetail(
  channel: Channel & { 
    metrics: ChannelMetrics | null;
    hashtags: Array<{
      hashtag: Hashtag;
    }>;
  }
): ChannelDetail {
  const baseChannel = formatChannelListItem(channel);
  
  return {
    ...baseChannel,
    description: channel.description,
    hashtags: channel.hashtags.map(ch => ({
      id: ch.hashtag.id.toString(),
      tag: ch.hashtag.tag,
    })),
  };
}

/**
 * Format Prisma channel stats for API response
 */
export function formatChannelStats(
  channelId: string,
  stats: ChannelDailyStats[]
): ChannelStats {
  return {
    channel_id: channelId,
    stats_30d: stats.map(stat => ({
      date: stat.date.toISOString().split('T')[0], // YYYY-MM-DD format
      subscriber_count: stat.subscriber_count.toString(),
      view_count: stat.view_count.toString(),
      video_count: stat.video_count.toString(),
      daily_views: stat.daily_views?.toString() || null,
      daily_revenue: stat.daily_revenue?.toString() || null,
    })),
  };
}

/**
 * Format Prisma video data for API response
 */
export function formatVideoListItem(video: Video): VideoListItem {
  return {
    id: video.id,
    title: video.title,
    thumbnail_url: video.thumbnail_url,
    published_at: video.published_at.toISOString(),
    category_id: video.category_id,
    duration_sec: video.duration_sec,
    is_short: video.is_short,
    view_count: video.view_count.toString(),
    like_count: video.like_count.toString(),
    comment_count: video.comment_count.toString(),
  };
}

/**
 * Format Prisma video data with channel info for detailed API response
 */
export function formatVideoDetail(
  video: Video & {
    channel: Channel;
  }
): VideoDetail {
  const baseVideo = formatVideoListItem(video);
  
  return {
    ...baseVideo,
    channel_id: video.channel_id,
    description: video.description,
    channel: {
      id: video.channel.id,
      handle: video.channel.handle,
      title: video.channel.title,
      thumbnail_url: video.channel.thumbnail_url,
    },
  };
}

/**
 * Generate pagination cursor from database record
 */
export function generateCursor(
  record: { id: string },
  sortField?: string,
  sortValue?: any
): string {
  if (sortField && sortValue !== undefined) {
    return Buffer.from(`${sortValue}:${record.id}`).toString('base64');
  }
  return Buffer.from(record.id).toString('base64');
}

/**
 * Parse pagination cursor
 */
export function parseCursor(cursor: string): { sortValue?: string; id: string } {
  try {
    const decoded = Buffer.from(cursor, 'base64').toString();
    const parts = decoded.split(':');
    
    if (parts.length === 2) {
      return { sortValue: parts[0], id: parts[1] };
    }
    return { id: decoded };
  } catch (error) {
    throw new Error('Invalid cursor format');
  }
}

/**
 * Handle and format generic errors
 */
export function handleApiError(error: unknown): NextResponse<ApiError> {
  console.error('API Error:', error);
  
  // Known error types
  if (error instanceof Error) {
    if (error.message === 'Invalid cursor format') {
      return formatErrorResponse(
        ERROR_CODES.INVALID_CURSOR,
        'Invalid pagination cursor',
        undefined,
        HTTP_STATUS.BAD_REQUEST
      );
    }
    
    if (error.message.includes('Channel') && error.message.includes('not found')) {
      const channelId = error.message.match(/Channel (\S+) /)?.[1] || 'unknown';
      return formatNotFoundError('channel', channelId);
    }
    
    if (error.message.includes('Video') && error.message.includes('not found')) {
      const videoId = error.message.match(/Video (\S+) /)?.[1] || 'unknown';
      return formatNotFoundError('video', videoId);
    }
  }
  
  // Generic internal server error
  return formatErrorResponse(
    ERROR_CODES.INTERNAL_ERROR,
    'Internal server error',
    undefined,
    HTTP_STATUS.INTERNAL_SERVER_ERROR
  );
}