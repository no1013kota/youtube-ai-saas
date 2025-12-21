import { NextRequest } from 'next/server';
import { PrismaClient } from '@prisma/client';
import {
  formatSuccessResponse,
  formatNotFoundError,
  formatChannelStats,
  handleApiError
} from '@/lib/api/responseFormatter';

const prisma = new PrismaClient();

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const channelId = params.id;
    
    // Verify channel exists
    const channel = await prisma.channel.findUnique({
      where: { id: channelId },
      select: { id: true },
    });
    
    if (!channel) {
      return formatNotFoundError('channel', channelId);
    }
    
    // Calculate date 30 days ago
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    
    // Fetch daily stats for the last 30 days
    const stats = await prisma.channelDailyStats.findMany({
      where: {
        channel_id: channelId,
        date: { gte: thirtyDaysAgo },
      },
      orderBy: { date: 'asc' },
    });
    
    // Format and return response
    const formattedStats = formatChannelStats(channelId, stats);
    return formatSuccessResponse(formattedStats);
    
  } catch (error) {
    return handleApiError(error);
  }
}