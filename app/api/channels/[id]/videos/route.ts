import { NextRequest } from 'next/server';
import { PrismaClient } from '@prisma/client';
import {
  VideosQuerySchema,
  formatSuccessResponse,
  formatValidationError,
  formatNotFoundError,
  formatVideoListItem,
  handleApiError
} from '@/lib/api/responseFormatter';
import { enforceProTierMiddleware } from '@/lib/middleware/pro-tier';

const prisma = new PrismaClient();

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const channelId = params.id;
    const searchParams = request.nextUrl.searchParams;
    const queryParams = Object.fromEntries(searchParams);
    
    // Validate query parameters
    const validationResult = VideosQuerySchema.safeParse(queryParams);
    if (!validationResult.success) {
      const errors: Record<string, string[]> = {};
      validationResult.error.errors.forEach((err) => {
        const path = err.path.join('.');
        if (!errors[path]) errors[path] = [];
        errors[path].push(err.message);
      });
      return formatValidationError(errors);
    }
    
    const query = validationResult.data;
    
    // Check Pro tier restrictions
    const proError = await enforceProTierMiddleware(query, request, 'videos');
    if (proError) {
      return proError;
    }
    
    // Verify channel exists
    const channel = await prisma.channel.findUnique({
      where: { id: channelId },
      select: { id: true },
    });
    
    if (!channel) {
      return formatNotFoundError('channel', channelId);
    }
    
    // Build where clause
    const where: any = { channel_id: channelId };
    
    if (query.type === 'video') {
      where.is_short = false;
    } else if (query.type === 'short') {
      where.is_short = true;
    }
    
    if (query.category) {
      where.category_id = query.category;
    }
    
    if (query.date_from || query.date_to) {
      const dateFilter: any = {};
      if (query.date_from) dateFilter.gte = new Date(query.date_from);
      if (query.date_to) dateFilter.lte = new Date(query.date_to + 'T23:59:59Z');
      where.published_at = dateFilter;
    }
    
    // Build orderBy
    const orderBy: any[] = [];
    switch (query.sort) {
      case 'view_count':
        orderBy.push({ view_count: query.order });
        break;
      case 'like_count':
        orderBy.push({ like_count: query.order });
        break;
      default:
        orderBy.push({ published_at: query.order });
    }
    
    // Handle pagination
    let cursor: any;
    if (query.cursor) {
      const decoded = Buffer.from(query.cursor, 'base64').toString();
      cursor = { id: decoded };
    }
    
    // Fetch videos
    const videos = await prisma.video.findMany({
      where,
      orderBy,
      take: query.limit + 1,
      ...(cursor && { cursor, skip: 1 }),
    });
    
    // Handle pagination
    const hasNext = videos.length > query.limit;
    if (hasNext) videos.pop();
    
    const nextCursor = hasNext && videos.length > 0 
      ? Buffer.from(videos[videos.length - 1].id).toString('base64')
      : '';
    
    // Format response
    const formattedVideos = videos.map(formatVideoListItem);
    
    return formatSuccessResponse(
      formattedVideos,
      {
        cursor: nextCursor,
        hasNext,
        limit: query.limit,
      }
    );
  } catch (error) {
    return handleApiError(error);
  }
}