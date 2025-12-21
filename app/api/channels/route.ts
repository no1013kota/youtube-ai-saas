import { NextRequest } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { 
  ChannelsQuerySchema,
  formatSuccessResponse,
  formatValidationError,
  formatChannelListItem,
  handleApiError
} from '@/lib/api/responseFormatter';
import { proTierCheck } from '@/src/lib/middleware/proTierCheck';
import { 
  buildChannelWhereClause,
  buildChannelOrderBy,
  executeHashtagAndQuery,
  parseHashtags
} from '@/src/lib/api/proQueryBuilder';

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
    const proError = await proTierCheck(query, request, 'channels');
    if (proError) {
      return proError;
    }
    
    // Build where clause using Pro query builder
    const where = buildChannelWhereClause(query);
    
    // Build orderBy using Pro query builder
    const orderBy = buildChannelOrderBy(query.sort, query.order);
    
    // Parse hashtags for AND logic
    const hashtags = parseHashtags(query.hashtags);
    
    // Handle pagination
    let cursor: any;
    if (query.cursor) {
      const decoded = Buffer.from(query.cursor, 'base64').toString();
      cursor = { id: decoded };
    }
    
    // Fetch channels using hashtag AND query if needed
    const channels = await executeHashtagAndQuery(
      prisma,
      where,
      hashtags,
      orderBy,
      query.limit + 1,
      cursor,
      cursor ? 1 : undefined
    );
    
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