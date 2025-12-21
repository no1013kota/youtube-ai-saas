import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '../auth/[...nextauth]/route'
import { PrismaClient } from '@prisma/client'
import { z } from 'zod'

const prisma = new PrismaClient()

// Validation schema for POST request
const addFavoriteSchema = z.object({
  channel_id: z.string().min(1, 'Channel ID is required'),
})

// Get user's favorites
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const search = searchParams.get('search') || ''
    const sortBy = searchParams.get('sortBy') || 'created_at'
    const sortOrder = searchParams.get('sortOrder') || 'desc'
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')
    const skip = (page - 1) * limit

    // Build where clause for search
    const whereClause = {
      user_id: session.user.id,
      ...(search && {
        channel: {
          OR: [
            { title: { contains: search, mode: 'insensitive' } },
            { handle: { contains: search, mode: 'insensitive' } },
          ],
        },
      }),
    }

    // Get favorites with channel data and metrics
    const favorites = await prisma.favorite.findMany({
      where: whereClause,
      include: {
        channel: {
          include: {
            metrics: true,
          },
        },
      },
      orderBy: {
        [sortBy]: sortOrder,
      },
      skip,
      take: limit,
    })

    // Get total count for pagination
    const total = await prisma.favorite.count({
      where: whereClause,
    })

    // Format response to match ChannelWithMetrics interface
    const formattedFavorites = favorites.map((favorite) => ({
      id: favorite.channel.id,
      handle: favorite.channel.handle,
      title: favorite.channel.title,
      thumbnail_url: favorite.channel.thumbnail_url,
      country_code: favorite.channel.country_code,
      published_at: favorite.channel.published_at,
      description: favorite.channel.description,
      favorite_id: favorite.id,
      favorited_at: favorite.created_at,
      metrics: favorite.channel.metrics ? {
        subscriber_count: favorite.channel.metrics.subscriber_count,
        view_count: favorite.channel.metrics.view_count,
        video_count: favorite.channel.metrics.video_count,
        diff_subscribers_30d: favorite.channel.metrics.diff_subscribers_30d,
        rate_subscribers_30d: favorite.channel.metrics.rate_subscribers_30d,
        diff_views_30d: favorite.channel.metrics.diff_views_30d,
        rate_views_30d: favorite.channel.metrics.rate_views_30d,
        diff_videos_30d: favorite.channel.metrics.diff_videos_30d,
        rate_videos_30d: favorite.channel.metrics.rate_videos_30d,
        est_revenue_30d: favorite.channel.metrics.est_revenue_30d,
        is_shorts_channel: favorite.channel.metrics.is_shorts_channel,
        shorts_ratio_recent: favorite.channel.metrics.shorts_ratio_recent,
        fetched_at: favorite.channel.metrics.fetched_at,
      } : undefined,
    }))

    return NextResponse.json({
      data: formattedFavorites,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    })
  } catch (error) {
    console.error('Error fetching favorites:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// Add channel to favorites
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const validatedData = addFavoriteSchema.parse(body)

    // Check if channel exists
    const channel = await prisma.channel.findUnique({
      where: { id: validatedData.channel_id },
    })

    if (!channel) {
      return NextResponse.json({ error: 'Channel not found' }, { status: 404 })
    }

    // Check if already favorited
    const existingFavorite = await prisma.favorite.findUnique({
      where: {
        user_id_channel_id: {
          user_id: session.user.id,
          channel_id: validatedData.channel_id,
        },
      },
    })

    if (existingFavorite) {
      return NextResponse.json({ error: 'Channel already favorited' }, { status: 409 })
    }

    // Create favorite
    const favorite = await prisma.favorite.create({
      data: {
        user_id: session.user.id,
        channel_id: validatedData.channel_id,
      },
      include: {
        channel: {
          include: {
            metrics: true,
          },
        },
      },
    })

    return NextResponse.json({
      id: favorite.id,
      channel_id: favorite.channel_id,
      created_at: favorite.created_at,
      channel: {
        id: favorite.channel.id,
        title: favorite.channel.title,
        handle: favorite.channel.handle,
        thumbnail_url: favorite.channel.thumbnail_url,
      },
    }, { status: 201 })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid request data', details: error.errors }, { status: 400 })
    }
    
    console.error('Error adding favorite:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}