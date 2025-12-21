import { NextRequest } from 'next/server';
import { PrismaClient } from '@prisma/client';
import {
  formatSuccessResponse,
  formatNotFoundError,
  formatChannelDetail,
  handleApiError
} from '@/lib/api/responseFormatter';

const prisma = new PrismaClient();

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const channelId = params.id;
    
    // Fetch channel with metrics and hashtags
    const channel = await prisma.channel.findUnique({
      where: { id: channelId },
      include: {
        metrics: true,
        hashtags: {
          include: {
            hashtag: true,
          },
        },
      },
    });
    
    if (!channel) {
      return formatNotFoundError('channel', channelId);
    }
    
    // Format and return response
    const formattedChannel = formatChannelDetail(channel);
    return formatSuccessResponse(formattedChannel);
    
  } catch (error) {
    return handleApiError(error);
  }
}