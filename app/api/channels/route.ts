import { NextRequest } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { 
  ChannelsQuerySchema,
  formatSuccessResponse,
  formatValidationError,
  formatChannelListItem,
  handleApiError
} from '@/lib/api/responseFormatter';
import { enforceProTierMiddleware } from '@/lib/middleware/pro-tier';

const prisma = new PrismaClient();

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const queryParams = Object.fromEntries(searchParams);
    
    // Validate query parameters
    const validationResult = ChannelsQuerySchema.safeParse(queryParams);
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
    const proError = await enforceProTierMiddleware(query, request, 'channels');
    if (proError) {
      return proError;
    }
    
    // Build where clause
    const where: any = {};
    if (query.q) {
      where.OR = [
        { title: { contains: query.q, mode: 'insensitive' } },
        { handle: { contains: query.q, mode: 'insensitive' } },
      ];
    }
    if (query.country) {
      where.country_code = query.country;
    }
    if (query.category) {
      where.metrics = { primary_category_id: query.category };
    }
    if (query.min_subscribers || query.max_subscribers) {
      const subscriberFilter: any = {};
      if (query.min_subscribers) subscriberFilter.gte = BigInt(query.min_subscribers);
      if (query.max_subscribers) subscriberFilter.lte = BigInt(query.max_subscribers);
      where.metrics = { ...where.metrics, subscriber_count: subscriberFilter };
    }
    
    // Build orderBy
    const orderBy: any[] = [];
    switch (query.sort) {
      case 'subscriber_count':
        orderBy.push({ metrics: { subscriber_count: query.order } });
        break;
      case 'view_count':
        orderBy.push({ metrics: { view_count: query.order } });
        break;
      case 'video_count':
        orderBy.push({ metrics: { video_count: query.order } });
        break;
      default:
        orderBy.push({ metrics: { subscriber_count: query.order } });
    }
    
    // Handle pagination
    let cursor: any;
    if (query.cursor) {
      const decoded = Buffer.from(query.cursor, 'base64').toString();
      cursor = { id: decoded };
    }
    
    // Fetch channels
    const channels = await prisma.channel.findMany({
      where,
      orderBy,
      take: query.limit + 1,
      ...(cursor && { cursor, skip: 1 }),
      include: { metrics: true },
    });
    
    // Handle pagination
    const hasNext = channels.length > query.limit;
    if (hasNext) channels.pop();
    
    const nextCursor = hasNext && channels.length > 0 
      ? Buffer.from(channels[channels.length - 1].id).toString('base64')
      : '';
    
    // Format response
    const formattedChannels = channels.map(formatChannelListItem);
    
    return formatSuccessResponse(
      formattedChannels,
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