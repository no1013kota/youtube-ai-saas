import { NextRequest } from 'next/server';
import { PrismaClient } from '@prisma/client';
import {
  formatSuccessResponse,
  formatNotFoundError,
  formatVideoDetail,
  handleApiError
} from '@/lib/api/responseFormatter';

const prisma = new PrismaClient();

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const videoId = params.id;
    
    // Fetch video with channel info
    const video = await prisma.video.findUnique({
      where: { id: videoId },
      include: {
        channel: true,
      },
    });
    
    if (!video) {
      return formatNotFoundError('video', videoId);
    }
    
    // Format and return response
    const formattedVideo = formatVideoDetail(video);
    return formatSuccessResponse(formattedVideo);
    
  } catch (error) {
    return handleApiError(error);
  }
}